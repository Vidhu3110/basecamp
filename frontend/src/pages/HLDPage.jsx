import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { Plus, Trash2, Tag, Search, Edit3, X, Save, BookOpen, Network, Database, Server, Cpu, Globe } from 'lucide-react'

const HLD_TOPICS = [
  { name: 'Consistent Hashing', icon: Network, color: '#0ea5e9' },
  { name: 'API Design', icon: Globe, color: '#8b5cf6' },
  { name: 'CAP Theorem', icon: Database, color: '#10b981' },
  { name: 'DB Indexing', icon: Database, color: '#f59e0b' },
  { name: 'Load Balancing', icon: Server, color: '#ec4899' },
  { name: 'Caching', icon: Cpu, color: '#ef4444' },
  { name: 'Message Queues', icon: Network, color: '#06b6d4' },
  { name: 'LLD Patterns', icon: BookOpen, color: '#84cc16' },
]

export default function HLDPage() {
  const [notes, setNotes] = useState([])
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [search, setSearch] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState({ title: '', content: '', folder: 'HLD', tags: ['hld'] })
  const [tagInput, setTagInput] = useState('')

  useEffect(() => {
    api.getNotes().then(all => {
      const hld = all.filter(n =>
        n.folder === 'HLD' || n.folder === 'LLD' || n.folder === 'System Design' ||
        n.tags.some(t => ['hld','lld','system design','design'].includes(t.toLowerCase()))
      )
      setNotes(hld)
    })
  }, [])

  const filtered = notes.filter(n =>
    !search || n.title.toLowerCase().includes(search.toLowerCase())
  )

  const createNote = async () => {
    if (!newForm.title.trim()) return
    const n = await api.createNote(newForm)
    setNotes(prev => [n, ...prev])
    setNewForm({ title: '', content: '', folder: 'HLD', tags: ['hld'] })
    setShowNew(false)
    setSelected(n)
  }

  const saveEdit = async () => {
    const n = await api.updateNote(selected.id, editForm)
    setNotes(prev => prev.map(x => x.id === n.id ? n : x))
    setSelected(n)
    setEditing(false)
  }

  const deleteNote = async (id) => {
    await api.deleteNote(id)
    setNotes(prev => prev.filter(x => x.id !== id))
    if (selected?.id === id) setSelected(null)
  }

  const quickAdd = async (topic) => {
    const template = `# ${topic.name}\n\n## Key Concepts\n\n\n## How It Works\n\n\n## Use Cases\n\n\n## Trade-offs\n\n\n## Interview Tips\n`
    const n = await api.createNote({ title: topic.name, content: template, folder: 'HLD', tags: ['hld', topic.name.toLowerCase()] })
    setNotes(prev => [n, ...prev])
    setSelected(n)
    setEditing(true)
    setEditForm({ title: n.title, content: n.content, folder: n.folder, tags: n.tags })
  }

  return (
    <div className="fade-in flex gap-4" style={{height: 'calc(100vh - 120px)'}}>
      {/* Left */}
      <div className="flex flex-col gap-3" style={{width: '300px', flexShrink: 0}}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{color: 'var(--text-muted)'}} />
            <input className="input pl-8 text-sm" placeholder="Search topics…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary px-3" onClick={() => setShowNew(true)}>
            <Plus size={15} />
          </button>
        </div>

        {/* Quick topic buttons */}
        {notes.length === 0 && (
          <div className="glass" style={{padding: '12px'}}>
            <p className="text-xs font-semibold mb-2" style={{color: 'var(--text-muted)', letterSpacing: '0.08em'}}>QUICK START TOPICS</p>
            <div className="grid grid-cols-2 gap-1.5">
              {HLD_TOPICS.map(t => {
                const Icon = t.icon
                return (
                  <button key={t.name} onClick={() => quickAdd(t)}
                          className="flex items-center gap-1.5 p-2 rounded-lg text-xs text-left transition-colors"
                          style={{background: 'var(--bg)', border: '1px solid var(--glass-border-subtle)', cursor: 'pointer', color: 'var(--text)'}}>
                    <Icon size={12} style={{color: t.color, flexShrink: 0}} />
                    <span className="truncate">{t.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Notes list */}
        <div className="flex-1 overflow-y-auto space-y-1.5">
          {filtered.map(n => (
            <div key={n.id} onClick={() => { setSelected(n); setEditing(false) }}
                 className="p-3 rounded-xl cursor-pointer group transition-all"
                 style={{
                   background: selected?.id === n.id ? 'var(--accent-glow)' : 'var(--glass)',
                   border: `1px solid ${selected?.id === n.id ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                 }}>
              <div className="flex items-start justify-between">
                <p className="text-sm font-medium truncate flex-1" style={{color: 'var(--text)'}}>{n.title}</p>
                <button onClick={e => { e.stopPropagation(); deleteNote(n.id) }}
                        className="opacity-0 group-hover:opacity-100"
                        style={{background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', marginLeft: 4}}>
                  <Trash2 size={12} />
                </button>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="text-xs" style={{color: 'var(--text-muted)'}}>{n.folder}</span>
                {n.tags.slice(0,2).map(t => (
                  <span key={t} className="tag-pill" style={{fontSize: '0.6rem', padding: '1px 5px'}}>{t}</span>
                ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && !showNew && (
            <div className="text-center py-8 text-sm" style={{color: 'var(--text-muted)'}}>
              No system design notes yet.<br/>
              <button onClick={() => setShowNew(true)} style={{color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', marginTop: 8}}>
                + Create one
              </button>
            </div>
          )}
        </div>

        {/* New note form */}
        {showNew && (
          <div className="glass" style={{padding: '14px'}}>
            <div className="flex justify-between items-center mb-3">
              <p className="font-semibold text-sm" style={{color: 'var(--text)'}}>New Note</p>
              <button onClick={() => setShowNew(false)} style={{background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)'}}>
                <X size={14} />
              </button>
            </div>
            <div className="space-y-2">
              <input className="input text-sm" placeholder="Topic name" autoFocus
                     value={newForm.title} onChange={e => setNewForm(f => ({...f, title: e.target.value}))} />
              <div className="flex gap-2">
                <select className="input text-sm" value={newForm.folder}
                        onChange={e => setNewForm(f => ({...f, folder: e.target.value}))}>
                  <option>HLD</option>
                  <option>LLD</option>
                  <option>System Design</option>
                </select>
              </div>
              <div className="flex gap-1">
                <input className="input text-sm flex-1" placeholder="Tag + Enter" value={tagInput}
                       onChange={e => setTagInput(e.target.value)}
                       onKeyDown={e => {
                         if (e.key === 'Enter' && tagInput.trim()) {
                           setNewForm(f => ({...f, tags: [...f.tags, tagInput.trim()]}))
                           setTagInput('')
                         }
                       }} />
              </div>
              <div className="flex flex-wrap gap-1">
                {newForm.tags.map(t => (
                  <span key={t} className="tag-pill cursor-pointer text-xs"
                        onClick={() => setNewForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                    {t} <X size={9} />
                  </span>
                ))}
              </div>
              <button className="btn btn-primary w-full justify-center text-sm" onClick={createNote}>Create</button>
            </div>
          </div>
        )}
      </div>

      {/* Right - editor */}
      <div className="flex-1 card overflow-hidden flex flex-col" style={{padding: 0}}>
        {selected ? (
          <>
            <div className="flex items-center justify-between p-4 border-b" style={{borderColor: 'var(--glass-border-subtle)'}}>
              {editing ? (
                <input className="input text-lg font-bold flex-1 mr-2" value={editForm.title}
                       onChange={e => setEditForm(f => ({...f, title: e.target.value}))}
                       style={{fontFamily: 'Syne, sans-serif'}} />
              ) : (
                <h3 className="text-lg font-bold" style={{fontFamily: 'Syne, sans-serif', color: 'var(--text)'}}>{selected.title}</h3>
              )}
              <div className="flex gap-2 ml-2 flex-shrink-0">
                {editing ? (
                  <>
                    <button className="btn btn-primary py-1.5 px-3 text-xs" onClick={saveEdit}><Save size={13} /> Save</button>
                    <button className="btn btn-ghost py-1.5 px-3 text-xs" onClick={() => setEditing(false)}>Cancel</button>
                  </>
                ) : (
                  <button className="btn btn-ghost py-1.5 px-3 text-xs" onClick={() => { setEditForm({ title: selected.title, content: selected.content, folder: selected.folder, tags: [...selected.tags] }); setEditing(true) }}>
                    <Edit3 size={13} /> Edit
                  </button>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {editing ? (
                <textarea className="input w-full font-mono text-sm" value={editForm.content}
                          onChange={e => setEditForm(f => ({...f, content: e.target.value}))}
                          style={{resize: 'none', height: '100%', minHeight: '400px', fontFamily: 'JetBrains Mono, monospace'}} />
              ) : (
                <div className="whitespace-pre-wrap text-sm leading-relaxed"
                     style={{color: 'var(--text)', fontFamily: 'DM Sans, sans-serif', lineHeight: 1.7}}>
                  {selected.content || <span style={{color: 'var(--text-muted)'}}>Click Edit to start writing your notes.</span>}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center gap-3" style={{color: 'var(--text-muted)'}}>
            <BookOpen size={32} />
            <p className="font-medium">Select a topic or create one</p>
          </div>
        )}
      </div>
    </div>
  )
}
