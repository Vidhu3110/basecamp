import { useEffect, useState, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { useTheme, useFont } from '../hooks/useTheme'
import mermaid from 'mermaid'
import Editor from '@monaco-editor/react'
import {
  Plus, Trash2, Tag, Folder, FolderOpen, Search, X, FileText, Clock, Edit3, Calendar, Sparkles, ChevronLeft,
  Heading1, Heading2, Heading3, List, CheckSquare, Code, Quote, Bold, Italic, Check, Loader2,
  Image as ImageIcon, Columns2, Minus, BookMarked, Hash, Network, CornerDownLeft,
  Wand2, Zap, ExternalLink
} from 'lucide-react'
import { Card, Button, Input, EmptyState, Badge } from '../components/shared'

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
  const [draft, setDraft] = useState({ title: '', content: '', folder: 'General', tags: [] })
  const [isEditing, setIsEditing] = useState(false)
  const [search, setSearch] = useState('')
  const [filterFolder, setFilterFolder] = useState('All')
  const [filterTag, setFilterTag] = useState('')
  const [mobileView, setMobileView] = useState('list')

  const [isCreatingFolder, setIsCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [tagInput, setTagInput] = useState('')

  // Monaco & editor
  const editorRef = useRef(null)
  const autosaveTimer = useRef(null)
  const [saveStatus, setSaveStatus] = useState('idle') // 'idle' | 'pending' | 'saving' | 'saved'
  const draftRef = useRef(draft)
  useEffect(() => { draftRef.current = draft }, [draft])

  // Slash command overlay
  const slashRef = useRef({ active: false, filter: '', index: 0, top: 0, left: 0 })
  const [slashMenu, setSlashMenu] = useState({ active: false, filter: '', index: 0, top: 0, left: 0 })
  const updateSlash = (patch) => {
    slashRef.current = { ...slashRef.current, ...patch }
    setSlashMenu({ ...slashRef.current })
  }
  const closeSlash = () => updateSlash({ active: false, filter: '', index: 0 })

  // TOC
  const [showTOC, setShowTOC] = useState(false)

  // Image upload
  const [uploadingImage, setUploadingImage] = useState(false)

  // AI states
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false)
  const [isGeneratingTags, setIsGeneratingTags] = useState(false)
  const [isAIWriting, setIsAIWriting] = useState(false)
  const [isAIEnhancing, setIsAIEnhancing] = useState(false)
  const [aiSummary, setAiSummary] = useState(null)
  const [isSummarizing, setIsSummarizing] = useState(false)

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
      if (filtered.length > 0) setSelected(filtered[0])
    })
  }, [])

  useEffect(() => {
    if (notes.length > 0) {
      const pending = localStorage.getItem('dashboard_pending_item_select')
      if (pending) {
        const match = notes.find(n =>
          n.title.toLowerCase().includes(pending.toLowerCase()) ||
          n.tags?.some(t => t.toLowerCase() === pending.toLowerCase())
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
      setDraft({ title: selected.title || '', content: selected.content || '', folder: selected.folder || 'General', tags: selected.tags || [] })
      setIsEditing(false)
      setSaveStatus('idle')
      setAiSummary(null)
    } else {
      setDraft({ title: '', content: '', folder: 'General', tags: [] })
      setIsEditing(false)
    }
  }, [selected?.id])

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
  const allTags = [...new Set(notes.flatMap(n => n.tags || []))]

  const filtered = notes.filter(n => {
    const matchSearch = !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase())
    const matchFolder = filterFolder === 'All' || n.folder === filterFolder
    const matchTag = !filterTag || (n.tags || []).includes(filterTag)
    return matchSearch && matchFolder && matchTag
  })

  const handleDraftChange = (field, value) => {
    if (field === 'folder' && SYSTEM_DESIGN_FOLDERS.includes((value || '').toLowerCase().trim())) {
      toast.error(`"${value}" is reserved for System Design. Use the System Design page instead.`)
      return
    }
    if (field === 'tags' && Array.isArray(value)) {
      const blocked = value.filter(t => SYSTEM_DESIGN_FOLDERS.includes(t.toLowerCase().trim()))
      if (blocked.length > 0) {
        toast.error(`Tags like "${blocked[0]}" belong to System Design. Use the System Design page instead.`)
        return
      }
    }
    setDraft(prev => ({ ...prev, [field]: value }))
    triggerAutosave()
  }

  // AI API helper
  const callAi = async (prompt, systemPrompt = '') => {
    const token = localStorage.getItem('dashboard_token')
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], system: systemPrompt, max_tokens: 4096 })
    })
    if (!res.ok) throw new Error('AI request failed')
    const data = await res.json()
    return data.content
  }

  const handleAutoTitle = async () => {
    if (!draft.content?.trim()) { toast.error('Write some content first.'); return }
    setIsGeneratingTitle(true)
    try {
      const suggested = await callAi(draft.content, "You are a note organizing assistant. Generate a concise, clear title (maximum 5 words) for the following note content. Output ONLY the title itself, with no quotes, no labels, and no extra text.")
      const cleaned = suggested.trim().replace(/^["']|["']$/g, '')
      setDraft(prev => ({ ...prev, title: cleaned }))
      triggerAutosave()
      toast.success('Title generated by AI')
    } catch {
      toast.error('AI failed to generate title')
    } finally {
      setIsGeneratingTitle(false)
    }
  }

  const handleAutoTag = async () => {
    if (!draft.content?.trim()) { toast.error('Write some content first.'); return }
    setIsGeneratingTags(true)
    try {
      const suggested = await callAi(draft.content, "You are a tagging assistant. Output only a JSON array of 1 to 5 relevant lowercase tags (simple strings, no hashtags). Output nothing else but the raw JSON array (e.g., [\"react\", \"hooks\", \"state\"]).")
      let parsedTags = []
      const jsonMatch = suggested.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        try { const parsed = JSON.parse(jsonMatch[0]); if (Array.isArray(parsed)) parsedTags = parsed.map(t => String(t).trim().toLowerCase()).filter(Boolean) } catch {}
      }
      if (parsedTags.length === 0 && suggested.includes(',')) {
        parsedTags = suggested.split(',').map(t => t.replace(/["'#\-*]/g, '').trim().toLowerCase()).filter(t => t && t.length < 20)
      }
      if (parsedTags.length > 0) {
        const safeTags = parsedTags.filter(t => !SYSTEM_DESIGN_FOLDERS.includes(t.toLowerCase().trim()))
        const merged = [...new Set([...draft.tags, ...safeTags])]
        setDraft(prev => ({ ...prev, tags: merged }))
        triggerAutosave()
        toast.success('Tags suggested by AI')
      } else {
        throw new Error('No tags parsed')
      }
    } catch {
      toast.error('AI failed to generate tags')
    } finally {
      setIsGeneratingTags(false)
    }
  }

  // AI: Generate initial content from title
  const handleAIWrite = async () => {
    if (!draft.title?.trim()) { toast.error('Add a title first so AI knows what to write about.'); return }
    setIsAIWriting(true)
    try {
      const content = await callAi(
        draft.title,
        "You are a smart note assistant. Given a note title, generate well-structured markdown content for that note. Include relevant headings, bullet points, and key ideas. Keep it practical and concise — around 200-300 words. Use markdown formatting. Output ONLY the markdown content."
      )
      const newContent = content.trim()
      setDraft(prev => ({ ...prev, content: newContent }))
      if (editorRef.current) editorRef.current.setValue(newContent)
      triggerAutosave()
      toast.success('AI generated note content!')
    } catch {
      toast.error('AI failed to generate content')
    } finally {
      setIsAIWriting(false)
    }
  }

  // AI: Enhance / improve writing
  const handleAIEnhance = async () => {
    if (!draft.content?.trim()) { toast.error('Write some content first to enhance.'); return }
    setIsAIEnhancing(true)
    try {
      const enhanced = await callAi(
        draft.content,
        "You are a writing improvement assistant. Improve the following markdown note for clarity, grammar, structure, and conciseness. Preserve all factual information and markdown formatting. Make it more readable and professional. Output ONLY the improved markdown content, nothing else."
      )
      const newContent = enhanced.trim()
      setDraft(prev => ({ ...prev, content: newContent }))
      if (editorRef.current) editorRef.current.setValue(newContent)
      triggerAutosave()
      toast.success('AI improved your note!')
    } catch {
      toast.error('AI failed to enhance content')
    } finally {
      setIsAIEnhancing(false)
    }
  }

  // AI: Summarize note
  const handleAISummarize = async () => {
    if (!draft.content?.trim()) { toast.error('No content to summarize.'); return }
    setIsSummarizing(true)
    setAiSummary(null)
    try {
      const summary = await callAi(
        draft.content,
        "You are a summarization assistant. Summarize the following note into 3-5 concise bullet points. Each bullet should capture a key idea. Output ONLY the bullet points in plain text (use • as bullet symbol), nothing else."
      )
      setAiSummary(summary.trim())
    } catch {
      toast.error('AI failed to summarize')
    } finally {
      setIsSummarizing(false)
    }
  }

  const createNote = async () => {
    try {
      const activeFolder = filterFolder === 'All' ? 'General' : filterFolder
      const n = await api.createNote({ title: 'New Note', content: '', folder: activeFolder, tags: [] })
      setNotes(prev => [n, ...prev])
      setSelected(n)
      setIsEditing(true)
      window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'note_created' } }))
      setTimeout(() => {
        const titleInput = document.querySelector('input[placeholder="Title"]')
        if (titleInput) { titleInput.focus(); titleInput.select() }
      }, 80)
    } catch {
      toast.error('Failed to create note')
    }
  }

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return
    const folderName = newFolderName.trim()
    if (SYSTEM_DESIGN_FOLDERS.includes(folderName.toLowerCase())) {
      toast.error(`"${folderName}" is reserved for System Design.`)
      setNewFolderName('')
      return
    }
    try {
      const n = await api.createNote({ title: 'New Note', content: '', folder: folderName, tags: [] })
      setNotes(prev => [n, ...prev])
      setFilterFolder(folderName)
      setSelected(n)
      setNewFolderName('')
      setIsCreatingFolder(false)
      setIsEditing(true)
      toast.success(`Folder "${folderName}" created`)
    } catch {
      toast.error('Failed to create folder')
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

  // Monaco editor setup
  const filteredCmds = SLASH_COMMANDS.filter(c =>
    c.label.toLowerCase().includes(slashMenu.filter.toLowerCase()) ||
    c.id.toLowerCase().includes(slashMenu.filter.toLowerCase())
  )

  const applySlashCommand = (cmd) => {
    if (!editorRef.current) return
    const editor = editorRef.current
    const pos = editor.getPosition()
    const model = editor.getModel()
    const line = model.getLineContent(pos.lineNumber)
    const before = line.substring(0, pos.column - 1)
    const slashIdx = before.lastIndexOf('/')
    const replaceRange = {
      startLineNumber: pos.lineNumber, endLineNumber: pos.lineNumber,
      startColumn: slashIdx + 1, endColumn: pos.column,
    }
    editor.executeEdits('slash-cmd', [{ range: replaceRange, text: cmd.text, forceMoveMarkers: true }])
    closeSlash()
    editor.focus()
  }

  const applyToolbarCommand = (cmd) => {
    if (!editorRef.current) return
    const editor = editorRef.current
    const selection = editor.getSelection()
    const model = editor.getModel()
    const selectedText = model.getValueInRange(selection)

    let replacement = ''
    if (cmd.id === 'bold') replacement = `**${selectedText || 'bold text'}**`
    else if (cmd.id === 'italic') replacement = `*${selectedText || 'italic text'}*`
    else if (cmd.id === 'code') replacement = selectedText.includes('\n') ? `\`\`\`\n${selectedText}\n\`\`\`` : `\`${selectedText || 'code'}\``
    else if (cmd.id === 'mermaid') replacement = '```mermaid\ngraph TD\n    A[Start] --> B[End]\n```\n'
    else replacement = cmd.text + selectedText

    editor.executeEdits('toolbar', [{ range: selection, text: replacement, forceMoveMarkers: true }])
    editor.focus()
  }

  const triggerImageUpload = () => {
    if (!editorRef.current) return
    const editor = editorRef.current
    const selection = editor.getSelection()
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
        editor.executeEdits('image-upload', [{ range: selection, text: `\n![Image](${data.url})\n`, forceMoveMarkers: true }])
        editor.focus()
        toast.success('Image uploaded!')
      } catch {
        toast.error('Failed to upload image')
      } finally {
        setUploadingImage(false)
      }
    }
    input.click()
  }

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor

    editor.onDidChangeModelContent(() => {
      const pos = editor.getPosition()
      if (!pos) return
      const model = editor.getModel()
      const line = model.getLineContent(pos.lineNumber)
      const before = line.substring(0, pos.column - 1)
      const match = before.match(/\/(\w*)$/)
      if (match) {
        const pixelPos = editor.getScrolledVisiblePosition(pos)
        const domNode = editor.getDomNode()
        const domRect = domNode.getBoundingClientRect()
        updateSlash({ active: true, filter: match[1], index: 0, top: domRect.top + pixelPos.top + 24, left: domRect.left + pixelPos.left })
      } else {
        if (slashRef.current.active) closeSlash()
      }
      const value = model.getValue()
      setDraft(prev => ({ ...prev, content: value }))
      triggerAutosave()
    })

    editor.onKeyDown((e) => {
      const s = slashRef.current
      if (!s.active) return
      if (e.keyCode === monaco.KeyCode.Escape) { e.preventDefault(); e.stopPropagation(); closeSlash(); return }
      if (e.keyCode === monaco.KeyCode.DownArrow) { e.preventDefault(); e.stopPropagation(); updateSlash({ index: Math.min(s.index + 1, filteredCmds.length - 1) }); return }
      if (e.keyCode === monaco.KeyCode.UpArrow) { e.preventDefault(); e.stopPropagation(); updateSlash({ index: Math.max(s.index - 1, 0) }); return }
      if (e.keyCode === monaco.KeyCode.Enter || e.keyCode === monaco.KeyCode.Tab) {
        const cmds = SLASH_COMMANDS.filter(c => c.label.toLowerCase().includes(s.filter.toLowerCase()) || c.id.toLowerCase().includes(s.filter.toLowerCase()))
        if (cmds[s.index]) { e.preventDefault(); e.stopPropagation(); applySlashCommand(cmds[s.index]); return }
      }
    })

    editor.onKeyDown((e) => {
      if (e.keyCode !== monaco.KeyCode.Enter) return
      const model = editor.getModel()
      const sel = editor.getSelection()
      if (!sel.isEmpty()) return
      const line = model.getLineContent(sel.startLineNumber)
      const listMatch = line.match(/^(\s*)([-*+]|\d+\.)\s(.*)$/)
      if (!listMatch) return
      const [, indent, bullet, content] = listMatch
      e.preventDefault(); e.stopPropagation()
      if (!content.trim()) {
        const lineLen = model.getLineLength(sel.startLineNumber)
        editor.executeEdits('list-exit', [{ range: { startLineNumber: sel.startLineNumber, endLineNumber: sel.startLineNumber, startColumn: 1, endColumn: lineLen + 1 }, text: '\n', forceMoveMarkers: true }])
        return
      }
      const isOrdered = /^\d+$/.test(bullet.replace('.', ''))
      const nextBullet = isOrdered ? `${parseInt(bullet, 10) + 1}.` : bullet
      const isTask = /^\[([ xX])\] /.test(content)
      editor.executeEdits('list-continue', [{ range: sel, text: `\n${indent}${nextBullet} ${isTask ? '[ ] ' : ''}`, forceMoveMarkers: true }])
    })

    editor.addAction({
      id: 'md-list-tab', label: 'Indent list item', keybindings: [monaco.KeyCode.Tab],
      run: (ed) => {
        const model = ed.getModel(); const sel = ed.getSelection()
        if (!sel.isEmpty()) { ed.trigger('', 'tab', null); return }
        const line = model.getLineContent(sel.startLineNumber)
        if (line.match(/^\s*[-*+]\s|^\s*\d+\.\s/)) {
          ed.executeEdits('list-indent', [{ range: { startLineNumber: sel.startLineNumber, endLineNumber: sel.startLineNumber, startColumn: 1, endColumn: 1 }, text: '  ', forceMoveMarkers: true }])
        } else {
          ed.executeEdits('tab-spaces', [{ range: sel, text: '  ', forceMoveMarkers: true }])
        }
      }
    })

    editor.addAction({
      id: 'md-list-shift-tab', label: 'Dedent list item', keybindings: [monaco.KeyMod.Shift | monaco.KeyCode.Tab],
      run: (ed) => {
        const model = ed.getModel(); const sel = ed.getSelection()
        if (!sel.isEmpty()) return
        const line = model.getLineContent(sel.startLineNumber)
        if (!line.match(/^\s*[-*+]\s|^\s*\d+\.\s/)) return
        const stripped = line.replace(/^  /, '')
        if (stripped === line) return
        ed.executeEdits('list-dedent', [{ range: { startLineNumber: sel.startLineNumber, endLineNumber: sel.startLineNumber, startColumn: 1, endColumn: line.length + 1 }, text: stripped, forceMoveMarkers: true }])
      }
    })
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

  return (
    <div className="mx-auto flex max-w-content gap-0 lg:gap-4 w-full relative h-[calc(100vh-120px)] page-enter">

      {/* COLUMN 1: Folders Sidebar */}
      <div
        className={`shrink-0 flex flex-col justify-between py-1.5 pr-2 overflow-y-auto scrollbar-hide h-full w-48 ${
          isEditing ? 'hidden' : 'hidden lg:flex'
        }`}
        style={{ borderRight: '1px solid var(--border)' }}
      >
        <div className="flex-grow space-y-4">
          <div className="space-y-0.5">
            <p className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 mb-2.5 text-foreground-muted">Folders</p>
            {folders.map(f => {
              const isActive = filterFolder === f
              const Icon = isActive ? FolderOpen : Folder
              return (
                <div key={f} className="w-full flex items-center justify-between rounded-xl group/folder transition-all" style={{ background: isActive ? 'var(--accent-light)' : 'transparent' }}>
                  <button
                    onClick={() => { setFilterFolder(f); setFilterTag('') }}
                    className="flex-1 flex items-center gap-2 px-2.5 py-1.5 text-xs text-left transition-all duration-150 font-semibold"
                    style={{ color: isActive ? 'var(--accent)' : 'var(--text-secondary)', border: '0', background: 'none', cursor: 'pointer' }}
                    title={f}
                  >
                    {f === 'All' ? <FileText size={13} style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }} /> :
                      <Icon size={13} style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }} />}
                    <span className="flex-1 truncate text-left">{f}</span>
                  </button>
                  {f !== 'All' && (
                    <button
                      onClick={e => { e.stopPropagation(); handleDeleteFolder(f) }}
                      className="opacity-0 group-hover/folder:opacity-100 transition-opacity p-1 hover:text-red-500 bg-transparent border-0 cursor-pointer mr-1.5 flex-shrink-0 flex items-center justify-center text-foreground-muted"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                  <span className="text-[10px] font-bold font-mono opacity-50 pr-2 select-none group-hover/folder:hidden flex-shrink-0 text-foreground-muted">
                    {f === 'All' ? notes.length : notes.filter(n => n.folder === f).length}
                  </span>
                </div>
              )
            })}
          </div>

          {allTags.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 text-foreground-muted">Tags</p>
              <div className="flex flex-wrap gap-1 px-2.5">
                {allTags.map(t => {
                  const isActive = filterTag === t
                  return (
                    <button
                      key={t}
                      onClick={() => setFilterTag(isActive ? '' : t)}
                      className="tag-pill text-[9px] cursor-pointer flex items-center gap-0.5 transition-all hover:-translate-y-0.5 rounded-lg px-2 py-0.5 border"
                      style={{ 
                        background: isActive ? 'var(--accent)' : 'var(--glass)', 
                        color: isActive ? '#fff' : 'var(--text-secondary)', 
                        borderColor: isActive ? 'var(--accent)' : 'var(--border)' 
                      }}
                    >
                      <Tag size={8} /><span className="truncate max-w-[80px]">{t}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t flex-shrink-0" style={{ borderColor: 'var(--border)' }}>
          {isCreatingFolder ? (
            <div className="flex gap-1 items-center px-1">
              <Input className="text-[11px] py-1 px-1.5 flex-1" placeholder="Folder..." value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleCreateFolder(); if (e.key === 'Escape') setIsCreatingFolder(false) }}
                autoFocus />
              <Button variant="ghost" className="w-6 h-6 p-0" onClick={handleCreateFolder}><Plus size={11} /></Button>
              <Button variant="ghost" className="w-6 h-6 p-0 text-red-500 hover:text-red-500 hover:bg-red-500/10" onClick={() => setIsCreatingFolder(false)}><X size={11} /></Button>
            </div>
          ) : (
            <button onClick={() => setIsCreatingFolder(true)} className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[10px] text-left text-accent hover:bg-accent-light transition-colors border-0 cursor-pointer font-bold uppercase tracking-widest">
              <Plus size={12} /><span>New Folder</span>
            </button>
          )}
        </div>
      </div>

      {/* COLUMN 2: Notes List */}
      <div
        className={`flex flex-col h-full w-full lg:w-60 lg:shrink-0 ${
          isEditing ? 'hidden' : (mobileView === 'detail' ? 'hidden lg:flex' : 'flex')
        }`}
        style={{ borderRight: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2 p-2 pb-3 border-b flex-shrink-0" style={{ borderColor: 'var(--border)' }}>
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input className="pl-7 text-[11px] py-1.5 w-full" placeholder="Search notes..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Button variant="ghost" className="w-8 h-8 p-0 text-accent hover:text-accent hover:bg-accent-light flex items-center justify-center shrink-0" onClick={createNote} title="New Note">
            <Edit3 size={15} />
          </Button>
        </div>

        <div className="flex-grow overflow-y-auto divide-y divide-border/10 scrollbar-hide pr-1">
          {filtered.map(n => {
            const isSelected = selected?.id === n.id
            const noteDate = formatRelativeTime(n.updated_at)
            const cleanSnippet = (n.content || '').replace(/[#*`>_\-]/g, '').trim().slice(0, 50)
            return (
              <div
                key={n.id}
                onClick={() => { setSelected(n); setMobileView('detail') }}
                className="p-3.5 cursor-pointer relative group flex flex-col gap-1 transition-all"
                style={{ background: isSelected ? 'var(--accent-light)' : 'transparent' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate flex-grow" style={{ color: isSelected ? 'var(--text)' : 'var(--text-secondary)' }}>
                    {n.title || 'New Note'}
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); deleteNote(n.id, n.title) }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-500 bg-transparent border-0 cursor-pointer p-0 text-foreground-muted"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] overflow-hidden whitespace-nowrap text-ellipsis">
                  <span className="text-foreground-muted font-bold shrink-0">{noteDate}</span>
                  <span className="text-foreground-muted opacity-60 truncate flex-1">{cleanSnippet || 'No additional text'}</span>
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-xs text-foreground-muted opacity-50">No notes found</div>
          )}
        </div>
      </div>

      {/* COLUMN 3: Editor Panel */}
      <div className={`flex-grow flex flex-col h-full bg-surface overflow-hidden rounded-r-2xl border border-border/20 ${mobileView === 'list' ? 'hidden lg:flex' : 'flex'}`}>
        {selected ? (
          <div className="h-full flex flex-col overflow-hidden relative">
            
            {/* Editor Edge Glow */}
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-teal-500 z-10" />

            {/* Editor Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b flex-shrink-0 z-10 bg-background/20" style={{ borderColor: 'var(--border)' }}>
              <button onClick={() => setMobileView('list')} className="lg:hidden flex items-center gap-1 text-xs text-foreground-muted hover:text-foreground mr-2 -ml-1 p-1">
                <ChevronLeft size={16} />
              </button>

              {/* Folder selection */}
              <div className="flex items-center gap-1 text-[11px]">
                <Folder size={11} className="text-teal-500" />
                <input
                  list="folder-list-datalist"
                  value={draft.folder}
                  onChange={e => handleDraftChange('folder', e.target.value)}
                  className="bg-transparent border-none outline-none font-semibold text-foreground-secondary w-24 focus:text-foreground text-[11px]"
                  placeholder="Folder"
                />
                <datalist id="folder-list-datalist">
                  {folders.filter(f => f !== 'All').map(f => <option key={f} value={f} />)}
                </datalist>
              </div>

              {/* Save status */}
              <span className={`text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition-all duration-300 px-2 py-0.5 rounded border select-none
                ${saveStatus === 'pending' ? 'text-amber-400 border-amber-400/20 bg-amber-400/8' :
                  saveStatus === 'saving'  ? 'text-blue-400 border-blue-400/20 bg-blue-400/8 animate-pulse' :
                  saveStatus === 'saved'   ? 'text-emerald-400 border-emerald-400/20 bg-emerald-400/8' :
                  'text-foreground-muted/40 border-transparent'}`}>
                {saveStatus === 'pending' && <><span className="w-1 h-1 rounded-full bg-amber-400" />Unsaved</>}
                {saveStatus === 'saving'  && <><Loader2 size={8} className="animate-spin" />Saving</>}
                {saveStatus === 'saved'   && <><Check size={8} />Saved</>}
                {saveStatus === 'idle'    && <><Check size={8} />Saved</>}
              </span>

              {/* Header Action buttons */}
              <div className="flex items-center gap-1.5">
                {!isEditing && tocItems.length > 0 && (
                  <Button
                    variant={showTOC ? 'primary' : 'glass'}
                    onClick={() => setShowTOC(t => !t)}
                    className="text-[10px] px-2 py-1 flex items-center gap-1"
                    title="Table of Contents"
                  >
                    <BookMarked size={11} /> TOC
                  </Button>
                )}
                {!isEditing && (
                  <Button
                    variant="glass"
                    onClick={() => handleAISummarize()}
                    disabled={isSummarizing}
                    className="text-[10px] px-2.5 py-1"
                    title="AI Summarize"
                  >
                    {isSummarizing ? <Loader2 size={10} className="animate-spin mr-0.5" /> : <Sparkles size={10} className="text-amber-400 mr-0.5" />}
                    {isSummarizing ? 'Summarizing...' : 'Summary'}
                  </Button>
                )}
                {isEditing ? (
                  <Button onClick={() => setIsEditing(false)} className="text-[10px] px-3 py-1">
                    Done
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setIsEditing(true)} className="text-[10px] px-3 py-1 gap-1">
                    <Edit3 size={11} /> Edit
                  </Button>
                )}
              </div>
            </div>

            {/* Note Canvas */}
            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
              
              {/* AI Summary Panel */}
              {aiSummary && !isEditing && (
                <div className="flex-shrink-0 mx-4 mt-4 p-4 rounded-2xl border border-amber-400/20 bg-amber-400/5 flex gap-3 relative scale-in">
                  <Sparkles size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-wider text-amber-400 mb-1.5">AI Summary</p>
                    <p className="text-xs text-foreground-muted leading-relaxed whitespace-pre-line font-medium">{aiSummary}</p>
                  </div>
                  <button onClick={() => setAiSummary(null)} className="text-foreground-muted hover:text-foreground flex-shrink-0 p-0.5 bg-transparent border-none cursor-pointer"><X size={13} /></button>
                </div>
              )}

              {/* Main content grid */}
              <div className="flex-1 overflow-hidden flex min-h-0">

                {/* TOC Sidebar */}
                {!isEditing && showTOC && tocItems.length > 0 && (
                  <div className="w-48 shrink-0 border-r border-border/20 overflow-y-auto p-3.5 bg-background/5 scrollbar-hide flex flex-col gap-1.5">
                    <p className="text-[9px] font-extrabold uppercase tracking-widest text-foreground-muted mb-2 flex items-center gap-1">
                      <Hash size={10} /> Contents
                    </p>
                    {tocItems.map((item, i) => (
                      <button
                        key={i}
                        onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className="text-left text-[11px] text-foreground-muted hover:text-accent transition-colors rounded-lg py-1 px-2 hover:bg-accent-light truncate font-semibold"
                        style={{ paddingLeft: `${(item.level - 1) * 10 + 8}px`, fontSize: item.level === 1 ? '11px' : '10.5px', fontWeight: item.level <= 2 ? 700 : 500 }}
                        title={item.text}
                      >
                        {item.level > 1 && <span className="opacity-30 mr-1">{'—'.repeat(item.level - 1)}</span>}
                        {item.text}
                      </button>
                    ))}
                  </div>
                )}

                <div className={`flex-grow flex flex-col px-6 md:px-8 py-5 min-h-0 ${
                  isEditing ? 'overflow-hidden' : 'overflow-y-auto scrollbar-hide'
                }`}>
                  {/* Document Title input */}
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      className="flex-1 bg-transparent border-none outline-none text-2xl font-bold tracking-tight text-foreground font-sans placeholder-opacity-35 p-0 focus:ring-0 focus:border-none focus:outline-none"
                      placeholder="Title"
                      value={draft.title}
                      onChange={e => handleDraftChange('title', e.target.value)}
                      onFocus={() => setIsEditing(true)}
                    />
                    {isEditing && (
                      <button onClick={handleAutoTitle} disabled={isGeneratingTitle} className="icon-btn hover:bg-accent-light text-accent cursor-pointer p-0 opacity-40 hover:opacity-100 flex items-center justify-center shrink-0 border-none bg-transparent" title="AI: Generate title">
                        <Sparkles size={13} className={isGeneratingTitle ? 'animate-spin text-accent' : ''} />
                      </button>
                    )}
                  </div>

                  {/* Document tags */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-4 pb-3.5 border-b border-border/10">
                    {(draft.tags || []).map(t => (
                      <Badge
                        key={t}
                        className="tag-pill text-[9.5px] cursor-pointer flex items-center gap-0.5 hover:bg-red-500/10 hover:text-red-500 border border-transparent hover:border-red-500/20 px-2.5 py-0.5 font-bold rounded-lg uppercase tracking-wide normal-case"
                        onClick={() => handleDraftChange('tags', draft.tags.filter(x => x !== t))}
                        title="Remove tag"
                      >
                        #{t}
                      </Badge>
                    ))}
                    <input
                      className="bg-transparent border-0 outline-none text-[9.5px] text-foreground-muted w-20 py-0.5 pl-1 focus:ring-0 focus:border-none focus:outline-none"
                      placeholder="+ tag..."
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && tagInput.trim()) {
                          const cleanTag = tagInput.trim()
                          if (!draft.tags.includes(cleanTag)) handleDraftChange('tags', [...draft.tags, cleanTag])
                          setTagInput('')
                        }
                      }}
                    />
                    <button onClick={handleAutoTag} disabled={isGeneratingTags} className="p-1 rounded text-accent hover:bg-accent-light flex items-center cursor-pointer border-none bg-transparent" title="AI: Generate tags">
                      <Sparkles size={10} className={isGeneratingTags ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  {/* Editor view / Markdown Preview */}
                  {isEditing ? (
                    <div className="flex-1 flex flex-col gap-3 min-h-0">
                      {/* Formatting Toolbar */}
                      <div className="flex items-center gap-1 px-3 py-2 bg-[var(--glass)] border border-border/30 rounded-2xl overflow-x-auto scrollbar-hide flex-shrink-0 shadow-sm">
                        {SLASH_COMMANDS.map(cmd => {
                          const Icon = cmd.icon
                          return (
                            <button
                              key={cmd.id}
                              type="button"
                              onMouseDown={e => { e.preventDefault(); applyToolbarCommand(cmd) }}
                              className="p-2 text-foreground-muted hover:text-accent hover:bg-accent-light rounded-xl transition-all cursor-pointer border-none bg-transparent"
                              title={cmd.label}
                            >
                              <Icon size={13} />
                            </button>
                          )
                        })}

                        <div className="w-px h-4 bg-border/20 shrink-0 mx-1" />

                        {/* Image Upload */}
                        <button
                          type="button"
                          onClick={triggerImageUpload}
                          disabled={uploadingImage}
                          className="p-2 text-foreground-muted hover:text-accent hover:bg-accent-light rounded-xl transition-all cursor-pointer disabled:opacity-50 border-none bg-transparent"
                          title="Upload Image"
                        >
                          {uploadingImage ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                        </button>

                        <div className="w-px h-4 bg-border/20 shrink-0 mx-1" />

                        {/* AI Write */}
                        <button
                          type="button"
                          onClick={handleAIWrite}
                          disabled={isAIWriting}
                          className="px-2.5 py-1.5 text-foreground-muted hover:text-amber-400 hover:bg-amber-400/10 rounded-xl transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50 border-none bg-transparent"
                          title="AI: Generate content from title"
                        >
                          {isAIWriting ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                          <span className="text-[9px] font-bold">Write</span>
                        </button>

                        {/* AI Enhance */}
                        <button
                          type="button"
                          onClick={handleAIEnhance}
                          disabled={isAIEnhancing}
                          className="px-2.5 py-1.5 text-foreground-muted hover:text-purple-400 hover:bg-purple-400/10 rounded-xl transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50 border-none bg-transparent"
                          title="AI: Improve writing clarity and structure"
                        >
                          {isAIEnhancing ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
                          <span className="text-[9px] font-bold">Enhance</span>
                        </button>
                      </div>

                      {/* Monaco Editor Container */}
                      <div className="flex-grow border border-border/40 rounded-2xl overflow-hidden shadow-inner bg-background/5 min-h-0">
                        <Editor
                          height="100%"
                          language="markdown"
                          theme={theme === 'light' ? 'light' : 'vs-dark'}
                          value={draft.content}
                          onMount={handleEditorMount}
                          options={{
                            fontFamily: font,
                            fontSize: 14,
                            lineHeight: 24,
                            wordWrap: 'on',
                            minimap: { enabled: false },
                            padding: { top: 16, bottom: 16 },
                            scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
                            renderLineHighlight: 'gutter',
                            scrollBeyondLastLine: false,
                            quickSuggestions: false,
                            suggestOnTriggerCharacters: true,
                            acceptSuggestionOnEnter: 'on',
                            tabCompletion: 'off',
                            wordBasedSuggestions: 'off',
                            tabSize: 2,
                            insertSpaces: true,
                            detectIndentation: false,
                            cursorBlinking: 'smooth',
                            cursorSmoothCaretAnimation: 'on',
                            smoothScrolling: true,
                            bracketPairColorization: { enabled: false },
                            guides: { bracketPairs: false, indentation: false },
                            occurrencesHighlight: 'off',
                            selectionHighlight: false,
                            overviewRulerLanes: 0,
                            hideCursorInOverviewRuler: true,
                            renderLineHighlightOnlyWhenFocus: true,
                          }}
                        />
                      </div>

                      {/* Syntax hints */}
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-[var(--glass)] border border-border/25 rounded-xl text-[9.5px] text-foreground-muted flex-shrink-0 select-none">
                        <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide">
                          {[
                            { sym: '#', label: 'H1' }, { sym: '##', label: 'H2' }, { sym: '-', label: 'list' },
                            { sym: '**text**', label: 'bold' }, { sym: '`code`', label: 'code' }, { sym: '> text', label: 'quote' },
                          ].map(h => (
                            <span key={h.sym} className="flex items-center gap-1 shrink-0">
                              <code className="font-mono bg-background/50 border border-border/30 px-1 py-0.2 rounded text-[8.5px] text-foreground/70 font-semibold">{h.sym}</code>
                              <span className="opacity-50">{h.label}</span>
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-1 shrink-0 opacity-60">
                          <span>Type / for commands</span>
                        </div>
                      </div>

                      {/* Slash commands list */}
                      {slashMenu.active && filteredCmds.length > 0 && (
                        <div
                          className="slash-menu"
                          style={{
                            position: 'fixed',
                            top: Math.min(slashMenu.top, window.innerHeight - 320),
                            left: Math.min(slashMenu.left, window.innerWidth - 240),
                            zIndex: 9999, width: 232,
                            background: 'var(--surface)', border: '1px solid var(--glass-border)',
                            borderRadius: 14, boxShadow: 'var(--glass-shadow-lg)', overflow: 'hidden',
                          }}
                          onMouseDown={e => e.preventDefault()}
                        >
                          <div className="px-3 py-1.5 border-b border-border/10 bg-background/10">
                            <span className="text-[9px] font-black tracking-widest uppercase text-foreground-muted">
                              /commands {slashMenu.filter && `· "${slashMenu.filter}"`}
                            </span>
                          </div>
                          <div className="max-h-[240px] overflow-y-auto pr-0.5">
                            {filteredCmds.map((cmd, i) => {
                              const Icon = cmd.icon
                              const isActive = i === slashMenu.index
                              return (
                                <button
                                  key={cmd.id}
                                  onMouseDown={() => applySlashCommand(cmd)}
                                  className="flex items-center gap-2.5 w-full border-none py-2 px-3 transition-colors cursor-pointer text-left"
                                  style={{ 
                                    background: isActive ? 'var(--accent-light)' : 'transparent',
                                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)'
                                  }}
                                  onMouseEnter={() => updateSlash({ index: i })}
                                >
                                  <span className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 border transition-all"
                                    style={{
                                      background: isActive ? 'var(--accent)' : 'var(--glass)',
                                      color: isActive ? '#fff' : 'var(--text-muted)',
                                      borderColor: isActive ? 'transparent' : 'var(--border)'
                                    }}
                                  >
                                    <Icon size={12} />
                                  </span>
                                  <span className="text-xs font-bold">{cmd.label}</span>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Preview Mode */
                    <div
                      onClick={() => setIsEditing(true)}
                      title="Click to edit"
                      className="notes-md-preview flex-grow cursor-text min-h-[380px] p-5 rounded-2xl border border-border/20 bg-background/5 hover:border-border/30 transition-all"
                    >
                      {draft.content ? (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children }) => {
                              const text = String(children)
                              return <h1 id={`note-hd-${slugify(text)}`}>{children}</h1>
                            },
                            h2: ({ children }) => {
                              const text = String(children)
                              return <h2 id={`note-hd-${slugify(text)}`}>{children}</h2>
                            },
                            h3: ({ children }) => {
                              const text = String(children)
                              return <h3 id={`note-hd-${slugify(text)}`}>{children}</h3>
                            },
                            h4: ({ children }) => {
                              const text = String(children)
                              return <h4 id={`note-hd-${slugify(text)}`}>{children}</h4>
                            },
                            a({ href, children, ...props }) {
                              return <a href={href} className="text-accent hover:underline inline-flex items-center gap-0.5 font-bold" target="_blank" rel="noopener noreferrer" {...props}>{children} <ExternalLink size={10} /></a>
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
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-3 py-16 px-4 text-center text-foreground-muted opacity-75 h-full">
                          <Edit3 size={32} className="opacity-40" />
                          <p className="text-sm font-bold text-foreground-secondary">Nothing written yet</p>
                          <p className="text-[10px] max-w-xs leading-normal">Click here to start typing your thoughts, or trigger AI to write for you.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            {!isEditing && (
              <div className="px-5 py-2.5 flex items-center gap-1.5 select-none text-[10px] text-foreground-muted opacity-60 border-t flex-shrink-0" style={{ borderColor: 'var(--border)' }}>
                <Calendar size={10} />
                <span className="font-semibold">Updated {new Date(selected.updated_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
              </div>
            )}
          </div>
        ) : (
          <EmptyState 
            icon={FileText}
            iconColor="var(--hue-notes)"
            title="No Note Selected"
            description="Select an existing note from the list, or create one instantly."
            actionLabel="New Note"
            onAction={createNote}
          />
        )}
      </div>

    </div>
  )
}
