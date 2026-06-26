import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext(null)
const FontContext = createContext(null)

export const THEMES = [
  { id: 'soft', name: 'Soft Light', desc: 'Warm, low-contrast — easy on the eyes' },
  { id: 'dark', name: 'Dark', desc: 'Premium charcoal dashboard — default' },
]

export const FONTS = [
  { id: 'Inter', name: 'Inter' },
  { id: 'Syne', name: 'Syne' },
  { id: 'JetBrains Mono', name: 'JetBrains Mono' },
]

export const DARK_THEMES = ['dark']

export function isDarkTheme(themeId) {
  return DARK_THEMES.includes(themeId)
}

function normalizeTheme(saved) {
  const valid = THEMES.map(t => t.id)
  if (saved === 'light') return 'soft'
  if (saved && valid.includes(saved)) return saved
  return 'dark'
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => normalizeTheme(localStorage.getItem('dashboard_theme')))
  const [font, setFont] = useState(() => {
    const saved = localStorage.getItem('dashboard_font')
    const valid = FONTS.map(f => f.id)
    return saved && valid.includes(saved) ? saved : 'Inter'
  })

  useEffect(() => {
    applyTheme(normalizeTheme(localStorage.getItem('dashboard_theme')))
  }, [])

  useEffect(() => {
    applyFont(font)
  }, [font])

  function applyTheme(t) {
    const resolved = normalizeTheme(t)
    const isDark = isDarkTheme(resolved)
    document.documentElement.classList.toggle('dark', isDark)
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
  }

  function applyFont(f) {
    if (f === 'JetBrains Mono') {
      document.body.style.fontFamily = `'${f}', 'Fira Code', ui-monospace, monospace`
    } else if (f === 'Inter') {
      document.body.style.fontFamily = `'Inter', -apple-system, 'Helvetica Neue', sans-serif`
    } else {
      document.body.style.fontFamily = `'${f}', sans-serif`
    }
  }

  const changeTheme = (newTheme) => {
    const resolved = normalizeTheme(newTheme)
    setTheme(resolved)
    localStorage.setItem('dashboard_theme', resolved)
    applyTheme(resolved)
  }

  const toggleTheme = () => {
    changeTheme(theme === 'dark' ? 'soft' : 'dark')
  }

  const changeFont = (newFont) => {
    setFont(newFont)
    localStorage.setItem('dashboard_font', newFont)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme: changeTheme, toggleTheme, themes: THEMES, isDark: isDarkTheme(theme) }}>
      <FontContext.Provider value={{ font, setFont: changeFont, fonts: FONTS }}>
        {children}
      </FontContext.Provider>
    </ThemeContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeContext)
  if (!context) {
    return {
      theme: 'soft',
      setTheme: () => {},
      toggleTheme: () => {},
      themes: THEMES,
      isDark: false,
    }
  }
  return context
}

export const useFont = () => {
  const context = useContext(FontContext)
  if (!context) {
    return { font: 'Inter', setFont: () => {}, fonts: FONTS }
  }
  return context
}