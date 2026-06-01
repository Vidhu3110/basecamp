import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { BookOpen, Save, ChevronLeft, ChevronRight, Smile, Meh, Frown, Zap, Heart } from 'lucide-react'

const MOODS = [
  { key:'great',   label:'Great',   icon:'😄', color:'#06d6a0' },
  { key:'good',    label:'Good',    icon:'🙂', color:'#8b5cf6' },
  { key:'okay',    label:'Okay',    icon:'😐', color:'#f59e0b' },
  { key:'tired',   label:'Tired',   icon:'😔', color:'#94a3b8' },
  { key:'rough',   label:'Rough',   icon:'😤', color:'#ef4444' },
]

function getTodayStr() { return new Date().toISOString().split('T')[0] }

export default function JournalPage() {
  const [entries, setEntries] = useState([])
  const [viewing, setViewing] = useState(null) // date string
  const [content, setContent] = useState('')
  const [mood, setMood] = useState('good')
  const [saved, setSaved] = useState(false)
  const today = getTodayStr()

  useEffect(() => { load() }, [])
  useEffect(() => {
    const e = entries.find(x => x.date === (viewing || today))
    if (e) { setContent(e.content); setMood(e.mood) }
    else { setContent(''); setMood('good') }
  }, [viewing, entries])

  const load = async () => {
    const res = await api.get('/journal')
    if (res.ok) setEntries(await res.json())
  }

  const save = async () => {
    const date = viewing || today
    const existing = entries.find(x => x.date === date)
    if (existing) await api.put(`/journal/${existing.id}`, { content, mood })
    else await api.post('/journal', { date, content, mood })
    setSaved(true); setTimeout(() => setSaved(false), 2000); load()
  }

  const currentDate = viewing || today
  const currentEntry = entries.find(x => x.date === currentDate)
  const navDate = (dir) => {
    const d = new Date(currentDate + 'T12:00')
    d.setDate(d.getDate() + dir)
    const ds = d.toISOString().split('T')[0]
    if (ds <= today) setViewing(ds === today ? null : ds)
  }
  const displayDate = new Date(currentDate + 'T12:00').toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' })
  const isToday = !viewing || viewing === today

  const moodCfg = MOODS.find(m => m.key === mood) || MOODS[1]

  return (
    <div style={{ maxWidth:720, margin:'0 auto' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text)', letterSpacing:'-0.03em' }}>📓 Daily Journal</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.875rem', marginTop:4 }}>{entries.length} entries total</p>
        </div>
      </div>

      {/* Date nav */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20, padding:'12px 16px', borderRadius:14, background:'rgba(139,92,246,0.06)', border:'1px solid rgba(139,92,246,0.15)' }}>
        <button onClick={() => navDate(-1)} style={{ width:34,height:34,borderRadius:9,background:'rgba(139,92,246,0.1)',border:'1px solid rgba(139,92,246,0.2)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'var(--text-muted)' }}>
          <ChevronLeft size={16} />
        </button>
        <div style={{ textAlign:'center' }}>
          <div style={{ fontWeight:700, color:'var(--text)', fontSize:'0.95rem' }}>
            {isToday ? '📅 Today' : displayDate}
          </div>
          {!isToday && <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:2 }}>{displayDate}</div>}
          {currentEntry && <span style={{ fontSize:'0.75rem', color:moodCfg.color, fontWeight:600 }}>{moodCfg.icon} {moodCfg.label}</span>}
        </div>
        <button onClick={() => navDate(1)} disabled={isToday} style={{ width:34,height:34,borderRadius:9,background:isToday?'rgba(139,92,246,0.04)':'rgba(139,92,246,0.1)',border:'1px solid rgba(139,92,246,0.2)',cursor:isToday?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:isToday?'var(--text-muted-2)':'var(--text-muted)',opacity:isToday?0.4:1 }}>
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Mood selector */}
      <div style={{ display:'flex', gap:8, marginBottom:20, flexWrap:'wrap' }}>
        {MOODS.map(m => (
          <button key={m.key} onClick={() => setMood(m.key)} style={{
            padding:'8px 16px', borderRadius:99, fontSize:'0.85rem', fontWeight:600, cursor:'pointer', border:'none',
            background: mood === m.key ? m.color : 'rgba(139,92,246,0.08)',
            color: mood === m.key ? '#fff' : 'var(--text-muted)',
            boxShadow: mood === m.key ? `0 4px 16px ${m.color}55` : 'none',
            transition:'all 0.2s',
          }}>{m.icon} {m.label}</button>
        ))}
      </div>

      {/* Editor */}
      <textarea
        value={content} onChange={e => setContent(e.target.value)}
        placeholder={`How was your day? What did you learn? What are you grateful for?\n\nWrite freely...`}
        style={{
          width:'100%', minHeight:280, padding:'18px', borderRadius:16,
          border:'1px solid rgba(139,92,246,0.2)', background:'rgba(139,92,246,0.05)',
          color:'var(--text)', fontSize:'0.9rem', lineHeight:1.7, resize:'vertical',
          outline:'none', fontFamily:'inherit', transition:'border-color 0.2s',
        }}
        onFocus={e => e.target.style.borderColor='rgba(139,92,246,0.5)'}
        onBlur={e => e.target.style.borderColor='rgba(139,92,246,0.2)'}
      />

      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:14 }}>
        <span style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>{content.length} chars · {content.split(/\s+/).filter(Boolean).length} words</span>
        <button onClick={save} style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 20px', borderRadius:10, background: saved ? '#06d6a0' : 'linear-gradient(135deg, #7c3aed, #a855f7)', color:'#fff', border:'none', cursor:'pointer', fontWeight:600, fontSize:'0.875rem', transition:'all 0.3s', boxShadow: saved ? '0 4px 16px rgba(6,214,160,0.4)' : '0 4px 16px rgba(124,58,237,0.4)' }}>
          <Save size={15} />
          {saved ? 'Saved!' : 'Save Entry'}
        </button>
      </div>

      {/* Recent entries */}
      {entries.length > 0 && (
        <div style={{ marginTop:28 }}>
          <h3 style={{ fontSize:'0.78rem', fontWeight:700, color:'var(--text-muted)', letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:12 }}>Recent Entries</h3>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {entries.slice(0,5).map(e => {
              const m = MOODS.find(x => x.key === e.mood) || MOODS[1]
              return (
                <button key={e.id} onClick={() => setViewing(e.date === today ? null : e.date)}
                  style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 14px', borderRadius:12, background: currentDate === e.date ? 'rgba(139,92,246,0.1)' : 'rgba(139,92,246,0.04)', border:`1px solid ${currentDate === e.date ? 'rgba(139,92,246,0.3)' : 'rgba(139,92,246,0.1)'}`, cursor:'pointer', textAlign:'left', transition:'all 0.2s' }}>
                  <span style={{ fontSize:'1.2rem' }}>{m.icon}</span>
                  <div style={{ flex:1 }}>
                    <p style={{ fontSize:'0.82rem', fontWeight:600, color:'var(--text)' }}>{new Date(e.date+'T12:00').toLocaleDateString('en-IN',{weekday:'short',month:'short',day:'numeric'})}</p>
                    <p style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:400 }}>{e.content || 'No content'}</p>
                  </div>
                  <span style={{ fontSize:'0.68rem', fontWeight:600, color:m.color, padding:'2px 8px', borderRadius:99, background:`${m.color}15` }}>{m.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
