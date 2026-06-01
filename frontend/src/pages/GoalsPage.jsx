import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { Plus, Trophy, Target, X, Pencil, Check, Trash2 } from 'lucide-react'

const COLORS = ['#8b5cf6','#ec4899','#06d6a0','#f59e0b','#3b82f6','#ef4444','#06b6d4']

export default function GoalsPage() {
  const [goals, setGoals] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ title:'', target:100, current:0, unit:'', deadline:'', color: COLORS[0] })

  useEffect(() => { load() }, [])
  const load = async () => {
    const res = await api.get('/goals')
    if (res.ok) setGoals(await res.json())
  }

  const save = async (e) => {
    e.preventDefault()
    const res = editing
      ? await api.put(`/goals/${editing}`, form)
      : await api.post('/goals', form)
    if (res.ok) { setShowAdd(false); setEditing(null); setForm({ title:'', target:100, current:0, unit:'', deadline:'', color: COLORS[0] }); load() }
  }

  const updateProgress = async (id, delta) => {
    const g = goals.find(x => x.id === id)
    if (!g) return
    const newVal = Math.min(Math.max(0, g.current + delta), g.target)
    await api.put(`/goals/${id}`, { ...g, current: newVal })
    load()
  }

  const del = async (id) => { await api.delete(`/goals/${id}`); load() }

  const openEdit = (g) => { setForm({ title: g.title, target: g.target, current: g.current, unit: g.unit, deadline: g.deadline || '', color: g.color }); setEditing(g.id); setShowAdd(true) }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em' }}>🏆 Goals</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 4 }}>Track your big objectives</p>
        </div>
        <button onClick={() => { setEditing(null); setForm({ title:'', target:100, current:0, unit:'', deadline:'', color: COLORS[0] }); setShowAdd(true) }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 10, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem', boxShadow: '0 4px 16px rgba(124,58,237,0.4)' }}>
          <Plus size={16} /> New Goal
        </button>
      </div>

      {/* Modal */}
      {showAdd && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-2)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 20, padding: 28, width: '100%', maxWidth: 440 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 style={{ fontWeight: 700, color: 'var(--text)' }}>{editing ? 'Edit Goal' : 'New Goal'}</h3>
              <button onClick={() => { setShowAdd(false); setEditing(null) }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={18} /></button>
            </div>
            <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[['title','Title','text'],['target','Target value','number'],['current','Current value','number'],['unit','Unit (e.g. problems, km)','text']].map(([k,pl,t]) => (
                <input key={k} type={t} placeholder={pl} value={form[k]} onChange={e => setForm({...form,[k]: t==='number' ? +e.target.value : e.target.value})} required={k==='title'}
                  style={{ padding:'10px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none' }} />
              ))}
              <input type="date" placeholder="Deadline" value={form.deadline} onChange={e => setForm({...form, deadline: e.target.value})}
                style={{ padding:'10px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none' }} />
              <div style={{ display: 'flex', gap: 8 }}>
                {COLORS.map(c => <button type="button" key={c} onClick={() => setForm({...form,color:c})} style={{ width:28,height:28,borderRadius:'50%',background:c,border:`3px solid ${form.color===c?'white':'transparent'}`,cursor:'pointer',boxShadow:form.color===c?`0 0 8px ${c}`:'none' }} />)}
              </div>
              <button type="submit" style={{ padding:'11px', borderRadius:10, background:'linear-gradient(135deg, #7c3aed, #a855f7)', color:'#fff', border:'none', cursor:'pointer', fontWeight:700 }}>
                {editing ? 'Update' : 'Add Goal'}
              </button>
            </form>
          </div>
        </div>
      )}

      {goals.length === 0 ? (
        <div style={{ textAlign:'center', padding:'60px 0', color:'var(--text-muted)' }}>
          <Trophy size={40} style={{ margin:'0 auto 12px', opacity:0.3 }} />
          <p style={{ fontWeight:600 }}>No goals yet</p>
          <p style={{ fontSize:'0.82rem', marginTop:4 }}>Set your first goal to start tracking progress</p>
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))', gap:16 }}>
          {goals.map(g => {
            const pct = g.target > 0 ? Math.min((g.current / g.target) * 100, 100) : 0
            const done = g.current >= g.target
            const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline) - new Date()) / 86400000) : null
            return (
              <div key={g.id} style={{ borderRadius:16, padding:20, background:'rgba(139,92,246,0.05)', border:`1px solid ${done ? g.color + '44' : 'rgba(139,92,246,0.15)'}`, transition:'all 0.2s' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:14 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <div style={{ width:36,height:36,borderRadius:10,background:`${g.color}22`,display:'flex',alignItems:'center',justifyContent:'center' }}>
                      {done ? <Check size={16} style={{ color:g.color }} /> : <Target size={16} style={{ color:g.color }} />}
                    </div>
                    <div>
                      <p style={{ fontWeight:700, fontSize:'0.9rem', color:'var(--text)' }}>{g.title}</p>
                      {daysLeft !== null && <p style={{ fontSize:'0.7rem', color: daysLeft < 7 ? '#ef4444' : 'var(--text-muted)', marginTop:2 }}>{daysLeft > 0 ? `${daysLeft}d left` : 'Overdue'}</p>}
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:4 }}>
                    <button onClick={() => openEdit(g)} style={{ width:28,height:28,borderRadius:7,background:'none',border:'1px solid rgba(139,92,246,0.2)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text-muted)' }}><Pencil size={12} /></button>
                    <button onClick={() => del(g.id)} style={{ width:28,height:28,borderRadius:7,background:'none',border:'1px solid rgba(239,68,68,0.2)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'#ef4444' }}><Trash2 size={12} /></button>
                  </div>
                </div>
                <div style={{ marginBottom:12 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                    <span style={{ fontSize:'0.72rem', color:'var(--text-muted)' }}>Progress</span>
                    <span style={{ fontSize:'0.72rem', fontWeight:700, color:g.color }}>{g.current} / {g.target} {g.unit}</span>
                  </div>
                  <div style={{ height:8, borderRadius:99, background:'rgba(139,92,246,0.1)', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${pct}%`, background:`linear-gradient(90deg, ${g.color}, ${g.color}cc)`, borderRadius:99, transition:'width 0.8s ease', boxShadow:`0 0 10px ${g.color}44` }} />
                  </div>
                  <div style={{ display:'flex', justifyContent:'space-between', marginTop:4 }}>
                    <span style={{ fontSize:'0.68rem', color:'var(--text-muted)' }}>{Math.round(pct)}% complete</span>
                    {done && <span style={{ fontSize:'0.68rem', fontWeight:700, color:g.color }}>✓ Done!</span>}
                  </div>
                </div>
                <div style={{ display:'flex', gap:8 }}>
                  <button onClick={() => updateProgress(g.id, -1)} style={{ flex:1, padding:'7px', borderRadius:8, background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.2)', cursor:'pointer', color:'#ef4444', fontSize:'1rem', fontWeight:700 }}>−</button>
                  <button onClick={() => updateProgress(g.id, 1)} style={{ flex:1, padding:'7px', borderRadius:8, background:`${g.color}15`, border:`1px solid ${g.color}44`, cursor:'pointer', color:g.color, fontSize:'1rem', fontWeight:700 }}>+</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
