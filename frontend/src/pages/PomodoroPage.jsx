import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Play, Pause, RotateCcw, Coffee, Brain, Settings, Bell, BellOff,
  Volume2, VolumeX, Music, Sparkles, Compass, HelpCircle, ArrowRight, Heart, Info
} from 'lucide-react'

const PRESETS = [
  { label: 'Pomodoro', work: 25, break: 5, color: '#557a6b', rgb: '85, 122, 107', description: 'Deep study focus' },
  { label: 'Short Break', work: 15, break: 3, color: '#7c6a96', rgb: '124, 106, 150', description: 'Quick restorative pause' },
  { label: 'Long Break', work: 50, break: 10, color: '#4a7b8c', rgb: '74, 123, 140', description: 'Extended mindfulness' },
]

const AUDIO_PRESETS = [
  { name: '🌸 Mellow Lofi Beats', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', desc: 'Chill beats for focus' },
  { name: '🌧️ Rainy Afternoon', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', desc: 'Melancholy ambient rainfall style' },
  { name: '🍃 Forest Wind', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3', desc: 'Serene nature and breeze style' },
  { name: '🌌 Cosmic Focus', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3', desc: 'Deep cosmic synthesizers hum' },
]

const MINDFUL_QUOTES = [
  "Your mind is like water. When it's turbulent, it's difficult to see. When it's calm, everything becomes clear.",
  "Focus is not about forcing attention; it is about letting distractions go.",
  "Do not hurry; do not worry. You are right where you need to be in this moment.",
  "Breathe in calm, breathe out tension. Let your work flow naturally.",
  "Quiet progress is still progress. Every small step counts.",
  "Peace is a practice, not a destination. Take this moment for yourself.",
  "In the middle of difficulty lies opportunity. Work gently, work consistently.",
  "Simplicity is the ultimate sophistication. Clear your mind, focus on one thing.",
  "Be like a tree. Let the dead leaves drop. Stand tall, ground yourself.",
  "The present moment is filled with joy and happiness. If you are attentive, you will see it."
]

// Simple beep using Web Audio API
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
  const [preset, setPreset]             = useState(0)
  const [phase, setPhase]               = useState('work')
  const [seconds, setSeconds]           = useState(PRESETS[0].work * 60)
  const [running, setRunning]           = useState(false)
  const [sessions, setSessions]         = useState(0)
  const [customWork, setCustomWork]     = useState(25)
  const [customBreak, setCustomBreak]   = useState(5)
  const [showSettings, setShowSettings] = useState(false)
  const [notifEnabled, setNotifEnabled] = useState(false)
  
  // Audio state
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [selectedTrack, setSelectedTrack] = useState(0)
  const [volume, setVolume]             = useState(0.4)
  const [prevVolume, setPrevVolume]     = useState(0.4)
  const [autoPauseOnBreak, setAutoPauseOnBreak] = useState(true)
  const [customUrl, setCustomUrl]       = useState('')
  const [quoteIndex, setQuoteIndex]     = useState(0)

  const intervalRef  = useRef(null)
  const audioRef     = useRef(null)
  const originalTitle = useRef(document.title)

  const cfg = preset === 3
    ? { work: customWork, break: customBreak, color: '#b28d76', rgb: '178, 141, 118', label: 'Custom', description: 'Your personal rhythm' }
    : PRESETS[preset]
  const totalSecs = phase === 'work' ? cfg.work * 60 : cfg.break * 60
  const pct  = 1 - seconds / totalSecs
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60

  // Mindful quote selection
  const rotateQuote = () => {
    setQuoteIndex(prev => {
      let next = Math.floor(Math.random() * MINDFUL_QUOTES.length);
      while (next === prev && MINDFUL_QUOTES.length > 1) {
        next = Math.floor(Math.random() * MINDFUL_QUOTES.length);
      }
      return next;
    });
  }

  // Update browser tab title
  useEffect(() => {
    if (running) {
      document.title = `${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')} ${phase === 'work' ? '🌿' : '☕'} Calm Base Camp`
    } else {
      document.title = originalTitle.current
    }
  }, [running, mins, secs, phase])

  // Restore on unmount
  useEffect(() => () => { document.title = originalTitle.current }, [])

  // Notification helper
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

  // Timer loop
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
              notify('🌿 Focus session done!', `Time for a ${cfg.break}min break. Great work!`)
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

  // Audio operations
  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.volume = volume
  }, [volume])

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.load()
    if (musicPlaying) {
      // Browser safety catch for Autoplay policy
      const playPromise = audioRef.current.play()
      if (playPromise !== undefined) {
        playPromise.catch(err => {
          console.log("Autoplay blocked:", err)
          setMusicPlaying(false)
        })
      }
    }
  }, [selectedTrack, customUrl])

  useEffect(() => {
    if (!audioRef.current) return
    if (musicPlaying) {
      // Do not play if autoPauseOnBreak is active and we are in break
      if (phase === 'break' && autoPauseOnBreak) {
        audioRef.current.pause()
        return
      }
      const playPromise = audioRef.current.play()
      if (playPromise !== undefined) {
        playPromise.catch(() => setMusicPlaying(false))
      }
    } else {
      audioRef.current.pause()
    }
  }, [musicPlaying])

  // Handle phase transition for auto-pause music
  useEffect(() => {
    if (!audioRef.current) return
    if (phase === 'break' && autoPauseOnBreak && musicPlaying) {
      audioRef.current.pause()
    } else if (phase === 'work' && musicPlaying) {
      audioRef.current.play().catch(() => setMusicPlaying(false))
    }
  }, [phase, autoPauseOnBreak])

  const toggleMute = () => {
    if (volume > 0) {
      setPrevVolume(volume)
      setVolume(0)
    } else {
      setVolume(prevVolume > 0 ? prevVolume : 0.4)
    }
  }

  const reset = () => {
    setRunning(false)
    setPhase('work')
    setSeconds(cfg.work * 60)
  }

  const switchPreset = (i) => {
    setPreset(i)
    setRunning(false)
    setPhase('work')
    setSeconds((i === 3 ? customWork : PRESETS[i].work) * 60)
  }

  // Box breathing text calculator (4s inhale, 4s hold, 4s exhale, 4s rest)
  const getBreathingText = () => {
    if (!running) return 'Breathe gently'
    const step = seconds % 16
    if (step < 4) return '🌿 Inhale slowly...'
    if (step < 8) return '🧘 Hold your breath...'
    if (step < 12) return '💨 Exhale softly...'
    return '✨ Rest in stillness...'
  }

  const size = 250, stroke = 8, r = (size - stroke) / 2, circ = 2 * Math.PI * r

  return (
    <div className="calm-pomodoro-container" style={{ maxWidth: 900, margin: '0 auto', padding: '16px 8px', fontFamily: 'var(--font-sans, sans-serif)' }}>
      <style>{`
        .calm-pomodoro-container {
          animation: fadeIn 0.8s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .glass-card {
          background: var(--card);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid var(--border);
          border-radius: 24px;
          padding: 28px;
          box-shadow: 0 12px 40px rgba(0, 0, 0, 0.03);
          transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .glass-card:hover {
          border-color: var(--border-strong);
          box-shadow: var(--glass-shadow-lg);
        }
        .timer-circle-container {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 260px;
          height: 260px;
          margin: 0 auto;
        }
        .timer-pulse-aura {
          position: absolute;
          inset: -12px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(${cfg.rgb}, 0.12) 0%, transparent 70%);
          z-index: 0;
          pointer-events: none;
          transition: background 0.5s ease;
        }
        .timer-pulse-aura.running {
          animation: breathe 5s ease-in-out infinite;
        }
        @keyframes breathe {
          0%, 100% { transform: scale(0.96); opacity: 0.3; }
          50% { transform: scale(1.06); opacity: 0.75; }
        }
        .control-btn {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: var(--glass);
          border: 1px solid var(--border);
          color: var(--text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .control-btn:hover {
          background: var(--glass-hover);
          color: var(--text);
          transform: scale(1.08);
        }
        .control-btn-primary {
          width: 72px;
          height: 72px;
          border-radius: 50%;
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .control-btn-primary:hover {
          transform: scale(1.06);
          box-shadow: 0 10px 25px rgba(${cfg.rgb}, 0.35);
        }
        .music-capsule {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 16px;
          border-radius: 16px;
          font-size: 0.85rem;
          font-weight: 500;
          cursor: pointer;
          border: 1px solid var(--border);
          background: var(--glass);
          color: var(--text-secondary);
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          text-align: left;
          width: 100%;
        }
        .music-capsule:hover {
          background: var(--glass-hover);
          border-color: var(--border-strong);
          color: var(--text);
          transform: translateX(4px);
        }
        .music-capsule.active {
          background: rgba(${cfg.rgb}, 0.08);
          border-color: rgba(${cfg.rgb}, 0.3);
          color: var(--text);
          font-weight: 600;
        }
        .volume-slider {
          -webkit-appearance: none;
          width: 100%;
          height: 5px;
          border-radius: 3px;
          background: var(--border);
          outline: none;
          transition: background 0.3s;
        }
        .volume-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: ${cfg.color};
          cursor: pointer;
          box-shadow: 0 0 8px rgba(${cfg.rgb}, 0.4);
          transition: transform 0.15s;
        }
        .volume-slider::-webkit-slider-thumb:hover {
          transform: scale(1.3);
        }
        .switch-container {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          border-radius: 16px;
          background: var(--glass);
          border: 1px solid var(--border);
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .switch-container:hover {
          background: var(--glass-hover);
        }
        .switch-track {
          width: 38px;
          height: 20px;
          border-radius: 10px;
          background: var(--border);
          position: relative;
          transition: background 0.3s;
        }
        .switch-track.active {
          background: ${cfg.color};
        }
        .switch-thumb {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #fff;
          position: absolute;
          top: 3px;
          left: 3px;
          transition: transform 0.3s;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .switch-thumb.active {
          transform: translateX(18px);
        }
        .equalizer-bar {
          display: inline-block;
          width: 3px;
          height: 12px;
          background-color: ${cfg.color};
          border-radius: 1.5px;
          margin: 0 1.5px;
          transform-origin: bottom;
          transition: background-color 0.5s ease;
        }
        .equalizer-bar.playing:nth-child(1) { animation: bounce 0.8s ease-in-out infinite alternate; }
        .equalizer-bar.playing:nth-child(2) { animation: bounce 0.6s ease-in-out infinite alternate 0.25s; }
        .equalizer-bar.playing:nth-child(3) { animation: bounce 0.9s ease-in-out infinite alternate 0.1s; }
        .equalizer-bar.playing:nth-child(4) { animation: bounce 0.7s ease-in-out infinite alternate 0.35s; }
        @keyframes bounce {
          0% { transform: scaleY(0.25); }
          100% { transform: scaleY(1); }
        }
      `}</style>

      {/* Hidden native audio element */}
      <audio
        ref={audioRef}
        src={selectedTrack === 'custom' ? customUrl : AUDIO_PRESETS[selectedTrack].url}
        loop
      />

      <div style={{ marginBottom: 28, textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <Sparkles size={24} style={{ color: cfg.color, transition: 'color 0.5s' }} />
          Calm Focus Space
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 6 }}>
          Breathe in, breathe out. Let time flow gently.
        </p>
      </div>

      {/* Preset tabs / Settings Bar */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap', justifyContent: 'center' }}>
        {PRESETS.map((p, i) => (
          <button key={i} onClick={() => switchPreset(i)} style={{
            padding: '10px 20px', borderRadius: 99, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', border: 'none',
            background: preset === i ? p.color : 'var(--glass)',
            color: preset === i ? '#fff' : 'var(--text-secondary)',
            boxShadow: preset === i ? `0 6px 20px rgba(${p.rgb}, 0.3)` : 'none',
            transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            {p.label} <span style={{ opacity: preset === i ? 0.9 : 0.6, fontSize: '0.75rem', marginLeft: 4 }}>({p.work}m)</span>
          </button>
        ))}
        <button onClick={() => switchPreset(3)} style={{
          padding: '10px 20px', borderRadius: 99, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', border: 'none',
          background: preset === 3 ? '#b28d76' : 'var(--glass)',
          color: preset === 3 ? '#fff' : 'var(--text-secondary)',
          boxShadow: preset === 3 ? '0 6px 20px rgba(178, 141, 118, 0.3)' : 'none',
          transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}>
          Custom
        </button>

        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', marginRight: 'auto' }}>
          <button onClick={() => setShowSettings(!showSettings)} style={{
            background: 'none', border: '1px solid var(--border)', borderRadius: 99, padding: '8px 14px', cursor: 'pointer', color: 'var(--text-secondary)',
            display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 500
          }}>
            <Settings size={14} />
            Config
          </button>
          <button onClick={toggleNotif} title={notifEnabled ? 'Disable notifications' : 'Enable notifications'}
            style={{
              background: 'none', border: `1px solid ${notifEnabled ? `rgba(${cfg.rgb}, 0.5)` : 'var(--border)'}`,
              borderRadius: 99, padding: '8px 14px', cursor: 'pointer', color: notifEnabled ? cfg.color : 'var(--text-secondary)',
              display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 500, transition: 'all 0.3s'
            }}>
            {notifEnabled ? <Bell size={14} /> : <BellOff size={14} />}
            Alerts
          </button>
        </div>
      </div>

      {/* Custom configuration details */}
      {showSettings && (
        <div className="glass-card" style={{ marginBottom: 28, padding: '20px 24px', animation: 'fadeIn 0.4s' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 14, color: 'var(--text)' }}>Timer Configuration</h3>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <label style={{ flex: 1, minWidth: 120, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Work Duration (min)
              <input type="number" value={customWork} onChange={e => { setCustomWork(+e.target.value); if (preset === 3) setSeconds(+e.target.value * 60) }} min={1} max={120}
                style={{ display: 'block', width: '100%', marginTop: 6, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none' }} />
            </label>
            <label style={{ flex: 1, minWidth: 120, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Break Duration (min)
              <input type="number" value={customBreak} onChange={e => setCustomBreak(+e.target.value)} min={1} max={60}
                style={{ display: 'block', width: '100%', marginTop: 6, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none' }} />
            </label>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24 }} className="md:grid-cols-2">
        
        {/* Left Side: Timer Room */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 28, minHeight: 400 }}>
          
          <div className="timer-circle-container">
            <div className={`timer-pulse-aura ${running ? 'running' : ''}`} />
            <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', zIndex: 1 }}>
              <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} opacity="0.3" />
              <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={cfg.color} strokeWidth={stroke}
                strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
                style={{ transition: 'stroke-dasharray 0.5s ease, stroke 0.5s', filter: `drop-shadow(0 0 8px rgba(${cfg.rgb}, 0.3))` }} />
            </svg>
            
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, zIndex: 2 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 600, color: cfg.color, textTransform: 'uppercase', letterSpacing: '0.08em', transition: 'color 0.5s' }}>
                {phase === 'work' ? <Brain size={13} /> : <Coffee size={13} />}
                {phase === 'work' ? 'Focusing' : 'Resting'}
              </div>
              <div style={{ fontSize: '3.6rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.04em', lineHeight: 1 }}>
                {String(mins).padStart(2,'0')}:{String(secs).padStart(2,'0')}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                {getBreathingText()}
              </div>
            </div>
          </div>

          {/* Controls Panel */}
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <button onClick={reset} className="control-btn" title="Reset Session">
              <RotateCcw size={18} />
            </button>
            <button onClick={() => setRunning(!running)} className="control-btn-primary" style={{ background: cfg.color }} title={running ? 'Pause' : 'Start'}>
              {running ? <Pause size={28} /> : <Play size={28} style={{ marginLeft: 3 }} />}
            </button>
            <button onClick={() => { setPhase(phase === 'work' ? 'break' : 'work'); setSeconds((phase === 'work' ? cfg.break : cfg.work) * 60) }}
              className="control-btn" title="Skip Phase">
              {phase === 'work' ? <Coffee size={18} /> : <Brain size={18} />}
            </button>
          </div>
          
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6, background: 'var(--glass)', padding: '6px 14px', borderRadius: 99, border: '1px solid var(--border)' }}>
            <span>Completed Sessions: <strong>{sessions}</strong></span>
            <span style={{ opacity: 0.4 }}>|</span>
            <span style={{ color: cfg.color, fontWeight: 600 }}>{cfg.description}</span>
          </div>

        </div>

        {/* Right Side: Soundscape & Wisdom Rooms */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          
          {/* Audio Lounge */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'between' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Music size={16} style={{ color: cfg.color }} />
                Calm Ambient Sounds
              </h2>
              {/* Equalizer animation */}
              <div style={{ display: 'flex', alignItems: 'flex-end', height: 14, marginLeft: 'auto' }}>
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {AUDIO_PRESETS.map((track, i) => (
                <button key={i} onClick={() => { setSelectedTrack(i); setMusicPlaying(true) }}
                  className={`music-capsule ${selectedTrack === i && selectedTrack !== 'custom' ? 'active' : ''}`}>
                  <span>{track.name}</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: 'auto', opacity: 0.8 }}>{track.desc}</span>
                </button>
              ))}
              <button onClick={() => { setSelectedTrack('custom'); setMusicPlaying(true) }}
                className={`music-capsule ${selectedTrack === 'custom' ? 'active' : ''}`}>
                <span>🔗 Play Custom Audio Stream...</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: 'auto', opacity: 0.8 }}>Stream your own URL</span>
              </button>
            </div>

            {selectedTrack === 'custom' && (
              <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 6, animation: 'fadeIn 0.3s' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Direct Audio Link (MP3/OGG/WAV):</span>
                <input
                  type="text"
                  placeholder="https://example.com/audio.mp3"
                  value={customUrl}
                  onChange={e => setCustomUrl(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px', borderRadius: 12, border: '1px solid var(--border)',
                    background: 'var(--bg)', color: 'var(--text)', fontSize: '0.85rem', outline: 'none'
                  }}
                />
              </div>
            )}

            {/* Audio Controls */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button onClick={() => setMusicPlaying(!musicPlaying)} style={{
                  padding: '8px 18px', borderRadius: 12, background: musicPlaying ? 'var(--text)' : cfg.color,
                  color: musicPlaying ? 'var(--bg)' : '#fff', border: 'none', fontWeight: 600, fontSize: '0.82rem',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s'
                }}>
                  {musicPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {musicPlaying ? 'Mute Soundscape' : 'Play Soundscape'}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                  <button onClick={toggleMute} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                    {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={volume}
                    onChange={e => setVolume(+e.target.value)}
                    className="volume-slider"
                    title="Volume"
                  />
                </div>
              </div>

              {/* Auto pause toggle */}
              <div onClick={() => setAutoPauseOnBreak(!autoPauseOnBreak)} className="switch-container">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>Pause on Breaks</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Mute the ambient sound when the break starts</span>
                </div>
                <div className={`switch-track ${autoPauseOnBreak ? 'active' : ''}`}>
                  <div className={`switch-thumb ${autoPauseOnBreak ? 'active' : ''}`} />
                </div>
              </div>

              {phase === 'break' && autoPauseOnBreak && musicPlaying && (
                <div style={{ fontSize: '0.72rem', color: cfg.color, fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Info size={12} />
                  Soundscape paused for break phase. It will resume automatically.
                </div>
              )}

            </div>
          </div>

          {/* Mindful Quotes Wisdom Room */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1, justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Compass size={16} style={{ color: cfg.color }} />
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Mindful Reflection</span>
              <button onClick={rotateQuote} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: cfg.color, fontSize: '0.72rem', fontWeight: 600 }}>
                Next Quote
              </button>
            </div>
            <p style={{ fontSize: '0.92rem', color: 'var(--text)', fontStyle: 'italic', lineHeight: 1.5, margin: 0, position: 'relative', paddingLeft: 12, borderLeft: `2px solid ${cfg.color}` }}>
              "{MINDFUL_QUOTES[quoteIndex]}"
            </p>
          </div>

        </div>

      </div>
    </div>
  )
}
