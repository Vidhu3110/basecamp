import { useState, useEffect, useRef, useCallback } from 'react'
import { Timer, Play, Pause, RotateCcw, Bell, BellOff, Coffee, Brain } from 'lucide-react'
import { useToast } from './Toast'

const DEFAULT_WORK = 25
const DEFAULT_BREAK = 5
const STORAGE_KEY = 'greenroom_pomodoro'

const PRESETS = [
  { label: '25 / 5', work: 25, break: 5 },
  { label: '50 / 10', work: 50, break: 10 },
  { label: '15 / 3', work: 15, break: 3 },
]

function clampMins(n, max = 120) {
  return Math.min(max, Math.max(1, parseInt(n, 10) || 1))
}

function clampSecs(n, max = 7200) {
  return Math.min(max, Math.max(60, parseInt(n, 10) || 60))
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.value = 880
    osc.type = 'sine'
    gain.gain.setValueAtTime(0.35, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
  } catch { /* audio unavailable */ }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function formatTime(secs) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function PomodoroTimer() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [editingTime, setEditingTime] = useState(false)
  const [timeDraft, setTimeDraft] = useState('')
  const [phase, setPhase] = useState('work')
  const [remaining, setRemaining] = useState(DEFAULT_WORK * 60)
  const [running, setRunning] = useState(false)
  const [sessions, setSessions] = useState(0)
  const [workMins, setWorkMins] = useState(DEFAULT_WORK)
  const [breakMins, setBreakMins] = useState(DEFAULT_BREAK)
  const [notifyOn, setNotifyOn] = useState(() => Notification.permission === 'granted')

  const endAtRef = useRef(null)
  const phaseRef = useRef(phase)
  const notifyRef = useRef(notifyOn)
  const sessionsRef = useRef(sessions)
  const workMinsRef = useRef(DEFAULT_WORK)
  const breakMinsRef = useRef(DEFAULT_BREAK)
  const remainingRef = useRef(remaining)
  const timeInputRef = useRef(null)

  phaseRef.current = phase
  notifyRef.current = notifyOn
  sessionsRef.current = sessions
  workMinsRef.current = workMins
  breakMinsRef.current = breakMins
  remainingRef.current = remaining

  const phaseDuration = useCallback(
    (p) => (p === 'work' ? workMinsRef.current : breakMinsRef.current) * 60,
    [],
  )

  const persist = useCallback((next) => {
    saveState({
      phase: next.phase ?? phaseRef.current,
      remaining: next.remaining ?? remainingRef.current,
      running: next.running ?? false,
      endAt: next.endAt ?? endAtRef.current,
      sessions: next.sessions ?? sessionsRef.current,
      notifyOn: next.notifyOn ?? notifyRef.current,
      workMins: next.workMins ?? workMinsRef.current,
      breakMins: next.breakMins ?? breakMinsRef.current,
    })
  }, [])

  const sendNotification = useCallback((title, body) => {
    if (notifyRef.current && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: '/icon-192.png' })
      } catch { /* ignored */ }
    }
    beep()
    toast.info(body)
  }, [toast])

  const switchPhase = useCallback((nextPhase, completedWork = false) => {
    const dur = phaseDuration(nextPhase)
    setPhase(nextPhase)
    setRemaining(dur)
    endAtRef.current = null
    setRunning(false)
    setEditingTime(false)

    if (completedWork) {
      const nextSessions = sessionsRef.current + 1
      setSessions(nextSessions)
      sessionsRef.current = nextSessions
      sendNotification('Focus block done', 'Time for a short break.')
    } else if (nextPhase === 'work') {
      sendNotification('Break over', 'Back to focus — let\'s go.')
    }

    persist({
      phase: nextPhase,
      remaining: dur,
      running: false,
      endAt: null,
      sessions: sessionsRef.current,
    })
  }, [phaseDuration, persist, sendNotification])

  // Restore from localStorage
  useEffect(() => {
    const saved = loadState()
    if (!saved) return

    const w = clampMins(saved.workMins ?? DEFAULT_WORK)
    const b = clampMins(saved.breakMins ?? DEFAULT_BREAK, 60)
    setWorkMins(w)
    setBreakMins(b)
    workMinsRef.current = w
    breakMinsRef.current = b

    setPhase(saved.phase || 'work')
    setSessions(saved.sessions || 0)
    setNotifyOn(!!saved.notifyOn)
    notifyRef.current = !!saved.notifyOn

    if (saved.running && saved.endAt) {
      const left = Math.max(0, Math.round((saved.endAt - Date.now()) / 1000))
      if (left > 0) {
        setRemaining(left)
        endAtRef.current = saved.endAt
        setRunning(true)
      } else {
        const next = saved.phase === 'work' ? 'break' : 'work'
        const dur = (next === 'work' ? w : b) * 60
        setPhase(next)
        setRemaining(dur)
      }
    } else {
      setRemaining(saved.remaining ?? (saved.phase === 'break' ? b : w) * 60)
    }
  }, [])

  // Tick
  useEffect(() => {
    if (!running || !endAtRef.current) return undefined
    const tick = () => {
      const left = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000))
      setRemaining(left)
      if (left <= 0) {
        if (phaseRef.current === 'work') {
          switchPhase('break', true)
        } else {
          switchPhase('work', false)
        }
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [running, switchPhase])

  const start = () => {
    endAtRef.current = Date.now() + remaining * 1000
    setRunning(true)
    setEditingTime(false)
    persist({ running: true, endAt: endAtRef.current, remaining })
  }

  const pause = () => {
    if (endAtRef.current) {
      const left = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000))
      setRemaining(left)
    }
    endAtRef.current = null
    setRunning(false)
    persist({ running: false, endAt: null, remaining: remainingRef.current })
  }

  const reset = () => {
    const dur = phaseDuration(phase)
    setRemaining(dur)
    endAtRef.current = null
    setRunning(false)
    setEditingTime(false)
    persist({ phase, remaining: dur, running: false, endAt: null })
  }

  const applyDurations = (work, brk) => {
    if (running) {
      toast.warning('Pause the timer before changing durations')
      return
    }
    const w = clampMins(work)
    const b = clampMins(brk, 60)
    setWorkMins(w)
    setBreakMins(b)
    workMinsRef.current = w
    breakMinsRef.current = b
    const dur = (phase === 'work' ? w : b) * 60
    setRemaining(dur)
    persist({ workMins: w, breakMins: b, remaining: dur })
  }

  const onWorkChange = (val) => {
    const w = clampMins(val)
    setWorkMins(w)
    workMinsRef.current = w
    if (!running && phase === 'work') {
      setRemaining(w * 60)
      persist({ workMins: w, remaining: w * 60 })
    } else {
      persist({ workMins: w })
    }
  }

  const onBreakChange = (val) => {
    const b = clampMins(val, 60)
    setBreakMins(b)
    breakMinsRef.current = b
    if (!running && phase === 'break') {
      setRemaining(b * 60)
      persist({ breakMins: b, remaining: b * 60 })
    } else {
      persist({ breakMins: b })
    }
  }

  const beginTimeEdit = () => {
    if (running) return
    setTimeDraft(formatTime(remaining))
    setEditingTime(true)
    setTimeout(() => timeInputRef.current?.select(), 0)
  }

  const commitTimeEdit = () => {
    setEditingTime(false)
    const match = timeDraft.trim().match(/^(\d+):(\d{1,2})$/)
    if (!match) {
      toast.warning('Use mm:ss format')
      return
    }
    const mins = parseInt(match[1], 10)
    const secs = parseInt(match[2], 10)
    if (secs >= 60) {
      toast.warning('Seconds must be under 60')
      return
    }
    const total = clampSecs(mins * 60 + secs)
    setRemaining(total)
    persist({ remaining: total })
  }

  const toggleNotify = async () => {
    if (!notifyOn) {
      if (!('Notification' in window)) {
        toast.error('Notifications not supported in this browser')
        return
      }
      const perm = await Notification.requestPermission()
      const granted = perm === 'granted'
      setNotifyOn(granted)
      notifyRef.current = granted
      if (granted) toast.success('Notifications enabled')
      else toast.warning('Notifications blocked — enable in browser settings')
      persist({ notifyOn: granted })
    } else {
      setNotifyOn(false)
      notifyRef.current = false
      persist({ notifyOn: false })
    }
  }

  const isWork = phase === 'work'
  const total = phaseDuration(phase)
  const progress = total > 0 ? 1 - remaining / total : 0
  const canEdit = !running

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={`apple-glass flex items-center gap-2 rounded-2xl px-3 py-2 border-none cursor-pointer transition-all ${
          running ? 'ring-1 ring-[rgba(var(--accent-rgb),0.35)]' : ''
        }`}
        title="Focus timer"
      >
        <span className={`flex items-center justify-center w-7 h-7 rounded-lg ${isWork ? 'bg-accent/15 text-accent' : 'bg-emerald-500/15 text-emerald-500'}`}>
          {isWork ? <Brain size={14} /> : <Coffee size={14} />}
        </span>
        <span className="font-mono text-sm font-bold tabular-nums text-foreground">{formatTime(remaining)}</span>
        {running ? <Pause size={14} className="text-foreground-muted" /> : <Timer size={14} className="text-foreground-muted" />}
      </button>

      {open && (
        <div className="apple-glass-elevated rounded-2xl p-4 w-[260px] shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted">
              {isWork ? 'Focus' : 'Break'}
            </span>
            <span className="text-[10px] font-mono text-foreground-muted">{sessions} sessions</span>
          </div>

          <div className="h-1.5 rounded-full bg-foreground/[0.06] overflow-hidden mb-4">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${isWork ? 'bg-accent' : 'bg-emerald-500'}`}
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          {editingTime && canEdit ? (
            <div className="mb-4">
              <label className="text-[9px] font-semibold text-foreground-muted uppercase block text-center mb-1.5">
                Set remaining time
              </label>
              <input
                ref={timeInputRef}
                type="text"
                value={timeDraft}
                onChange={e => setTimeDraft(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') commitTimeEdit()
                  if (e.key === 'Escape') setEditingTime(false)
                }}
                onBlur={commitTimeEdit}
                placeholder="mm:ss"
                className="apple-glass-input w-full rounded-xl px-2.5 py-2 text-2xl font-mono font-bold text-center border-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={beginTimeEdit}
              disabled={!canEdit}
              className={`w-full text-2xl font-mono font-bold text-center tabular-nums mb-4 border-none bg-transparent p-0 ${
                canEdit ? 'cursor-pointer hover:text-accent transition-colors' : 'cursor-default'
              }`}
              title={canEdit ? 'Click to set time' : undefined}
            >
              {formatTime(remaining)}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 mb-3">
            <label className="flex flex-col gap-1">
              <span className="text-[9px] font-semibold text-foreground-muted uppercase">Focus (min)</span>
              <input
                type="number"
                min={1}
                max={120}
                value={workMins}
                disabled={!canEdit}
                onChange={e => onWorkChange(e.target.value)}
                className="apple-glass-input w-full rounded-xl px-2.5 py-2 text-sm font-mono text-center border-none disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[9px] font-semibold text-foreground-muted uppercase">Break (min)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={breakMins}
                disabled={!canEdit}
                onChange={e => onBreakChange(e.target.value)}
                className="apple-glass-input w-full rounded-xl px-2.5 py-2 text-sm font-mono text-center border-none disabled:opacity-50"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-1 mb-3">
            {PRESETS.map(p => (
              <button
                key={p.label}
                type="button"
                disabled={!canEdit}
                onClick={() => applyDurations(p.work, p.break)}
                className={`lc-tag ${workMins === p.work && breakMins === p.break ? 'active' : ''} disabled:opacity-40`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2 mb-3">
            {running ? (
              <button type="button" onClick={pause} className="apple-glass-btn flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border-none cursor-pointer">
                <Pause size={13} /> Pause
              </button>
            ) : (
              <button type="button" onClick={start} className="apple-glass-btn-primary flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border-none cursor-pointer">
                <Play size={13} /> Start
              </button>
            )}
            <button type="button" onClick={reset} className="apple-glass-btn flex items-center justify-center w-9 rounded-xl border-none cursor-pointer" title="Reset">
              <RotateCcw size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleNotify}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold border-none cursor-pointer apple-glass-btn"
          >
            {notifyOn ? <Bell size={13} /> : <BellOff size={13} />}
            {notifyOn ? 'Notifications on' : 'Enable notifications'}
          </button>

          {!canEdit && (
            <p className="text-[9px] text-foreground-muted text-center mt-3">Pause to edit durations</p>
          )}
        </div>
      )}
    </div>
  )
}