import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext(null)

export const THEMES = [
  { id: 'light', name: 'Classic Light', desc: 'Minimalist crisp daylight', category: 'Default' },
  { id: 'dark', name: 'Carbon Dark', desc: 'Sleek dark mode', category: 'Default' },
  { id: 'cat', name: 'Cozy Black Cat 🐈‍⬛', desc: 'Cozy amber highlights with paw prints', category: 'Cozy' },
  { id: 'sage', name: 'Sage Garden 🌿', desc: 'Restorative forest & green pastel', category: 'Calm' },
]

const ALL_CLASSES = [
  'black-cat-theme',
  'theme-sage'
]

const DARK_THEMES = ['dark', 'cat']

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('dashboard_theme')
      const validIds = ['light', 'dark', 'cat', 'sage']
      if (saved && validIds.includes(saved)) return saved
      return 'dark'
    } catch (_) {
      return 'dark'
    }
  })

  useEffect(() => {
    const saved = localStorage.getItem('dashboard_theme')
    const validIds = ['light', 'dark', 'cat', 'sage']
    const themeToApply = (saved && validIds.includes(saved)) ? saved : 'dark'
    setTheme(themeToApply)
    applyTheme(themeToApply)
  }, [])

  function applyTheme(t) {
    // 1. Determine if dark mode is active
    const isDark = DARK_THEMES.includes(t)
    
    // 2. Set Tailwind dark class
    document.documentElement.classList.toggle('dark', isDark)
    
    // 3. Set Color Scheme (dynamically fixes browser scrollbar coloring)
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'

    // 4. Remove all theme classes
    ALL_CLASSES.forEach(cls => {
      document.documentElement.classList.remove(cls)
    })

    // 5. Add current theme class if applicable
    if (t === 'cat') {
      document.documentElement.classList.add('black-cat-theme')
    } else if (t === 'sage') {
      document.documentElement.classList.add('theme-sage')
    }
  }

  const changeTheme = (newTheme) => {
    setTheme(newTheme)
    localStorage.setItem('dashboard_theme', newTheme)
    applyTheme(newTheme)
  }

  const toggleTheme = () => {
    const currentIndex = THEMES.findIndex(t => t.id === theme)
    const nextIndex = (currentIndex + 1) % THEMES.length
    const next = THEMES[nextIndex].id
    changeTheme(next)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme: changeTheme, toggleTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
