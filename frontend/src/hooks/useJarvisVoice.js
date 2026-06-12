import { useEffect, useRef, useCallback, useState } from 'react'
import { setJarvisContext } from '../stores/jarvisContextStore'

const WAKE_WORD_RE = /hey\s*jarvis/i

function getSettings() {
  try { return JSON.parse(localStorage.getItem('jarvis_settings') || '{}') } catch { return {} }
}

export default function useJarvisVoice() {
  const [listening, setListening]       = useState(false)
  const [banner, setBanner]             = useState(false)
  const [lastTranscript, setLastTranscript] = useState('')
  const [micPermission, setMicPermission]   = useState('unknown') // 'unknown' | 'granted' | 'denied'
  // Default wake word to OFF — passive listener constantly restarts on silence
  // which causes audible mic clicks. User can enable it in Settings.
  const [wakeWordEnabled, setWakeWordEnabled] = useState(
    () => getSettings().wakeWordEnabled === true
  )

  const passiveRef    = useRef(null)
  const activeRef     = useRef(null)
  const listeningRef  = useRef(false)
  const restartTimer  = useRef(null)
  const permGranted   = useRef(false)

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  const supported = !!SR

  // ── Request mic permission (must be called from a user gesture) ───────
  const requestMicPermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Stop the tracks immediately — we just needed the permission grant
      stream.getTracks().forEach(t => t.stop())
      permGranted.current = true
      setMicPermission('granted')
      return true
    } catch {
      setMicPermission('denied')
      return false
    }
  }, [])

  // ── Check permission status on mount (no gesture needed for query) ────
  useEffect(() => {
    if (!navigator.permissions) return
    navigator.permissions.query({ name: 'microphone' }).then(status => {
      if (status.state === 'granted') {
        permGranted.current = true
        setMicPermission('granted')
      } else if (status.state === 'denied') {
        setMicPermission('denied')
      }
      status.onchange = () => {
        if (status.state === 'granted') {
          permGranted.current = true
          setMicPermission('granted')
          resumePassive()
        } else if (status.state === 'denied') {
          setMicPermission('denied')
        }
      }
    }).catch(() => {})
  }, []) // eslint-disable-line

  // ── Passive wake-word listener ────────────────────────────────────────
  function resumePassive() {
    if (!SR || listeningRef.current || !permGranted.current) return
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

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        permGranted.current = false
        setMicPermission('denied')
      }
    }

    rec.onend = () => {
      if (!permGranted.current) return
      clearTimeout(restartTimer.current)
      restartTimer.current = setTimeout(() => resumePassive(), 1000)
    }

    try { rec.start(); passiveRef.current = rec } catch (_) {}
  }

  // Start passive only once permission is confirmed
  useEffect(() => {
    if (micPermission === 'granted') {
      resumePassive()
    }
    return () => {
      clearTimeout(restartTimer.current)
      try { passiveRef.current?.stop() } catch (_) {}
      try { activeRef.current?.stop()  } catch (_) {}
    }
  }, [micPermission]) // eslint-disable-line

  // ── Activate full listening ───────────────────────────────────────────
  const activateMic = useCallback(async () => {
    if (!SR) return
    // If permission not yet granted, request it now (this IS a user gesture path)
    if (!permGranted.current) {
      const ok = await requestMicPermission()
      if (!ok) return
    }
    if (listeningRef.current) return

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
      if (ev.error === 'not-allowed') {
        permGranted.current = false
        setMicPermission('denied')
        window.__jarvisSetOrbState?.('idle')
      }
      deactivate()
    }
    rec.onend = () => deactivate()

    activeRef.current = rec
    try { rec.start() } catch (_) { deactivate() }
  }, [SR, requestMicPermission]) // eslint-disable-line

  const deactivate = useCallback(() => {
    if (!listeningRef.current) return
    listeningRef.current = false
    setListening(false)
    setBanner(false)
    window.__jarvisSetOrbState?.('idle')
    try { activeRef.current?.stop() } catch (_) {}
    activeRef.current = null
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

  // Respond to wakeWordEnabled toggle from settings
  useEffect(() => {
    if (!wakeWordEnabled) {
      try { passiveRef.current?.stop() } catch (_) {}
    } else if (!listeningRef.current && permGranted.current) {
      resumePassive()
    }
  }, [wakeWordEnabled]) // eslint-disable-line

  // ── Global hotkey ─────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      const settings = getSettings()
      const hotkey   = settings.hotkey || 'alt+space'

      const matches = {
        'alt+space':        e.altKey  && e.code === 'Space' && !e.ctrlKey && !e.metaKey,
        'ctrl+shift+space': (e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'Space',
        'ctrl+j':           (e.ctrlKey || e.metaKey) && e.key === 'j' && !e.shiftKey,
        'ctrl+space':       (e.ctrlKey || e.metaKey) && e.code === 'Space' && !e.shiftKey,
      }

      if (matches[hotkey]) {
        e.preventDefault()
        toggleMic()
        return
      }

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
    micPermission, requestMicPermission,
    wakeWordEnabled, setWakeWordEnabled,
    activateMic, deactivate, toggleMic,
  }
}
