import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('auto')

  useEffect(() => {
    const saved = localStorage.getItem('dashboard_theme') || 'auto'
    setTheme(saved)
    applyTheme(saved)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => { if (theme === 'auto') applyTheme('auto') }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])

  function applyTheme(t) {
    const isDark = t === 'dark' || t === 'cat' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', isDark)
    document.documentElement.classList.toggle('black-cat-theme', t === 'cat')
  }

  const toggleTheme = () => {
    const next = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : theme === 'dark' ? 'cat' : 'auto'
    setTheme(next)
    localStorage.setItem('dashboard_theme', next)
    applyTheme(next)
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
