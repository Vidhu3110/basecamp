import { useState, useEffect } from 'react'
import { api, invalidateCache } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Check, ClipboardList, Plus, X, Search, Edit3, Trash2, Folder, FolderOpen,
  ChevronDown, ChevronRight
} from 'lucide-react'
import { Card, Button, Input, PageTransition, EmptyState, Badge } from '../components/shared'

const DEFAULT_ITEMS = [
  { category: 'Data Structures', items: ['Arrays & Strings','Linked Lists','Stacks & Queues','Trees & Graphs','Heaps / Priority Queues','Hash Tables','Tries'] },
  { category: 'Algorithms', items: ['Binary Search','Two Pointers','Sliding Window','BFS / DFS','Dynamic Programming','Backtracking','Greedy','Sorting & Searching'] },
  { category: 'System Design', items: ['URL Shortener','Rate Limiter','Consistent Hashing','Database Design (SQL/NoSQL)','Load Balancing','Caching Strategies','Message Queues','Microservices'] },
  { category: 'Behavioral (STAR)', items: ['Tell me about yourself','Biggest challenge overcome','Leadership example','Conflict resolution','Most proud project','Failure & learnings','Why this company'] },
  { category: 'Networking / OS', items: ['TCP vs UDP','HTTP/HTTPS','REST vs GraphQL','Process vs Thread','Deadlock & Prevention','Virtual Memory','TCP 3-way handshake'] },
  { category: 'Networking Deep Dive', items: ['BGP/OSPF/IS-IS basics','Network OS architecture overview','Control-plane vs Data-plane','CLI scripting / automation','Linux networking tools'] },
]

