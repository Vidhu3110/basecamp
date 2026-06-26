import { Sun, Moon } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

export default function ThemeToggle({ compact = false }) {
  const { theme, setTheme } = useTheme()
  const isDark = theme === 'dark'

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => setTheme(isDark ? 'soft' : 'dark')}
        className="flex items-center justify-center w-9 h-9 rounded-xl border-none text-foreground-muted hover:text-foreground hover:bg-foreground/[0.06] transition-colors cursor-pointer"
        title={isDark ? 'Switch to soft light' : 'Switch to dark'}
      >
        {isDark ? <Sun size={15} /> : <Moon size={15} />}
      </button>
    )
  }

  return (
    <div className="flex rounded-xl apple-glass-pill p-0.5 gap-0.5">
      <button
        type="button"
        onClick={() => setTheme('soft')}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border-none cursor-pointer transition-colors ${
          !isDark
            ? 'apple-glass-elevated text-foreground shadow-sm'
            : 'bg-transparent text-foreground-muted hover:text-foreground'
        }`}
      >
        <Sun size={13} />
        Light
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border-none cursor-pointer transition-colors ${
          isDark
            ? 'apple-glass-elevated text-foreground shadow-sm'
            : 'bg-transparent text-foreground-muted hover:text-foreground'
        }`}
      >
        <Moon size={13} />
        Dark
      </button>
    </div>
  )
}