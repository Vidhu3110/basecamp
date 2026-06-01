import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Pause, RotateCcw, Coffee, Brain, Settings, Bell, BellOff } from 'lucide-react'

const PRESETS = [
  { label: 'Pomodoro', work: 25, break: 5, color: '#ef4444' },
  { label: 'Short',    work: 15, break: 3, color: '#f59e0b' },
  { label: 'Long',     work: 50, break: 10, color: '#8b5cf6' },
]

// Simple beep using Web Audio API — no file needed
function beep(freq = 880, duration = 0.3, vol = 0.4) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain); gain.connect(ctx.destination)
    osc.frequency.value = freq
    osc.type = 'sine'
    gain.gain.setValueAtTime(vol, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    osc.start(); osc.stop(ctx.currentTime + duration)
  } catch {}
}

export default function PomodoroPage() {
  const [preset, setPreset]           = useState(0)
  const [phase, setPhase]             = useState('work')
  const [seconds, setSeconds]         = useState(PRESETS[0].work * 60)
  const [running, setRunning]         = useState(false)
  const [sessions, setSessions]       = useState(0)
  const [customWork, setCustomWork]   = useState(25)
  const [customBreak, setCustomBreak] = useState(5)
  const [showSettings, setShowSettings] = useState(false)
  const [notifEnabled, setNotifEnabled] = useState(false)
  const intervalRef  = useRef(null)
  const originalTitle = useRef(document.title)

  const cfg = preset === 3
    ? { work: customWork, break: customBreak, color: '#06d6a0', label: 'Custom' }
    : PRESETS[preset]
  const totalSecs = phase === 'work' ? cfg.work * 60 : cfg.break * 60
  const pct  = 1 - seconds / totalSecs
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60

  // Update browser tab title while running
  useEffect(() => {
    if (running) {
      document.title = `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')} ${phase === 'work' ? '🍅' : '☕'} Base Camp`
    } else {
      document.title = originalTitle.current
    }
  }, [running, mins, secs, phase])

  // Restore on unmount
  useEffect(() => () => { document.title = originalTitle.current }, [])

  const notify = useCallback((title, body) => {
    beep(phase === 'work' ? 660 : 440, 0.4)
    if (notifEnabled && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/favicon.ico', silent: true })
    }
  }, [notifEnabled, phase])

  const requestNotifPermission = async () => {
    if ('Notification' in window) {
      const perm = await Notification.requestPermission()
      setNotifEnabled(perm === 'granted')
    }
  }

  const toggleNotif = () => {
    if (!notifEnabled) requestNotifPermission()
    else setNotifEnabled(false)
  }

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            clearInterval(intervalRef.current)
            setRunning(false)
            if (phase === 'work') {
              setSessions(n => n + 1)
              setPhase('break')
              notify('🍅 Focus session done!', `Time for a ${cfg.break}min break. Great work!`)
              return cfg.break * 60
            } else {
              setPhase('work')
              notify('☕ Break over!', `Back to focus — ${cfg.work}min session starting.`)
              return cfg.work * 60
            }
          }
          return s - 1
        })
      }, 1000)
    } else clearInterval(intervalRef.current)
    return () => clearInterval(intervalRef.current)
  }, [running, phase, cfg.work, cfg.break, notify])

  const reset = () => { setRunning(false); setPhase('work'); setSeconds(cfg.work * 60) }
  const switchPreset = (i) => { setPreset(i); setRunning(false); setPhase('work'); setSeconds((i === 3 ? customWork : PRESETS[i].work) * 60) }
  const skipPhase = () => { setPhase(phase === 'work' ? 'break' : 'work'); setRunning(false); setSeconds((phase === 'work' ? cfg.break : cfg.work) * 60) }

  const size = 220, stroke = 14, r = (size - stroke) / 2, circ = 2 * Math.PI * r

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '8px 0' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em' }}>🍅 Pomodoro Timer</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 4 }}>Focus sessions to boost productivity</p>
      </div>

      {/* Preset tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 28, flexWrap: 'wrap' }}>
        {[...PRESETS, { label: 'Custom', color: '#06d6a0' }].map((p, i) => (
          <button key={i} onClick={() => switchPreset(i)} style={{
            padding: '8px 18px', borderRadius: 99, fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', border: 'none',
            background: preset === i ? cfg.color : 'rgba(139,92,246,0.08)',
            color: preset === i ? '#fff' : 'var(--text-muted)',
            boxShadow: preset === i ? `0 4px 16px ${cfg.color}55` : 'none',
            transition: 'all 0.2s',
          }}>{p.label}{i < 3 ? ` (${p.work}/${p.break})` : ''}</button>
        ))}
        <button onClick={() => setShowSettings(!showSettings)} style={{ marginLeft: 'auto', background: 'none', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 99, padding: '8px 14px', cursor: 'pointer', color: 'var(--text-muted)' }}>
          <Settings size={14} />
        </button>
        <button onClick={toggleNotif} title={notifEnabled ? 'Disable notifications' : 'Enable notifications'}
          style={{ background: 'none', border: `1px solid ${notifEnabled ? 'rgba(139,92,246,0.5)' : 'rgba(139,92,246,0.2)'}`, borderRadius: 99, padding: '8px 14px', cursor: 'pointer', color: notifEnabled ? '#8b5cf6' : 'var(--text-muted)' }}>
          {notifEnabled ? <Bell size={14} /> : <BellOff size={14} />}
        </button>
      </div>

      {/* Custom settings */}
      {showSettings && preset === 3 && (
        <div style={{ display: 'flex', gap: 16, marginBottom: 24, padding: 16, borderRadius: 12, background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.15)' }}>
          <label style={{ flex: 1, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Work (min)
            <input type="number" value={customWork} onChange={e => setCustomWork(+e.target.value)} min={1} max={120}
              style={{ display: 'block', width: '100%', marginTop: 6, padding: '8px 12px', borderRadius: 8, border: '1px solid rgba(139,92,246,0.2)', background: 'rgba(139,92,246,0.08)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none' }} />
          </label>
          <label style={{ flex: 1, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Break (min)
            <input type="number" value={customBreak} onChange={e => setCustomBreak(+e.target.value)} min={1} max={60}
              style={{ display: 'block', width: '100%', marginTop: 6, padding: '8px 12px', borderRadius: 8, border: '1px solid rgba(139,92,246,0.2)', background: 'rgba(139,92,246,0.08)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none' }} />
          </label>
        </div>
      )}

      {/* Timer ring */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
        <div style={{ position: 'relative' }}>
          <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(139,92,246,0.1)" strokeWidth={stroke} />
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={cfg.color} strokeWidth={stroke}
              strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
              style={{ transition: 'stroke-dasharray 0.5s ease', filter: `drop-shadow(0 0 12px ${cfg.color}88)` }} />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.75rem', fontWeight: 600, color: cfg.color, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {phase === 'work' ? <Brain size={14} /> : <Coffee size={14} />}
              {phase === 'work' ? 'Focus' : 'Break'}
            </div>
            <div style={{ fontSize: '3.2rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.04em', lineHeight: 1 }}>
              {String(mins).padStart(2,'0')}:{String(secs).padStart(2,'0')}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Session #{sessions + 1}</div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <button onClick={reset} style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            <RotateCcw size={18} />
          </button>
          <button onClick={() => setRunning(!running)} style={{
            width: 72, height: 72, borderRadius: '50%', cursor: 'pointer', border: 'none',
            background: `linear-gradient(135deg, ${cfg.color}, ${cfg.color}cc)`,
            boxShadow: `0 8px 32px ${cfg.color}55`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
            transition: 'all 0.2s',
          }}>
            {running ? <Pause size={28} /> : <Play size={28} style={{ marginLeft: 3 }} />}
          </button>
          <button onClick={() => { setPhase(phase === 'work' ? 'break' : 'work'); setRunning(false); setSeconds((phase === 'work' ? cfg.break : cfg.work) * 60) }}
            style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>
            {phase === 'work' ? <Coffee size={18} /> : <Brain size={18} />}
          </button>
        </div>

        {/* Stats */}
        <div style={{ display: 'flex', gap: 24, padding: '16px 32px', borderRadius: 16, background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.12)' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: cfg.color }}>{sessions}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sessions</div>
          </div>
          <div style={{ width: 1, background: 'rgba(139,92,246,0.15)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#8b5cf6' }}>{Math.round(sessions * cfg.work)}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Min Focused</div>
          </div>
          <div style={{ width: 1, background: 'rgba(139,92,246,0.15)' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#06d6a0' }}>{Math.ceil(sessions / 4)}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Long Breaks</div>
          </div>
        </div>
      </div>
    </div>
  )
}
