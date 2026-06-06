import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Plus, Trash2, Tag, Folder, FolderOpen, Search, X, FileText, Clock, Edit3, Calendar, Sparkles, ChevronLeft
} from 'lucide-react'

// Relative time formatting helper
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

export default function NotesPage() {
  const toast = useToast()
  const [notes, setNotes] = useState([])
  const [selected, setSelected] = useState(null)

  // Apple Notes draft & autosave states
  const [draft, setDraft] = useState({ title: '', content: '', folder: 'General', tags: [] })
  const [syncStatus, setSyncStatus] = useState('saved') // 'saved', 'saving', 'error'
  const [isEditing, setIsEditing] = useState(false)
  const [search, setSearch] = useState('')
  const [filterFolder, setFilterFolder] = useState('All')
  const [filterTag, setFilterTag] = useState('')
  // Mobile: 'list' shows the notes list, 'detail' shows the editor
  const [mobileView, setMobileView] = useState('list')

  // Folder creation
  const [isCreatingFolder, setIsCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')

  // Tag creation input
  const [tagInput, setTagInput] = useState('')

  // AI loading states
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false)
  const [isGeneratingTags, setIsGeneratingTags] = useState(false)

  // Load all notes on mount (excluding HLD/LLD/System Design notes)
  useEffect(() => {
    api.getNotes().then(allNotes => {
      const filtered = allNotes.filter(n => {
        const folder = (n.folder || '').toUpperCase()
        if (['HLD', 'LLD', 'SYSTEM DESIGN'].includes(folder)) return false
        if (n.tags && n.tags.some(t => ['hld', 'lld', 'system design'].includes(t.toLowerCase()))) return false
        return true
      })
      setNotes(filtered)
      if (filtered.length > 0) {
        setSelected(filtered[0])
      }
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

  // Sync draft and editor state when selected note changes
  useEffect(() => {
    if (selected) {
      setDraft({
        title: selected.title || '',
        content: selected.content || '',
        folder: selected.folder || 'General',
        tags: selected.tags || []
      })
      setIsEditing(false)
    } else {
      setDraft({ title: '', content: '', folder: 'General', tags: [] })
      setIsEditing(false)
    }
  }, [selected?.id])

  // Debounced background autosave
  useEffect(() => {
    if (!selected) return

    // Check if the current draft actually has differences from the selected note
    const hasChanges =
      draft.title !== selected.title ||
      draft.content !== selected.content ||
      draft.folder !== selected.folder ||
      JSON.stringify(draft.tags) !== JSON.stringify(selected.tags)

    if (!hasChanges) return

    setSyncStatus('saving')
    const timer = setTimeout(async () => {
      try {
        const updated = await api.updateNote(selected.id, draft)
        // Update local list
        setNotes(prev => prev.map(n => n.id === updated.id ? updated : n))
        // Match selected reference to updated note (stops loop)
        setSelected(updated)
        setSyncStatus('saved')
      } catch (err) {
        setSyncStatus('error')
      }
    }, 800) // 800ms debounce

    return () => clearTimeout(timer)
  }, [draft, selected])

  const folders = ['All', ...new Set(notes.map(n => n.folder))]
  const allTags = [...new Set(notes.flatMap(n => n.tags))]

  const filtered = notes.filter(n => {
    const matchSearch = !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase())
    const matchFolder = filterFolder === 'All' || n.folder === filterFolder
    const matchTag = !filterTag || n.tags.includes(filterTag)
    return matchSearch && matchFolder && matchTag
  })

  // Blocked folder/tag names that belong to System Design only
  const SYSTEM_DESIGN_FOLDERS = ['hld', 'lld', 'system design']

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
  }

  // AI chat API call helper
  const callAi = async (prompt, systemPrompt = '') => {
    const token = localStorage.getItem('dashboard_token')
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        messages: [{ role: 'user', content: prompt }],
        system: systemPrompt,
        max_tokens: 4096
      })
    })
    if (!res.ok) {
      throw new Error('AI request failed')
    }
    const data = await res.json()
    return data.content
  }

  // AI Title Generator
  const handleAutoTitle = async () => {
    if (!draft.content?.trim()) {
      toast.error('Please write some content first to generate a title.')
      return
    }
    setIsGeneratingTitle(true)
    try {
      const suggested = await callAi(
        draft.content,
        "You are a note organizing assistant. Generate a concise, clear title (maximum 5 words) for the following note content. Output ONLY the title itself, with no quotes, no labels, and no extra text."
      )
      const cleaned = suggested.trim().replace(/^["']|["']$/g, '')
      handleDraftChange('title', cleaned)
      toast.success('Title generated by AI')
    } catch {
      toast.error('AI failed to generate title')
    } finally {
      setIsGeneratingTitle(false)
    }
  }

  // AI Tag Generator
  const handleAutoTag = async () => {
    if (!draft.content?.trim()) {
      toast.error('Please write some content first to generate tags.')
      return
    }
    setIsGeneratingTags(true)
    try {
      const suggested = await callAi(
        draft.content,
        "You are a tagging assistant. Output only a JSON array of 1 to 5 relevant lowercase tags (simple strings, no hashtags) for the following note content. Output nothing else but the raw JSON array (e.g., [\"react\", \"hooks\", \"state\"])."
      )

      let parsedTags = []

      // 1. Try to extract and parse JSON array
      const jsonMatch = suggested.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0])
          if (Array.isArray(parsed)) {
            parsedTags = parsed.map(t => String(t).trim().toLowerCase()).filter(Boolean)
          }
        } catch (e) {
          // Fall through to other parsing methods
        }
      }

      // 2. Fallback to comma-separated parsing if no array found
      if (parsedTags.length === 0 && suggested.includes(',')) {
        parsedTags = suggested
          .split(',')
          .map(t => t.replace(/["'#\-*]/g, '').trim().toLowerCase())
          .filter(t => t && !t.includes('here are') && !t.includes('suggested') && t.length < 20)
      }

      // 3. Fallback to line/bullet parsing if above fails
      if (parsedTags.length === 0) {
        parsedTags = suggested
          .split(/\r?\n/)
          .map(line => line.replace(/^[#\-\*\d\.\s]+/, '').replace(/["']/g, '').trim().toLowerCase())
          .filter(t => t.length > 0 && t.length < 20 && !t.endsWith(':') && !t.includes('here are') && !t.includes('note'))
      }

      if (parsedTags.length > 0) {
        // Strip out any system-design tags the AI might suggest
        const safeTags = parsedTags.filter(t => !SYSTEM_DESIGN_FOLDERS.includes(t.toLowerCase().trim()))
        const merged = [...new Set([...draft.tags, ...safeTags.map(t => t.toLowerCase().trim())])]
        setDraft(prev => ({ ...prev, tags: merged }))
        toast.success('Tags suggested by AI')
      } else {
        throw new Error('Could not parse any tags from the AI response')
      }
    } catch {
      toast.error('AI failed to generate tags')
    } finally {
      setIsGeneratingTags(false)
    }
  }

  // Create a note instantly in the active folder
  const createNote = async () => {
    try {
      const activeFolder = filterFolder === 'All' ? 'General' : filterFolder
      const n = await api.createNote({
        title: 'New Note',
        content: '',
        folder: activeFolder,
        tags: []
      })
      setNotes(prev => [n, ...prev])
      setSelected(n)
      setIsEditing(true)

      // Auto-focus Title Input
      setTimeout(() => {
        const titleInput = document.querySelector('input[placeholder="Title"]')
        if (titleInput) {
          titleInput.focus()
          titleInput.select()
        }
      }, 80)
    } catch {
      toast.error('Failed to create note')
    }
  }

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return
    const folderName = newFolderName.trim()
    if (SYSTEM_DESIGN_FOLDERS.includes(folderName.toLowerCase())) {
      toast.error(`"${folderName}" is reserved for System Design. Use the System Design page instead.`)
      setNewFolderName('')
      return
    }
    try {
      const n = await api.createNote({
        title: 'New Note',
        content: '',
        folder: folderName,
        tags: []
      })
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
      if (selected?.id === id) {
        setSelected(remaining.length > 0 ? remaining[0] : null)
      }
      toast.success(`"${title}" deleted`)
    } catch {
      toast.error('Failed to delete note')
    }
  }

  const handleDeleteFolder = async (folderName) => {
    const noteCount = notes.filter(n => n.folder === folderName).length
    const msg = `Are you sure you want to delete the folder "${folderName}" and all ${noteCount} note${noteCount === 1 ? '' : 's'} inside it?`
    if (!window.confirm(msg)) return

    try {
      const notesToDelete = notes.filter(n => n.folder === folderName)
      await Promise.all(notesToDelete.map(n => api.deleteNote(n.id)))

      const remainingNotes = notes.filter(n => n.folder !== folderName)
      setNotes(remainingNotes)

      if (filterFolder === folderName) {
        setFilterFolder('All')
      }

      if (selected?.folder === folderName) {
        setSelected(remainingNotes.length > 0 ? remainingNotes[0] : null)
      }

      toast.success(`Folder "${folderName}" deleted`)
    } catch {
      toast.error('Failed to delete folder')
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape' || (e.metaKey && e.key === 'Enter')) {
      setIsEditing(false)
    }
  }

  // Focus textarea when clicking to edit
  useEffect(() => {
    if (isEditing) {
      const textarea = document.getElementById('note-editor-textarea')
      if (textarea) {
        textarea.focus()
        const len = textarea.value.length
        textarea.setSelectionRange(len, len)
      }
    }
  }, [isEditing])

  return (
    <div className="fade-in flex gap-0 lg:gap-4 w-full relative" style={{ height: 'calc(100dvh - 120px)' }}>

      {/* COLUMN 1: Folders Sidebar — hidden on mobile when a note is open */}
      <div
        className={`shrink-0 flex flex-col justify-between py-1.5 pr-2 overflow-y-auto scrollbar-hide h-full
          ${mobileView === 'detail' ? 'hidden lg:flex' : 'hidden lg:flex'}
          w-48`}
        style={{ borderRight: '1px solid var(--glass-border-subtle)' }}
      >
        <div className="flex-1 space-y-4">
          <div className="space-y-0.5">
            <p className="text-[10px] font-bold tracking-wider uppercase px-2 mb-2 select-none" style={{ color: 'var(--text-muted-2)' }}>Folders</p>
            {folders.map(f => {
              const isActive = filterFolder === f
              const Icon = isActive ? FolderOpen : Folder
              return (
                <div
                  key={f}
                  className="w-full flex items-center justify-between rounded-lg group/folder"
                  style={{
                    background: isActive ? 'var(--accent-glow)' : 'transparent',
                  }}
                >
                  <button
                    onClick={() => { setFilterFolder(f); setFilterTag(''); }}
                    className="flex-1 flex items-center gap-2 px-2.5 py-1.5 text-xs text-left transition-all duration-150 font-medium"
                    style={{
                      color: isActive ? 'var(--text)' : 'var(--text-secondary)',
                      border: '0',
                      background: 'none',
                      cursor: 'pointer'
                    }}
                    title={f}
                  >
                    {f === 'All' ? <FileText size={13} style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }} /> :
                      <Icon size={13} style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }} />}
                    <span className="flex-1 truncate text-left">{f}</span>
                  </button>

                  {f !== 'All' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteFolder(f); }}
                      className="opacity-0 group-hover/folder:opacity-100 focus:opacity-100 transition-opacity p-1 text-muted hover:text-red-500 bg-transparent border-0 cursor-pointer mr-1.5 flex-shrink-0"
                      title={`Delete Folder "${f}"`}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}

                  <span className="text-[10px] font-mono opacity-50 pr-2 select-none group-hover/folder:hidden flex-shrink-0">
                    {f === 'All' ? notes.length : notes.filter(n => n.folder === f).length}
                  </span>
                </div>
              )
            })}
          </div>

          {/* Tags sidebar list */}
          {allTags.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold tracking-wider uppercase px-2 select-none" style={{ color: 'var(--text-muted-2)' }}>Tags</p>
              <div className="flex flex-wrap gap-1 px-2">
                {allTags.map(t => {
                  const isActive = filterTag === t
                  return (
                    <button
                      key={t}
                      onClick={() => setFilterTag(isActive ? '' : t)}
                      className="tag-pill text-[9px] cursor-pointer flex items-center gap-0.5 transition-all hover:-translate-y-0.5"
                      style={{
                        background: isActive ? 'var(--accent)' : 'var(--glass)',
                        color: isActive ? '#fff' : 'var(--text-secondary)',
                        border: `1px solid ${isActive ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                      }}
                    >
                      <Tag size={8} />
                      <span className="truncate max-w-[80px]">{t}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Create Folder button */}
        <div className="pt-2 border-t flex-shrink-0" style={{ borderColor: 'var(--glass-border-subtle)' }}>
          {isCreatingFolder ? (
            <div className="flex gap-1 items-center px-1">
              <input
                className="input text-[11px] py-1 px-1.5 flex-1"
                placeholder="Folder..."
                value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleCreateFolder()
                  if (e.key === 'Escape') setIsCreatingFolder(false)
                }}
                autoFocus
              />
              <button
                className="icon-btn w-6 h-6 hover:bg-accent-light"
                onClick={handleCreateFolder}
                style={{ border: 0 }}
              >
                <Plus size={11} />
              </button>
              <button
                className="icon-btn w-6 h-6 hover:bg-red-500/10 text-red-500"
                onClick={() => setIsCreatingFolder(false)}
                style={{ border: 0 }}
              >
                <X size={11} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsCreatingFolder(true)}
              className="w-full flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] text-left text-accent hover:bg-accent-light transition-colors border-0 cursor-pointer font-bold uppercase tracking-wider"
            >
              <Plus size={11} />
              <span>New Folder</span>
            </button>
          )}
        </div>
      </div>

      {/* COLUMN 2: Notes List — shown on mobile only when mobileView==='list', always on desktop */}
      <div
        className={`flex flex-col h-full
          ${mobileView === 'detail' ? 'hidden lg:flex' : 'flex'}
          w-full lg:w-60 lg:shrink-0`}
        style={{ borderRight: '1px solid var(--glass-border-subtle)' }}
      >
        {/* Search & Compose header */}
        <div className="flex items-center gap-2 p-2 pb-3 border-b flex-shrink-0" style={{ borderColor: 'var(--glass-border-subtle)' }}>
          <div className="relative flex-1">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              className="input pl-7 text-[11px] py-1.5 w-full rounded-lg"
              placeholder="Search..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button
            className="icon-btn hover:bg-accent-light text-accent"
            onClick={createNote}
            title="New Note"
            style={{ border: 0 }}
          >
            <Edit3 size={15} />
          </button>
        </div>

        {/* Note Rows Feed */}
        <div className="flex-1 overflow-y-auto divide-y divide-glass-border-subtle scrollbar-hide pr-1">
          {filtered.map(n => {
            const isSelected = selected?.id === n.id
            const noteDate = formatRelativeTime(n.updated_at)
            const cleanSnippet = (n.content || '').replace(/[#*`>_\-]/g, '').trim().slice(0, 50)

            return (
              <div
                key={n.id}
                onClick={() => { setSelected(n); setMobileView('detail') }}
                className="p-3.5 cursor-pointer relative group flex flex-col gap-1 transition-colors duration-150"
                style={{
                  background: isSelected ? 'var(--accent-glow)' : 'transparent',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[12px] font-semibold truncate flex-1"
                    style={{ color: isSelected ? 'var(--text)' : 'var(--text-secondary)' }}
                  >
                    {n.title || 'New Note'}
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); deleteNote(n.id, n.title) }}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-150 text-muted hover:text-red-500 bg-transparent border-0 cursor-pointer p-0"
                    title="Delete Note"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] overflow-hidden whitespace-nowrap text-ellipsis">
                  <span className="text-foreground-muted font-medium flex-shrink-0">{noteDate}</span>
                  <span className="text-muted opacity-80 truncate flex-1">{cleanSnippet || 'No additional text'}</span>
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              No notes
            </div>
          )}
        </div>
      </div>

      {/* COLUMN 3: Editor — shown on mobile only when mobileView==='detail', always on desktop */}
      <div className={`flex-1 flex flex-col h-full bg-[var(--surface)] overflow-hidden rounded-r-2xl
        ${mobileView === 'list' ? 'hidden lg:flex' : 'flex'}`}>
        {selected ? (
          <div className="h-full flex flex-col overflow-hidden">

            {/* Editor Workspace Header */}
            <div className="flex items-center justify-between px-3 md:px-6 py-2.5 flex-shrink-0" style={{ borderBottom: '1px solid var(--glass-border-subtle)' }}>

              {/* Mobile back button */}
              <button
                onClick={() => setMobileView('list')}
                className="lg:hidden flex items-center gap-1 text-xs text-foreground-muted hover:text-foreground mr-2 -ml-1 p-1"
              >
                <ChevronLeft size={16} />
              </button>

              {/* Folder Suggestion Input */}
              <div className="flex items-center gap-1 text-[11px] text-muted-2">
                <Folder size={11} className="text-accent" />
                <input
                  list="folder-list-datalist"
                  value={draft.folder}
                  onChange={e => handleDraftChange('folder', e.target.value)}
                  className="bg-transparent border-none outline-none font-medium text-foreground-muted w-24 focus:text-foreground text-[11px]"
                  placeholder="Folder"
                />
                <datalist id="folder-list-datalist">
                  {folders.filter(f => f !== 'All').map(f => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </div>

              {/* Sync Status Badge */}
              <div className="text-[10px] text-muted-2 font-mono select-none">
                {syncStatus === 'saving' && <span className="animate-pulse text-accent">Saving...</span>}
                {syncStatus === 'saved' && <span className="opacity-50">Saved</span>}
                {syncStatus === 'error' && <span className="text-red-500">Sync Error</span>}
              </div>

              {/* View/Edit Mode Buttons */}
              <div className="flex items-center">
                {isEditing ? (
                  <button
                    onClick={() => setIsEditing(false)}
                    className="text-[11px] font-bold text-accent hover:text-accent-hover bg-transparent border-0 cursor-pointer"
                  >
                    Done
                  </button>
                ) : (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-[11px] font-semibold text-muted hover:text-accent bg-transparent border-0 cursor-pointer"
                  >
                    Edit Note
                  </button>
                )}
              </div>
            </div>

            {/* Note Canvas Sheet */}
            <div className="flex-1 overflow-y-auto px-4 md:px-10 py-6 md:py-8 flex flex-col gap-3 scrollbar-hide">
              {/* Note Title */}
              <div className="flex items-center gap-2 group/title w-full">
                <input
                  type="text"
                  className="flex-1 bg-transparent border-none outline-none text-2xl font-bold tracking-tight text-foreground font-sans placeholder-opacity-30 p-0 focus:ring-0"
                  placeholder="Title"
                  value={draft.title}
                  onChange={e => handleDraftChange('title', e.target.value)}
                  onFocus={() => setIsEditing(true)}
                />
                {isEditing && (
                  <button
                    onClick={handleAutoTitle}
                    disabled={isGeneratingTitle}
                    className="icon-btn w-6 h-6 hover:bg-accent-light text-accent transition-all cursor-pointer p-0 opacity-40 hover:opacity-100"
                    title="Generate Title with AI"
                    style={{ border: 0, background: 'none' }}
                  >
                    <Sparkles size={12} className={isGeneratingTitle ? "animate-spin text-accent" : ""} />
                  </button>
                )}
              </div>

              {/* Tags inline selector */}
              <div className="flex flex-wrap items-center gap-1.5 py-1">
                {draft.tags?.map(t => (
                  <span
                    key={t}
                    className="tag-pill text-[9.5px] bg-accent-light text-accent flex items-center gap-0.5 border-0 hover:bg-red-500/10 hover:text-red-500 cursor-pointer"
                    onClick={() => handleDraftChange('tags', draft.tags.filter(x => x !== t))}
                    title="Remove tag"
                  >
                    #{t}
                  </span>
                ))}
                <input
                  className="bg-transparent border-0 outline-none text-[9.5px] text-muted-2 w-20 py-0.5 pl-1 focus:ring-0"
                  placeholder="+ tag..."
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && tagInput.trim()) {
                      const cleanTag = tagInput.trim()
                      if (!draft.tags.includes(cleanTag)) {
                        handleDraftChange('tags', [...draft.tags, cleanTag])
                      }
                      setTagInput('')
                    }
                  }}
                />
                <button
                  onClick={handleAutoTag}
                  disabled={isGeneratingTags}
                  className="p-1 rounded text-accent hover:bg-accent-light flex items-center justify-center cursor-pointer"
                  title="Generate tags with AI"
                  style={{ border: 0, background: 'none' }}
                >
                  <Sparkles size={10} className={isGeneratingTags ? "animate-spin" : ""} />
                </button>
              </div>

              {/* Editor Textarea / Preview toggle */}
              {isEditing ? (
                <textarea
                  id="note-editor-textarea"
                  className="w-full flex-1 bg-transparent border-0 resize-none outline-none font-sans text-sm leading-relaxed text-foreground p-0 focus:ring-0 focus:outline-none"
                  placeholder="Start typing..."
                  value={draft.content}
                  onChange={e => handleDraftChange('content', e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              ) : (
                <div
                  onClick={() => setIsEditing(true)}
                  className="w-full flex-1 md-preview cursor-text min-h-[500px]"
                >
                  {draft.content ? (
                    <ReactMarkdown>{draft.content}</ReactMarkdown>
                  ) : (
                    <p className="text-muted italic text-[11px] select-none opacity-40">Start typing here...</p>
                  )}
                </div>
              )}
            </div>

            {/* Note Canvas Footer */}
            {!isEditing && (
              <div
                className="px-6 py-2 flex items-center gap-1 select-none text-[10px] text-muted-2 flex-shrink-0"
                style={{ borderTop: '1px solid var(--glass-border-subtle)' }}
              >
                <Calendar size={9} />
                <span>Updated {new Date(selected.updated_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
              </div>
            )}

          </div>
        ) : (
          /* Empty Workspace */
          <div className="h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-transparent select-none">
            <div className="w-12 h-12 rounded-full bg-accent-light flex items-center justify-center text-accent">
              <Clock size={20} />
            </div>
            <div className="max-w-xs">
              <h3 className="font-bold text-xs text-foreground tracking-tight">No Note Selected</h3>
              <p className="text-[10px] text-muted-2 mt-1 leading-relaxed">
                Select a note from the list, or create one instantly to start writing.
              </p>
            </div>
            <button
              className="btn btn-secondary py-1.5 px-3 text-[10px] flex items-center gap-1 rounded-lg mt-1"
              onClick={createNote}
            >
              <Plus size={11} /> Create Note
            </button>
          </div>
        )}
      </div>

      {/* Custom markdown and paper-like text styling */}
      <style>{`
        .md-preview { 
          color: var(--text-secondary); 
          font-size: 0.84rem; 
          line-height: 1.8; 
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .md-preview h1, .md-preview h2, .md-preview h3, .md-preview h4 { 
          font-weight: 700; 
          letter-spacing: -0.02em; 
          margin: 1.4em 0 0.5em; 
          color: var(--text); 
        }
        .md-preview h1 { font-size: 1.3rem; border-bottom: 1px solid var(--glass-border-subtle); padding-bottom: 4px; } 
        .md-preview h2 { font-size: 1.12rem; } 
        .md-preview h3 { font-size: 0.98rem; }
        .md-preview p { margin: 0.6em 0; }
        .md-preview ul, .md-preview ol { padding-left: 1.4em; margin: 0.5em 0; }
        .md-preview li { margin: 0.2em 0; }
        .md-preview code { 
          background: var(--accent-light); 
          color: var(--accent); 
          padding: 2px 5px; 
          border-radius: 4px; 
          font-family: 'JetBrains Mono', monospace; 
          font-size: 0.85em; 
        }
        .md-preview pre { 
          background: var(--glass); 
          border: 1px solid var(--glass-border-subtle); 
          border-radius: 8px; 
          padding: 12px; 
          overflow-x: auto; 
          margin: 1em 0; 
        }
        .md-preview pre code { background: none; color: var(--text); padding: 0; font-size: 0.8em; }
        .md-preview blockquote { 
          border-left: 3px solid var(--accent); 
          padding-left: 10px; 
          margin: 0.8em 0; 
          color: var(--text-muted); 
          font-style: italic; 
        }
        .md-preview hr { border: none; border-top: 1px solid var(--glass-border-subtle); margin: 1.5em 0; }
        .md-preview a { color: var(--accent); text-decoration: none; font-weight: 500; } 
        .md-preview a:hover { text-decoration: underline; }
        .md-preview strong { font-weight: 600; color: var(--text); }
        .md-preview table { border-collapse: collapse; width: 100%; margin: 1em 0; }
        .md-preview th, .md-preview td { border: 1px solid var(--glass-border-subtle); padding: 6px 10px; text-align: left; }
        .md-preview th { background: var(--glass); font-weight: 600; }
        /* Reset focus rings for inputs */
        input:focus, textarea:focus {
          box-shadow: none !important;
          border-color: transparent !important;
        }
      `}</style>
    </div>
  )
}
