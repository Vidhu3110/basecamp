import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { Plus, Trash2, Tag, Folder, Search, Edit3, X, Save, Eye, Columns } from 'lucide-react'

const VIEW_MODES = { EDIT: 'edit', PREVIEW: 'preview', SPLIT: 'split' }

export default function NotesPage() {
  const toast = useToast()
  const [notes, setNotes] = useState([])
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [viewMode, setViewMode] = useState(VIEW_MODES.SPLIT)
  const [search, setSearch] = useState('')
  const [filterFolder, setFilterFolder] = useState('All')
  const [filterTag, setFilterTag] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState({ title: '', content: '', folder: 'General', tags: [] })
  const [tagInput, setTagInput] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => { api.getNotes().then(setNotes) }, [])

  const folders = ['All', ...new Set(notes.map(n => n.folder))]
  const allTags = [...new Set(notes.flatMap(n => n.tags))]

  const filtered = notes.filter(n => {
    const matchSearch = !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase())
    const matchFolder = filterFolder === 'All' || n.folder === filterFolder
    const matchTag = !filterTag || n.tags.includes(filterTag)
    return matchSearch && matchFolder && matchTag
  })

  const createNote = async () => {
    if (!newForm.title.trim()) return
    try {
      const n = await api.createNote(newForm)
      setNotes(prev => [n, ...prev])
      setNewForm({ title: '', content: '', folder: 'General', tags: [] })
      setShowNew(false)
      setSelected(n)
      toast.success(`Note "${n.title}" created`)
    } catch { toast.error('Failed to create note') }
  }

  const saveEdit = async () => {
    setSaving(true)
    try {
      const n = await api.updateNote(selected.id, editForm)
      setNotes(prev => prev.map(x => x.id === n.id ? n : x))
      setSelected(n)
      setEditing(false)
      toast.success('Note saved')
    } catch { toast.error('Failed to save') }
    finally { setSaving(false) }
  }

  const deleteNote = async (id, title) => {
    try {
      await api.deleteNote(id)
      setNotes(prev => prev.filter(x => x.id !== id))
      if (selected?.id === id) setSelected(null)
      toast.success(`"${title}" deleted`)
    } catch { toast.error('Failed to delete note') }
  }

  const startEdit = () => {
    setEditForm({ title: selected.title, content: selected.content, folder: selected.folder, tags: [...selected.tags] })
    setEditing(true)
  }

  const addTag = (tags, setForm) => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setForm(f => ({...f, tags: [...f.tags, tagInput.trim()]}))
      setTagInput('')
    }
  }

  const previewContent = editing ? editForm.content : selected?.content

  return (
    <div className="fade-in flex gap-4" style={{height: 'calc(100vh - 120px)'}}>
      {/* Left panel */}
      <div className="w-72 flex flex-col gap-3 flex-shrink-0">
        {/* Search + New */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{color: 'var(--text-muted)'}} />
            <input className="input pl-8 text-sm" placeholder="Search notes…"
                   value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary px-3" onClick={() => setShowNew(true)}>
            <Plus size={15} />
          </button>
        </div>

        {/* Folders */}
        <div className="glass" style={{padding: '12px'}}>
          <p className="text-xs font-semibold mb-2" style={{color: 'var(--text-muted)', letterSpacing: '0.08em'}}>FOLDERS</p>
          <div className="space-y-0.5">
            {folders.map(f => (
              <button key={f} onClick={() => setFilterFolder(f)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-left transition-colors"
                      style={{
                        background: filterFolder === f ? 'var(--accent-glow)' : 'transparent',
                        color: filterFolder === f ? 'var(--accent)' : 'var(--text)',
                        border: 'none', cursor: 'pointer'
                      }}>
                <Folder size={13} />
                <span className="flex-1">{f}</span>
                <span className="text-xs" style={{color: 'var(--text-muted)'}}>
                  {f === 'All' ? notes.length : notes.filter(n => n.folder === f).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Tags */}
        {allTags.length > 0 && (
          <div className="glass" style={{padding: '12px'}}>
            <p className="text-xs font-semibold mb-2" style={{color: 'var(--text-muted)', letterSpacing: '0.08em'}}>TAGS</p>
            <div className="flex flex-wrap gap-1.5">
              {allTags.map(t => (
                <button key={t} onClick={() => setFilterTag(filterTag === t ? '' : t)}
                        className="tag-pill cursor-pointer"
                        style={filterTag === t ? {background: 'var(--accent)', color: '#fff'} : {}}>
                  <Tag size={10} /> {t}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Note list */}
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {filtered.map(n => (
            <div key={n.id}
                 onClick={() => { setSelected(n); setEditing(false) }}
                 className="p-3 rounded-xl cursor-pointer group transition-all"
                 style={{
                   background: selected?.id === n.id ? 'var(--accent-glow)' : 'var(--glass)',
                   border: `1px solid ${selected?.id === n.id ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                 }}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium truncate flex-1" style={{color: 'var(--text)'}}>{n.title}</p>
                <button onClick={e => { e.stopPropagation(); deleteNote(n.id, n.title) }}
                        className="opacity-0 group-hover:opacity-100 flex-shrink-0"
                        style={{background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444'}}>
                  <Trash2 size={12} />
                </button>
              </div>
              <p className="text-xs mt-1 truncate" style={{color: 'var(--text-muted)'}}>{n.content?.slice(0,60) || 'No content'}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-xs" style={{color: 'var(--text-muted)'}}>{n.folder}</span>
                {n.tags.slice(0,2).map(t => (
                  <span key={t} className="tag-pill" style={{fontSize: '0.6rem', padding: '1px 5px'}}>{t}</span>
                ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-8 text-sm" style={{color: 'var(--text-muted)'}}>No notes found</div>
          )}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 card overflow-hidden flex flex-col" style={{padding: 0}}>
        {showNew ? (
          <div className="p-6 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold" style={{fontFamily: 'Syne', color: 'var(--text)'}}>New Note</h3>
              <button onClick={() => setShowNew(false)} style={{background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)'}}>
                <X size={16} />
              </button>
            </div>
            <input className="input" placeholder="Title" value={newForm.title}
                   onChange={e => setNewForm(f => ({...f, title: e.target.value}))}
                   onKeyDown={e => e.key === 'Enter' && createNote()} />
            <input className="input" placeholder="Folder" value={newForm.folder}
                   onChange={e => setNewForm(f => ({...f, folder: e.target.value}))} />
            <div className="flex gap-2">
              <input className="input" placeholder="Add tag + Enter" value={tagInput}
                     onChange={e => setTagInput(e.target.value)}
                     onKeyDown={e => e.key === 'Enter' && addTag(newForm.tags, setNewForm)} />
              <button className="btn btn-ghost" onClick={() => addTag(newForm.tags, setNewForm)}>Add</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {newForm.tags.map(t => (
                <span key={t} className="tag-pill cursor-pointer"
                      onClick={() => setNewForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                  {t} <X size={9} />
                </span>
              ))}
            </div>
            <textarea className="input font-mono text-sm" rows={12} placeholder="Write in markdown…"
                      value={newForm.content}
                      onChange={e => setNewForm(f => ({...f, content: e.target.value}))}
                      style={{resize: 'vertical', fontFamily: 'JetBrains Mono, monospace'}} />
            <div className="flex gap-2">
              <button className="btn btn-primary" onClick={createNote}>Save Note</button>
              <button className="btn btn-ghost" onClick={() => setShowNew(false)}>Cancel</button>
            </div>
          </div>

        ) : selected ? (
          <div className="h-full flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b flex-shrink-0"
                 style={{borderColor: 'var(--glass-border-subtle)'}}>
              {editing ? (
                <input className="input text-lg font-bold flex-1 mr-2" value={editForm.title}
                       onChange={e => setEditForm(f => ({...f, title: e.target.value}))}
                       style={{fontFamily: 'Syne, sans-serif'}} />
              ) : (
                <h3 className="text-lg font-bold truncate" style={{fontFamily: 'Syne, sans-serif', color: 'var(--text)'}}>
                  {selected.title}
                </h3>
              )}
              <div className="flex gap-1.5 ml-2 flex-shrink-0 items-center">
                {/* View mode toggle */}
                {[
                  { mode: VIEW_MODES.EDIT,    label: 'Edit',    icon: Edit3 },
                  { mode: VIEW_MODES.SPLIT,   label: 'Split',   icon: Columns },
                  { mode: VIEW_MODES.PREVIEW, label: 'Preview', icon: Eye },
                ].map(({ mode, label, icon: Icon }) => (
                  <button key={mode}
                    onClick={() => { setViewMode(mode); if (mode !== VIEW_MODES.PREVIEW && !editing) startEdit() }}
                    className="btn btn-ghost py-1 px-2 text-xs"
                    title={label}
                    style={{
                      opacity: viewMode === mode ? 1 : 0.4,
                      background: viewMode === mode ? 'var(--accent-light)' : undefined,
                      color: viewMode === mode ? 'var(--accent)' : undefined,
                    }}>
                    <Icon size={12} />
                  </button>
                ))}
                <div style={{width:'1px', height:'16px', background:'var(--glass-border-subtle)', margin:'0 4px'}} />
                {editing ? (
                  <>
                    <button className="btn btn-primary py-1.5 px-3 text-xs" onClick={saveEdit} disabled={saving}>
                      <Save size={13} /> {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button className="btn btn-ghost py-1.5 px-3 text-xs" onClick={() => setEditing(false)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button className="btn btn-ghost py-1.5 px-3 text-xs" onClick={startEdit}>
                    <Edit3 size={13} /> Edit
                  </button>
                )}
              </div>
            </div>

            {/* Meta row */}
            {editing ? (
              <div className="px-4 py-2 border-b flex gap-2 flex-wrap flex-shrink-0"
                   style={{borderColor: 'var(--glass-border-subtle)'}}>
                <input className="input text-xs w-32" placeholder="Folder" value={editForm.folder}
                       onChange={e => setEditForm(f => ({...f, folder: e.target.value}))} />
                <input className="input text-xs flex-1" placeholder="Add tag + Enter" value={tagInput}
                       onChange={e => setTagInput(e.target.value)}
                       onKeyDown={e => e.key === 'Enter' && addTag(editForm.tags, setEditForm)} />
                {editForm.tags?.map(t => (
                  <span key={t} className="tag-pill cursor-pointer"
                        onClick={() => setEditForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                    {t} <X size={9} />
                  </span>
                ))}
              </div>
            ) : (
              <div className="px-4 py-2 border-b flex items-center gap-3 flex-wrap flex-shrink-0"
                   style={{borderColor: 'var(--glass-border-subtle)'}}>
                <span className="flex items-center gap-1 text-xs" style={{color: 'var(--text-muted)'}}>
                  <Folder size={12} /> {selected.folder}
                </span>
                {selected.tags.map(t => (
                  <span key={t} className="tag-pill"><Tag size={9} /> {t}</span>
                ))}
                <span className="text-xs ml-auto" style={{color: 'var(--text-muted)'}}>
                  Updated {new Date(selected.updated_at).toLocaleDateString('en-IN')}
                </span>
              </div>
            )}

            {/* Content — edit / split / preview */}
            <div style={{display:'flex', flex:1, overflow:'hidden'}}>
              {/* Editor pane */}
              {(viewMode === VIEW_MODES.EDIT || viewMode === VIEW_MODES.SPLIT) && (
                <div style={{flex:1, overflow:'hidden', borderRight: viewMode === VIEW_MODES.SPLIT ? '1px solid var(--glass-border-subtle)' : 'none'}}>
                  {editing ? (
                    <textarea
                      value={editForm.content}
                      onChange={e => setEditForm(f => ({...f, content: e.target.value}))}
                      autoFocus
                      style={{
                        width:'100%', height:'100%', resize:'none',
                        border:'none', outline:'none', background:'transparent',
                        color:'var(--text)', fontFamily:'JetBrains Mono, Menlo, monospace',
                        fontSize:'0.82rem', lineHeight:1.75, padding:'20px',
                        boxSizing:'border-box',
                      }}
                    />
                  ) : (
                    <div style={{height:'100%', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'8px', color:'var(--text-muted)', padding:'20px'}}>
                      <Edit3 size={20} />
                      <p style={{fontSize:'0.85rem'}}>Click <strong>Edit</strong> to write</p>
                    </div>
                  )}
                </div>
              )}

              {/* Preview pane */}
              {(viewMode === VIEW_MODES.PREVIEW || viewMode === VIEW_MODES.SPLIT) && (
                <div style={{flex:1, overflowY:'auto', padding:'20px'}}>
                  {previewContent ? (
                    <div className="md-preview">
                      <ReactMarkdown>{previewContent}</ReactMarkdown>
                    </div>
                  ) : (
                    <p style={{color:'var(--text-muted)', fontSize:'0.85rem', fontStyle:'italic'}}>
                      {editing ? 'Start typing to see the preview…' : 'No content yet.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

        ) : (
          <div className="h-full flex flex-col items-center justify-center gap-3"
               style={{color: 'var(--text-muted)'}}>
            <Edit3 size={32} />
            <p className="font-medium">Select a note or create one</p>
            <button className="btn btn-primary" onClick={() => setShowNew(true)}>
              <Plus size={15} /> New Note
            </button>
          </div>
        )}
      </div>

      {/* Markdown preview styles */}
      <style>{`
        .md-preview { color:var(--text); font-size:0.88rem; line-height:1.8; }
        .md-preview h1,.md-preview h2,.md-preview h3,.md-preview h4 { font-weight:700; letter-spacing:-0.03em; margin:1.4em 0 0.5em; color:var(--text); }
        .md-preview h1{font-size:1.5rem} .md-preview h2{font-size:1.2rem} .md-preview h3{font-size:1rem}
        .md-preview p{margin:0.6em 0}
        .md-preview ul,.md-preview ol{padding-left:1.5em;margin:0.5em 0}
        .md-preview li{margin:0.25em 0}
        .md-preview code{background:var(--accent-light);color:var(--accent);padding:2px 6px;border-radius:5px;font-family:'JetBrains Mono',monospace;font-size:0.82em}
        .md-preview pre{background:var(--glass);border:1px solid var(--glass-border-subtle);border-radius:10px;padding:14px;overflow-x:auto;margin:1em 0}
        .md-preview pre code{background:none;color:var(--text);padding:0}
        .md-preview blockquote{border-left:3px solid var(--accent);padding-left:12px;margin:0.8em 0;color:var(--text-muted);font-style:italic}
        .md-preview hr{border:none;border-top:1px solid var(--glass-border-subtle);margin:1.5em 0}
        .md-preview a{color:var(--accent);text-decoration:none} .md-preview a:hover{text-decoration:underline}
        .md-preview strong{font-weight:700;color:var(--text)}
        .md-preview table{border-collapse:collapse;width:100%;margin:1em 0}
        .md-preview th,.md-preview td{border:1px solid var(--glass-border-subtle);padding:7px 12px;text-align:left}
        .md-preview th{background:var(--glass);font-weight:600}
      `}</style>
    </div>
  )
}
