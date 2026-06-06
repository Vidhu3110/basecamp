import { useTheme, useFont } from '../hooks/useTheme'
import { Palette, Check, Sun, Moon, Monitor, Cat, Leaf, Type, Flame, Sparkles, Sunset, Trees, Flower2 } from 'lucide-react'

export default function ThemesPage() {
  const { theme, setTheme, themes } = useTheme() || { themes: [] }
  const { font, setFont, fonts } = useFont() || { fonts: [] }

  // Icons matching each theme configuration
  const THEME_ICONS = {
    light: Sun,
    dark: Moon,
    cat: Cat,
    sage: Leaf,
    'sage-dark': Leaf,
    cyberpunk: Flame,
    frost: Monitor,
    'frost-dark': Monitor,
    lavender: Sparkles,
    'lavender-dark': Sparkles,
    sunset: Sunset,
    forest: Trees,
    sakura: Flower2,
    'sakura-dark': Flower2
  }

  const COLOR_PREVIEWS = {
    light: '#008080',
    dark: '#00d5ff',
    cat: '#f59e0b',
    sage: '#557a6b',
    'sage-dark': '#557a6b',
    cyberpunk: '#ff007f',
    frost: '#38bdf8',
    'frost-dark': '#0284c7',
    lavender: '#8b5cf6',
    'lavender-dark': '#7c3aed',
    sunset: '#f97316',
    forest: '#10b981',
    sakura: '#ec4899',
    'sakura-dark': '#db2777'
  }

  return (
    <div className="page-enter mx-auto flex max-w-[1000px] flex-col gap-6 pb-12">
      {/* Page Header */}
      <div className="flex items-center gap-3.5 border-b border-border/40 pb-5">
        <div className="h-10 w-10 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[var(--accent)] to-[var(--accent-3,indigo-500)] text-[#00111c] shadow-lg shadow-purple-500/10">
          <Palette size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Workspace Customization</h1>
          <p className="text-zinc-400 text-sm">Personalize base camp visual style, color palettes, and typography</p>
        </div>
      </div>

      {/* Interactive Live Preview Component */}
      <section className="card overflow-hidden relative p-6 bg-[var(--glass)] border border-border/40">
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/6 w-72 h-72 rounded-full bg-[var(--accent-glow)] blur-3xl pointer-events-none opacity-45" />
        
        <h2 className="text-xs font-bold uppercase tracking-widest text-foreground-muted mb-4">Live Preview</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5 rounded-2xl border border-border/40 bg-background/50 shadow-inner">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              <span className="text-xs font-bold uppercase tracking-widest text-foreground-muted">UI Card Element</span>
            </div>
            <div className="card p-4 rounded-xl border border-border bg-[var(--glass)]">
              <h3 className="text-sm font-bold text-foreground">Interactive Deck Widget</h3>
              <p className="text-xs text-foreground-muted leading-relaxed mt-1.5">
                This dynamic layout adapts instantly to your active workspace selection.
              </p>
              <div className="flex gap-2 mt-4">
                <button className="btn btn-primary text-[10px] px-3.5 py-1.5 rounded-lg font-bold">Action Button</button>
                <button className="btn btn-secondary text-[10px] px-3.5 py-1.5 rounded-lg font-semibold">Cancel</button>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Type size={13} className="text-foreground-muted" />
                <span className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Active Typography</span>
              </div>
              <div className="p-4 rounded-xl border border-border bg-[var(--glass)] flex flex-col justify-center min-h-[72px]">
                <p className="text-2xl font-bold text-foreground" style={{ fontFamily: font }}>Aa Bb Cc Dd</p>
                <p className="text-[10px] text-foreground-muted font-mono mt-1">Font family: "{font}"</p>
              </div>
            </div>

            <div className="p-3 bg-accent-light border border-[var(--accent)]/15 rounded-xl flex items-center justify-between gap-3">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">Workspace Color Theme</span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-md bg-[var(--accent)] text-[#00111c] capitalize shadow-sm">
                {theme}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Settings Grid */}
      <section className="grid grid-cols-1 gap-6">
        {/* Theme Selectors */}
        <div className="card p-6 md:p-8 rounded-3xl border border-border bg-[var(--glass)]">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-foreground">Select Visual Palette</h2>
            <p className="text-xs text-foreground-muted mt-0.5">Choose a style that matches your workflow aesthetic.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {themes.map(t => {
              const isActive = theme === t.id
              const ThemeItemIcon = THEME_ICONS[t.id] || Palette
              const previewColor = COLOR_PREVIEWS[t.id] || 'var(--accent)'
              
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`flex items-start gap-3.5 rounded-2xl border p-4.5 text-left transition-all duration-300 cursor-pointer w-full focus:outline-none group
                    ${isActive 
                      ? 'border-transparent bg-accent-light ring-2 ring-[var(--accent)] shadow-md' 
                      : 'border-border bg-background/30 hover:border-border-strong hover:bg-[var(--glass-hover)] hover:-translate-y-0.5'}`}
                  style={{ minHeight: 100 }}
                >
                  <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border border-white/5 shadow-md" style={{ background: previewColor }}>
                    <ThemeItemIcon size={16} className="text-[#00111c]" />
                  </div>
                  
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-foreground leading-none">{t.name}</span>
                      {isActive && <Check size={12} className="text-[var(--accent)] shrink-0" />}
                    </div>
                    <p className="mt-2 text-[0.72rem] text-foreground-muted leading-relaxed line-clamp-2">{t.desc}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Font Selectors */}
        <div className="card p-6 md:p-8 rounded-3xl border border-border bg-[var(--glass)]">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-foreground">Select Workspace Typography</h2>
            <p className="text-xs text-foreground-muted mt-0.5">Change the typeface used for headings, cards, lists, and pages.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {fonts.map(f => {
              const isActive = font === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => setFont(f.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-300 cursor-pointer w-full focus:outline-none
                    ${isActive 
                      ? 'border-transparent bg-accent-light ring-2 ring-[var(--accent)] shadow-md' 
                      : 'border-border bg-background/30 hover:border-border-strong hover:bg-[var(--glass-hover)] hover:-translate-y-0.5'}`}
                  style={{ minHeight: 90 }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-foreground leading-none" style={{ fontFamily: f.id }}>{f.name}</span>
                    {isActive && <Check size={12} className="text-[var(--accent)] shrink-0" />}
                  </div>
                  <p className="text-3xl font-extrabold text-foreground-muted/70 mt-2.5" style={{ fontFamily: f.id }}>Aa</p>
                </button>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
