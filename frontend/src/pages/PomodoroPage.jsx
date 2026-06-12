import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Play, Pause, RotateCcw, Coffee, Brain, Settings, Bell, BellOff,
  Volume2, VolumeX, Music, Sparkles, Compass, Info
} from 'lucide-react'
import { Card, Button, Input } from '../components/shared'
import { motion, AnimatePresence } from 'framer-motion'

const PRESETS = [
  { label: 'Pomodoro', work: 25, break: 5, color: '#f43f5e', rgb: '244, 63, 94', description: 'Deep study focus' },
  { label: 'Short Break', work: 15, break: 3, color: '#8b5cf6', rgb: '139, 92, 246', description: 'Quick restorative pause' },
  { label: 'Long Break', work: 50, break: 10, color: '#06b6d4', rgb: '6, 182, 212', description: 'Extended mindfulness' },
]

const AUDIO_PRESETS = [
  { name: '🌸 Mellow Lofi Beats', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', desc: 'Chill beats for focus' },
  { name: '🌧️ Rainy Afternoon', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', desc: 'Melancholy ambient rainfall' },
  { name: '🍃 Forest Wind', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3', desc: 'Serene nature and breeze' },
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

  // Autostart from NL quick entry ("start a 25 minute pomodoro")
  useEffect(() => {
    const auto = localStorage.getItem('pomodoro_autostart')
    if (auto) {
      localStorage.removeItem('pomodoro_autostart')
      const mins = parseInt(auto, 10)
      if (mins > 0 && mins !== 25) {
        setPreset(3)
        setCustomWork(mins)
        setSeconds(mins * 60)
      }
      setPhase('work')
      setRunning(true)
    }
  }, [])

  const cfg = preset === 3
    ? { work: customWork, break: customBreak, color: '#f97316', rgb: '249, 115, 22', label: 'Custom', description: 'Your personal rhythm' }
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
              window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'pomodoro_done' } }))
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

  const getBreathingText = () => {
    if (!running) return 'Breathe gently'
    const step = seconds % 16
    if (step < 4) return '🌿 Inhale slowly...'
    if (step < 8) return '🧘 Hold your breath...'
    if (step < 12) return '💨 Exhale softly...'
    return '✨ Rest in stillness...'
  }

  const size = 230, stroke = 7, r = (size - stroke) / 2, circ = 2 * Math.PI * r

  return (
    <div className="mx-auto flex max-w-content flex-col gap-6 pb-12">
      <style>{`
        .timer-pulse-aura {
          animation: breathe 5s ease-in-out infinite;
        }
        @keyframes breathe {
          0%, 100% { transform: scale(0.96); opacity: 0.35; }
          50% { transform: scale(1.06); opacity: 0.75; }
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
        .volume-slider {
          -webkit-appearance: none;
          width: 100%;
          height: 5px;
          border-radius: 3px;
          background: var(--border);
          outline: none;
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
      `}</style>

      <audio
        ref={audioRef}
        src={selectedTrack === 'custom' ? customUrl : AUDIO_PRESETS[selectedTrack].url}
        loop
      />

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Pomodoro Space</h1>
          <p className="text-foreground-muted text-sm font-medium">Breathe in, breathe out. Let time flow gently.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="glass" onClick={() => setShowSettings(!showSettings)} className="gap-1.5 text-xs font-bold">
            <Settings size={14} /> Config
          </Button>
          <Button 
            variant={notifEnabled ? 'primary' : 'glass'} 
            onClick={toggleNotif}
            className="gap-1.5 text-xs font-bold"
            style={{ 
              backgroundColor: notifEnabled ? cfg.color : undefined,
              boxShadow: notifEnabled ? `0 4px 12px rgba(${cfg.rgb}, 0.25)` : undefined 
            }}
          >
            {notifEnabled ? <Bell size={14} /> : <BellOff size={14} />}
            Alerts
          </Button>
        </div>
      </div>

      {/* Preset tabs */}
      <div className="flex gap-2 flex-wrap justify-center md:justify-start">
        {PRESETS.map((p, i) => (
          <button 
            key={i} 
            onClick={() => switchPreset(i)} 
            className="px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-all border border-transparent"
            style={{
              background: preset === i ? p.color : 'var(--glass)',
              color: preset === i ? '#fff' : 'var(--text-secondary)',
              borderColor: preset === i ? 'transparent' : 'var(--border)',
              boxShadow: preset === i ? `0 4px 14px rgba(${p.rgb}, 0.25)` : 'none',
            }}
          >
            {p.label} <span className="opacity-75 font-mono ml-0.5">({p.work}m)</span>
          </button>
        ))}
        <button 
          onClick={() => switchPreset(3)} 
          className="px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-all border border-transparent"
          style={{
            background: preset === 3 ? '#f97316' : 'var(--glass)',
            color: preset === 3 ? '#fff' : 'var(--text-secondary)',
            borderColor: preset === 3 ? 'transparent' : 'var(--border)',
            boxShadow: preset === 3 ? '0 4px 14px rgba(249, 115, 22, 0.25)' : 'none',
          }}
        >
          Custom
        </button>
      </div>

      {/* Custom configuration details */}
      {showSettings && (
        <Card hoverable={false} className="p-5 flex flex-col gap-4 scale-in border-accent/20 bg-accent-light/5">
          <h3 className="text-xs font-black uppercase tracking-wider text-foreground-muted">Timer Configuration</h3>
          <div className="flex gap-4 flex-wrap">
            <label className="flex-1 min-w-[120px] text-xs font-bold text-foreground-muted">
              Work Duration (min)
              <Input 
                type="number" 
                value={customWork} 
                onChange={e => { setCustomWork(+e.target.value); if (preset === 3) setSeconds(+e.target.value * 60) }} 
                min={1} 
                max={120}
                className="mt-1.5 w-full text-xs font-semibold" 
              />
            </label>
            <label className="flex-1 min-w-[120px] text-xs font-bold text-foreground-muted">
              Break Duration (min)
              <Input 
                type="number" 
                value={customBreak} 
                onChange={e => setCustomBreak(+e.target.value)} 
                min={1} 
                max={60}
                className="mt-1.5 w-full text-xs font-semibold" 
              />
            </label>
          </div>
        </Card>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        
        {/* Left Side: Timer Room */}
        <Card hoverable={false} className="flex flex-col items-center justify-center gap-7 min-h-[380px] p-6 relative overflow-hidden">
          {/* Edge hue indicator */}
          <div className="absolute top-0 left-0 right-0 h-1 transition-colors duration-500" style={{ backgroundColor: cfg.color }} />
          
          <div className="relative flex items-center justify-center w-[240px] h-[240px] mx-auto">
            {/* Pulse aura */}
            <div 
              className={`absolute -inset-3 rounded-full pointer-events-none z-0 transition-all duration-500 timer-pulse-aura`}
              style={{
                background: `radial-gradient(circle, rgba(${cfg.rgb}, ${running ? '0.14' : '0.04'}) 0%, transparent 70%)`
              }}
            />
            
            {/* SVG circle */}
            <svg width={size} height={size} className="transform -rotate-90 z-10 shrink-0">
              <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} opacity="0.28" />
              <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={cfg.color} strokeWidth={stroke}
                strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
                className="transition-[stroke-dasharray] duration-500"
                style={{ filter: `drop-shadow(0 0 6px rgba(${cfg.rgb}, 0.2))` }} />
            </svg>
            
            {/* Inner Content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 z-20">
              <div 
                className="flex items-center gap-1.5 text-[0.65rem] font-extrabold uppercase tracking-widest transition-colors duration-500"
                style={{ color: cfg.color }}
              >
                {phase === 'work' ? <Brain size={12} /> : <Coffee size={12} />}
                {phase === 'work' ? 'Focusing' : 'Resting'}
              </div>
              <div className="text-[3.2rem] font-extrabold text-foreground font-heading tracking-tight leading-none">
                {String(mins).padStart(2,'0')}:{String(secs).padStart(2,'0')}
              </div>
              <div className="text-[10px] text-foreground-muted font-bold font-mono">
                {getBreathingText()}
              </div>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="flex gap-4 items-center z-10">
            <Button variant="glass" onClick={reset} className="w-12 h-12 p-0 rounded-full flex items-center justify-center" title="Reset Session">
              <RotateCcw size={16} />
            </Button>
            <button 
              onClick={() => setRunning(!running)} 
              className="w-16 h-16 rounded-full flex items-center justify-center text-white transition-all hover:scale-105 active:scale-95 shadow-md cursor-pointer"
              style={{ 
                backgroundColor: cfg.color,
                boxShadow: `0 4px 16px rgba(${cfg.rgb}, 0.3)`
              }}
              title={running ? 'Pause' : 'Start'}
            >
              {running ? <Pause size={24} /> : <Play size={24} className="ml-1" />}
            </button>
            <Button 
              variant="glass" 
              onClick={() => { setPhase(phase === 'work' ? 'break' : 'work'); setSeconds((phase === 'work' ? cfg.break : cfg.work) * 60) }}
              className="w-12 h-12 p-0 rounded-full flex items-center justify-center"
              title="Skip Phase"
            >
              {phase === 'work' ? <Coffee size={16} /> : <Brain size={16} />}
            </Button>
          </div>
          
          <div className="text-[11px] text-foreground-muted flex items-center gap-2 bg-glass border border-border/20 px-3.5 py-1.5 rounded-full z-10 font-medium">
            <span>Completed Sessions: <strong className="text-foreground">{sessions}</strong></span>
            <span className="opacity-30">|</span>
            <span style={{ color: cfg.color }} className="font-bold">{cfg.description}</span>
          </div>

        </Card>

        {/* Right Side: Soundscape & Wisdom Rooms */}
        <div className="flex flex-col gap-6">
          
          {/* Audio Lounge */}
          <Card hoverable={false} className="flex flex-col gap-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-foreground-muted flex items-center gap-1.5">
                <Music size={14} style={{ color: cfg.color }} />
                Calm Ambient Sounds
              </h2>
              {/* Equalizer animation */}
              <div className="flex items-end h-3">
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
                <div className={`equalizer-bar ${musicPlaying ? 'playing' : ''}`} />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {AUDIO_PRESETS.map((track, i) => (
                <button 
                  key={i} 
                  onClick={() => { setSelectedTrack(i); setMusicPlaying(true) }}
                  className={`flex items-center justify-between p-3 rounded-2xl text-xs font-semibold cursor-pointer border transition-all text-left w-full
                    ${selectedTrack === i && selectedTrack !== 'custom' 
                      ? 'bg-accent-light/10 border-accent/20 text-foreground font-bold' 
                      : 'border-border/30 bg-glass text-foreground-secondary hover:bg-glass-hover hover:border-border hover:translate-x-0.5'}`}
                >
                  <span>{track.name}</span>
                  <span className="text-[10px] text-foreground-muted font-medium opacity-80">{track.desc}</span>
                </button>
              ))}
              <button 
                onClick={() => { setSelectedTrack('custom'); setMusicPlaying(true) }}
                className={`flex items-center justify-between p-3 rounded-2xl text-xs font-semibold cursor-pointer border transition-all text-left w-full
                  ${selectedTrack === 'custom' 
                    ? 'bg-accent-light/10 border-accent/20 text-foreground font-bold' 
                    : 'border-border/30 bg-glass text-foreground-secondary hover:bg-glass-hover hover:border-border hover:translate-x-0.5'}`}
              >
                <span>🔗 Custom Audio Stream...</span>
                <span className="text-[10px] text-foreground-muted font-medium opacity-80">Stream your own URL</span>
              </button>
            </div>

            {selectedTrack === 'custom' && (
              <div className="mt-1 flex flex-col gap-1.5 scale-in">
                <span className="text-[10px] font-bold text-foreground-muted">Direct Audio Link (MP3/OGG/WAV):</span>
                <Input
                  type="text"
                  placeholder="https://example.com/audio.mp3"
                  value={customUrl}
                  onChange={e => setCustomUrl(e.target.value)}
                  className="w-full text-xs"
                />
              </div>
            )}

            {/* Audio Controls */}
            <div className="border-t border-border/20 pt-4 flex flex-col gap-3.5">
              
              <div className="flex items-center gap-3">
                <Button 
                  onClick={() => setMusicPlaying(!musicPlaying)} 
                  className="text-xs font-bold"
                  style={{ backgroundColor: musicPlaying ? 'var(--text)' : cfg.color }}
                >
                  {musicPlaying ? <Pause size={13} className="mr-0.5" /> : <Play size={13} className="mr-0.5" />}
                  {musicPlaying ? 'Mute' : 'Play'}
                </Button>

                <div className="flex items-center gap-2 flex-1">
                  <button onClick={toggleMute} className="bg-transparent border-none cursor-pointer text-foreground-muted hover:text-foreground">
                    {volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={volume}
                    onChange={e => setVolume(+e.target.value)}
                    className="volume-slider flex-1"
                    title="Volume"
                  />
                </div>
              </div>

              {/* Auto pause toggle */}
              <div 
                onClick={() => setAutoPauseOnBreak(!autoPauseOnBreak)} 
                className="flex items-center justify-between p-3 rounded-2xl bg-glass border border-border/30 cursor-pointer hover:bg-glass-hover transition-all"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-foreground">Pause on Breaks</span>
                  <span className="text-[10px] text-foreground-muted">Mute the ambient sound when the break starts</span>
                </div>
                <div className={`w-[38px] h-5 rounded-full relative transition-all ${autoPauseOnBreak ? 'bg-accent' : 'bg-border'}`} style={{ backgroundColor: autoPauseOnBreak ? cfg.color : undefined }}>
                  <div className={`w-3.5 h-3.5 rounded-full bg-white absolute top-[3px] left-[3px] transition-transform ${autoPauseOnBreak ? 'translate-x-[18px]' : ''}`} />
                </div>
              </div>

              {phase === 'break' && autoPauseOnBreak && musicPlaying && (
                <div className="text-[10px] font-medium italic flex items-center gap-1 mt-1 transition-colors duration-500" style={{ color: cfg.color }}>
                  <Info size={11} />
                  Soundscape paused for break phase. It will resume automatically.
                </div>
              )}

            </div>
          </Card>

          {/* Mindful Quotes Card */}
          <Card hoverable={false} className="flex flex-col gap-3 p-6 justify-center flex-1 min-h-[120px]">
            <div className="flex items-center gap-2">
              <Compass size={14} style={{ color: cfg.color }} />
              <span className="text-[0.62rem] font-extrabold uppercase tracking-widest text-foreground-muted">Mindful Reflection</span>
              <button onClick={rotateQuote} className="ml-auto bg-transparent border-none cursor-pointer text-[10px] font-bold hover:underline" style={{ color: cfg.color }}>
                Next Quote
              </button>
            </div>
            <p className="text-[0.82rem] text-foreground font-medium italic leading-relaxed pl-3 border-l-2" style={{ borderColor: cfg.color }}>
              "{MINDFUL_QUOTES[quoteIndex]}"
            </p>
          </Card>

        </div>

      </div>
    </div>
  )
}
