import { useState, useEffect, useRef } from 'react'
import { Sliders, X, Droplets } from 'lucide-react'

const PRESETS = [
  { name: 'Frost',    blur: 32, opacity: 0.55, tint: 0,   glow: 0.08, border: 0.12 },
  { name: 'Crystal',  blur: 48, opacity: 0.35, tint: 0,   glow: 0.18, border: 0.20 },
  { name: 'Obsidian', blur: 20, opacity: 0.82, tint: 0,   glow: 0.04, border: 0.06 },
  { name: 'Aurora',   blur: 40, opacity: 0.30, tint: 0.4, glow: 0.25, border: 0.22 },
  { name: 'Prism',    blur: 56, opacity: 0.22, tint: 0.6, glow: 0.30, border: 0.28 },
]

const DEFAULT = PRESETS[0]

function applyGlass({ blur, opacity, tint, glow, border }) {
  const r = document.documentElement
  r.style.setProperty('--lg-blur',    `${blur}px`)
  r.style.setProperty('--lg-opacity', opacity)
  r.style.setProperty('--lg-tint',    tint)
  r.style.setProperty('--lg-glow',    glow)
  r.style.setProperty('--lg-border',  border)
}

function save(vals) {
  localStorage.setItem('liquid_glass_settings', JSON.stringify(vals))
}

function load() {
  try {
    const s = localStorage.getItem('liquid_glass_settings')
    return s ? JSON.parse(s) : null
  } catch { return null }
}

export default function LiquidGlass({ headless = false, inline = false }) {
  const [open, setOpen] = useState(inline ? true : false)
  const [vals, setVals] = useState(() => load() || DEFAULT)
  const panelRef = useRef(null)

  // Apply on mount + changes
  useEffect(() => { applyGlass(vals); save(vals) }, [vals])

  // Close on outside click
  useEffect(() => {
    if (!open || inline) return
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    const timer = setTimeout(() => {
      document.addEventListener('click', handler)
    }, 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', handler)
    }
  }, [open, inline])

  const set = (key, value) => setVals(v => ({ ...v, [key]: value }))

  if (headless) {
    return null
  }

  if (inline) {
    return (
      <div className="w-full flex flex-col gap-6" id="liquid-glass-settings-panel">
        {/* Presets row */}
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2.5 block font-heading">Preset Styles</span>
          <div className="flex gap-2 flex-wrap">
            {PRESETS.map(p => (
              <button
                key={p.name}
                className={`lg-preset-chip !m-0 ${vals.name === p.name ? 'active' : ''}`}
                onClick={() => setVals({ ...p, name: p.name })}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="space-y-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1 block font-heading">Custom Sliders</span>
          <SliderRow
            label="Blur"
            value={vals.blur}
            min={0} max={72} step={1}
            display={`${Math.round(vals.blur)}px`}
            onChange={v => set('blur', v)}
          />
          <SliderRow
            label="Opacity"
            value={vals.opacity}
            min={0.1} max={0.95} step={0.01}
            display={`${Math.round(vals.opacity * 100)}%`}
            onChange={v => set('opacity', v)}
          />
          <SliderRow
            label="Tint"
            value={vals.tint}
            min={0} max={1} step={0.01}
            display={`${Math.round(vals.tint * 100)}%`}
            onChange={v => set('tint', v)}
          />
          <SliderRow
            label="Glow"
            value={vals.glow}
            min={0} max={0.5} step={0.01}
            display={`${Math.round(vals.glow * 100)}%`}
            onChange={v => set('glow', v)}
          />
          <SliderRow
            label="Border"
            value={vals.border}
            min={0} max={0.5} step={0.01}
            display={`${Math.round(vals.border * 100)}%`}
            onChange={v => set('border', v)}
          />
        </div>

        {/* Live preview swatch */}
        <div className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg-2)] mt-2">
          <div className="lg-preview-swatch" id="liquid-glass-preview-swatch" />
          <span className="text-xs text-[var(--text-muted)] italic">Live preview swatch</span>
        </div>
      </div>
    )
  }

  return (
    <div ref={panelRef} className="lg-root" id="liquid-glass-panel">
      {/* Toggle FAB */}
      <button
        className={`lg-fab ${open ? 'active' : ''}`}
        onClick={() => setOpen(v => !v)}
        title="Liquid Glass Customizer"
        id="liquid-glass-toggle-btn"
      >
        <Droplets size={17} />
        <span className="lg-fab-label">Glass</span>
      </button>

      {/* Panel */}
      {open && (
        <div className="lg-panel" id="liquid-glass-settings-panel">
          {/* Shimmer header */}
          <div className="lg-panel-header">
            <div className="lg-header-icon"><Sliders size={14} /></div>
            <span className="lg-header-title">Liquid Glass</span>
            <button className="lg-close-btn" onClick={() => setOpen(false)}><X size={13} /></button>
          </div>

          {/* Presets row */}
          <div className="lg-presets">
            {PRESETS.map(p => (
              <button
                key={p.name}
                className={`lg-preset-chip ${vals.name === p.name ? 'active' : ''}`}
                onClick={() => setVals({ ...p, name: p.name })}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Sliders */}
          <div className="lg-sliders">
            <SliderRow
              label="Blur"
              value={vals.blur}
              min={0} max={72} step={1}
              display={`${Math.round(vals.blur)}px`}
              onChange={v => set('blur', v)}
            />
            <SliderRow
              label="Opacity"
              value={vals.opacity}
              min={0.1} max={0.95} step={0.01}
              display={`${Math.round(vals.opacity * 100)}%`}
              onChange={v => set('opacity', v)}
            />
            <SliderRow
              label="Tint"
              value={vals.tint}
              min={0} max={1} step={0.01}
              display={`${Math.round(vals.tint * 100)}%`}
              onChange={v => set('tint', v)}
            />
            <SliderRow
              label="Glow"
              value={vals.glow}
              min={0} max={0.5} step={0.01}
              display={`${Math.round(vals.glow * 100)}%`}
              onChange={v => set('glow', v)}
            />
            <SliderRow
              label="Border"
              value={vals.border}
              min={0} max={0.5} step={0.01}
              display={`${Math.round(vals.border * 100)}%`}
              onChange={v => set('border', v)}
            />
          </div>

          {/* Live preview swatch */}
          <div className="lg-preview">
            <div className="lg-preview-swatch" id="liquid-glass-preview-swatch" />
            <span className="lg-preview-label">Live preview</span>
          </div>
        </div>
      )}
    </div>
  )
}

function SliderRow({ label, value, min, max, step, display, onChange }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="lg-slider-row">
      <div className="lg-slider-meta">
        <span className="lg-slider-label">{label}</span>
        <span className="lg-slider-val">{display}</span>
      </div>
      <div className="lg-track-wrap">
        <div className="lg-track-fill" style={{ width: `${pct}%` }} />
        <input
          type="range"
          min={min} max={max} step={step}
          value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          className="lg-range"
        />
      </div>
    </div>
  )
}
