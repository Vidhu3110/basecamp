import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../utils/api'
import { buildJarvisContext } from '../utils/buildJarvisContext'
import { useJarvisContext } from '../stores/jarvisContextStore'
import { useToast } from '../components/Toast'
import {
  Zap, Send, Square, ChevronRight, ChevronLeft,
  Clipboard, Monitor, FileCode2, Layers, AlertCircle,
  Settings, MessageSquare, Mic, MicOff, Volume2, VolumeX,
  ToggleLeft, ToggleRight, Info, RefreshCw, Check,
} from 'lucide-react'

// ── Orb animations ────────────────────────────────────────────────────────
const ORB_CSS = `
@keyframes orb-breathe { 0%,100%{transform:scale(1)}   50%{transform:scale(1.05)} }
@keyframes orb-pulse   { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.09);opacity:.88} }
@keyframes orb-spin    { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
@keyframes orb-ring    { 0%{transform:scale(1);opacity:.65} 100%{transform:scale(1.85);opacity:0} }
.orb-idle      { animation: orb-breathe 3s ease-in-out infinite; }
.orb-listening { animation: orb-pulse .75s ease-in-out infinite;
                 box-shadow:0 0 48px 12px rgba(59,130,246,.55)!important; }
.orb-thinking  { }
.orb-speaking  { box-shadow:0 0 32px 8px rgba(139,92,246,.45)!important; }
`

const QUICK_CHIPS = [
  { label: 'Morning briefing',      t: 'morning briefing' },
  { label: 'Read my emails',        t: 'read my emails' },
  { label: "What's my schedule",    t: "what's my schedule today" },
  { label: 'Review my code',        t: 'review my code' },
  { label: 'Play lo-fi',            t: 'play lofi on homepod', isShortcut: 'Jarvis Play Lofi' },
  { label: 'How are my habits',     t: 'how are my habits this week' },
]

const MODEL_MAP_DEFAULT = {
  CODE_REVIEW:      'deepseek/deepseek-r1',
  DSA_QUESTION:     'deepseek/deepseek-r1',
  MORNING_BRIEFING: 'qwen/qwen3-235b-a22b',
  ANALYSIS:         'qwen/qwen3-235b-a22b',
  SUMMARIZE_GMAIL:  'qwen/qwen3-235b-a22b',
  CHECK_SCHEDULE:   'google/gemini-2.0-flash-exp',
  CREATE_KANBAN:    'google/gemini-2.0-flash-exp',
  MOVE_KANBAN:      'google/gemini-2.0-flash-exp',
  CREATE_HABIT_LOG: 'google/gemini-2.0-flash-exp',
  CREATE_LEETCODE:  'google/gemini-2.0-flash-exp',
  READ_GMAIL:       'google/gemini-2.0-flash-exp',
  GENERAL_CHAT:     'meta-llama/llama-3.3-70b-instruct',
}

function getSettings() {
  try { return JSON.parse(localStorage.getItem('jarvis_settings') || '{}') } catch { return {} }
}
function saveSettings(patch) {
  const s = { ...getSettings(), ...patch }
  localStorage.setItem('jarvis_settings', JSON.stringify(s))
  return s
}

// ── Orb sub-components ────────────────────────────────────────────────────
function ThinkingArc() {
  return (
    <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none"
         style={{ animation: 'orb-spin 1.2s linear infinite' }}>
      <div className="absolute inset-0 rounded-full"
           style={{ background: 'conic-gradient(from 0deg,transparent 70%,rgba(139,92,246,.85) 100%)' }} />
    </div>
  )
}
function SpeakingRings() {
  return (
    <>
      <div className="absolute inset-0 rounded-full border border-purple-400/30 orb-ring" />
      <div className="absolute inset-0 rounded-full border border-purple-400/18 orb-ring" style={{ animationDelay: '.45s' }} />
    </>
  )
}

