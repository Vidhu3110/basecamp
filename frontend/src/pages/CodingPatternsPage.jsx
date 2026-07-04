import { useEffect, useState } from 'react'
import {
  Plus, Trash2, Search, X, Code2, Lightbulb, Layers,
  Folder, FolderPlus, Pencil,
} from 'lucide-react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { PageTransition } from '../components/shared'
import { PremiumPanel, PremiumButton, DifficultyBadge } from '../components/premium/PremiumUI'
import PatternEditorModal from '../components/PatternEditorModal'

const CONCEPT_TAG = 'concept'

const EMPTY_PATTERN = {
  name: '', folder_id: null, description: '', code: '', examples: '', difficulty: 'Medium', language: 'python',
}

export default function CodingPatternsPage() {
  const toast = useToast()
  const [tab, setTab] = useState('patterns')
  const [patterns, setPatterns] = useState([])
  const [folders, setFolders] = useState([])
  const [concepts, setConcepts] = useState([])
  const [editorPattern, setEditorPattern] = useState(null)
  const [search, setSearch] = useState('')
  const [filterFolder, setFilterFolder] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_PATTERN)
  const [conceptName, setConceptName] = useState('')
  const [conceptDesc, setConceptDesc] = useState('')
  const [addingConcept, setAddingConcept] = useState(false)
  const [dragPatternId, setDragPatternId] = useState(null)

  const loadPatterns = () => {
    api.getCodingPatterns().then(setPatterns).catch(() => toast.error('Failed to load patterns'))
  }

  const loadFolders = () => {
    api.getPatternFolders().then(setFolders).catch(() => {})
  }

  const loadConcepts = () => {
    api.getFlashcards().then(all => {
      setConcepts(all.filter(c => (c.tags || '').split(',').map(t => t.trim()).includes(CONCEPT_TAG)))
    }).catch(() => {})
  }

  useEffect(() => {
    loadPatterns()
    loadFolders()
    loadConcepts()
  }, [])

  const filteredPatterns = patterns.filter(p => {
    const q = search.toLowerCase()
    const matchSearch = !q || p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
    const matchFolder = filterFolder === 'all' || p.folder_id === filterFolder
    return matchSearch && matchFolder
  })

  const filteredConcepts = concepts.filter(c => {
    const q = search.toLowerCase()
    return !q || c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q)
  })

  const activeFolderId = filterFolder === 'all' ? null : filterFolder

  const handleCreateFolder = async () => {
    const name = window.prompt('Folder name:')
    if (!name?.trim()) return
    try {
      const created = await api.createPatternFolder({ name: name.trim() })
      loadFolders()
      setFilterFolder(created.id)
      toast.success(`Folder "${created.name}" created`)
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to create folder')
    }
  }

  const handleRenameFolder = async (folder) => {
    const newName = window.prompt('Rename folder:', folder.name)
    if (!newName?.trim() || newName.trim() === folder.name) return
    try {
      const updated = await api.updatePatternFolder(folder.id, { name: newName.trim() })
      loadFolders()
      loadPatterns()
      toast.success(`Renamed to "${updated.name}"`)
    } catch (err) {
      toast.error(typeof err === 'string' ? err : 'Failed to rename folder')
    }
  }

  const handleDeleteFolder = async (folder) => {
    if (folder.name === 'General') {
      toast.warning('Cannot delete the General folder')
      return
    }
    const count = patterns.filter(p => p.folder_id === folder.id).length
    if (!window.confirm(`Delete "${folder.name}"? ${count} pattern${count === 1 ? '' : 's'} will move to General.`)) return
    try {
      await api.deletePatternFolder(folder.id)
      if (filterFolder === folder.id) setFilterFolder('all')
      loadFolders()
      loadPatterns()
      toast.success('Folder deleted')
    } catch {
      toast.error('Failed to delete folder')
    }
  }

  const movePatternToFolder = async (patternId, folderId) => {
    const pattern = patterns.find(p => p.id === patternId)
    if (!pattern || pattern.folder_id === folderId) return
    try {
      const updated = await api.updateCodingPattern(patternId, { folder_id: folderId })
      setPatterns(prev => prev.map(p => p.id === patternId ? updated : p))
      if (editorPattern?.id === patternId) setEditorPattern(updated)
      const folderName = folders.find(f => f.id === folderId)?.name || 'folder'
      toast.success(`Moved to "${folderName}"`)
    } catch {
      toast.error('Failed to move pattern')
    }
  }

  const handlePatternDragStart = (e, id) => {
    setDragPatternId(id)
    e.dataTransfer.setData('text/plain', String(id))
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleFolderDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleFolderDrop = (e, folderId) => {
    e.preventDefault()
    const id = dragPatternId || Number(e.dataTransfer.getData('text/plain'))
    if (id) movePatternToFolder(id, folderId)
    setDragPatternId(null)
  }

  const handleCreatePattern = async () => {
    if (!form.name.trim()) { toast.warning('Pattern name is required'); return }
    try {
      const payload = { ...form, folder_id: form.folder_id || activeFolderId || undefined }
      const created = await api.createCodingPattern(payload)
      setShowForm(false)
      setForm(EMPTY_PATTERN)
      loadPatterns()
      loadFolders()
      setEditorPattern(created)
      toast.success('Pattern created')
    } catch {
      toast.error('Failed to save')
    }
  }

  const handleAddConcept = async () => {
    if (!conceptName.trim() || !conceptDesc.trim()) {
      toast.warning('Function name and description are required')
      return
    }
    setAddingConcept(true)
    try {
      await api.addFlashcard({
        front: conceptName.trim(),
        back: conceptDesc.trim(),
        tags: CONCEPT_TAG,
      })
      setConceptName('')
      setConceptDesc('')
      loadConcepts()
      toast.success('Saved to flashcards — study it in the Flashcards page')
    } catch {
      toast.error('Failed to save concept')
    } finally {
      setAddingConcept(false)
    }
  }

  const handleDeleteConcept = async (id) => {
    try {
      await api.deleteFlashcard(id)
      loadConcepts()
      toast.success('Concept removed')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const handleSaved = (updated) => {
    setPatterns(prev => prev.map(p => p.id === updated.id ? updated : p))
    setEditorPattern(prev => prev?.id === updated.id ? updated : prev)
    loadFolders()
  }

  const handleDeleted = (id) => {
    setPatterns(prev => prev.filter(p => p.id !== id))
    setEditorPattern(null)
    loadFolders()
  }

  const folderList = [
    { id: 'all', name: 'All', count: patterns.length },
    ...folders.map(f => ({
      ...f,
      count: patterns.filter(p => p.folder_id === f.id).length,
    })),
  ]

  return (
    <PageTransition pageKey="patterns">
      <div className="flex flex-col gap-5 h-[calc(100vh-80px)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
              <Code2 size={20} />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight">Coding Patterns</h1>
              <p className="text-xs text-foreground-muted">
                {tab === 'patterns'
                  ? `${patterns.length} templates · ${folders.length} folders`
                  : `${concepts.length} concepts in flashcards`}
              </p>
            </div>
          </div>
          {tab === 'patterns' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCreateFolder}
                className="cp-folder-add-btn"
              >
                <FolderPlus size={14} /> New folder
              </button>
              <PremiumButton onClick={() => {
                setForm({ ...EMPTY_PATTERN, folder_id: activeFolderId })
                setShowForm(true)
              }}>
                <Plus size={14} /> Add Pattern
              </PremiumButton>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--glass)] border border-[var(--border)] w-fit shrink-0">
          <button
            type="button"
            onClick={() => { setTab('patterns'); setSearch('') }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === 'patterns' ? 'bg-[var(--surface)] text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'
            }`}
          >
            <Code2 size={15} /> Patterns
          </button>
          <button
            type="button"
            onClick={() => { setTab('concepts'); setSearch('') }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === 'concepts' ? 'bg-[var(--surface)] text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'
            }`}
          >
            <Lightbulb size={15} /> New Concepts
          </button>
        </div>

        <div className="relative flex-1 min-h-0 flex flex-col gap-4">
          {tab === 'patterns' && (
            <>
              {/* Folder bar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide shrink-0">
                {folderList.map(f => {
                  const isAll = f.id === 'all'
                  const isActive = filterFolder === f.id
                  return (
                    <div
                      key={f.id}
                      onDragOver={!isAll ? handleFolderDragOver : undefined}
                      onDrop={!isAll ? (e) => handleFolderDrop(e, f.id) : undefined}
                      className={`cp-folder-pill group ${isActive ? 'active' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => setFilterFolder(f.id)}
                        className="cp-folder-pill-btn"
                      >
                        {isAll ? <Code2 size={14} /> : <Folder size={14} />}
                        <span>{f.name}</span>
                        <span className="cp-folder-count">{f.count}</span>
                      </button>
                      {!isAll && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleRenameFolder(f) }}
                            className="cp-folder-edit"
                            title="Rename folder"
                          >
                            <Pencil size={13} />
                          </button>
                          {f.name !== 'General' && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleDeleteFolder(f) }}
                              className="cp-folder-delete"
                              title="Delete folder"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="relative max-w-md shrink-0">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
                <input
                  className="lc-search"
                  placeholder="Search patterns…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <div className="flex-1 overflow-y-auto pr-1">
                {filteredPatterns.length === 0 ? (
                  <PremiumPanel className="p-12 text-center">
                    <Code2 size={36} className="mx-auto text-sky-400/50 mb-4" />
                    <p className="font-medium text-lg mb-1">
                      {patterns.length === 0 ? 'No patterns yet' : 'No patterns in this folder'}
                    </p>
                    <p className="text-sm text-foreground-muted mb-6">
                      {patterns.length === 0
                        ? 'Store code templates with highlights and notes'
                        : 'Try another folder or add a new pattern here'}
                    </p>
                    <PremiumButton onClick={() => {
                      setForm({ ...EMPTY_PATTERN, folder_id: activeFolderId })
                      setShowForm(true)
                    }}>
                      <Plus size={14} /> Add pattern
                    </PremiumButton>
                  </PremiumPanel>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredPatterns.map(p => (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={(e) => handlePatternDragStart(e, p.id)}
                        className="pattern-card text-left p-5 rounded-2xl border border-[var(--border)] bg-[var(--glass)]/50 hover:border-[var(--accent)]/30 transition group relative"
                      >
                        <button
                          type="button"
                          onClick={() => setEditorPattern(p)}
                          className="w-full text-left"
                        >
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span className="font-semibold text-foreground group-hover:text-[var(--accent)] transition">{p.name}</span>
                            <DifficultyBadge difficulty={p.difficulty} />
                          </div>
                          {(p.folder_name || p.category) && filterFolder === 'all' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400/80 mb-2">
                              <Folder size={10} /> {p.folder_name || p.category}
                            </span>
                          )}
                          <p className="text-xs text-foreground-muted line-clamp-2 leading-relaxed">
                            {p.description || 'Open to add code & notes'}
                          </p>
                          {p.code && (
                            <p className="mt-3 text-[10px] font-mono text-foreground-muted/70 truncate">{p.code.split('\n')[0]}</p>
                          )}
                          {p.highlights?.length > 0 && (
                            <p className="mt-2 text-[10px] text-[var(--accent)]">{p.highlights.length} highlight{p.highlights.length !== 1 ? 's' : ''}</p>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'concepts' && (
            <div className="flex-1 flex flex-col lg:flex-row gap-5 min-h-0">
              <PremiumPanel className="lg:w-[380px] shrink-0 !p-0 overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-[var(--lc-border)] bg-gradient-to-r from-amber-500/8 to-transparent">
                  <div className="flex items-center gap-2 mb-1">
                    <Lightbulb size={18} className="text-amber-400" />
                    <h2 className="font-heading font-bold text-base">Log something new</h2>
                  </div>
                  <p className="text-xs text-foreground-muted">Saved automatically as a flashcard</p>
                </div>
                <div className="p-5 space-y-4 flex-1">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1.5 block">Function / concept</label>
                    <input
                      className="lc-search w-full font-mono"
                      placeholder="e.g. heapq.heappush, bisect_left"
                      value={conceptName}
                      onChange={e => setConceptName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && conceptDesc && handleAddConcept()}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted mb-1.5 block">What it does</label>
                    <textarea
                      className="w-full rounded-xl border border-[var(--border)] bg-transparent p-3 text-sm min-h-[100px] resize-none focus:outline-none focus:border-amber-500/40 leading-relaxed"
                      placeholder="Short description — when to use it, time complexity, one-liner…"
                      value={conceptDesc}
                      onChange={e => setConceptDesc(e.target.value)}
                    />
                  </div>
                  <PremiumButton
                    onClick={handleAddConcept}
                    disabled={addingConcept}
                    className="w-full justify-center py-2.5"
                  >
                    <Layers size={14} />
                    {addingConcept ? 'Saving…' : 'Save to Flashcards'}
                  </PremiumButton>
                </div>
              </PremiumPanel>

              <div className="flex-1 flex flex-col min-h-0">
                <div className="relative max-w-md mb-4 shrink-0">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
                  <input
                    className="lc-search"
                    placeholder="Search concepts…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {filteredConcepts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-[var(--border)]">
                      <Lightbulb size={32} className="text-amber-400/50 mb-3" />
                      <p className="font-medium text-foreground mb-1">No concepts yet</p>
                      <p className="text-sm text-foreground-muted max-w-xs">Every function or algo you learn goes here and becomes a flashcard automatically.</p>
                    </div>
                  ) : (
                    filteredConcepts.map(c => (
                      <div
                        key={c.id}
                        className="flex items-start gap-4 p-4 rounded-2xl border border-[var(--border)] bg-[var(--glass)]/40 hover:border-amber-500/25 transition group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-400 flex items-center justify-center shrink-0 font-mono text-xs font-bold">
                          {c.front.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <code className="text-sm font-mono font-bold text-foreground block truncate">{c.front}</code>
                          <p className="text-sm text-foreground-secondary mt-1 leading-relaxed">{c.back}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteConcept(c.id)}
                          className="p-2 rounded-lg text-foreground-muted hover:text-red-400 opacity-0 group-hover:opacity-100 transition shrink-0"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {editorPattern && (
        <PatternEditorModal
          pattern={editorPattern}
          folders={folders}
          onClose={() => setEditorPattern(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      )}

      {showForm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl border border-[var(--glass-border)] bg-[var(--surface)] p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading font-bold">New Pattern</h3>
              <button type="button" onClick={() => setShowForm(false)}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <input className="lc-search w-full" placeholder="Pattern name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              {folders.length > 0 && (
                <select
                  className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  value={form.folder_id || ''}
                  onChange={e => setForm(f => ({ ...f, folder_id: e.target.value ? Number(e.target.value) : null }))}
                >
                  <option value="">General</option>
                  {folders.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              )}
              <select className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm" value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}>
                {['Easy', 'Medium', 'Hard'].map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <PremiumButton onClick={handleCreatePattern} className="w-full mt-4 py-2.5 justify-center">Create & Open Editor</PremiumButton>
          </div>
        </div>
      )}
    </PageTransition>
  )
}