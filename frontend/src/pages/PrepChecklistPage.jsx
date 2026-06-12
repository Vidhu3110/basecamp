import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { Check, ClipboardList, ChevronDown, ChevronRight, Plus, X } from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

const DEFAULT_ITEMS = [
  { category: 'Data Structures', items: ['Arrays & Strings','Linked Lists','Stacks & Queues','Trees & Graphs','Heaps / Priority Queues','Hash Tables','Tries'] },
  { category: 'Algorithms', items: ['Binary Search','Two Pointers','Sliding Window','BFS / DFS','Dynamic Programming','Backtracking','Greedy','Sorting & Searching'] },
  { category: 'System Design', items: ['URL Shortener','Rate Limiter','Consistent Hashing','Database Design (SQL/NoSQL)','Load Balancing','Caching Strategies','Message Queues','Microservices'] },
  { category: 'Behavioral (STAR)', items: ['Tell me about yourself','Biggest challenge overcome','Leadership example','Conflict resolution','Most proud project','Failure & learnings','Why this company'] },
  { category: 'Networking / OS', items: ['TCP vs UDP','HTTP/HTTPS','REST vs GraphQL','Process vs Thread','Deadlock & Prevention','Virtual Memory','TCP 3-way handshake'] },
  { category: 'Networking Deep Dive', items: ['BGP/OSPF/IS-IS basics','Network OS architecture overview','Control-plane vs Data-plane','CLI scripting / automation','Linux networking tools'] },
]

export default function PrepChecklistPage() {
  const [items, setItems] = useState([])
  const [collapsed, setCollapsed] = useState({})
  const [newItem, setNewItem] = useState({ category:'', text:'' })
  const [showAdd, setShowAdd] = useState(false)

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
    await api.put(`/prep/${id}`, { done: !done })
    load()
  }

  const add = async (e) => {
    e.preventDefault()
    await api.post('/prep', { category: newItem.category, text: newItem.text, done: false })
    setNewItem({ category:'', text:'' }); setShowAdd(false); load()
  }

  const del = async (id) => { await api.delete(`/prep/${id}`); load() }

  const categories = [...new Set(items.map(i => i.category))]
  const toggleCollapse = (cat) => setCollapsed(p => ({...p, [cat]: !p[cat]}))
  const doneCount = (cat) => items.filter(i => i.category === cat && i.done).length
  const totalCount = (cat) => items.filter(i => i.category === cat).length
  const allDone = items.length > 0 && items.every(i => i.done)
  const totalDone = items.filter(i => i.done).length

  return (
    <PageTransition>
      <div className="max-w-4xl pb-32">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <ClipboardList size={26} className="text-[var(--accent)]" /> Interview Prep Checklist
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {totalDone}/{items.length} topics covered
              {allDone && ' · 🎉 Interview ready!'}
            </p>
          </div>
          <Button onClick={() => setShowAdd(true)} variant="primary" className="flex items-center gap-1.5 py-2">
            <Plus size={16} /> Add Topic
          </Button>
        </div>

        {/* Overall progress bar */}
        <Card hoverable={false} className="mb-6 p-4 border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Overall Progress</span>
            <span className="text-sm font-bold text-[var(--accent)]">
              {items.length > 0 ? Math.round((totalDone / items.length) * 100) : 0}%
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--bg-2)] overflow-hidden border border-[var(--border)]/10">
            <div
              className="h-full bg-gradient-to-r from-[var(--accent)] to-[#a78bfa] rounded-full transition-all duration-500 ease-out"
              style={{ width: `${items.length > 0 ? (totalDone / items.length) * 100 : 0}%` }}
            />
          </div>
        </Card>

        {/* Add modal */}
        {showAdd && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
            <div className="glass-l2 w-full max-w-md p-6 relative">
              <button
                onClick={() => setShowAdd(false)}
                className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer"
              >
                <X size={20} />
              </button>
              <h3 className="font-heading text-lg font-bold text-[var(--text)] mb-4">Add Topic</h3>
              <form onSubmit={add} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Category</label>
                  <Input
                    value={newItem.category}
                    onChange={e => setNewItem({ ...newItem, category: e.target.value })}
                    placeholder="e.g. Data Structures"
                    required
                    list="cats"
                    className="w-full"
                  />
                  <datalist id="cats">
                    {categories.map(c => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Topic Text</label>
                  <Input
                    value={newItem.text}
                    onChange={e => setNewItem({ ...newItem, text: e.target.value })}
                    placeholder="e.g. Segment Trees"
                    required
                    className="w-full"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full py-2">
                  Add Topic
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* Categories */}
        <div className="space-y-4">
          {categories.map(cat => {
            const catItems = items.filter(i => i.category === cat)
            const done = doneCount(cat), total = totalCount(cat)
            const pct = total > 0 ? (done / total) * 100 : 0
            const isOpen = !collapsed[cat]
            const catColor = pct === 100 ? '#10b981' : pct > 50 ? 'var(--accent)' : '#f59e0b'
            
            return (
              <Card
                key={cat}
                hoverable={false}
                moduleHue="var(--accent)"
                className="overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-0"
              >
                <button
                  onClick={() => toggleCollapse(cat)}
                  className="w-full flex items-center justify-between p-4 bg-transparent border-0 text-left cursor-pointer hover:bg-[var(--glass-hover)] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown size={18} className="text-[var(--text-muted)]" />
                    ) : (
                      <ChevronRight size={18} className="text-[var(--text-muted)]" />
                    )}
                    <span className="font-heading text-sm font-bold text-[var(--text)]">{cat}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-24 h-1.5 rounded-full bg-[var(--border)] overflow-hidden hidden sm:block">
                      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: catColor }} />
                    </div>
                    <span className="text-xs font-bold font-mono" style={{ color: catColor }}>
                      {done}/{total}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-2">
                    {catItems.map(item => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 ${
                          item.done
                            ? 'bg-emerald-500/5 border-emerald-500/15'
                            : 'bg-[var(--glass)] border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            onClick={() => toggle(item.id, item.done)}
                            className={`w-5 h-5 rounded-md flex items-center justify-center cursor-pointer transition-all duration-200 border-none ${
                              item.done
                                ? 'bg-emerald-500 text-black shadow-[0_0_8px_rgba(16,185,129,0.3)]'
                                : 'bg-transparent border border-[var(--border)] hover:border-[var(--text-muted)]'
                            }`}
                          >
                            {item.done && <Check size={13} strokeWidth={3} className="text-black" />}
                          </button>
                          <span
                            className={`text-sm truncate transition-all ${
                              item.done ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text)]'
                            }`}
                          >
                            {item.text}
                          </span>
                        </div>
                        <button
                          onClick={() => del(item.id)}
                          className="text-[var(--text-muted)] hover:text-red-400 p-1 border-none bg-transparent cursor-pointer transition-colors"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </div>
    </PageTransition>
  )
}