// ── Pill toggle ───────────────────────────────────────────────────────────
function Toggle({ value, onChange, label }) {
  return (
    <button onClick={() => onChange(!value)}
      className="flex items-center gap-2 text-sm select-none">
      {value
        ? <ToggleRight size={22} className="text-[var(--accent)] shrink-0" />
        : <ToggleLeft  size={22} className="text-foreground-muted/50 shrink-0" />}
      <span className="text-foreground-muted">{label}</span>
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
export default function JarvisPage() {
  const toast         = useToast()
  const jarvisCtx     = useJarvisContext()
  const [tab, setTab] = useState('chat')
  const [micPermission, setMicPermission] = useState(
    () => window.__jarvisMicPermission || 'unknown'
  )

  // Sync mic permission state from global (set by App.jsx / useJarvisVoice)
  useEffect(() => {
    const interval = setInterval(() => {
      const p = window.__jarvisMicPermission
      if (p && p !== micPermission) setMicPermission(p)
    }, 500)
    return () => clearInterval(interval)
  }, [micPermission])

  // ── Chat state ──────────────────────────────────────────────────────────
  const [messages, setMessages] = useState([
    { role: 'jarvis', text: "Hey! I'm Jarvis — your AI co-pilot. Say something, use a quick chip, or type below.", model: null, latency: null }
  ])
  const [input,      setInput]    = useState('')
  const [orbState,   setOrbState] = useState('idle')
  const [speaking,   setSpeaking] = useState(false)
  const [watchMode,  setWatchMode]= useState(() => getSettings().watchMode || false)
  const [ctxOpen,    setCtxOpen]  = useState(false)

  // ── Settings state (mirrors localStorage) ──────────────────────────────
  const [cfg, setCfg] = useState(getSettings)

  const save = (patch) => {
    const next = saveSettings(patch)
    setCfg(next)
    return next
  }

  const chatEndRef    = useRef(null)
  const prevErrorsRef = useRef([])

  // Inject styles once
  useEffect(() => {
    const id = 'jarvis-orb-css'
    if (!document.getElementById(id)) {
      const el = document.createElement('style')
      el.id = id; el.textContent = ORB_CSS
      document.head.appendChild(el)
    }
  }, [])

  // Expose orb-state setter globally (used by useJarvisVoice)
  useEffect(() => {
    window.__jarvisSetOrbState = setOrbState
    return () => { delete window.__jarvisSetOrbState }
  }, [])

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ── TTS ─────────────────────────────────────────────────────────────────
  const speak = useCallback((text) => {
    if (!window.speechSynthesis) return
    const settings = getSettings()
    if (settings.ttsEnabled === false) return
    window.speechSynthesis.cancel()
    const utt  = new SpeechSynthesisUtterance(text)
    const voices = window.speechSynthesis.getVoices()
    const pick = v => voices.find(x => new RegExp(v, 'i').test(x.name))
    const preferred = (settings.voice && voices.find(v => v.name === settings.voice))
      || pick('Samantha') || pick('Google UK English Male') || pick('Daniel')
    if (preferred) utt.voice  = preferred
    utt.rate   = settings.ttsRate  ?? 1.0
    utt.pitch  = settings.ttsPitch ?? 1.0
    utt.volume = settings.ttsVol   ?? 1.0
    utt.onstart = () => { setSpeaking(true);  setOrbState('speaking') }
    utt.onend   = () => { setSpeaking(false); setOrbState('idle') }
    utt.onerror = () => { setSpeaking(false); setOrbState('idle') }
    window.speechSynthesis.speak(utt)
  }, [])

  const stopSpeaking = () => { window.speechSynthesis?.cancel(); setSpeaking(false); setOrbState('idle') }

  // ── Process transcript ──────────────────────────────────────────────────
  const processTranscript = useCallback(async (transcript) => {
    if (!transcript.trim()) return
    setMessages(prev => [...prev, { role: 'user', text: transcript }])
    setOrbState('thinking')

    const isCodeReview = /review.*(my )?code|what'?s wrong|why.*(this )?fail/i.test(transcript)
    try {
      let data
      if (isCodeReview) {
        const ctx = buildJarvisContext()
        const af  = ctx.activeFile || {}
        const lc  = ctx.activeLeetCodeProblem || {}
        const r = await api.post('/jarvis/review-code', {
          code: af.content || lc.userSolution || '',
          language: af.language || lc.language || 'python',
          cursorLine: af.cursorLine || 0,
          selectedText: af.selectedText || '',
          problemTitle: lc.title || '',
          recentErrors: ctx.recentErrors || [],
          userQuery: transcript,
        })
        data = await r.json()
        if (data.flagged_lines?.length && window.__jarvisHighlightLines) {
          window.__jarvisHighlightLines(data.flagged_lines, data.reply)
        }
      } else {
        const r = await api.post('/jarvis/process', {
          transcript,
          context: buildJarvisContext(),
        })
        data = await r.json()
      }

      const reply = data.reply || data.error || 'No response.'
      setOrbState('speaking')
      setMessages(prev => [...prev, {
        role: 'jarvis', text: reply,
        model: data.model, latency: data.latency_ms,
        intent: data.intent, severity: data.severity,
        flaggedLines: data.flagged_lines,
      }])
      speak(reply)

      if (data.action_result?.trigger_url) window.open(data.action_result.trigger_url, '_blank')
    } catch (err) {
      setOrbState('idle')
      const msg = 'Something went wrong — check your connection or API key.'
      setMessages(prev => [...prev, { role: 'jarvis', text: msg }])
      speak(msg)
    }
  }, [speak])

  // Expose processTranscript globally (voice hook uses it)
  useEffect(() => {
    window.__jarvisProcess = processTranscript
    return () => { delete window.__jarvisProcess }
  }, [processTranscript])

  // Watch mode — auto-review on new error
  useEffect(() => {
    if (!watchMode) return
    const errors = jarvisCtx.recentErrors || []
    if (errors.length > 0 && errors[0] !== prevErrorsRef.current[0]) {
      prevErrorsRef.current = errors
      processTranscript('review my code — new error: ' + errors[0])
    }
  }, [jarvisCtx.recentErrors, watchMode, processTranscript])

  const handleSubmit = (e) => {
    e?.preventDefault()
    if (!input.trim()) return
    const t = input.trim(); setInput('')
    processTranscript(t)
  }

  const handleChip = (chip) => {
    if (chip.isShortcut) {
      api.post('/jarvis/shortcut', { shortcut_name: chip.isShortcut })
        .then(r => r.json()).then(d => { if (d.trigger_url) window.open(d.trigger_url, '_blank') })
      setMessages(prev => [...prev, { role: 'user', text: chip.label }])
      const reply = 'Triggering iOS shortcut…'
      setMessages(prev => [...prev, { role: 'jarvis', text: reply }])
      speak(reply); return
    }
    processTranscript(chip.t)
  }

  // ── Hotkey label ────────────────────────────────────────────────────────
  const hotkeyLabel = {
    'alt+space':        'Alt + Space  (default)',
    'ctrl+shift+space': 'Ctrl + Shift + Space',
    'ctrl+j':           'Ctrl + J',
    'ctrl+space':       'Ctrl + Space  (may be blocked by macOS)',
  }[cfg.hotkey || 'alt+space']

  // ── Orb gradient ────────────────────────────────────────────────────────
  const orbGrad = {
    idle:      'radial-gradient(circle at 33% 33%,rgba(255,255,255,.25),transparent 58%),linear-gradient(135deg,rgba(99,102,241,.6),rgba(139,92,246,.4))',
    listening: 'radial-gradient(circle at 33% 33%,rgba(255,255,255,.3),transparent 58%),linear-gradient(135deg,rgba(59,130,246,.75),rgba(99,102,241,.5))',
    thinking:  'radial-gradient(circle at 33% 33%,rgba(255,255,255,.2),transparent 58%),linear-gradient(135deg,rgba(139,92,246,.55),rgba(236,72,153,.4))',
    speaking:  'radial-gradient(circle at 33% 33%,rgba(255,255,255,.3),transparent 58%),linear-gradient(135deg,rgba(139,92,246,.65),rgba(99,102,241,.5))',
  }[orbState]

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-140px)] min-h-[600px]">

      {/* ── Tab bar ──────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 self-start rounded-xl p-1"
           style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
        {[
          { id: 'chat',     label: 'Chat',     icon: MessageSquare },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-medium transition-all
              ${tab === id ? 'text-white' : 'text-foreground-muted hover:text-foreground'}`}
            style={tab === id ? { background: 'var(--accent)' } : {}}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {tab === 'chat' && (
        <div className="flex-1 flex gap-4 min-h-0">

          {/* ── Main chat column ───────────────────────────────────── */}
          <div className="flex-1 flex flex-col gap-4 min-w-0">

            {/* Orb */}
            <div className="flex flex-col items-center gap-2">
              <div className="relative" style={{ width: 180, height: 180 }}>
                {orbState === 'speaking'  && <SpeakingRings />}
                <div
                  className={`w-full h-full rounded-full relative overflow-hidden cursor-pointer select-none orb-${orbState}`}
                  style={{
                    background: orbGrad,
                    backdropFilter: 'blur(20px) saturate(180%)',
                    border: '1.5px solid rgba(255,255,255,.22)',
                    boxShadow: '0 8px 32px rgba(99,102,241,.28), inset 0 1px 0 rgba(255,255,255,.28)',
                    transition: 'box-shadow .3s',
                  }}
                  onClick={async () => {
                    if (micPermission === 'unknown') {
                      const ok = await window.__jarvisRequestMicPermission?.()
                      if (ok) setMicPermission('granted')
                    } else {
                      window.__jarvisToggleMic?.()
                    }
                  }}
                  title={micPermission === 'denied' ? 'Mic blocked — enable in browser settings' : micPermission === 'unknown' ? 'Click to allow mic access' : 'Click to toggle mic'}
                >
                  <div className="absolute inset-0 rounded-full"
                       style={{ background: 'radial-gradient(circle at 30% 26%,rgba(255,255,255,.32),transparent 52%)' }} />
                  {orbState === 'thinking' && <ThinkingArc />}
                  <div className="absolute inset-0 flex items-center justify-center">
                    {orbState === 'listening'
                      ? <Mic  size={36} className="text-white/90 drop-shadow" />
                      : <Zap  size={36} className="text-white/80 drop-shadow" />
                    }
                  </div>
                </div>
              </div>

              {/* Status row */}
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium text-foreground-muted uppercase tracking-widest">
                  {{ idle: 'Idle', listening: 'Listening…', thinking: 'Thinking…', speaking: 'Speaking…' }[orbState]}
                </span>
                <span className="text-[10px] text-foreground-muted/40">
                  {cfg.hotkey?.replace('+', ' + ') || 'Alt + Space'} to activate
                </span>
              </div>

              {/* Mic permission banner */}
              {micPermission === 'denied' && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px]"
                     style={{ background: 'rgba(239,68,68,.12)', border: '1px solid rgba(239,68,68,.3)', color: 'rgba(239,68,68,.9)' }}>
                  <MicOff size={13} />
                  Mic blocked. Go to browser Settings → Site permissions → Microphone and allow this site.
                </div>
              )}
              {micPermission === 'unknown' && (
                <button
                  onClick={async () => {
                    const ok = await window.__jarvisRequestMicPermission?.()
                    if (ok) setMicPermission('granted')
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] transition-opacity hover:opacity-80"
                  style={{ background: 'rgba(99,102,241,.15)', border: '1px solid rgba(99,102,241,.35)', color: 'rgba(139,92,246,.95)' }}
                >
                  <Mic size={13} />
                  Click to allow microphone access
                </button>
              )}

              {/* Controls row */}
              <div className="flex items-center gap-2">
                {speaking && (
                  <button onClick={stopSpeaking}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors bg-red-500/12 text-red-400 border-red-500/20 hover:bg-red-500/20">
                    <Square size={10} fill="currentColor" /> Stop
                  </button>
                )}
                <button onClick={() => { setWatchMode(v => { save({ watchMode: !v }); return !v }) }}
                  title="Auto-review when a new compile/runtime error appears"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border
                    ${watchMode ? 'bg-amber-500/18 text-amber-400 border-amber-500/28' : 'text-foreground-muted border-[var(--glass-border)] hover:text-foreground'}`}>
                  <Zap size={10} className={watchMode ? 'animate-pulse' : ''} />
                  {watchMode ? 'Watch on' : 'Watch mode'}
                </button>
              </div>
            </div>

            {/* Quick chips */}
            <div className="flex flex-wrap gap-2 justify-center">
              {QUICK_CHIPS.map(chip => (
                <button key={chip.label} onClick={() => handleChip(chip)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all hover:scale-105 active:scale-95"
                  style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}>
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Conversation panel */}
            <div className="flex-1 overflow-y-auto rounded-2xl p-4 flex flex-col gap-3 scrollbar-hide min-h-0"
                 style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[82%]">
                    <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap
                      ${msg.role === 'user' ? 'text-white rounded-br-sm' : 'text-foreground rounded-bl-sm'}`}
                      style={msg.role === 'user'
                        ? { background: 'var(--accent)', borderBottomRightRadius: 4 }
                        : { background: 'var(--glass-hover)', border: '1px solid var(--glass-border)', borderBottomLeftRadius: 4 }}>
                      {msg.text}
                    </div>
                    {msg.role === 'jarvis' && (msg.model || msg.latency) && (
                      <div className="flex items-center gap-2 mt-1 px-1 flex-wrap">
                        {msg.model && (
                          <span className="text-[10px] font-mono text-foreground-muted/55 truncate max-w-[160px]">
                            {msg.model.split('/')[1] || msg.model}
                          </span>
                        )}
                        {msg.latency && <span className="text-[10px] text-foreground-muted/40">{msg.latency}ms</span>}
                        {msg.severity && (
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md
                            ${msg.severity === 'error'   ? 'bg-red-500/14 text-red-400'
                            : msg.severity === 'warning' ? 'bg-amber-500/14 text-amber-400'
                            :                              'bg-emerald-500/14 text-emerald-400'}`}>
                            {msg.severity}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Text input */}
            <form onSubmit={handleSubmit} className="flex gap-2 shrink-0">
              <input value={input} onChange={e => setInput(e.target.value)}
                placeholder="Type a command or question…"
                className="flex-1 px-4 py-2.5 rounded-xl text-sm outline-none bg-transparent"
                style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)' }} />
              <button type="submit"
                className="px-4 py-2.5 rounded-xl text-white text-sm transition-all hover:opacity-90 active:scale-95"
                style={{ background: 'var(--accent)' }}>
                <Send size={15} />
              </button>
            </form>
          </div>

          {/* ── Context side-panel ─────────────────────────────────── */}
          <div className={`transition-all duration-300 flex flex-col gap-3 shrink-0 ${ctxOpen ? 'w-68' : 'w-9'}`}>
            <button onClick={() => setCtxOpen(v => !v)}
              className="flex items-center justify-center w-9 h-9 rounded-xl self-end shrink-0 transition-colors hover:bg-[var(--glass-hover)]"
              style={{ border: '1px solid var(--glass-border)' }}
              title={ctxOpen ? 'Collapse' : 'What Jarvis sees'}>
              {ctxOpen ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>

            {ctxOpen && (
              <div className="flex-1 rounded-2xl p-4 flex flex-col gap-3.5 text-xs overflow-y-auto scrollbar-hide min-h-0"
                   style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
                <p className="font-bold text-[11px] uppercase tracking-wider text-foreground-muted/70">Jarvis sees</p>

                <CtxRow icon={<Layers size={12} />} label="Module" value={jarvisCtx.activeModule || '—'} />

                {jarvisCtx.activeFile?.name && (
                  <CtxRow icon={<FileCode2 size={12} />} label="File"
                    value={`${jarvisCtx.activeFile.name} · ${jarvisCtx.activeFile.language}`} />
                )}
                {jarvisCtx.activeFile?.cursorLine > 0 && (
                  <CtxRow icon={null} label="Cursor"
                    value={`Line ${jarvisCtx.activeFile.cursorLine}, Col ${jarvisCtx.activeFile.cursorCol}`} />
                )}
                {jarvisCtx.activeFile?.selectedText && (
                  <div>
                    <CtxLabel label="Selection" />
                    <p className="font-mono text-[10px] bg-black/10 rounded-lg p-2 truncate text-foreground/60 mt-0.5">
                      {jarvisCtx.activeFile.selectedText.slice(0, 80)}…
                    </p>
                  </div>
                )}

                {jarvisCtx.activeLeetCodeProblem?.title && (
                  <CtxRow icon={<Zap size={12} />} label="LeetCode"
                    value={`${jarvisCtx.activeLeetCodeProblem.title} · ${jarvisCtx.activeLeetCodeProblem.difficulty}`} />
                )}

                {jarvisCtx.activeKanbanCard?.title && (
                  <CtxRow icon={<Layers size={12} />} label="Kanban card" value={jarvisCtx.activeKanbanCard.title} />
                )}

                {jarvisCtx.clipboardText && (
                  <div>
                    <CtxLabel icon={<Clipboard size={12} />} label="Clipboard" />
                    <p className="font-mono text-[10px] bg-black/10 rounded-lg p-2 mt-0.5 text-foreground/60"
                       style={{ wordBreak: 'break-all', maxHeight: 60, overflow: 'hidden' }}>
                      {jarvisCtx.clipboardText.slice(0, 120)}
                    </p>
                  </div>
                )}

                {jarvisCtx.recentErrors?.length > 0 && (
                  <div>
                    <CtxLabel icon={<AlertCircle size={12} className="text-red-400" />} label="Recent errors" />
                    {jarvisCtx.recentErrors.map((e, i) => (
                      <p key={i} className="font-mono text-[10px] text-red-300/65 bg-red-500/6 rounded p-1.5 mt-0.5 truncate">{e}</p>
                    ))}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-[var(--glass-border)]">
                  <div className="flex items-center gap-1.5 text-foreground-muted/50">
                    <Monitor size={12} />
                    <span className="text-[9px] leading-relaxed">Reads app state — no screen capture</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {tab === 'settings' && (
        <div className="flex-1 overflow-y-auto scrollbar-hide min-h-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-8">

            {/* ── Activation ───────────────────────────────────────── */}
            <SettingsSection title="Activation">
              <div>
                <label className="text-xs text-foreground-muted mb-1.5 block">Voice hotkey</label>
                <select value={cfg.hotkey || 'alt+space'}
                  onChange={e => save({ hotkey: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none appearance-none"
                  style={{ background: 'var(--glass-hover)', border: '1px solid var(--glass-border)', color: 'var(--text)' }}>
                  <option value="alt+space">Alt + Space  (recommended — macOS safe)</option>
                  <option value="ctrl+shift+space">Ctrl + Shift + Space</option>
                  <option value="ctrl+j">Ctrl + J</option>
                  <option value="ctrl+space">Ctrl + Space  (blocked by macOS by default)</option>
                </select>
                <p className="text-[10px] text-foreground-muted/50 mt-1.5">
                  Ctrl+Space is intercepted by macOS for input source switching. Alt+Space works everywhere.
                </p>
              </div>

              <Toggle
                value={cfg.wakeWordEnabled !== false}
                onChange={v => save({ wakeWordEnabled: v })}
                label='Wake word — say "Hey Jarvis" anywhere' />

              <Toggle
                value={cfg.watchMode || false}
                onChange={v => { save({ watchMode: v }); setWatchMode(v) }}
                label="Watch mode on by default (auto-review on errors)" />

              <div>
                <label className="text-xs text-foreground-muted mb-1.5 block">Recognition language</label>
                <select value={cfg.lang || 'en-US'}
                  onChange={e => save({ lang: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none appearance-none"
                  style={{ background: 'var(--glass-hover)', border: '1px solid var(--glass-border)', color: 'var(--text)' }}>
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="en-IN">English (India)</option>
                  <option value="hi-IN">Hindi</option>
                </select>
              </div>
            </SettingsSection>

            {/* ── Voice / TTS ───────────────────────────────────────── */}
            <SettingsSection title="Voice & TTS">
              <Toggle
                value={cfg.ttsEnabled !== false}
                onChange={v => save({ ttsEnabled: v })}
                label="Speak Jarvis replies aloud" />

              <VoiceSelector cfg={cfg} save={save} />

              <div>
                <label className="text-xs text-foreground-muted mb-1.5 block">
                  Speech rate — {(cfg.ttsRate ?? 1.0).toFixed(1)}×
                </label>
                <input type="range" min="0.5" max="2" step="0.1"
                  value={cfg.ttsRate ?? 1.0}
                  onChange={e => save({ ttsRate: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--accent)]" />
                <div className="flex justify-between text-[10px] text-foreground-muted/50 mt-0.5">
                  <span>0.5× slow</span><span>2× fast</span>
                </div>
              </div>

              <div>
                <label className="text-xs text-foreground-muted mb-1.5 block">
                  Pitch — {(cfg.ttsPitch ?? 1.0).toFixed(1)}
                </label>
                <input type="range" min="0.5" max="2" step="0.1"
                  value={cfg.ttsPitch ?? 1.0}
                  onChange={e => save({ ttsPitch: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--accent)]" />
              </div>

              <div>
                <label className="text-xs text-foreground-muted mb-1.5 block">
                  Volume — {Math.round((cfg.ttsVol ?? 1.0) * 100)}%
                </label>
                <input type="range" min="0" max="1" step="0.05"
                  value={cfg.ttsVol ?? 1.0}
                  onChange={e => save({ ttsVol: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--accent)]" />
              </div>

              <button onClick={() => {
                  const utt = new SpeechSynthesisUtterance("Hey! Jarvis is ready. How can I help you today?")
                  const voices = window.speechSynthesis.getVoices()
                  const sel = cfg.voice && voices.find(v => v.name === cfg.voice)
                  if (sel) utt.voice = sel
                  utt.rate = cfg.ttsRate ?? 1.0
                  utt.pitch = cfg.ttsPitch ?? 1.0
                  utt.volume = cfg.ttsVol ?? 1.0
                  window.speechSynthesis.speak(utt)
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors hover:opacity-90 text-white w-fit"
                style={{ background: 'var(--accent)' }}>
                <Volume2 size={14} /> Test voice
              </button>
            </SettingsSection>

            {/* ── Context controls ──────────────────────────────────── */}
            <SettingsSection title="What Jarvis sees (context)">
              <p className="text-[11px] text-foreground-muted/60 -mt-1">
                Toggle what gets attached to every Jarvis API call.
              </p>
              <Toggle value={cfg.ctxCode !== false}    onChange={v => save({ ctxCode:    v })} label="Code editor content + cursor" />
              <Toggle value={cfg.ctxLeetcode !== false} onChange={v => save({ ctxLeetcode: v })} label="Active LeetCode problem + solution" />
              <Toggle value={cfg.ctxKanban !== false}  onChange={v => save({ ctxKanban:  v })} label="Open Kanban card" />
              <Toggle value={cfg.ctxClipboard !== false} onChange={v => save({ ctxClipboard: v })} label="Clipboard snapshot" />
              <Toggle value={cfg.ctxErrors !== false}  onChange={v => save({ ctxErrors:  v })} label="Recent compile/runtime errors" />

              <div className="flex items-start gap-2 p-3 rounded-xl text-[11px] text-foreground-muted/60 mt-1"
                   style={{ background: 'var(--glass-hover)', border: '1px solid var(--glass-border)' }}>
                <Info size={13} className="shrink-0 mt-0.5" />
                Code is truncated to 4 000 chars; clipboard to 200 chars before sending to the AI.
              </div>
            </SettingsSection>

            {/* ── Model overrides ───────────────────────────────────── */}
            <SettingsSection title="Model routing">
              <p className="text-[11px] text-foreground-muted/60 -mt-1">
                Override which model handles each intent. Requires OPENROUTER_API_KEY.
              </p>
              {Object.entries(MODEL_MAP_DEFAULT).map(([intent, defaultModel]) => (
                <div key={intent}>
                  <label className="text-[10px] text-foreground-muted/60 uppercase tracking-wider mb-1 block">{intent}</label>
                  <input
                    value={(cfg.modelOverrides || {})[intent] || defaultModel}
                    onChange={e => save({ modelOverrides: { ...(cfg.modelOverrides || {}), [intent]: e.target.value } })}
                    className="w-full px-3 py-1.5 rounded-lg text-xs font-mono outline-none"
                    style={{ background: 'var(--glass-hover)', border: '1px solid var(--glass-border)', color: 'var(--text)' }}
                    placeholder={defaultModel} />
                </div>
              ))}
              <button onClick={() => save({ modelOverrides: {} })}
                className="flex items-center gap-1.5 text-xs text-foreground-muted/60 hover:text-foreground transition-colors mt-1">
                <RefreshCw size={12} /> Reset all to defaults
              </button>
            </SettingsSection>

            {/* ── iOS Shortcuts ─────────────────────────────────────── */}
            <SettingsSection title="Smart home — iOS Shortcuts">
              <p className="text-[11px] text-foreground-muted/60 -mt-1">
                Create these shortcuts on your iPhone. Jarvis triggers them via <code className="font-mono text-[10px] bg-black/10 rounded px-1 py-0.5">shortcuts://</code> deep links.
              </p>
              {[
                ['Jarvis Lights On',  'Turn on all HomeKit lights'],
                ['Jarvis Lights Off', 'Turn off all lights'],
                ['Jarvis Lights Dim', 'Set brightness to 30%'],
                ['Jarvis Play Lofi',  'Play lo-fi playlist on HomePod'],
                ['Jarvis Play Jazz',  'Play jazz playlist on HomePod'],
                ['Jarvis Stop Music', 'Stop HomePod'],
              ].map(([name, desc]) => (
                <div key={name} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-foreground">{name}</p>
                    <p className="text-[10px] text-foreground-muted/55">{desc}</p>
                  </div>
                  <button onClick={() => {
                      api.post('/jarvis/shortcut', { shortcut_name: name })
                        .then(r => r.json())
                        .then(d => { if (d.trigger_url) window.open(d.trigger_url, '_blank') })
                    }}
                    className="shrink-0 px-3 py-1 rounded-lg text-xs font-medium transition-colors hover:opacity-80 text-white"
                    style={{ background: 'var(--accent)' }}>
                    Test
                  </button>
                </div>
              ))}
            </SettingsSection>

            {/* ── Reset ─────────────────────────────────────────────── */}
            <SettingsSection title="Reset">
              <button onClick={() => {
                  localStorage.removeItem('jarvis_settings')
                  setCfg({})
                  toast?.success('Jarvis settings reset to defaults.')
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10 border border-red-500/20 w-fit">
                <RefreshCw size={14} /> Reset all Jarvis settings
              </button>
            </SettingsSection>

          </div>
        </div>
      )}
    </div>
  )
}

// ── Helper components ─────────────────────────────────────────────────────
function CtxRow({ icon, label, value }) {
  return (
    <div>
      <CtxLabel icon={icon} label={label} />
      <p className="text-foreground text-[11px] font-medium mt-0.5 truncate" style={{ paddingLeft: icon ? 20 : 0 }}>{value}</p>
    </div>
  )
}
function CtxLabel({ icon, label }) {
  return (
    <div className="flex items-center gap-1.5 text-foreground-muted/60">
      {icon}
      <span className="text-[10px] uppercase tracking-wider">{label}</span>
    </div>
  )
}

function VoiceSelector({ cfg, save }) {
  const [voices, setVoices] = useState([])
  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis.getVoices().filter(v => v.lang.startsWith('en')))
    load()
    window.speechSynthesis.onvoiceschanged = load
  }, [])

  if (!voices.length) return (
    <p className="text-xs text-foreground-muted/50">No voices loaded — try refreshing after a moment.</p>
  )

  return (
    <div>
      <label className="text-xs text-foreground-muted mb-1.5 block">Voice</label>
      <select value={cfg.voice || ''}
        onChange={e => save({ voice: e.target.value })}
        className="w-full px-3 py-2 rounded-xl text-sm outline-none appearance-none"
        style={{ background: 'var(--glass-hover)', border: '1px solid var(--glass-border)', color: 'var(--text)' }}>
        <option value="">Auto (Samantha → Google UK Male → Daniel)</option>
        {voices.map(v => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
      </select>
    </div>
  )
}

function SettingsSection({ title, children }) {
  return (
    <div className="rounded-2xl p-5 flex flex-col gap-4"
         style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-foreground-muted/70">{title}</p>
      {children}
    </div>
  )
}
