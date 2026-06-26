import { useRef, useState, useCallback } from 'react'
import { LogOut } from 'lucide-react'
import { NAV_ITEMS } from '../constants/appShell'
import { APP_NAME, APP_SHORT } from '../constants/branding'
import ThemeToggle from './ThemeToggle'

const HIDE_DELAY_MS = 5000
const COLLAPSED_W = 56
const EXPANDED_W = 208

function NavItem({ item, isActive, expanded, onClick }) {
  const Icon = item.icon
  return (
    <button
      type="button"
      onClick={onClick}
      title={!expanded ? item.label : undefined}
      className={`relative flex items-center gap-3 w-full rounded-xl text-sm font-medium transition-colors border-none cursor-pointer px-3 py-2.5 ${
        isActive
          ? 'apple-glass-elevated text-foreground before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:w-[3px] before:h-5 before:rounded-r-full before:bg-accent'
          : 'text-foreground-muted hover:text-foreground hover:bg-foreground/[0.05]'
      }`}
    >
      <span className={`flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${isActive ? 'text-accent' : ''}`}>
        <Icon size={17} />
      </span>
      <span
        className={`truncate whitespace-nowrap transition-opacity duration-200 ${
          expanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden'
        }`}
      >
        {item.label}
      </span>
    </button>
  )
}

export default function FloatingNav({ active, setActive, user, logout }) {
  const [expanded, setExpanded] = useState(false)
  const hideTimer = useRef(null)
  const initial = user?.username?.[0]?.toUpperCase() || 'U'

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current)
      hideTimer.current = null
    }
  }, [])

  const expand = useCallback(() => {
    clearHideTimer()
    setExpanded(true)
  }, [clearHideTimer])

  const scheduleCollapse = useCallback(() => {
    clearHideTimer()
    hideTimer.current = setTimeout(() => setExpanded(false), HIDE_DELAY_MS)
  }, [clearHideTimer])

  const handleNavClick = (id) => {
    setActive(id)
    scheduleCollapse()
  }

  return (
    <aside
      className="fixed left-3 sm:left-4 top-1/2 -translate-y-1/2 z-50 apple-glass rounded-2xl flex flex-col py-3 transition-[width] duration-300 ease-out overflow-hidden"
      style={{
        width: expanded ? EXPANDED_W : COLLAPSED_W,
        background: 'var(--sidebar-bg)',
      }}
      onMouseEnter={expand}
      onMouseLeave={scheduleCollapse}
      onFocus={expand}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) scheduleCollapse()
      }}
    >
      <button
        type="button"
        onClick={() => handleNavClick('home')}
        className="flex items-center gap-3 px-3 mb-2 border-none bg-transparent cursor-pointer shrink-0"
        title={APP_NAME}
      >
        <div className="w-8 h-8 rounded-xl apple-glass-elevated text-accent font-heading font-bold text-[10px] flex items-center justify-center shrink-0">
          {APP_SHORT}
        </div>
        <span
          className={`font-heading font-bold text-sm text-foreground truncate transition-opacity duration-200 ${
            expanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden'
          }`}
        >
          {APP_NAME}
        </span>
      </button>

      <nav className="flex-1 flex flex-col gap-0.5 px-2 overflow-y-auto scrollbar-hide min-h-0">
        {NAV_ITEMS.filter(item => item.id !== 'home').map(item => (
          <NavItem
            key={item.id}
            item={item}
            isActive={active === item.id}
            expanded={expanded}
            onClick={() => handleNavClick(item.id)}
          />
        ))}
      </nav>

      <div className="mt-2 pt-2 mx-2 border-t border-[var(--apple-glass-border-subtle)] flex flex-col gap-1">
        <div className={`flex ${expanded ? 'justify-start px-1' : 'justify-center'}`}>
          <ThemeToggle compact />
        </div>
        <button
          type="button"
          onClick={logout}
          title="Sign out"
          className="flex items-center gap-3 w-full rounded-xl px-3 py-2 text-sm text-foreground-muted hover:text-foreground hover:bg-foreground/[0.05] border-none cursor-pointer transition-colors"
        >
          <span className="w-8 h-8 rounded-lg apple-glass-elevated flex items-center justify-center text-[10px] font-bold text-accent shrink-0">
            {initial}
          </span>
          <span
            className={`flex items-center gap-1.5 truncate transition-opacity duration-200 ${
              expanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden'
            }`}
          >
            Sign out
            <LogOut size={14} />
          </span>
        </button>
      </div>
    </aside>
  )
}