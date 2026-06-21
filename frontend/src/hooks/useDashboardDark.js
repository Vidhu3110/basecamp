import { useState, useEffect } from 'react'
import { useTheme, isDarkTheme } from './useTheme'

/** Tracks dashboard dark mode from both theme context and <html class="dark"> */
export function useDashboardDark() {
  const { theme } = useTheme() || {}
  const [htmlDark, setHtmlDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  )

  useEffect(() => {
    const sync = () => setHtmlDark(document.documentElement.classList.contains('dark'))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  return htmlDark || isDarkTheme(theme)
}

export const CANVAS_BG = {
  light: '#ffffff',
  dark: '#16161f',
}

// Match Excalidraw COLOR_PALETTE defaults — must pair with canvas theme
export const STROKE_COLOR = {
  light: '#1e1e1e',
  dark: '#ffffff',
}

/** Single source of truth — theme, canvas bg, and tool colors must stay paired */
export function getExcalidrawCanvasState(isDark, { includeToolColors = false } = {}) {
  const state = {
    theme: isDark ? 'dark' : 'light',
    viewBackgroundColor: isDark ? CANVAS_BG.dark : CANVAS_BG.light,
  }
  if (includeToolColors) {
    state.currentItemStrokeColor = isDark ? STROKE_COLOR.dark : STROKE_COLOR.light
    state.currentItemBackgroundColor = 'transparent'
  }
  return state
}

const INVISIBLE_STROKES = new Set(['#ffffff', '#fff', 'white', '#f8f9fa', '#f5f5f5'])
const INVISIBLE_STROKES_DARK = new Set(['#1e1e1e', '#000000', '#000', '#111111', 'black'])

/** True when the active stroke would be unreadable on the current canvas */
export function isStrokeInvisibleForTheme(strokeColor, isDark) {
  const normalized = (strokeColor || '').toLowerCase().trim()
  if (!normalized) return true
  return isDark
    ? INVISIBLE_STROKES_DARK.has(normalized)
    : INVISIBLE_STROKES.has(normalized)
}

const LIGHT_BGS = new Set(['#ffffff', '#fff', 'white', '#f8f9fa', '#f5f5f5', 'transparent'])
const DARK_BGS = new Set(['#16161f', '#12121a', '#1e1e2e', '#0a0f1e', '#000000', '#000', '#111111'])

export function resolveViewBackgroundColor(saved, isDark) {
  const canonical = isDark ? CANVAS_BG.dark : CANVAS_BG.light
  const normalized = (saved || '').toLowerCase().trim()
  if (!normalized) return canonical
  if (isDark && LIGHT_BGS.has(normalized)) return CANVAS_BG.dark
  if (!isDark && DARK_BGS.has(normalized)) return CANVAS_BG.light
  // Custom colors are kept only when they match the active mode
  if (isDark && DARK_BGS.has(normalized)) return saved
  if (!isDark && LIGHT_BGS.has(normalized)) return saved
  return canonical
}