export default function PrepChecklistPage() {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [selectedCat, setSelectedCat] = useState('All')
  const [newItem, setNewItem] = useState({ category:'', text:'' })
  const [showAdd, setShowAdd] = useState(false)
  const [editingItem, setEditingItem] = useState(null) // {id, category, text}
  const [showEdit, setShowEdit] = useState(false)

  useEffect(() => { load() }, [])
  const load = async () => {
    const res = await api.get('/prep')
    if (res.ok) {
      const data = await res.json()
      if (data.length === 0) await seedDefaults()
      else setItems(data)
    }
  }

  const seedDefaults = async () => {
    const all = DEFAULT_ITEMS.flatMap(cat => cat.items.map(t => ({ category: cat.category, text: t, done: false })))
    for (const item of all) await api.post('/prep', item)
    load()
  }

  const toggle = async (id, done) => {
    try {
      await api.put(`/prep/${id}`, { done: !done })
      invalidateCache('/prep')
      load()
    } catch {
      toast.error('Failed to update item')
    }
  }

  const add = async (e) => {
    e.preventDefault()
    if (!newItem.text.trim()) return
    try {
      await api.post('/prep', { category: newItem.category || 'General', text: newItem.text.trim(), done: false })
      invalidateCache('/prep')
      setNewItem({ category:'', text:'' }); setShowAdd(false); load()
      toast.success('Topic added')
    } catch {
      toast.error('Failed to add topic')
    }
  }

  const del = async (id) => {
    if (!window.confirm('Delete this topic?')) return
    try {
      await api.delete(`/prep/${id}`)
      invalidateCache('/prep')
      load()
      toast.success('Topic deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const openEdit = (item) => {
    setEditingItem({ ...item })
    setShowEdit(true)
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    if (!editingItem || !editingItem.text.trim()) return
    try {
      await api.put(`/prep/${editingItem.id}`, {
        text: editingItem.text.trim(),
        category: editingItem.category || 'General'
      })
      invalidateCache('/prep')
      setShowEdit(false)
      setEditingItem(null)
      load()
      toast.success('Topic updated')
    } catch {
      toast.error('Failed to update')
    }
  }

  const categories = [...new Set(items.map(i => i.category))].sort()
  const filteredItems = items
    .filter(i => (selectedCat === 'All' || i.category === selectedCat))
    .filter(i => i.text.toLowerCase().includes(search.toLowerCase()))

  const totalDone = items.filter(i => i.done).length
  const allDone = items.length > 0 && items.every(i => i.done)

  const doneInCat = (cat) => items.filter(i => i.category === cat && i.done).length
  const totalInCat = (cat) => items.filter(i => i.category === cat).length

  return (
    <PageTransition>
      <div className="flex flex-col lg:flex-row gap-6 max-w-7xl pb-32">
        {/* Sidebar - Categories like Notes folders */}
        <div className="w-full lg:w-72 flex-shrink-0">
          <div className="sticky top-6">
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-2">
                <Folder size={14} /> Sections
              </div>
              <Button onClick={() => setShowAdd(true)} variant="glass" className="text-xs py-1 px-2 flex items-center gap-1">
                <Plus size={12} /> New
              </Button>
            </div>

            <div className="space-y-1">
              {/* All */}
              <button
                onClick={() => setSelectedCat('All')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-all ${
                  selectedCat === 'All' 
                    ? 'bg-[var(--accent)] text-background shadow-sm' 
                    : 'hover:bg-[var(--glass-hover)] text-[var(--text)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FolderOpen size={16} />
                  <span className="font-semibold">All Topics</span>
                </div>
                <span className="text-xs font-mono opacity-70">{items.length}</span>
              </button>

              {categories.map(cat => {
                const done = doneInCat(cat), total = totalInCat(cat)
                const pct = total > 0 ? Math.round((done / total) * 100) : 0
                const isActive = selectedCat === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCat(cat)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-all group ${
                      isActive 
                        ? 'bg-[var(--accent)] text-background' 
                        : 'hover:bg-[var(--glass-hover)] text-[var(--text)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Folder size={16} className={isActive ? '' : 'text-[var(--text-muted)] group-hover:text-[var(--text)]'} />
                      <span className="font-semibold truncate">{cat}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className={isActive ? 'opacity-80' : 'text-[var(--text-secondary)]'}>
                        {done}/{total}
                      </span>
                      <div className="w-8 h-1.5 rounded bg-white/20 overflow-hidden hidden sm:block">
                        <div className="h-full bg-white/70 rounded" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            {categories.length === 0 && (
              <div className="text-xs text-[var(--text-muted)] px-3 py-2">No categories yet. Add topics to get started.</div>
            )}
          </div>
        </div>

        {/* Main Content - similar to Notes main editor/list area */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-3">
                <ClipboardList size={26} className="text-[var(--accent)]" /> 
                Interview Prep Checklist
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                {totalDone}/{items.length} topics covered
                {allDone && ' · 🎉 Interview ready!'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-64">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search topics..."
                  className="pl-9 text-sm py-2"
                />
              </div>
              <Button onClick={() => setShowAdd(true)} variant="primary" className="flex items-center gap-2 py-2 text-sm">
                <Plus size={16} /> Add Topic
              </Button>
            </div>
          </div>

          {/* Overall Progress - enhanced like Notes cards */}
          <Card hoverable={false} className="mb-6 p-5 border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
                <span>Overall Progress</span>
                <Badge className="text-[10px]">{Math.round((totalDone / Math.max(items.length, 1)) * 100)}%</Badge>
              </div>
              <span className="text-lg font-bold tabular-nums text-[var(--accent)]">
                {totalDone} / {items.length}
              </span>
            </div>
            <div className="h-3 rounded-full bg-[var(--bg-2)] overflow-hidden border border-[var(--border)]/20">
              <div
                className="h-full bg-gradient-to-r from-[var(--accent)] to-[#a78bfa] rounded-full transition-all duration-500"
                style={{ width: `${items.length > 0 ? (totalDone / items.length) * 100 : 0}%` }}
              />
            </div>
            {allDone && (
              <div className="mt-2 text-xs text-emerald-400 font-medium flex items-center gap-1">
                <Check size={12} /> All set — you're interview ready!
              </div>
            )}
          </Card>

          {/* Items List - modern like Notes list items */}
          <div>
            {filteredItems.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title={search ? "No matching topics" : selectedCat === 'All' ? "No prep topics yet" : `No topics in ${selectedCat}`}
                description={search ? "Try a different search term." : "Add your first topic to start tracking progress."}
                action={!search ? () => setShowAdd(true) : null}
                actionLabel="Add Topic"
              />
            ) : (
              <div className="space-y-1.5">
                {filteredItems.map(item => {
                  const catPct = totalInCat(item.category) > 0 
                    ? Math.round((doneInCat(item.category) / totalInCat(item.category)) * 100) 
                    : 0
                  return (
                    <div
                      key={item.id}
                      className={`group flex items-center gap-3 p-3.5 rounded-2xl border transition-all hover:shadow-sm ${
                        item.done 
                          ? 'bg-emerald-500/5 border-emerald-500/20' 
                          : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)]/30'
                      }`}
                    >
                      <button
                        onClick={() => toggle(item.id, item.done)}
                        className={`flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center border-2 transition-all ${
                          item.done 
                            ? 'bg-emerald-500 border-emerald-500 text-black' 
                            : 'border-[var(--border)] hover:border-[var(--accent)] text-transparent hover:text-[var(--accent)]'
                        }`}
                      >
                        <Check size={14} strokeWidth={4} className={item.done ? 'text-black' : ''} />
                      </button>

                      <div className="flex-1 min-w-0 flex items-center gap-3">
                        <span 
                          className={`text-[15px] truncate ${item.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text)]'}`}
                          onClick={() => openEdit(item)}
                          style={{ cursor: 'pointer' }}
                        >
                          {item.text}
                        </span>
                        {selectedCat === 'All' && (
                          <Badge className="text-[10px] flex-shrink-0" style={{ background: 'var(--glass)', color: 'var(--text-secondary)' }}>
                            {item.category}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => openEdit(item)} 
                          className="p-2 hover:bg-[var(--glass-hover)] rounded-xl text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button 
                          onClick={() => del(item.id)} 
                          className="p-2 hover:bg-red-500/10 rounded-xl text-[var(--text-muted)] hover:text-red-400 transition-colors border-none bg-transparent cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Modal - improved */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
          <div className="glass-l2 w-full max-w-md p-6 relative rounded-3xl">
            <button onClick={() => setShowAdd(false)} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
              <X size={20} />
            </button>
            <h3 className="font-heading text-xl font-bold text-[var(--text)] mb-5 flex items-center gap-2">
              <Plus size={20} className="text-[var(--accent)]" /> Add Prep Topic
            </h3>
            <form onSubmit={add} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">Category / Section</label>
                <Input
                  value={newItem.category}
                  onChange={e => setNewItem({ ...newItem, category: e.target.value })}
                  placeholder="e.g. System Design or create new"
                  list="cats"
                  className="w-full"
                  autoFocus
                />
                <datalist id="cats">
                  {categories.map(c => <option key={c} value={c} />)}
                </datalist>
                <p className="text-[10px] text-[var(--text-muted)] mt-1">Type a new name to create a custom section.</p>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">Topic</label>
                <Input
                  value={newItem.text}
                  onChange={e => setNewItem({ ...newItem, text: e.target.value })}
                  placeholder="e.g. Consistent Hashing"
                  required
                  className="w-full"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setShowAdd(false)} variant="secondary" className="flex-1">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1">Add to Checklist</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEdit && editingItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
          <div className="glass-l2 w-full max-w-md p-6 relative rounded-3xl">
            <button onClick={() => { setShowEdit(false); setEditingItem(null) }} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
              <X size={20} />
            </button>
            <h3 className="font-heading text-xl font-bold text-[var(--text)] mb-5 flex items-center gap-2">
              <Edit3 size={20} className="text-[var(--accent)]" /> Edit Topic
            </h3>
            <form onSubmit={saveEdit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">Category</label>
                <Input
                  value={editingItem.category}
                  onChange={e => setEditingItem({ ...editingItem, category: e.target.value })}
                  placeholder="Category"
                  list="cats"
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">Topic Text</label>
                <Input
                  value={editingItem.text}
                  onChange={e => setEditingItem({ ...editingItem, text: e.target.value })}
                  placeholder="Topic"
                  required
                  className="w-full"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => { setShowEdit(false); setEditingItem(null) }} variant="secondary" className="flex-1">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1">Save Changes</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageTransition>
  )
}

