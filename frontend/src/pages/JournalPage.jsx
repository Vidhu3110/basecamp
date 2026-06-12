import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { BookOpen, Save, ChevronLeft, ChevronRight, Smile, Meh, Frown, Zap, Heart } from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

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
    <PageTransition>
      <div className="max-w-3xl mx-auto pb-24">
        {/* Header */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              📓 Daily Journal
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">{entries.length} entries total</p>
          </div>
        </div>

        {/* Date nav card */}
        <Card hoverable={false} className="flex items-center justify-between mb-6 p-3.5 border border-[var(--border)] bg-[var(--surface)]">
          <Button onClick={() => navDate(-1)} variant="ghost" className="p-2">
            <ChevronLeft size={16} />
          </Button>
          <div className="text-center">
            <div className="font-heading font-bold text-[var(--text)] text-sm sm:text-base">
              {isToday ? '📅 Today' : displayDate}
            </div>
            {!isToday && <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{displayDate}</div>}
            {currentEntry && <span className="text-xs font-bold mt-1 inline-block" style={{ color: moodCfg.color }}>{moodCfg.icon} {moodCfg.label}</span>}
          </div>
          <Button onClick={() => navDate(1)} disabled={isToday} variant="ghost" className="p-2">
            <ChevronRight size={16} />
          </Button>
        </Card>

        {/* Mood selector */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {MOODS.map(m => {
            const isActive = mood === m.key
            return (
              <button 
                key={m.key} 
                onClick={() => setMood(m.key)} 
                className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer border transition-all duration-200
                  ${isActive 
                    ? 'text-white border-transparent' 
                    : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--glass-hover)] hover:text-[var(--text)]'}`}
                style={isActive ? { backgroundColor: m.color, boxShadow: `0 4px 16px ${m.color}35` } : {}}
              >
                {m.icon} {m.label}
              </button>
            )
          })}
        </div>

        {/* Editor */}
        <Input
          as="textarea"
          value={content} 
          onChange={e => setContent(e.target.value)}
          placeholder={`How was your day? What did you learn? What are you grateful for?\n\nWrite freely...`}
          className="w-full h-72 p-4 text-sm leading-relaxed"
        />

        <div className="flex justify-between items-center mt-4 mb-8">
          <span className="text-xs text-[var(--text-muted)] font-mono">
            {content.length} chars · {content.split(/\s+/).filter(Boolean).length} words
          </span>
          <Button 
            onClick={save} 
            variant={saved ? 'glass' : 'primary'}
            className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold border-none transition-all
              ${saved ? 'text-emerald-400 bg-emerald-500/10' : ''}`}
          >
            <Save size={15} />
            {saved ? 'Saved!' : 'Save Entry'}
          </Button>
        </div>

        {/* Recent entries */}
        {entries.length > 0 && (
          <div className="mt-8 border-t border-[var(--border)]/30 pt-6">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)] font-heading mb-4">Recent Entries</h3>
            <div className="space-y-2">
              {entries.slice(0, 5).map(e => {
                const m = MOODS.find(x => x.key === e.mood) || MOODS[1]
                const isCurrent = currentDate === e.date
                return (
                  <button 
                    key={e.id} 
                    onClick={() => setViewing(e.date === today ? null : e.date)}
                    className={`w-full flex items-center gap-4 p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-200
                      ${isCurrent 
                        ? 'bg-[var(--accent-light)] border-[var(--accent)]/45 shadow-sm' 
                        : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--glass-hover)]'}`}
                  >
                    <span className="text-lg shrink-0">{m.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[var(--text)]">{new Date(e.date+'T12:00').toLocaleDateString('en-IN',{weekday:'short',month:'short',day:'numeric'})}</p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate mt-1">{e.content || 'No content'}</p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 border" style={{ color: m.color, borderColor: `${m.color}25`, backgroundColor: `${m.color}10` }}>
                      {m.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
