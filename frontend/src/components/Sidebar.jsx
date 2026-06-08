import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import {
  LayoutDashboard, CheckSquare, FileText, Code2, BookOpen,
  Bookmark, Mail, LogOut, Sun, Moon, Monitor, Tent, X, Menu, Sparkles, NotebookText, SquareTerminal,
  Timer, Flame, Trophy, ClipboardList, BookMarked, NotebookPen, CalendarClock, FolderOpen,
  ChevronDown, ChevronRight, UserCircle, PanelLeftClose, PanelLeftOpen, Cat, PenLine, Palette,
  Wallet, Tv2, MoonStar, CookingPot
} from 'lucide-react'

const GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'home',      label: 'Overview',      icon: LayoutDashboard },
      { id: 'todos',     label: 'Kanban',         icon: CheckSquare },
      { id: 'notes',     label: 'Notes',          icon: FileText },
      { id: 'editor',    label: 'Code Editor',    icon: SquareTerminal },
      { id: 'ai',        label: 'AI Assistant',   icon: Sparkles,    badge: 'AI' },
      { id: 'profile',   label: 'My Profile',     icon: UserCircle },
    ],
  },
  {
    label: 'PREP & DSA',
    items: [
      { id: 'leetcode',  label: 'LeetCode',       icon: Code2 },
      { id: 'hld',       label: 'System Design',  icon: BookOpen },
      { id: 'prep',      label: 'Prep Checklist', icon: ClipboardList },
      { id: 'flashcards',label: 'Flashcards',     icon: BookMarked },
    ],
  },
  {
    label: 'PRODUCTIVITY',
    items: [
      { id: 'pomodoro',  label: 'Pomodoro',       icon: Timer },
      { id: 'habits',    label: 'Habits',         icon: Flame },
      { id: 'draw',      label: 'Drawing Board',  icon: PenLine },
      { id: 'journal',   label: 'Journal',        icon: NotebookPen },
      { id: 'timetable', label: 'Timetable',      icon: CalendarClock },
    ],
  },
  {
    label: 'LIFE',
    items: [
      { id: 'expenses',  label: 'Expenses',        icon: Wallet },
      { id: 'media',     label: 'Media Tracker',   icon: Tv2 },
      { id: 'sleep',     label: 'Sleep & Energy',  icon: MoonStar },
      { id: 'cook-tracker', label: 'Cook Tracker',  icon: CookingPot },
    ],
  },
  {
    label: 'CONNECT',
    items: [
      { id: 'gmail',     label: 'Emails',         icon: Mail },
      { id: 'bookmarks', label: 'Bookmarks',      icon: Bookmark },
      { id: 'notion',    label: 'Notion',         icon: NotebookText },
      { id: 'documents', label: 'Documents',      icon: FolderOpen },
    ],
  },
]

const THEME_MAP = { auto: Monitor, light: Sun, dark: Moon, cat: Cat, sage: Sun }
const THEME_LABEL = { auto: 'Auto', light: 'Light', dark: 'Dark', cat: 'Cat Mode 🐈‍⬛', sage: 'Sage Garden 🌿' }

