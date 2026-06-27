import { useEffect, useState, useRef, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { useTheme, useFont, isDarkTheme } from '../hooks/useTheme'
import mermaid from 'mermaid'

import {
  Plus, Trash2, Folder, FolderOpen, Search, X, FileText, Clock, Edit3, Calendar, Sparkles, ChevronLeft,
  FolderPlus,
  Heading1, Heading2, Heading3, List, CheckSquare, Code, Quote, Bold, Italic, Check, Loader2,
  Image as ImageIcon, Columns2, Minus, BookMarked, Hash, Network, CornerDownLeft,
  Wand2, Zap, ExternalLink, Table2, GitBranch, Upload
} from 'lucide-react'
import { Card, Button, Input, EmptyState, Badge } from '../components/shared'
import PageTransition from '../components/shared/PageTransition'

// Initialize Mermaid
mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'loose' })

function Mermaid({ chart }) {
  const [svg, setSvg] = useState('')
  const [error, setError] = useState(false)
  const idRef = useRef(`mermaid-${Math.floor(Math.random() * 1000000)}`)

  useEffect(() => {
    let active = true
    const renderChart = async () => {
      try {
        setError(false)
        const { svg: rendered } = await mermaid.render(idRef.current, chart)
        if (active) setSvg(rendered)
      } catch {
        const badEl = document.getElementById(idRef.current)
        if (badEl) badEl.remove()
        const bindEl = document.getElementById(`d${idRef.current}`)
        if (bindEl) bindEl.remove()
        if (active) setError(true)
      }
    }
    renderChart()
    return () => { active = false }
  }, [chart])

  if (error) return (
    <pre className="text-red-500 bg-red-500/10 p-2.5 rounded-lg text-xs overflow-x-auto">
      Failed to render diagram
    </pre>
  )

  return (
    <div
      className="flex justify-center bg-black/15 p-3.5 rounded-xl overflow-x-auto border border-border/10 my-4"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

const SLASH_COMMANDS = [
  { id: 'h1', icon: Heading1, label: 'Heading 1', text: '# ' },
  { id: 'h2', icon: Heading2, label: 'Heading 2', text: '## ' },
  { id: 'h3', icon: Heading3, label: 'Heading 3', text: '### ' },
  { id: 'bullet', icon: List, label: 'Bullet List', text: '- ' },
  { id: 'task', icon: CheckSquare, label: 'Task List', text: '- [ ] ' },
  { id: 'code', icon: Code, label: 'Code Block', text: '```\n\n```', offset: -4 },
  { id: 'mermaid', icon: Network, label: 'Mermaid Diagram', text: '```mermaid\ngraph TD\n    A[Start] --> B[End]\n```\n', offset: 0 },
  { id: 'quote', icon: Quote, label: 'Blockquote', text: '> ' },
  { id: 'bold', icon: Bold, label: 'Bold', text: '****', offset: -2 },
  { id: 'italic', icon: Italic, label: 'Italic', text: '**', offset: -1 },
  { id: 'difftable', icon: Columns2, label: 'Comparison Table', text: '| Criteria | Option A | Option B |\n| :--- | :--- | :--- |\n| **Criteria 1** | A | B |\n', offset: 0 },
  { id: 'hr', icon: Minus, label: 'Divider', text: '\n\n---\n\n' },
]

function formatRelativeTime(dateString) {
  if (!dateString) return ''
  try {
    let utcDateString = dateString
    if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
      utcDateString = dateString.replace(' ', 'T') + 'Z'
    }
    const date = new Date(utcDateString)
    const now = new Date()
    const diffMs = now - date
    const diffSec = Math.floor(diffMs / 1000)
    const diffMin = Math.floor(diffSec / 60)
    const diffHour = Math.floor(diffMin / 60)
    const diffDay = Math.floor(diffHour / 24)

    if (diffSec < 60) return 'Just now'
    if (diffMin < 60) return `${diffMin}m ago`
    if (diffHour < 24) return `${diffHour}h ago`
    if (diffDay === 1) return 'Yesterday'
    if (diffDay < 7) return `${diffDay}d ago`
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

const SYSTEM_DESIGN_FOLDERS = ['hld', 'lld', 'system design']

export default function NotesPage() {
  const toast = useToast()
  const { theme } = useTheme() || {}
  const { font } = useFont() || {}

  const [notes, setNotes] = useState([])
  const [selected, setSelected] = useState(null)
  const [draft, setDraft] = useState({ title: '', content: '', folder: 'General' })
  const [showPreview, setShowPreview] = useState(false)
  const [search, setSearch] = useState('')
  const [filterFolder, setFilterFolder] = useState('All')
  const [mobileView, setMobileView] = useState('list')

  const contentRef = useRef(null)
  const autosaveTimer = useRef(null)
  const [saveStatus, setSaveStatus] = useState('idle') // 'idle' | 'pending' | 'saving' | 'saved'
  const draftRef = useRef(draft)
  useEffect(() => { draftRef.current = draft }, [draft])

  // TOC
  const [showTOC, setShowTOC] = useState(false)

  // Image upload
  const [uploadingImage, setUploadingImage] = useState(false)

  // Table modal
  const [showTableModal, setShowTableModal] = useState(false)
  const [tableRows, setTableRows] = useState(3)
  const [tableCols, setTableCols] = useState(3)

  // Mermaid file upload
  const [uploadingMermaid, setUploadingMermaid] = useState(false)

  const getContentSnippet = (content) => {
    if (!content) return "No content yet. Click to start drafting..."
    const clean = content
      .replace(/^#+\s+/gm, '') 
      .replace(/```[\s\S]*?```/gm, '') 
      .replace(/!\[.*?\]\(.*?\)/g, '') 
      .replace(/\|.*?\|/g, '') 
      .replace(/^\s*[-*+]\s+/gm, '') 
      .replace(/\s+/g, ' ') 
      .trim()
    return clean.length > 120 ? clean.substring(0, 120) + '...' : clean || "No text content yet. Click to edit."
  }

  const handleCreateFolderWithName = async (folderName) => {
    if (SYSTEM_DESIGN_FOLDERS.includes(folderName.toLowerCase().trim())) {
      toast.error(`"${folderName}" is reserved for System Design.`)
      return
    }
    try {
      const n = await api.createNote({ title: 'New Note', content: '', folder: folderName })
      setNotes(prev => [n, ...prev])
      setFilterFolder(folderName)
      setSelected(n)
      setShowPreview(false)
      toast.success(`Folder "${folderName}" created`)
    } catch {
      toast.error('Failed to create folder')
    }
  }

  const handleCreateFolderPrompt = () => {
    const name = window.prompt("Enter new folder name:")
    if (name && name.trim()) {
      handleCreateFolderWithName(name.trim())
    }
  }

  // Load notes (excluding HLD/LLD/System Design)
  useEffect(() => {
    api.getNotes().then(allNotes => {
      const filtered = allNotes.filter(n => {
        const folder = (n.folder || '').toUpperCase()
        if (['HLD', 'LLD', 'SYSTEM DESIGN'].includes(folder)) return false
        if (n.tags && n.tags.some(t => ['hld', 'lld', 'system design'].includes(t.toLowerCase()))) return false
        return true
      })
      setNotes(filtered)
      // Note: We don't automatically select the first note so that we default to the Grid View, matching HLD Page.
    })
  }, [])

  useEffect(() => {
    if (notes.length > 0) {
      const pending = localStorage.getItem('dashboard_pending_item_select')
      if (pending) {
        const match = notes.find(n =>
          String(n.id) === pending ||
          n.title.toLowerCase().includes(pending.toLowerCase())
        )
        if (match) {
          setSelected(match)
          localStorage.removeItem('dashboard_pending_item_select')
        }
      }
    }
  }, [notes])

  // Sync draft when note changes
  useEffect(() => {
    if (selected) {
      setDraft({ title: selected.title || '', content: selected.content || '', folder: selected.folder || 'General' })
      setShowPreview(false)
      setSaveStatus('idle')
    } else {
      setDraft({ title: '', content: '', folder: 'General' })
      setShowPreview(false)
    }
  }, [selected?.id])

  const resizeEditor = useCallback((el = contentRef.current) => {
    if (!el || showPreview) return
    el.style.height = '1px'
    const contentH = el.scrollHeight
    const minH = Math.max(280, window.innerHeight - 340)
    el.style.height = `${Math.max(minH, contentH)}px`
  }, [showPreview])

  useEffect(() => {
    resizeEditor()
  }, [draft.content, selected?.id, showPreview, resizeEditor])

  useEffect(() => {
    const onResize = () => resizeEditor()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [resizeEditor])

  useEffect(() => {
    if (selected && !showPreview) {
      const t = setTimeout(() => {
        contentRef.current?.focus()
        resizeEditor()
      }, 80)
      return () => clearTimeout(t)
    }
  }, [selected?.id, showPreview, resizeEditor])

  const triggerAutosave = () => {
    setSaveStatus('pending')
    clearTimeout(autosaveTimer.current)
    autosaveTimer.current = setTimeout(async () => {
      if (!selected) return
      setSaveStatus('saving')
      try {
        const n = await api.updateNote(selected.id, draftRef.current)
        setNotes(prev => prev.map(x => x.id === n.id ? n : x))
        setSelected(n)
        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      } catch {
        setSaveStatus('idle')
      }
    }, 1200)
  }

  const folders = ['All', ...new Set(notes.map(n => n.folder))]

  const filtered = notes.filter(n => {
    const matchSearch = !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase())
    const matchFolder = filterFolder === 'All' || n.folder === filterFolder
    return matchSearch && matchFolder
  })

  const handleDraftChange = (field, value) => {
    if (field === 'folder' && SYSTEM_DESIGN_FOLDERS.includes((value || '').toLowerCase().trim())) {
      toast.error(`"${value}" is reserved for System Design. Use the System Design page instead.`)
      return
    }
    setDraft(prev => ({ ...prev, [field]: value }))
    triggerAutosave()
  }

  const createNote = async () => {
    try {
      const activeFolder = filterFolder === 'All' ? 'General' : filterFolder
      const n = await api.createNote({ title: 'New Note', content: '', folder: activeFolder })
      setNotes(prev => [n, ...prev])
      setSelected(n)
      setShowPreview(false)
      window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'note_created' } }))
      setTimeout(() => {
        const titleInput = document.querySelector('input[placeholder="Untitled note"]') || document.querySelector('input[placeholder="Title"]')
        if (titleInput) { titleInput.focus(); titleInput.select() }
      }, 80)
    } catch {
      toast.error('Failed to create note')
    }
  }

  const deleteNote = async (id, title) => {
    try {
      await api.deleteNote(id)
      const remaining = notes.filter(x => x.id !== id)
      setNotes(remaining)
      if (selected?.id === id) setSelected(remaining.length > 0 ? remaining[0] : null)
      toast.success(`"${title}" deleted`)
    } catch {
      toast.error('Failed to delete note')
    }
  }

  const handleDeleteFolder = async (folderName) => {
    const noteCount = notes.filter(n => n.folder === folderName).length
    if (!window.confirm(`Delete folder "${folderName}" and all ${noteCount} note${noteCount === 1 ? '' : 's'} inside it?`)) return
    try {
      const notesToDelete = notes.filter(n => n.folder === folderName)
      await Promise.all(notesToDelete.map(n => api.deleteNote(n.id)))
      const remainingNotes = notes.filter(n => n.folder !== folderName)
      setNotes(remainingNotes)
      if (filterFolder === folderName) setFilterFolder('All')
      if (selected?.folder === folderName) setSelected(remainingNotes.length > 0 ? remainingNotes[0] : null)
      toast.success(`Folder "${folderName}" deleted`)
    } catch {
      toast.error('Failed to delete folder')
    }
  }

  // Easy organizing: move a note to another folder (used by drag + quick selects)
  const moveNoteToFolder = async (noteId, newFolder) => {
    if (SYSTEM_DESIGN_FOLDERS.includes((newFolder || '').toLowerCase().trim())) {
      toast.error(`"${newFolder}" is reserved for System Design.`)
      return
    }
    try {
      const note = notes.find(n => n.id === noteId)
      if (!note || note.folder === newFolder) return
      const updated = await api.updateNote(noteId, { ...note, folder: newFolder })
      setNotes(prev => prev.map(n => n.id === noteId ? updated : n))
      if (selected?.id === noteId) setSelected(updated)
      toast.success(`Moved to "${newFolder}"`)
    } catch {
      toast.error('Failed to move note')
    }
  }

  const insertIntoContent = (text, cursorOffset = 0) => {
    const el = contentRef.current
    const current = draftRef.current.content || ''
    const start = el?.selectionStart ?? current.length
    const end = el?.selectionEnd ?? current.length
    const before = current.slice(0, start)
    const after = current.slice(end)
    const newContent = before + text + after
    setDraft(prev => ({ ...prev, content: newContent }))
    triggerAutosave()
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      const pos = Math.max(0, start + text.length + cursorOffset)
      el.setSelectionRange(pos, pos)
      resizeEditor()
    })
  }

  const applyToolbarCommand = (cmd) => {
    const el = contentRef.current
    const current = draftRef.current.content || ''
    const start = el?.selectionStart ?? current.length
    const end = el?.selectionEnd ?? current.length
    const selectedText = current.slice(start, end)

    let replacement = ''
    let offset = cmd.offset ?? 0
    if (cmd.id === 'bold') {
      replacement = `**${selectedText || 'bold text'}**`
      if (!selectedText) offset = -2
    } else if (cmd.id === 'italic') {
      replacement = `*${selectedText || 'italic text'}*`
      if (!selectedText) offset = -1
    } else if (cmd.id === 'code') {
      replacement = selectedText.includes('\n')
        ? `\`\`\`\n${selectedText || 'code here'}\n\`\`\``
        : `\`${selectedText || 'code'}\``
      if (!selectedText) offset = cmd.id === 'code' && !selectedText.includes('\n') ? -1 : 0
    } else if (cmd.id === 'mermaid') {
      replacement = '```mermaid\ngraph TD\n    A[Start] --> B[End]\n```\n'
    } else {
      replacement = (cmd.text || '') + selectedText
    }

    insertIntoContent(replacement, offset)
  }

  const triggerImageUpload = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      const formData = new FormData()
      formData.append('file', file)
      setUploadingImage(true)
      const token = localStorage.getItem('dashboard_token')
      try {
        const res = await fetch('/api/hld/upload-image', {
          method: 'POST',
          body: formData,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!res.ok) throw new Error('Upload failed')
        const data = await res.json()
        insertIntoContent(`\n![Image](${data.url})\n`)
        toast.success('Image uploaded!')
      } catch {
        toast.error('Failed to upload image')
      } finally {
        setUploadingImage(false)
      }
    }
    input.click()
  }

  const insertTable = (rows, cols) => {
    const header = '| ' + Array.from({ length: cols }, (_, i) => `Col ${i + 1}`).join(' | ') + ' |'
    const separator = '| ' + Array.from({ length: cols }, () => ':---').join(' | ') + ' |'
    const row = '| ' + Array.from({ length: cols }, () => '     ').join(' | ') + ' |'
    const tableText = `\n${header}\n${separator}\n${Array.from({ length: rows }, () => row).join('\n')}\n`
    insertIntoContent(tableText)
    setShowTableModal(false)
  }

  const triggerMermaidUpload = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.mmd,.txt,.md'
    input.onchange = async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      setUploadingMermaid(true)
      try {
        const text = await file.text()
        const cleaned = text.trim()
          .replace(/^```mermaid\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/, '')
          .trim()
        insertIntoContent(`\n\`\`\`mermaid\n${cleaned}\n\`\`\`\n`)
        toast.success('Mermaid diagram inserted!')
      } catch {
        toast.error('Failed to read file')
      } finally {
        setUploadingMermaid(false)
      }
    }
    input.click()
  }

  const slugify = (text) => text.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/^-+|-+$/g, '')

  const parseTOC = (content) => {
    if (!content) return []
    const items = []
    for (const line of content.split('\n')) {
      const m = line.match(/^(#{1,4})\s+(.+)/)
      if (m) items.push({ level: m[1].length, text: m[2].trim(), id: `note-hd-${slugify(m[2].trim())}` })
    }
    return items
  }

  const tocItems = parseTOC(draft.content)

  // Easy drag & drop helpers for organizing (drop notes onto folders)
  const handleNoteDragStart = (e, noteId) => {
    e.dataTransfer.setData('text/plain', String(noteId))
    e.dataTransfer.effectAllowed = 'move'
  }
  const handleFolderDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }
  const handleFolderDrop = (e, targetFolder) => {
    e.preventDefault()
    const id = parseInt(e.dataTransfer.getData('text/plain'), 10)
    if (id) moveNoteToFolder(id, targetFolder)
  }

  // Open note = full dedicated page
  const openFullNote = (n) => {
    setSelected(n)
    setMobileView('detail')
  }
  const closeFullNote = () => {
    setSelected(null)
    setShowPreview(false)
  }

  const markdownPreview = (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => <h1 id={`note-hd-${slugify(String(children))}`} className="font-heading">{children}</h1>,
        h2: ({ children }) => <h2 id={`note-hd-${slugify(String(children))}`} className="font-heading">{children}</h2>,
        h3: ({ children }) => <h3 id={`note-hd-${slugify(String(children))}`} className="font-heading">{children}</h3>,
        h4: ({ children }) => <h4 id={`note-hd-${slugify(String(children))}`} className="font-heading">{children}</h4>,
        a({ href, children, ...props }) {
          return <a href={href} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] inline-flex items-center gap-0.5 font-semibold" {...props}>{children}<ExternalLink size={10} /></a>
        },
        code({ inline, className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          const codeText = String(children).replace(/\n$/, '')
          if (!inline && match && match[1] === 'mermaid') return <Mermaid chart={codeText} />
          return <code className={className} {...props}>{children}</code>
        }
      }}
    >
      {draft.content}
    </ReactMarkdown>
  )

  return (
    <PageTransition pageKey="notes">
      {!selected ? (
        /* ========== LIBRARY VIEW (organize + browse) ========== */
        <div className="flex flex-col h-[calc(100vh-80px)] gap-4">
          {/* Top bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center">
                <FileText size={20} />
              </div>
              <div>
                <div className="font-heading text-2xl font-semibold tracking-tight">Notes</div>
                <div className="text-xs text-foreground-muted -mt-0.5">{notes.length} notes · organized by folders</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:w-72">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
                <input
                  className="w-full bg-[var(--glass)] border border-[var(--border)] rounded-2xl pl-9 pr-4 py-2 text-sm placeholder:text-foreground-muted focus:outline-none focus:border-[var(--accent)]/40"
                  placeholder="Search notes..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <Button variant="primary" onClick={createNote} className="px-4 py-2 text-sm font-semibold flex items-center gap-1.5">
                <Plus size={16} /> New Note
              </Button>
            </div>
          </div>

          {/* Folder bar — easy organizing hub (click filters, drag target) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide shrink-0">
            {folders.map(f => {
              const isAll = f === 'All'
              const isActive = filterFolder === f
              const count = isAll ? notes.length : notes.filter(n => n.folder === f).length
              return (
                <div
                  key={f}
                  draggable={false}
                  onDragOver={!isAll ? handleFolderDragOver : undefined}
                  onDrop={!isAll ? (e) => handleFolderDrop(e, f) : undefined}
                  className={`group flex items-center rounded-2xl border transition text-sm font-semibold px-1 ${isActive
                    ? 'bg-teal-500/10 border-teal-500/30 text-teal-400'
                    : 'bg-[var(--glass)] border-[var(--border)] text-foreground-muted hover:text-[var(--text)] hover:border-[var(--accent)]/30'}`}
                >
                  <button
                    onClick={() => setFilterFolder(f)}
                    className="flex items-center gap-1.5 pl-3.5 pr-2 py-1.5 bg-transparent border-0 cursor-pointer"
                  >
                    {isAll ? <FileText size={14} /> : <Folder size={14} />}
                    <span>{f}</span>
                    <span className="font-mono text-[10px] opacity-50">({count})</span>
                  </button>

                  {!isAll && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteFolder(f) }}
                      className="pr-3 pl-1 text-foreground-muted hover:text-red-400 opacity-70 group-hover:opacity-100"
                      title="Delete folder"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              )
            })}

            <button
              onClick={handleCreateFolderPrompt}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-2xl border border-dashed border-teal-500/30 text-teal-500 hover:bg-teal-500/5 transition font-medium shrink-0"
            >
              <FolderPlus size={15} /> New folder
            </button>
          </div>

          {/* Notes list — clean for easy scanning + quick organize */}
          <div className="flex-1 overflow-y-auto pr-1 pb-8 scrollbar-hide">
            {filtered.length > 0 ? (
              <div className="space-y-2">
                {filtered.map(n => {
                  const otherFolders = folders.filter(f => f !== 'All' && f !== n.folder)
                  return (
                    <div
                      key={n.id}
                      draggable
                      onDragStart={(e) => handleNoteDragStart(e, n.id)}
                      onClick={() => openFullNote(n)}
                      className="group flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[var(--accent)]/30 hover:bg-[var(--glass-hover)] cursor-pointer transition"
                    >
                      <div className="text-teal-400 shrink-0">
                        <FileText size={18} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[15px] tracking-[-0.2px] truncate">{n.title || 'Untitled Note'}</div>
                        <div className="text-xs text-foreground-muted line-clamp-1 mt-0.5">{getContentSnippet(n.content)}</div>
                      </div>

                      {/* Quick organize: change folder inline without leaving the list */}
                      <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                        <select
                          value={n.folder}
                          onChange={(e) => moveNoteToFolder(n.id, e.target.value)}
                          className="text-xs font-medium bg-[var(--glass)] border border-[var(--border)] rounded-xl px-2.5 py-1 cursor-pointer focus:outline-none hover:border-[var(--accent)]/40"
                          title="Move to folder"
                        >
                          {folders.filter(f => f !== 'All').map(f => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>

                        <div className="text-[10px] text-foreground-muted font-mono hidden sm:block">
                          {formatRelativeTime(n.updated_at)}
                        </div>

                        <button
                          onClick={(e) => { e.stopPropagation(); deleteNote(n.id, n.title) }}
                          className="p-2 text-red-400/70 hover:text-red-400 opacity-0 group-hover:opacity-100 transition"
                          title="Delete note"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center text-foreground-muted">
                <Search size={28} className="mb-3 opacity-60" />
                <p>No notes match your search or folder.</p>
                <button onClick={() => { setSearch(''); setFilterFolder('All') }} className="mt-2 text-teal-400 text-sm hover:underline">Clear filters</button>
              </div>
            )}
          </div>

          <div className="text-[10px] text-center text-foreground-muted/60 pb-1">Drag notes onto folders • Change folder from the dropdown • Click any note to open full page</div>
        </div>
      ) : (
        /* ========== FULL NOTE PAGE — natural typing + optional preview ========== */
        <div className="flex flex-col h-[calc(100vh-64px)] min-h-0 -mx-2 sm:-mx-4 md:-mx-6 overflow-hidden bg-[var(--surface)]">
          {/* Top bar */}
          <div className="h-12 px-4 flex items-center justify-between border-b border-[var(--border)] bg-[var(--glass)]/70 shrink-0">
            <button
              onClick={closeFullNote}
              className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-xl text-foreground-muted hover:text-[var(--text)] hover:bg-white/5"
            >
              <ChevronLeft size={18} /> Back to notes
            </button>

            <div className={`hidden sm:flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border font-mono select-none
              ${saveStatus === 'pending' ? 'border-amber-400/30 bg-amber-400/5 text-amber-400' :
                saveStatus === 'saving' ? 'border-blue-400/30 bg-blue-400/5 text-blue-400' :
                saveStatus === 'saved' ? 'border-emerald-400/30 bg-emerald-400/5 text-emerald-400' :
                'border-[var(--border)]/50 text-foreground-muted/70'}`}>
              {saveStatus === 'pending' && <>● Unsaved</>}
              {saveStatus === 'saving' && <><Loader2 size={11} className="animate-spin" /> Saving</>}
              {(saveStatus === 'saved' || saveStatus === 'idle') && <>Saved</>}
            </div>

            <div className="flex items-center gap-2">
              {showPreview && tocItems.length > 0 && (
                <Button variant={showTOC ? 'primary' : 'glass'} onClick={() => setShowTOC(t => !t)} className="text-xs py-1 px-3">
                  <Hash size={13} /> <span className="hidden md:inline">TOC</span>
                </Button>
              )}
              <button
                onClick={() => setShowPreview(p => !p)}
                className={`text-xs px-3 py-1.5 rounded-xl border font-medium flex items-center gap-1.5 transition ${
                  showPreview
                    ? 'border-teal-500/40 bg-teal-500/10 text-teal-400'
                    : 'border-[var(--border)] hover:bg-[var(--glass-hover)]'
                }`}
              >
                {showPreview ? <><Edit3 size={13} /> Edit</> : <><FileText size={13} /> Preview</>}
              </button>
            </div>
          </div>

          {/* Formatting toolbar — inserts at cursor while typing */}
          {!showPreview && (
          <div className="flex items-center gap-1 px-6 py-2 bg-[var(--glass)] border-b border-[var(--border)]/60 overflow-x-auto shrink-0 select-none">
            {SLASH_COMMANDS.map(cmd => {
              const Icon = cmd.icon
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onMouseDown={e => { e.preventDefault(); applyToolbarCommand(cmd) }}
                  title={cmd.label}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-foreground-muted hover:bg-[var(--glass-hover)] hover:text-[var(--text)] transition"
                >
                  <Icon size={15} />
                  <span className="hidden md:inline text-[10px]">{cmd.label}</span>
                </button>
              )
            })}
            <div className="w-px h-5 bg-[var(--border)]/60 mx-1" />
            <button onClick={() => setShowTableModal(true)} title="Insert table" className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-foreground-muted hover:bg-teal-500/10 hover:text-teal-400 transition">
              <Table2 size={15} /> <span className="hidden md:inline">Table</span>
            </button>
            <button onClick={triggerImageUpload} disabled={uploadingImage} title="Insert image" className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-foreground-muted hover:bg-[var(--glass-hover)] hover:text-[var(--text)] transition disabled:opacity-50">
              {uploadingImage ? <Loader2 size={15} className="animate-spin" /> : <ImageIcon size={15} />} <span className="hidden md:inline">Image</span>
            </button>
            <button onClick={triggerMermaidUpload} disabled={uploadingMermaid} title="Insert Mermaid diagram" className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-foreground-muted hover:bg-violet-500/10 hover:text-violet-400 transition disabled:opacity-50">
              {uploadingMermaid ? <Loader2 size={15} className="animate-spin" /> : <GitBranch size={15} />} <span className="hidden md:inline">Diagram</span>
            </button>
          </div>
          )}

          {/* Note body — type freely like a normal notes app */}
          <div className="flex-1 overflow-hidden flex min-h-0">
            {showPreview && showTOC && tocItems.length > 0 && (
              <div className="w-52 shrink-0 border-r border-[var(--border)] overflow-y-auto p-4 bg-[var(--glass)]/40 scrollbar-hide hidden md:flex flex-col gap-1">
                <p className="text-[9px] font-bold uppercase tracking-widest text-foreground-muted mb-2 flex items-center gap-1.5">
                  <Hash size={9} /> Contents
                </p>
                {tocItems.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="text-left text-xs text-foreground-muted hover:text-[var(--accent)] transition-colors rounded-lg py-1.5 px-2 hover:bg-white/5 truncate border-none bg-transparent"
                    style={{ paddingLeft: `${(item.level - 1) * 8 + 8}px` }}
                    title={item.text}
                  >
                    {item.text}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-2 sm:px-4 py-4 pb-8 bg-[#f8f7f4] dark:bg-[#0f0f12] flex justify-center items-start">
              <div className="notes-note-card w-full max-w-6xl bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-lg p-6 sm:p-8 md:p-10 notes-fullpage shrink-0">
                <input
                  type="text"
                  value={draft.title}
                  onChange={e => handleDraftChange('title', e.target.value)}
                  placeholder="Untitled note"
                  className="w-full bg-transparent border-none outline-none text-[28px] sm:text-[32px] font-semibold tracking-[-1.1px] placeholder:text-foreground-muted/40 pb-2"
                />

                <div className="flex items-center gap-2 text-xs pb-4 mb-4 border-b border-[var(--border)]/50 text-foreground-muted">
                  <Folder size={13} className="text-[var(--accent)]" />
                  <select
                    value={draft.folder}
                    onChange={e => handleDraftChange('folder', e.target.value)}
                    className="bg-transparent border border-[var(--border)]/60 rounded px-2 py-0.5 text-xs font-medium focus:outline-none"
                  >
                    {folders.filter(f => f !== 'All').map(f => <option key={f} value={f}>{f}</option>)}
                  </select>
                  <span className="ml-auto flex items-center gap-1 text-[10px]">
                    <Calendar size={12} /> {selected && new Date(selected.updated_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                  </span>
                </div>

                {showPreview ? (
                  <div className="notes-md-preview">
                    {draft.content?.trim() ? markdownPreview : (
                      <div className="py-16 flex items-center justify-center text-center opacity-60">
                        <div>
                          <div className="text-lg mb-2">Nothing to preview yet</div>
                          <button onClick={() => setShowPreview(false)} className="text-sm text-teal-400 hover:underline">Start writing</button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <textarea
                    ref={contentRef}
                    value={draft.content}
                    onChange={e => handleDraftChange('content', e.target.value)}
                    onInput={e => resizeEditor(e.currentTarget)}
                    placeholder="Start typing..."
                    spellCheck
                    rows={1}
                    className="notes-editor-textarea w-full bg-transparent border-none outline-none text-[15.5px] leading-[1.75] text-[var(--text)] placeholder:text-foreground-muted/50"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="text-[10px] px-4 py-1 border-t text-foreground-muted/60 bg-[var(--glass)]/50 flex items-center justify-between">
            <span>Autosaves as you type</span>
            <span className="hidden sm:inline">{showPreview ? 'Click Edit to keep writing' : 'Use Preview to see formatted markdown'}</span>
          </div>
        </div>
      )}

      {/* Table modal + slash menu (unchanged) */}
      {showTableModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)' }} onClick={() => setShowTableModal(false)}>
          <div className="relative rounded-3xl border border-[var(--glass-border)] shadow-2xl p-6 w-72 flex flex-col gap-5 bg-[var(--surface)]" onClick={e => e.stopPropagation()}>
            <button onClick={() => setShowTableModal(false)} className="absolute top-3 right-3 p-1 rounded-lg text-foreground-muted hover:text-foreground"><X size={15} /></button>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-teal-400 mb-1 flex items-center gap-1.5"><Table2 size={13} /> Insert Table</p>
              <p className="text-xs text-foreground-muted">Pick dimensions</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(6, 1.5rem)' }}>
                {Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => (
                  <button key={`${r}-${c}`} onMouseEnter={() => { setTableRows(r + 1); setTableCols(c + 1) }} onClick={() => insertTable(r + 1, c + 1)} className="w-6 h-6 rounded border transition-all" style={{ background: r < tableRows && c < tableCols ? 'var(--accent)' : 'var(--glass)', borderColor: r < tableRows && c < tableCols ? 'var(--accent)' : 'var(--border)', opacity: r < tableRows && c < tableCols ? 0.9 : 0.35 }} />
                )))}
              </div>
              <span className="font-mono text-xs text-foreground-muted font-bold">{tableRows} × {tableCols}</span>
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1">Rows</div>
                <input type="number" min={1} max={20} value={tableRows} onChange={e => setTableRows(Math.max(1, Math.min(20, +e.target.value)))} className="w-full text-center font-semibold rounded-2xl border border-[var(--border)] bg-[var(--glass)] py-2" />
              </div>
              <div className="flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1">Cols</div>
                <input type="number" min={1} max={10} value={tableCols} onChange={e => setTableCols(Math.max(1, Math.min(10, +e.target.value)))} className="w-full text-center font-semibold rounded-2xl border border-[var(--border)] bg-[var(--glass)] py-2" />
              </div>
            </div>
            <button onClick={() => insertTable(tableRows, tableCols)} className="w-full py-[10px] rounded-2xl font-bold text-sm bg-[var(--accent)] text-white">Insert table</button>
          </div>
        </div>
      )}

    </PageTransition>
  )
}
