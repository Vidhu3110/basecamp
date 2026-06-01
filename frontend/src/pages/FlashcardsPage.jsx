import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { Plus, X, RotateCcw, ChevronLeft, ChevronRight, Check, BookOpen } from 'lucide-react'

export default function FlashcardsPage() {
  const [cards, setCards] = useState([])
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ front:'', back:'', tags:'' })
  const [filter, setFilter] = useState('all') // all | pending | done
  const [studyMode, setStudyMode] = useState(false)

  useEffect(() => { load() }, [])
  const load = async () => {
    const res = await api.get('/flashcards')
    if (res.ok) setCards(await res.json())
  }

  const displayed = filter === 'all' ? cards : filter === 'done' ? cards.filter(c => c.ease >= 3) : cards.filter(c => c.ease < 3)

  const next = () => { setFlipped(false); setTimeout(() => setIdx(i => (i+1) % Math.max(displayed.length,1)), 100) }
  const prev = () => { setFlipped(false); setTimeout(() => setIdx(i => (i-1+displayed.length) % Math.max(displayed.length,1)), 100) }

  const rate = async (ease) => {
    const card = displayed[idx]
    if (!card) return
    await api.put(`/flashcards/${card.id}`, { ease })
    load(); next()
  }

  const add = async (e) => {
    e.preventDefault()
    await api.post('/flashcards', { front: form.front, back: form.back, tags: form.tags })
    setForm({ front:'', back:'', tags:'' }); setShowAdd(false); load()
  }

  const del = async (id) => { await api.delete(`/flashcards/${id}`); load() }

  const card = displayed[idx]

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text)', letterSpacing:'-0.03em' }}>🎴 Flashcards</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.875rem', marginTop:4 }}>{cards.length} cards · {cards.filter(c=>c.ease>=3).length} mastered</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={() => setStudyMode(!studyMode)} style={{ padding:'9px 16px', borderRadius:10, background: studyMode ? '#8b5cf6' : 'rgba(139,92,246,0.1)', color: studyMode ? '#fff' : 'var(--text-muted)', border:'1px solid rgba(139,92,246,0.2)', cursor:'pointer', fontWeight:600, fontSize:'0.85rem' }}>
            {studyMode ? '📚 Study' : '📋 Browse'}
          </button>
          <button onClick={() => setShowAdd(true)} style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 16px', borderRadius:10, background:'linear-gradient(135deg, #7c3aed, #a855f7)', color:'#fff', border:'none', cursor:'pointer', fontWeight:600, fontSize:'0.85rem', boxShadow:'0 4px 16px rgba(124,58,237,0.4)' }}>
            <Plus size={16} /> Add Card
          </button>
        </div>
      </div>

      {/* Add modal */}
      {showAdd && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', backdropFilter:'blur(8px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:100 }}>
          <div style={{ background:'var(--bg-2)', border:'1px solid rgba(139,92,246,0.3)', borderRadius:20, padding:28, width:'100%', maxWidth:480 }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:20 }}>
              <h3 style={{ fontWeight:700, color:'var(--text)' }}>New Flashcard</h3>
              <button onClick={() => setShowAdd(false)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)' }}><X size={18} /></button>
            </div>
            <form onSubmit={add} style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <textarea value={form.front} onChange={e => setForm({...form,front:e.target.value})} placeholder="Front (Question / Term)" required
                style={{ padding:'12px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none', resize:'vertical', minHeight:80, fontFamily:'inherit' }} />
              <textarea value={form.back} onChange={e => setForm({...form,back:e.target.value})} placeholder="Back (Answer / Definition)" required
                style={{ padding:'12px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none', resize:'vertical', minHeight:80, fontFamily:'inherit' }} />
              <input value={form.tags} onChange={e => setForm({...form,tags:e.target.value})} placeholder="Tags (e.g. DP, Graph, OS)"
                style={{ padding:'10px 14px', borderRadius:10, border:'1px solid rgba(139,92,246,0.25)', background:'rgba(139,92,246,0.08)', color:'var(--text)', fontSize:'0.9rem', outline:'none' }} />
              <button type="submit" style={{ padding:'11px', borderRadius:10, background:'linear-gradient(135deg, #7c3aed, #a855f7)', color:'#fff', border:'none', cursor:'pointer', fontWeight:700 }}>Add Flashcard</button>
            </form>
          </div>
        </div>
      )}

      {cards.length === 0 ? (
        <div style={{ textAlign:'center', padding:'60px 0', color:'var(--text-muted)' }}>
          <BookOpen size={40} style={{ margin:'0 auto 12px', opacity:0.3 }} />
          <p style={{ fontWeight:600 }}>No flashcards yet</p>
          <p style={{ fontSize:'0.82rem', marginTop:4 }}>Add cards for DS/Algo patterns, OS concepts, etc.</p>
        </div>
      ) : studyMode ? (
        // Study mode - card flip
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:20 }}>
          {/* Filter */}
          <div style={{ display:'flex', gap:8 }}>
            {['all','pending','done'].map(f => (
              <button key={f} onClick={() => { setFilter(f); setIdx(0); setFlipped(false) }} style={{ padding:'6px 16px', borderRadius:99, fontSize:'0.8rem', fontWeight:600, cursor:'pointer', border:'none', background: filter===f ? '#8b5cf6' : 'rgba(139,92,246,0.1)', color: filter===f ? '#fff' : 'var(--text-muted)', textTransform:'capitalize' }}>{f}</button>
            ))}
          </div>
          <p style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>{idx+1} / {displayed.length}</p>

          {card ? (
            <>
              {/* Card */}
              <div onClick={() => setFlipped(!flipped)} style={{
                width:'100%', maxWidth:500, minHeight:240, cursor:'pointer',
                borderRadius:20, padding:32, textAlign:'center',
                background: flipped ? 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(168,85,247,0.1))' : 'rgba(139,92,246,0.06)',
                border:`1px solid ${flipped ? 'rgba(139,92,246,0.4)' : 'rgba(139,92,246,0.15)'}`,
                display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:12,
                transition:'all 0.3s', boxShadow: flipped ? '0 0 40px rgba(124,58,237,0.2)' : 'none',
              }}>
                <span style={{ fontSize:'0.7rem', fontWeight:600, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em' }}>
                  {flipped ? '✅ Answer' : '❓ Question'}
                </span>
                <p style={{ fontSize:'1.05rem', color:'var(--text)', lineHeight:1.6 }}>
                  {flipped ? card.back : card.front}
                </p>
                {card.tags && <span style={{ fontSize:'0.72rem', color:'#8b5cf6', background:'rgba(139,92,246,0.12)', padding:'3px 10px', borderRadius:99 }}>{card.tags}</span>}
                {!flipped && <p style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:8 }}>Click to reveal answer</p>}
              </div>

              {/* Navigation & rating */}
              <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                <button onClick={prev} style={{ width:40,height:40,borderRadius:10,background:'rgba(139,92,246,0.1)',border:'1px solid rgba(139,92,246,0.2)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text-muted)' }}><ChevronLeft size={18} /></button>
                {flipped && (
                  <>
                    <button onClick={() => rate(1)} style={{ padding:'10px 20px', borderRadius:10, background:'rgba(239,68,68,0.15)', border:'1px solid rgba(239,68,68,0.3)', color:'#ef4444', cursor:'pointer', fontWeight:600, fontSize:'0.85rem' }}>Hard</button>
                    <button onClick={() => rate(2)} style={{ padding:'10px 20px', borderRadius:10, background:'rgba(245,158,11,0.15)', border:'1px solid rgba(245,158,11,0.3)', color:'#f59e0b', cursor:'pointer', fontWeight:600, fontSize:'0.85rem' }}>Okay</button>
                    <button onClick={() => rate(4)} style={{ padding:'10px 20px', borderRadius:10, background:'rgba(6,214,160,0.15)', border:'1px solid rgba(6,214,160,0.3)', color:'#06d6a0', cursor:'pointer', fontWeight:600, fontSize:'0.85rem' }}>Easy ✓</button>
                  </>
                )}
                {!flipped && <button onClick={next} style={{ padding:'10px 24px', borderRadius:10, background:'rgba(139,92,246,0.1)', border:'1px solid rgba(139,92,246,0.2)', color:'var(--text-muted)', cursor:'pointer', fontWeight:600, fontSize:'0.85rem' }}>Skip →</button>}
                <button onClick={next} style={{ width:40,height:40,borderRadius:10,background:'rgba(139,92,246,0.1)',border:'1px solid rgba(139,92,246,0.2)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text-muted)' }}><ChevronRight size={18} /></button>
              </div>
            </>
          ) : <p style={{ color:'var(--text-muted)' }}>No cards in this filter</p>}
        </div>
      ) : (
        // Browse mode
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))', gap:14 }}>
          {cards.map(c => (
            <div key={c.id} style={{ borderRadius:14, padding:18, background:'rgba(139,92,246,0.05)', border:`1px solid ${c.ease >= 3 ? 'rgba(6,214,160,0.25)' : 'rgba(139,92,246,0.15)'}` }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                <span style={{ fontSize:'0.68rem', fontWeight:600, color: c.ease >= 3 ? '#06d6a0' : '#8b5cf6', background: c.ease >= 3 ? 'rgba(6,214,160,0.1)' : 'rgba(139,92,246,0.1)', padding:'2px 8px', borderRadius:99 }}>{c.ease >= 3 ? 'Mastered' : 'Learning'}</span>
                <button onClick={() => del(c.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)', opacity:0.5 }}><X size={13} /></button>
              </div>
              <p style={{ fontSize:'0.85rem', fontWeight:600, color:'var(--text)', marginBottom:8 }}>{c.front}</p>
              <p style={{ fontSize:'0.78rem', color:'var(--text-muted)', borderTop:'1px solid rgba(139,92,246,0.1)', paddingTop:8 }}>{c.back}</p>
              {c.tags && <span style={{ display:'inline-block', marginTop:8, fontSize:'0.68rem', color:'#8b5cf6', background:'rgba(139,92,246,0.1)', padding:'2px 8px', borderRadius:99 }}>{c.tags}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
