import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { Check, ClipboardList, ChevronDown, ChevronRight, Plus, X } from 'lucide-react'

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
    <div style={{ maxWidth: 900, paddingBottom: 120 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text)', letterSpacing:'-0.03em' }}>📋 Interview Prep Checklist</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.875rem', marginTop:4 }}>
            {totalDone}/{items.length} topics covered
            {allDone && ' · 🎉 Interview ready!'}
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 16px', borderRadius:10, background:'linear-gradient(135deg, #7c3aed, #a855f7)', color:'#fff', border:'none', cursor:'pointer', fontWeight:600, fontSize:'0.85rem', boxShadow:'0 4px 16px rgba(124,58,237,0.4)' }}>
          <Plus size={16} /> Add Topic
        </button>
      </div>

      {/* Overall progress bar */}
      <div style={{ marginBottom:24, padding:'16px 20px', borderRadius:14, background:'rgba(139,92,246,0.06)', border:'1px solid rgba(139,92,246,0.15)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
          <span style={{ fontSize:'0.8rem', fontWeight:600, color:'var(--text)' }}>Overall Progress</span>
          <span style={{ fontSize:'0.8rem', fontWeight:700, color:'#8b5cf6' }}>{items.length > 0 ? Math.round((totalDone/items.length)*100) : 0}%</span>
        </div>
        <div style={{ height:10, borderRadius:99, background:'rgba(139,92,246,0.12)', overflow:'hidden' }}>
          <div style={{ height:'100%', width:`${items.length > 0 ? (totalDone/items.length)*100 : 0}%`, background:'linear-gradient(90deg, #7c3aed, #a855f7)', borderRadius:99, transition:'width 0.8s ease', boxShadow:'0 0 12px rgba(124,58,237,0.5)' }} />
        </div>
      </div>

      {/* Add modal */}
      {showAdd && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1100 }}>
          <div style={{ background:'var(--bg-2)', border:'1px solid rgba(139,92,246,0.3)', borderRadius:20, padding:28, width:'100%', maxWidth:420 }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:20 }}>
              <h3 style={{ fontWeight:700, color:'var(--text)' }}>Add Topic</h3>
              <button onClick={() => setShowAdd(false)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)' }}><X size={18} /></button>
            </div>
            <form onSubmit={add} style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <input value={newItem.category} onChange={e => setNewItem({...newItem, category:e.target.value})} placeholder="Category" required
                list="cats" style={{ padding:'10px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none' }} />
              <datalist id="cats">{categories.map(c => <option key={c} value={c} />)}</datalist>
              <input value={newItem.text} onChange={e => setNewItem({...newItem, text:e.target.value})} placeholder="Topic / item..." required
                style={{ padding:'10px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none' }} />
              <button type="submit" style={{ padding:'11px', borderRadius:10, background:'linear-gradient(135deg, #7c3aed, #a855f7)', color:'#fff', border:'none', cursor:'pointer', fontWeight:700 }}>Add</button>
            </form>
          </div>
        </div>
      )}

      {/* Categories */}
      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        {categories.map(cat => {
          const catItems = items.filter(i => i.category === cat)
          const done = doneCount(cat), total = totalCount(cat)
          const pct = total > 0 ? (done/total)*100 : 0
          const isOpen = !collapsed[cat]
          const catColor = pct === 100 ? '#06d6a0' : pct > 50 ? '#8b5cf6' : '#f59e0b'
          return (
            <div key={cat} style={{ borderRadius:14, background:'rgba(139,92,246,0.04)', border:'1px solid rgba(139,92,246,0.12)', overflow:'hidden' }}>
              <button onClick={() => toggleCollapse(cat)} style={{ width:'100%', padding:'14px 16px', background:'none', border:'none', cursor:'pointer', display:'flex', alignItems:'center', gap:12 }}>
                {isOpen ? <ChevronDown size={16} style={{ color:'var(--text-muted)', flexShrink:0 }} /> : <ChevronRight size={16} style={{ color:'var(--text-muted)', flexShrink:0 }} />}
                <span style={{ fontWeight:700, fontSize:'0.9rem', color:'var(--text)', flex:1, textAlign:'left' }}>{cat}</span>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  <div style={{ width:80, height:5, borderRadius:99, background:'rgba(139,92,246,0.1)', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${pct}%`, background:catColor, borderRadius:99 }} />
                  </div>
                  <span style={{ fontSize:'0.75rem', fontWeight:700, color:catColor }}>{done}/{total}</span>
                </div>
              </button>
              {isOpen && (
                <div style={{ padding:'0 16px 14px', display:'flex', flexDirection:'column', gap:6 }}>
                  {catItems.map(item => (
                    <div key={item.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:9, background: item.done ? 'rgba(6,214,160,0.06)' : 'rgba(139,92,246,0.04)', border: item.done ? '1px solid rgba(6,214,160,0.2)' : '1px solid rgba(139,92,246,0.08)' }}>
                      <button onClick={() => toggle(item.id, item.done)} style={{ width:22, height:22, borderRadius:6, border: item.done ? 'none' : '1.5px solid rgba(139,92,246,0.4)', background: item.done ? '#06d6a0' : 'transparent', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0, transition:'all 0.2s', boxShadow: item.done ? '0 0 8px rgba(6,214,160,0.5)' : 'none' }}>
                        {item.done && <Check size={12} color="#fff" />}
                      </button>
                      <span style={{ flex:1, fontSize:'0.85rem', color: item.done ? 'var(--text-muted)' : 'var(--text)', textDecoration: item.done ? 'line-through' : 'none' }}>{item.text}</span>
                      <button onClick={() => del(item.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)', opacity:0.4, padding:4 }}><X size={12} /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
