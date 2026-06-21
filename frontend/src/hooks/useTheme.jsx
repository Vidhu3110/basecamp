import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext(null)
const FontContext = createContext(null)

export const THEMES = [
  { id: 'light', name: 'Neo Minimal ✨', desc: 'Clean white with soft pastels', category: 'Default' },
  { id: 'dark', name: 'Carbon Dark', desc: 'Sleek dark mode', category: 'Default' },
  { id: 'cat', name: 'Cozy Black Cat 🐈‍⬛', desc: 'Cozy amber highlights with paw prints', category: 'Cozy' },
  { id: 'sage', name: 'Sage Garden 🌿', desc: 'Restorative forest & green pastel', category: 'Calm' },
  { id: 'sage-dark', name: 'Sage Garden (Dark) 🌿', desc: 'Restorative forest & deep sage tones', category: 'Calm' },
  { id: 'cyberpunk', name: 'Cyberpunk Neon ⚡', desc: 'High-contrast neon pink and cyan', category: 'Creative' },
  { id: 'frost', name: 'Frost Aurora ❄️', desc: 'Cool light blue and arctic colors', category: 'Calm' },
  { id: 'frost-dark', name: 'Frost Aurora (Dark) ❄️', desc: 'Deep arctic blue with icy highlights', category: 'Calm' },
  { id: 'lavender', name: 'Lavender Dream 💜', desc: 'Soft cozy purple and violet pastels', category: 'Calm' },
  { id: 'lavender-dark', name: 'Lavender Dream (Dark) 💜', desc: 'Rich dark violet and lavender aura', category: 'Calm' },
  { id: 'sunset', name: 'Sunset Oasis 🌅', desc: 'Warm dusk gradients with coral & gold', category: 'Creative' },
  { id: 'forest', name: 'Midnight Forest 🌲', desc: 'Deep woods dark theme with emerald accents', category: 'Calm' },
  { id: 'sakura', name: 'Sakura Blossom 🌸', desc: 'Soft pastel cherry blossom aesthetic', category: 'Creative' },
  { id: 'sakura-dark', name: 'Sakura Blossom (Dark) 🌸', desc: 'Midnight cherry blossom neon pink', category: 'Creative' },
]

export const FONTS = [
  { id: 'Inter', name: 'Inter' },
  { id: 'Syne', name: 'Syne' },
  { id: 'JetBrains Mono', name: 'JetBrains Mono' },
  { id: 'Virgil', name: 'Virgil' },
  { id: 'Cascadia Code', name: 'Cascadia Code' }
]

const ALL_CLASSES = [
  'black-cat-theme',
  'theme-sage',
  'theme-sage-dark',
  'theme-cyberpunk',
  'theme-frost',
  'theme-frost-dark',
  'theme-lavender',
  'theme-lavender-dark',
  'theme-sunset',
  'theme-forest',
  'theme-sakura',
  'theme-sakura-dark'
]

export const DARK_THEMES = ['dark', 'cat', 'cyberpunk', 'sunset', 'forest', 'sage-dark', 'frost-dark', 'lavender-dark', 'sakura-dark']

export function isDarkTheme(themeId) {
  return DARK_THEMES.includes(themeId)
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('dashboard_theme')
      const validIds = THEMES.map(t => t.id)
      if (saved && validIds.includes(saved)) return saved
      return 'light'
    } catch (_) {
      return 'light'
    }
  })

  const [font, setFont] = useState(() => {
    try {
      const saved = localStorage.getItem('dashboard_font')
      const validIds = FONTS.map(f => f.id)
      if (saved && validIds.includes(saved)) return saved
      return 'Inter'
    } catch (_) {
      return 'Inter'
    }
  })

  useEffect(() => {
    const saved = localStorage.getItem('dashboard_theme')
    const validIds = THEMES.map(t => t.id)
    const themeToApply = (saved && validIds.includes(saved)) ? saved : 'light'
    setTheme(themeToApply)
    applyTheme(themeToApply)
  }, [])

  useEffect(() => {
    applyFont(font)
  }, [font])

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
    } else if (t === 'sage-dark') {
      document.documentElement.classList.add('theme-sage-dark')
    } else if (t === 'cyberpunk') {
      document.documentElement.classList.add('theme-cyberpunk')
    } else if (t === 'frost') {
      document.documentElement.classList.add('theme-frost')
    } else if (t === 'frost-dark') {
      document.documentElement.classList.add('theme-frost-dark')
    } else if (t === 'lavender') {
      document.documentElement.classList.add('theme-lavender')
    } else if (t === 'lavender-dark') {
      document.documentElement.classList.add('theme-lavender-dark')
    } else if (t === 'sunset') {
      document.documentElement.classList.add('theme-sunset')
    } else if (t === 'forest') {
      document.documentElement.classList.add('theme-forest')
    } else if (t === 'sakura') {
      document.documentElement.classList.add('theme-sakura')
    } else if (t === 'sakura-dark') {
      document.documentElement.classList.add('theme-sakura-dark')
    }
  }

  function applyFont(f) {
    if (f === 'JetBrains Mono' || f === 'Cascadia Code') {
      document.body.style.fontFamily = `'${f}', 'Fira Code', ui-monospace, monospace`
    } else if (f === 'Inter') {
      document.body.style.fontFamily = `'Inter', -apple-system, 'Helvetica Neue', sans-serif`
    } else {
      document.body.style.fontFamily = `'${f}', sans-serif`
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

  const changeFont = (newFont) => {
    setFont(newFont)
    localStorage.setItem('dashboard_font', newFont)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme: changeTheme, toggleTheme, themes: THEMES }}>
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
      theme: 'light',
      setTheme: () => {},
      toggleTheme: () => {},
      themes: THEMES
    }
  }
  return context
}

export const useFont = () => {
  const context = useContext(FontContext)
  if (!context) {
    return {
      font: 'Inter',
      setFont: () => {},
      fonts: FONTS
    }
  }
  return context
}


