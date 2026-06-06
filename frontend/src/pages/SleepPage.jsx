import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import { Moon, Sun, Zap, Plus, X, Check, Trash2, TrendingUp } from 'lucide-react'

const ENERGY_EMOJI = ['', '😴', '😪', '😐', '😊', '⚡']
const ENERGY_LABEL = ['', 'Exhausted', 'Tired', 'Okay', 'Good', 'Great']
const ENERGY_COLOR = ['', 'text-red-400', 'text-orange-400', 'text-yellow-400', 'text-emerald-400', 'text-cyan-400']

function durColor(h) {
  if (h >= 8) return 'text-emerald-400 bg-emerald-500/15'
  if (h >= 7) return 'text-green-400 bg-green-500/15'
  if (h >= 6) return 'text-yellow-400 bg-yellow-500/15'
  return 'text-red-400 bg-red-500/15'
}

function fmtDur(h) {
  if (!h) return '—'
  const hrs = Math.floor(h); const min = Math.round((h - hrs) * 60)
  return min ? `${hrs}h ${min}m` : `${hrs}h`
}

// SVG chart — bars for duration, dots for energy
function SleepChart({ entries }) {
  if (!entries.length) return null
  const last14 = [...entries].reverse().slice(-14)
  const maxDur = Math.max(...last14.map(e => e.duration_hours || 0), 10)
  const W = 600, H = 160, PAD = 32, BAR_GAP = 4
  const barW = (W - PAD * 2) / last14.length - BAR_GAP

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H + 48}`} className="w-full min-w-[320px]" style={{ maxHeight: 220 }}>
        {/* Grid lines */}
        {[7, 8].map(h => {
          const y = PAD + H - (h / maxDur) * H
          return <line key={h} x1={PAD} x2={W - PAD} y1={y} y2={y} stroke="rgba(255,255,255,0.06)" strokeDasharray="4,4" />
        })}
        <text x={PAD - 4} y={PAD + H - (7 / maxDur) * H + 4} fill="rgba(255,255,255,0.3)" fontSize="9" textAnchor="end">7h</text>
        <text x={PAD - 4} y={PAD + H - (8 / maxDur) * H + 4} fill="rgba(255,255,255,0.3)" fontSize="9" textAnchor="end">8h</text>

        {last14.map((entry, i) => {
          const x = PAD + i * (barW + BAR_GAP)
          const dur = entry.duration_hours || 0
          const barH = (dur / maxDur) * H
          const barY = PAD + H - barH
          const energy = entry.energy_level || 3
          const energyY = PAD + H - (energy / 5) * H
          const barFill = dur >= 7 ? 'url(#goodBar)' : dur >= 6 ? '#facc15' : '#f87171'
          const dotColors = ['','#ef4444','#f97316','#facc15','#34d399','#22d3ee']

          return (
            <g key={entry.id}>
              <defs>
                <linearGradient id="goodBar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
              </defs>
              {/* Bar */}
              <rect x={x} y={barY} width={barW} height={barH} rx="3" fill={barFill} opacity="0.85" />
              {/* Duration label on hover-ish */}
              {dur > 0 && <text x={x + barW / 2} y={barY - 3} fill="rgba(255,255,255,0.5)" fontSize="8" textAnchor="middle">{fmtDur(dur)}</text>}
              {/* Energy dot */}
              <circle cx={x + barW / 2} cy={energyY} r="4" fill={dotColors[energy]} stroke="#0f0f13" strokeWidth="1.5" />
              {/* Date label */}
              <text x={x + barW / 2} y={PAD + H + 16} fill="rgba(255,255,255,0.35)" fontSize="8" textAnchor="middle">
                {entry.date?.slice(5)}
              </text>
            </g>
          )
        })}

        {/* Legend */}
        <g transform={`translate(${W - PAD - 100}, 8)`}>
          <rect width="10" height="10" rx="2" fill="#34d399" opacity="0.85" />
          <text x="14" y="9" fill="rgba(255,255,255,0.4)" fontSize="8">≥7h sleep</text>
          <circle cx="5" cy="22" r="4" fill="#22d3ee" />
          <text x="14" y="26" fill="rgba(255,255,255,0.4)" fontSize="8">energy</text>
        </g>
      </svg>
    </div>
  )
}

function LogModal({ onClose, onSave, editing }) {
  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState(editing || {
    date: today, sleep_time: '23:00', wake_time: '07:00', energy_level: 3, notes: ''
  })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  // Auto-compute duration
  const autoSleepTime = form.sleep_time, autoWakeTime = form.wake_time
  let estDur = 0
  try {
    const [sh, sm] = autoSleepTime.split(':').map(Number)
    const [wh, wm] = autoWakeTime.split(':').map(Number)
    let sMin = sh * 60 + sm, wMin = wh * 60 + wm
    if (wMin <= sMin) wMin += 1440
    estDur = Math.round(((wMin - sMin) / 60) * 10) / 10
  } catch {}

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass rounded-2xl w-full max-w-md p-6 flex flex-col gap-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg flex items-center gap-2"><Moon size={18} className="text-indigo-400" /> Log Sleep</h2>
          <button onClick={onClose} className="icon-btn"><X size={18} /></button>
        </div>

        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Date (day you woke up)</label>
          <input type="date" value={form.date} onChange={e => set('date', e.target.value)} className="input w-full" />
        </div>

        <div className="flex gap-4">
          <div className="flex-1">
            <label className="text-xs text-foreground-muted mb-1 block flex items-center gap-1"><Moon size={11} /> Sleep time</label>
            <input type="time" value={form.sleep_time} onChange={e => set('sleep_time', e.target.value)} className="input w-full" />
          </div>
          <div className="flex-1">
            <label className="text-xs text-foreground-muted mb-1 block flex items-center gap-1"><Sun size={11} /> Wake time</label>
            <input type="time" value={form.wake_time} onChange={e => set('wake_time', e.target.value)} className="input w-full" />
          </div>
        </div>

        {estDur > 0 && (
          <div className={`text-center py-2 rounded-xl text-sm font-bold ${durColor(estDur)}`}>
            Estimated: {fmtDur(estDur)}
          </div>
        )}

        <div>
          <label className="text-xs text-foreground-muted mb-2 block">Morning energy</label>
          <div className="flex gap-2 justify-center">
            {[1,2,3,4,5].map(n => (
              <button key={n} onClick={() => set('energy_level', n)}
                className={`flex flex-col items-center gap-1 w-14 py-2 rounded-xl border-2 transition-all ${form.energy_level === n ? 'border-[var(--accent)] bg-[var(--accent-light)]' : 'border-border hover:border-border-strong'}`}>
                <span className="text-xl">{ENERGY_EMOJI[n]}</span>
                <span className="text-[9px] text-foreground-muted">{ENERGY_LABEL[n]}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Notes (optional)</label>
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="e.g. woke up at 3am, had coffee late" className="input w-full resize-none" />
        </div>

        <button onClick={() => onSave(form)} className="btn-primary flex items-center justify-center gap-2">
          <Check size={16} /> {editing ? 'Save' : 'Log Sleep'}
        </button>
      </div>
    </div>
  )
}

export default function SleepPage() {
  const [entries, setEntries]   = useState([])
  const [stats, setStats]       = useState(null)
  const [loading, setLoading]   = useState(true)
  const [showAdd, setShowAdd]   = useState(false)
  const [editing, setEditing]   = useState(null)

  const load = useCallback(async () => {
    try {
      const [e, s] = await Promise.all([api.getSleep(), api.getSleepStats()])
      setEntries(e); setStats(s)
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const save = async (form) => {
    if (editing) await api.updateSleep(editing.id, form)
    else await api.logSleep(form)
    setShowAdd(false); setEditing(null); load()
  }

  const del = async (id) => {
    if (!confirm('Delete this entry?')) return
    await api.deleteSleep(id); load()
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-foreground-muted text-sm">Loading…</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Moon size={24} className="text-indigo-400" /> Sleep & Energy</h1>
          <p className="text-foreground-muted text-sm mt-1">Track sleep quality and morning energy — see what makes you productive 🌙</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Log Sleep
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Avg Sleep', value: fmtDur(stats.avg_duration), icon: Moon, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
            { label: 'Avg Energy', value: `${stats.avg_energy}/5 ${ENERGY_EMOJI[Math.round(stats.avg_energy)]}`, icon: Zap, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
            { label: '7h+ Streak', value: `${stats.streak_7h} nights`, icon: TrendingUp, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
            { label: 'Total Logs', value: stats.total_entries, icon: Sun, color: 'text-orange-400', bg: 'bg-orange-500/10' },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="glass rounded-xl p-4">
              <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
                <Icon size={18} className={color} />
              </div>
              <div className="text-xl font-bold">{value}</div>
              <div className="text-xs text-foreground-muted mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      {entries.length > 0 && (
        <div className="glass rounded-xl p-5">
          <h2 className="font-semibold mb-4 text-sm flex items-center gap-2">
            <TrendingUp size={14} /> Last 14 nights — sleep duration (bars) & energy (dots)
          </h2>
          <SleepChart entries={entries} />
        </div>
      )}

      {/* Log */}
      {entries.length === 0 ? (
        <div className="glass rounded-xl p-12 text-center text-foreground-muted">
          <Moon size={40} className="mx-auto mb-3 opacity-30" />
          <p>No sleep logged yet. Start tracking to see your patterns!</p>
        </div>
      ) : (
        <div className="glass rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-border text-xs font-semibold text-foreground-muted grid grid-cols-[1fr_auto_auto_auto_auto] gap-4">
            <span>Date</span><span>Sleep</span><span>Duration</span><span>Energy</span><span></span>
          </div>
          <div className="divide-y divide-border">
            {entries.map(e => (
              <div key={e.id} className="px-4 py-3 grid grid-cols-[1fr_auto_auto_auto_auto] gap-4 items-center hover:bg-white/3 transition-colors group">
                <div>
                  <div className="text-sm font-medium">{e.date}</div>
                  {e.notes && <div className="text-xs text-foreground-muted truncate max-w-[200px]">{e.notes}</div>}
                </div>
                <div className="text-xs text-foreground-muted">
                  {e.sleep_time && e.wake_time ? `${e.sleep_time} → ${e.wake_time}` : '—'}
                </div>
                <div className={`text-xs font-bold px-2 py-1 rounded-lg ${durColor(e.duration_hours)}`}>
                  {fmtDur(e.duration_hours)}
                </div>
                <div className={`text-sm font-semibold ${ENERGY_COLOR[e.energy_level]}`} title={ENERGY_LABEL[e.energy_level]}>
                  {ENERGY_EMOJI[e.energy_level]}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => { setEditing(e); setShowAdd(true) }} className="icon-btn"><Moon size={13} /></button>
                  <button onClick={() => del(e.id)} className="icon-btn text-red-400"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAdd && <LogModal onClose={() => { setShowAdd(false); setEditing(null) }} onSave={save} editing={editing} />}
    </div>
  )
}
