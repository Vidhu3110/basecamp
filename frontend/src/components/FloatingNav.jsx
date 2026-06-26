import { useState, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { NAV_ITEMS } from '../constants/appShell'
import { APP_NAME, APP_SHORT } from '../constants/branding'
import ThemeToggle from './ThemeToggle'

function DockTooltip({ label, show, position }) {
  if (!show || !position) return null
  return createPortal(
    <span
      role="tooltip"
      className="dock-tooltip fixed z-[200] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap -translate-y-1/2 pointer-events-none"
      style={{ top: position.top, left: position.left }}
    >
      {label}
    </span>,
    document.body,
  )
}

function useDockTooltip() {
  const ref = useRef(null)
  const [tip, setTip] = useState({ show: false, position: null })

  const show = useCallback(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setTip({ show: true, position: { top: r.top + r.height / 2, left: r.right + 10 } })
  }, [])

  const hide = useCallback(() => {
    setTip({ show: false, position: null })
  }, [])

  return { ref, tip, show, hide }
}

function DockItem({ label, isActive, onClick, children }) {
  const { ref, tip, show, hide } = useDockTooltip()

  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className={`flex items-center justify-center w-9 h-9 rounded-xl border-none cursor-pointer transition-colors ${
          isActive
            ? 'bg-accent/15 text-accent shadow-[inset_0_0_0_1px_rgba(var(--accent-rgb),0.25)]'
            : 'text-foreground-muted hover:text-foreground hover:bg-foreground/[0.06]'
        }`}
      >
        {children}
      </button>
      <DockTooltip label={label} show={tip.show} position={tip.position} />
    </>
  )
}

function DockTooltipWrap({ label, children }) {
  const { ref, tip, show, hide } = useDockTooltip()

  return (
    <>
      <div
        ref={ref}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className="flex items-center justify-center"
      >
        {children}
      </div>
      <DockTooltip label={label} show={tip.show} position={tip.position} />
    </>
  )
}

export default function FloatingNav({ active, setActive, user, logout }) {
  const initial = user?.username?.[0]?.toUpperCase() || 'U'

  return (
    <aside
      className="fixed left-3 top-1/2 -translate-y-1/2 z-50 flex flex-col items-center gap-1 p-1.5 rounded-2xl apple-glass overflow-visible"
      style={{ background: 'var(--sidebar-bg)' }}
    >
      <DockItem label={APP_NAME} isActive={active === 'home'} onClick={() => setActive('home')}>
        <span className="font-heading font-bold text-[9px] leading-none">{APP_SHORT}</span>
      </DockItem>

      <div className="w-6 h-px bg-[var(--apple-glass-border-subtle)] my-0.5" />

      <nav className="flex flex-col items-center gap-0.5 overflow-visible">
        {NAV_ITEMS.filter(item => item.id !== 'home').map(item => {
          const Icon = item.icon
          return (
            <DockItem
              key={item.id}
              label={item.label}
              isActive={active === item.id}
              onClick={() => setActive(item.id)}
            >
              <Icon size={16} strokeWidth={active === item.id ? 2.25 : 2} />
            </DockItem>
          )
        })}
      </nav>

      <div className="w-6 h-px bg-[var(--apple-glass-border-subtle)] my-0.5" />

      <DockTooltipWrap label="Theme">
        <ThemeToggle compact />
      </DockTooltipWrap>

      <DockItem label="Sign out" onClick={logout}>
        <span className="text-[10px] font-bold">{initial}</span>
      </DockItem>
    </aside>
  )
}