export default function Sidebar({ active, setActive, open, setOpen }) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme() || {}
  const ThemeIcon = THEME_MAP[theme]

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar_collapsed') === 'true')

  // Sync CSS variable so main content adjusts width
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', collapsed ? '64px' : '240px')
    localStorage.setItem('sidebar_collapsed', String(collapsed))
  }, [collapsed])

  // Find which group contains the active page — keep it expanded by default
  const defaultOpen = GROUPS.reduce((acc, g, i) => {
    if (g.items.some(it => it.id === active)) acc.add(i)
    return acc
  }, new Set([0]))

  const [openGroups, setOpenGroups] = useState(defaultOpen)

  const toggleGroup = (i) => setOpenGroups(prev => {
    const next = new Set(prev)
    next.has(i) ? next.delete(i) : next.add(i)
    return next
  })

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden bg-black/30 backdrop-blur-sm transition-opacity"
             onClick={() => setOpen(false)} />
      )}

      <aside
        className={`fixed top-0 left-0 h-screen z-50 flex flex-col bg-[var(--surface)] border-r border-border backdrop-blur-2xl shadow-[18px_0_70px_rgba(0,0,0,0.14)]
          ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
        style={{
          width: collapsed ? '64px' : '240px',
          transition: 'width 0.2s ease-out, transform 0.3s ease-in-out',
        }}>

        {/* Logo row */}
        <div className={`flex items-center shrink-0 transition-all duration-200 ${collapsed ? 'justify-center py-4' : 'justify-between px-4 py-4'}`}>
          <div className="flex items-center gap-2.5 overflow-hidden min-w-0">
            <div className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-[#00111c] shadow-[0_0_26px_rgba(var(--accent-rgb),0.32)]" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-3))' }}>
              {theme === 'cat' ? <Cat size={16} /> : <Tent size={16} />}
            </div>
            {!collapsed && (
              <span className="font-bold text-[0.95rem] text-foreground whitespace-nowrap">
                {theme === 'cat' ? 'Cat Camp 🐾' : 'Base Camp'}
              </span>
            )}
          </div>

          {/* Desktop collapse button */}
          {!collapsed && (
            <button onClick={() => setCollapsed(true)} className="hidden lg:flex items-center justify-center w-7 h-7 rounded-md text-foreground-muted hover:text-foreground hover:bg-accent-light transition-colors shrink-0" title="Collapse sidebar">
              <PanelLeftClose size={15} />
            </button>
          )}
          {/* Mobile close */}
          {!collapsed && (
            <button onClick={() => setOpen(false)} className="flex lg:hidden items-center justify-center w-7 h-7 rounded-md text-foreground-muted hover:text-foreground hover:bg-accent-light transition-colors shrink-0">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Expand button (collapsed mode only) */}
        {collapsed && (
          <div className="flex justify-center mb-2 shrink-0">
            <button onClick={() => setCollapsed(false)} className="flex items-center justify-center w-8 h-8 rounded-md text-foreground-muted hover:text-foreground hover:bg-accent-light transition-colors" title="Expand sidebar">
              <PanelLeftOpen size={16} />
            </button>
          </div>
        )}

        {/* User pill — click navigates to profile */}
        {collapsed ? (
          <div className="flex justify-center mb-4 shrink-0">
            <button
              onClick={() => { setActive('profile'); setOpen(false) }}
              title={`${user?.username} — View Profile`}
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-[#00111c] shadow-[0_0_24px_rgba(var(--accent-rgb),0.28)] hover:scale-105 transition-transform"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-3))' }}
            >
              {user?.username?.[0]?.toUpperCase()}
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setActive('profile'); setOpen(false) }}
            className={`mx-3 mb-4 p-2 rounded-xl flex items-center gap-3 shrink-0 overflow-hidden text-left transition-colors border
              ${active === 'profile' ? 'bg-accent-light border-border-strong' : 'bg-transparent border-transparent hover:bg-accent-light hover:border-border'}`}
          >
            <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-[#00111c]" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-3))' }}>
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="text-[0.8rem] font-semibold text-foreground tracking-tight truncate">
                {user?.username}
              </p>
              <p className="text-[0.7rem] text-foreground-muted truncate">Engineer · View profile</p>
            </div>
          </button>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden pb-4 scrollbar-hide">
          {collapsed ? (
            /* Icon-only list */
            <div className="flex flex-col items-center gap-1.5 px-2">
              {GROUPS.flatMap(g => g.items).map(item => (
                <button
                  key={item.id}
                  onClick={() => { setActive(item.id); setOpen(false) }}
                  title={item.label}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors
                    ${active === item.id ? (item.id === 'cook-tracker' ? 'text-[#E8B84B] shadow-[0_0_24px_rgba(232,184,75,0.24)]' : 'text-[#00111c] shadow-[0_0_24px_rgba(var(--accent-rgb),0.24)]') : 'text-foreground-muted hover:bg-accent-light hover:text-foreground'}`}
                  style={active === item.id ? (
                    item.id === 'cook-tracker'
                      ? { borderLeft: '3px solid #E8B84B', background: 'rgba(232, 184, 75, 0.15)', color: '#E8B84B' }
                      : { background: 'linear-gradient(135deg, var(--accent), var(--accent-3))' }
                  ) : undefined}
                >
                  <item.icon size={18} />
                </button>
              ))}
            </div>
          ) : (
            /* Full grouped nav */
            <div className="px-3 flex flex-col gap-1">
              {GROUPS.map((group, gi) => {
                const isOpen = openGroups.has(gi)
                const hasActive = group.items.some(it => it.id === active)
                return (
                  <div key={group.label}>
                    <button
                      onClick={() => toggleGroup(gi)}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md transition-colors ${gi > 0 ? 'mt-2' : 'mt-1'} hover:bg-accent-light`}
                    >
                      <span className={`text-[0.65rem] font-bold tracking-widest ${hasActive ? 'text-foreground' : 'text-foreground-muted'}`}>
                        {group.label}
                      </span>
                      {isOpen
                        ? <ChevronDown size={12} className="text-foreground-muted" />
                        : <ChevronRight size={12} className="text-foreground-muted" />
                      }
                    </button>

                    {isOpen && (
                      <div className="flex flex-col gap-0.5 mt-1">
                        {group.items.map(item => (
                          <button key={item.id}
                            onClick={() => { setActive(item.id); setOpen(false) }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[0.85rem] font-medium transition-colors text-left
                              ${active === item.id ? (item.id === 'cook-tracker' ? 'text-[#E8B84B] shadow-[0_0_24px_rgba(232,184,75,0.18)]' : 'text-[#00111c] shadow-[0_0_24px_rgba(var(--accent-rgb),0.18)]') : 'text-foreground-muted hover:bg-accent-light hover:text-foreground'}`}
                            style={active === item.id ? (
                              item.id === 'cook-tracker'
                                ? { borderLeft: '3px solid #E8B84B', background: 'rgba(232, 184, 75, 0.15)', color: '#E8B84B' }
                                : { background: 'linear-gradient(135deg, var(--accent), var(--accent-3))' }
                            ) : undefined}
                          >
                            <item.icon size={16} className="shrink-0" />
                            <span className="truncate flex-1">{item.label}</span>
                            {item.badge && (
                              <span className={`text-[0.65rem] font-bold shrink-0 px-1.5 rounded-sm
                                ${active === item.id ? 'bg-black/15 text-[#00111c]' : 'bg-foreground/10 text-foreground'}`}>
                                {item.badge}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </nav>

        {/* Footer */}
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 py-3 border-t border-border shrink-0">
            <button onClick={() => { setActive('themes'); setOpen(false) }} title="Themes & Customization"
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors
                ${active === 'themes' ? 'bg-accent-light text-[var(--accent)] shadow-sm' : 'text-foreground-muted hover:bg-accent-light hover:text-foreground'}`}
            ><Palette size={16} /></button>
            <button onClick={logout} title="Sign Out"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
            ><LogOut size={16} /></button>
          </div>
        ) : (
          <div className="px-3 py-3 border-t border-border flex flex-col gap-1 shrink-0">
            <button onClick={() => { setActive('themes'); setOpen(false) }} className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[0.85rem] font-semibold transition-colors
              ${active === 'themes' ? 'bg-accent-light text-[var(--accent)]' : 'text-foreground-muted hover:bg-accent-light hover:text-foreground'}`}>
              <Palette size={16} />
              <span>Themes & Customization</span>
            </button>
            <button onClick={logout} className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[0.85rem] font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors">
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>
    </>
  )
}

export function MobileTopbar({ active, setOpen }) {
  const allItems = GROUPS.flatMap(g => g.items)
  const current = allItems.find(it => it.id === active)
  return (
    <div className="lg:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 h-[var(--topbar-h)] bg-[var(--surface)] backdrop-blur-md border-b border-border">
      <span className="font-bold text-[0.95rem] tracking-tight text-foreground">
        {current?.label || 'Base Camp'}
      </span>
      <button onClick={() => setOpen(true)} className="p-1.5 text-foreground-muted hover:text-foreground transition-colors">
        <Menu size={20} />
      </button>
    </div>
  )
}
