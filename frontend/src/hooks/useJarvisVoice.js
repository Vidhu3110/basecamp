import { useEffect, useRef, useCallback, useState } from 'react'
import { setJarvisContext } from '../stores/jarvisContextStore'

const WAKE_WORD_RE = /hey\s*jarvis/i

function getSettings() {
  try { return JSON.parse(localStorage.getItem('jarvis_settings') || '{}') } catch { return {} }
}

/*
  useJarvisVoice — two SpeechRecognition instances:
    1. passive: always-on continuous, wake-word detection only
    2. active:  one-shot command capture on hotkey / wake-word / orb click

  Default hotkey: Alt+Space (macOS-safe — Ctrl+Space is intercepted by OS)
  User can override in Jarvis settings.
*/
export default function useJarvisVoice() {
  const [listening, setListening]       = useState(false)
  const [banner, setBanner]             = useState(false)
  const [lastTranscript, setLastTranscript] = useState('')
  const [wakeWordEnabled, setWakeWordEnabled] = useState(
    () => getSettings().wakeWordEnabled !== false
  )

  const passiveRef   = useRef(null)
  const activeRef    = useRef(null)
  const listeningRef = useRef(false)
  const restartTimer = useRef(null)

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  const supported = !!SR

  // ── Activate full listening ───────────────────────────────────────────
  const activateMic = useCallback(() => {
    if (!SR || listeningRef.current) return
    // Pause passive so it doesn't compete
    try { passiveRef.current?.stop() } catch (_) {}

    listeningRef.current = true
    setListening(true)
    setBanner(true)
    window.__jarvisSetOrbState?.('listening')

    const rec = new SR()
    rec.continuous      = false
    rec.interimResults  = false
    rec.lang            = getSettings().lang || 'en-US'
    rec.maxAlternatives = 1

    rec.onresult = (e) => {
      const transcript = Array.from(e.results)
        .map(r => r[0].transcript).join(' ').trim()
      if (transcript) {
        setLastTranscript(transcript)
        window.__jarvisProcess?.(transcript)
      }
      deactivate()
    }

    rec.onerror = (ev) => {
      // 'not-allowed' = mic permission denied; surface it
      if (ev.error === 'not-allowed') {
        window.__jarvisSetOrbState?.('idle')
        alert('Microphone access denied. Please allow mic access in your browser settings.')
      }
      deactivate()
    }
    rec.onend = () => deactivate()

    activeRef.current = rec
    try { rec.start() } catch (_) { deactivate() }
  }, [SR]) // eslint-disable-line

  const deactivate = useCallback(() => {
    if (!listeningRef.current) return
    listeningRef.current = false
    setListening(false)
    setBanner(false)
    window.__jarvisSetOrbState?.('idle')
    try { activeRef.current?.stop() } catch (_) {}
    activeRef.current = null
    // Resume passive after short delay
    clearTimeout(restartTimer.current)
    restartTimer.current = setTimeout(() => resumePassive(), 800)
  }, []) // eslint-disable-line

  const toggleMic = useCallback(() => {
    if (listeningRef.current) deactivate()
    else activateMic()
  }, [activateMic, deactivate])

  // Expose toggle globally (orb click, quick chips)
  useEffect(() => {
    window.__jarvisToggleMic = toggleMic
    return () => { delete window.__jarvisToggleMic }
  }, [toggleMic])

  // ── Passive wake-word listener ────────────────────────────────────────
  function resumePassive() {
    if (!SR || listeningRef.current) return
    const settings = getSettings()
    if (settings.wakeWordEnabled === false) return

    const rec = new SR()
    rec.continuous     = true
    rec.interimResults = true
    rec.lang           = settings.lang || 'en-US'

    rec.onresult = (e) => {
      if (listeningRef.current) return
      const text = Array.from(e.results).map(r => r[0].transcript).join(' ')
      if (WAKE_WORD_RE.test(text)) activateMic()
    }

    rec.onend = () => {
      clearTimeout(restartTimer.current)
      restartTimer.current = setTimeout(() => resumePassive(), 1000)
    }

    try { rec.start(); passiveRef.current = rec } catch (_) {}
  }

  useEffect(() => {
    resumePassive()
    return () => {
      clearTimeout(restartTimer.current)
      try { passiveRef.current?.stop() } catch (_) {}
      try { activeRef.current?.stop()  } catch (_) {}
    }
  }, []) // eslint-disable-line

  // Respond to wakeWordEnabled toggle from settings
  useEffect(() => {
    const settings = getSettings()
    if (!wakeWordEnabled) {
      try { passiveRef.current?.stop() } catch (_) {}
    } else if (!listeningRef.current) {
      resumePassive()
    }
  }, [wakeWordEnabled]) // eslint-disable-line

  // ── Global hotkey ─────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      const settings  = getSettings()
      // Default: Alt+Space  (Option+Space on Mac — not intercepted by OS)
      // User can set hotkey to: 'alt+space' | 'ctrl+shift+space' | 'ctrl+j'
      const hotkey = settings.hotkey || 'alt+space'

      const matches = {
        'alt+space':        e.altKey  && e.code  === 'Space' && !e.ctrlKey && !e.metaKey,
        'ctrl+shift+space': (e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'Space',
        'ctrl+j':           (e.ctrlKey || e.metaKey) && e.key === 'j' && !e.shiftKey,
        'ctrl+space':       (e.ctrlKey || e.metaKey) && e.code === 'Space' && !e.shiftKey,
      }

      if (matches[hotkey]) {
        e.preventDefault()
        toggleMic()
        return
      }

      // Ctrl/Cmd+Shift+J — instant code review (always active)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'J') {
        e.preventDefault()
        if (!listeningRef.current) {
          deactivate()
          setTimeout(() => window.__jarvisProcess?.('review my code'), 100)
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggleMic, deactivate])

  // ── Clipboard paste listener ──────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      const text = e.clipboardData?.getData('text') || ''
      if (text) setJarvisContext({ clipboardText: text })
    }
    document.addEventListener('paste', handler)
    return () => document.removeEventListener('paste', handler)
  }, [])

  return {
    supported, listening, banner, lastTranscript,
    wakeWordEnabled, setWakeWordEnabled,
    activateMic, deactivate, toggleMic,
  }
}
