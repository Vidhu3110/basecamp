import { useTheme, useFont } from '../hooks/useTheme'
import { Palette, Check, Sun, Moon, Monitor, Cat, Leaf, Type, Flame, Sparkles, Sunset, Trees, Flower2, Droplets } from 'lucide-react'
import { Card, Button, PageTransition } from '../components/shared'
import LiquidGlass from '../components/LiquidGlass'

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
    <PageTransition>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 pb-24">
        {/* Page Header */}
        <div className="flex items-center gap-3.5 border-b border-[var(--border)]/40 pb-5">
          <div className="h-10 w-10 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-black shadow-lg shadow-purple-500/10">
            <Palette size={20} />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold text-[var(--text)]">Workspace Customization</h1>
            <p className="text-[var(--text-secondary)] text-sm mt-1">Personalize base camp visual style, color palettes, and typography</p>
          </div>
        </div>

        {/* Live Preview Section */}
        <Card hoverable={false} className="overflow-hidden relative p-6 border border-[var(--border)] bg-[var(--surface)]">
          <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/6 w-72 h-72 rounded-full bg-[var(--accent-glow)] blur-3xl pointer-events-none opacity-40" />
          
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-4 block font-heading">Live Preview</span>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-2)] shadow-inner">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">UI Card Element</span>
              </div>
              <Card hoverable={false} className="p-4 rounded-xl border border-[var(--border)] bg-[var(--glass)]">
                <h3 className="text-sm font-bold text-[var(--text)] font-heading">Interactive Deck Widget</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1.5">
                  This dynamic layout adapts instantly to your active workspace selection.
                </p>
                <div className="flex gap-2 mt-4">
                  <Button variant="primary" className="text-[10px] px-3.5 py-1.5 rounded-lg font-bold">Action Button</Button>
                  <Button variant="secondary" className="text-[10px] px-3.5 py-1.5 rounded-lg font-semibold">Cancel</Button>
                </div>
              </Card>
            </div>

            <div className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Type size={13} className="text-[var(--text-secondary)]" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">Active Typography</span>
                </div>
                <Card hoverable={false} className="p-4 rounded-xl border border-[var(--border)] bg-[var(--glass)] flex flex-col justify-center min-h-[72px]">
                  <p className="text-2xl font-bold text-[var(--text)]" style={{ fontFamily: font }}>Aa Bb Cc Dd</p>
                  <p className="text-[10px] text-[var(--text-muted)] font-mono mt-1">Font family: "{font}"</p>
                </Card>
              </div>

              <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/15 rounded-xl flex items-center justify-between gap-3">
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">Workspace Color Theme</span>
                <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-md bg-[var(--accent)] text-black capitalize shadow-sm">
                  {theme}
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* Main Settings Grid */}
        <section className="grid grid-cols-1 gap-6">
          {/* Theme Selectors */}
          <Card hoverable={false} className="p-6 md:p-8 border border-[var(--border)] bg-[var(--surface)]">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-[var(--text)] font-heading">Select Visual Palette</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Choose a style that matches your workflow aesthetic.</p>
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
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all duration-350 cursor-pointer w-full focus:outline-none group
                      ${isActive 
                        ? 'border-transparent bg-[var(--accent-light)] ring-2 ring-[var(--accent)] shadow-md' 
                        : 'border-[var(--border)] bg-[var(--glass)] hover:border-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:-translate-y-0.5'}`}
                    style={{ minHeight: 100 }}
                  >
                    <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border border-white/5 shadow-md" style={{ background: previewColor }}>
                      <ThemeItemIcon size={16} className="text-black" />
                    </div>
                    
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-[var(--text)] leading-none font-heading">{t.name}</span>
                        {isActive && <Check size={12} className="text-[var(--accent)] shrink-0" />}
                      </div>
                      <p className="mt-2 text-[10px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">{t.desc}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* Font Selectors */}
          <Card hoverable={false} className="p-6 md:p-8 border border-[var(--border)] bg-[var(--surface)]">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-[var(--text)] font-heading">Select Workspace Typography</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">Change the typeface used for headings, cards, lists, and pages.</p>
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
                        ? 'border-transparent bg-[var(--accent-light)] ring-2 ring-[var(--accent)] shadow-md' 
                        : 'border-[var(--border)] bg-[var(--glass)] hover:border-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:-translate-y-0.5'}`}
                    style={{ minHeight: 90 }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[var(--text)] leading-none" style={{ fontFamily: f.id }}>{f.name}</span>
                      {isActive && <Check size={12} className="text-[var(--accent)] shrink-0" />}
                    </div>
                    <p className="text-3xl font-extrabold text-[var(--text-secondary)]/70 mt-2.5" style={{ fontFamily: f.id }}>Aa</p>
                  </button>
                )
              })}
            </div>
          </Card>

          {/* Liquid Glass Customizer */}
          <Card hoverable={false} className="p-6 md:p-8 border border-[var(--border)] bg-[var(--surface)]">
            <div className="mb-6 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center bg-[var(--accent-light)] border border-[var(--accent)]/15 text-[var(--accent)]">
                <Droplets size={16} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--text)] font-heading">Liquid Glass Customizer</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Fine-tune workspace overlay blur, transparency levels, glows, and borders.</p>
              </div>
            </div>
            <div className="max-w-xl">
              <LiquidGlass inline />
            </div>
          </Card>
        </section>
      </div>
    </PageTransition>
  )
}
