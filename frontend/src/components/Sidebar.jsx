import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/AuthContext'
import { useTheme } from '../hooks/useTheme'
import {
  LayoutDashboard, CheckSquare, FileText, Code2, BookOpen,
  Bookmark, Mail, LogOut, Sun, Moon, Monitor, Tent, X, Menu, Sparkles, NotebookText, SquareTerminal,
  Timer, Flame, Trophy, ClipboardList, BookMarked, NotebookPen, CalendarClock, FolderOpen,
  ChevronDown, ChevronRight, UserCircle, PanelLeftClose, PanelLeftOpen, Cat, PenLine, Palette,
  Wallet, Tv2, MoonStar, CookingPot, Mic, Zap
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
      { id: 'jarvis',    label: 'Jarvis',         icon: Zap,         badge: 'NEW' },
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
      { id: 'interview', label: 'Mock Interview', icon: Mic, badge: 'AI' },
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
      { id: 'companion', label: 'Study Pet',      icon: Cat, badge: 'NEW' },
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

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar_collapsed') === 'true')

  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', collapsed ? '72px' : '240px')
    localStorage.setItem('sidebar_collapsed', String(collapsed))
  }, [collapsed])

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
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden bg-black/20 backdrop-blur-sm transition-opacity"
             onClick={() => setOpen(false)} />
      )}

      <aside
        className={`dock-sidebar
          ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
        style={{
          width: collapsed ? '72px' : '240px',
        }}>

        {/* Logo */}
        <div className={`flex items-center shrink-0 transition-all duration-200 ${collapsed ? 'justify-center py-5' : 'justify-between px-4 py-5'}`}>
          <div className="flex items-center gap-2.5 overflow-hidden min-w-0">
            <div className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-white"
                 style={{ background: 'var(--accent)', boxShadow: '0 2px 8px rgba(var(--accent-rgb), 0.2)' }}>
              {theme === 'cat' ? <Cat size={15} /> : <Tent size={15} />}
            </div>
            {!collapsed && (
              <span className="font-bold text-[0.9rem] text-foreground whitespace-nowrap tracking-tight">
                {theme === 'cat' ? 'Cat Camp' : 'Base Camp'}
              </span>
            )}
          </div>

          {!collapsed && (
            <button onClick={() => setCollapsed(true)} className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-foreground-muted hover:text-foreground hover:bg-[var(--glass-hover)] transition-colors shrink-0" title="Collapse sidebar">
              <PanelLeftClose size={14} />
            </button>
          )}
          {!collapsed && (
            <button onClick={() => setOpen(false)} className="flex lg:hidden items-center justify-center w-7 h-7 rounded-lg text-foreground-muted hover:text-foreground hover:bg-[var(--glass-hover)] transition-colors shrink-0">
              <X size={14} />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center mb-3 shrink-0">
            <button onClick={() => setCollapsed(false)} className="flex items-center justify-center w-8 h-8 rounded-lg text-foreground-muted hover:text-foreground hover:bg-[var(--glass-hover)] transition-colors" title="Expand sidebar">
              <PanelLeftOpen size={14} />
            </button>
          </div>
        )}

        {/* User */}
        {collapsed ? (
          <div className="flex justify-center mb-4 shrink-0">
            <button
              onClick={() => { setActive('profile'); setOpen(false) }}
              title={`${user?.username}`}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[0.7rem] font-bold text-white transition-transform hover:scale-105"
              style={{ background: 'var(--accent)' }}
            >
              {user?.username?.[0]?.toUpperCase()}
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setActive('profile'); setOpen(false) }}
            className={`mx-3 mb-4 p-2.5 rounded-xl flex items-center gap-3 shrink-0 overflow-hidden text-left transition-all
              ${active === 'profile' ? 'bg-[var(--accent-light)]' : 'hover:bg-[var(--glass-hover)]'}`}
          >
            <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-[0.7rem] font-bold text-white" style={{ background: 'var(--accent)' }}>
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="text-[0.8rem] font-semibold text-foreground tracking-tight truncate">
                {user?.username}
              </p>
              <p className="text-[0.68rem] text-foreground-muted truncate">View profile</p>
            </div>
          </button>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden pb-4 scrollbar-hide">
          {collapsed ? (
            <div className="flex flex-col items-center gap-1 px-2">
              {GROUPS.flatMap(g => g.items).map(item => (
                <button
                  key={item.id}
                  onClick={() => { setActive(item.id); setOpen(false) }}
                  title={item.label}
                  className={`dock-item justify-center ${active === item.id ? 'active' : ''}`}
                  style={{ width: 40, height: 40, padding: 0 }}
                >
                  <item.icon size={17} />
                </button>
              ))}
            </div>
          ) : (
            <div className="px-3 flex flex-col gap-0.5">
              {GROUPS.map((group, gi) => {
                const isOpen = openGroups.has(gi)
                const hasActive = group.items.some(it => it.id === active)
                return (
                  <div key={group.label}>
                    <button
                      onClick={() => toggleGroup(gi)}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors ${gi > 0 ? 'mt-3' : 'mt-1'} hover:bg-[var(--glass-hover)]`}
                    >
                      <span className={`text-[0.62rem] font-bold tracking-[0.12em] ${hasActive ? 'text-foreground' : 'text-foreground-muted'}`}>
                        {group.label}
                      </span>
                      {isOpen
                        ? <ChevronDown size={11} className="text-foreground-muted" />
                        : <ChevronRight size={11} className="text-foreground-muted" />
                      }
                    </button>

                    {isOpen && (
                      <div className="flex flex-col gap-0.5 mt-0.5">
                        {group.items.map(item => (
                          <button key={item.id}
                            onClick={() => { setActive(item.id); setOpen(false) }}
                            className={`dock-item px-2.5 py-[7px] ${active === item.id ? 'active' : ''}`}
                          >
                            <div className="dock-icon-wrap" style={{ width: 30, height: 30 }}>
                              <item.icon size={15} />
                            </div>
                            <span className="truncate flex-1 text-[0.82rem] font-medium">{item.label}</span>
                            {item.badge && (
                              <span className={`text-[0.6rem] font-bold shrink-0 px-1.5 py-0.5 rounded-md
                                ${active === item.id ? 'bg-[var(--accent)]/15 text-[var(--accent)]' : 'bg-foreground/5 text-foreground-muted'}`}>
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
          <div className="flex flex-col items-center gap-1.5 py-3 border-t border-[var(--glass-border)] shrink-0">
            <button onClick={() => { setActive('themes'); setOpen(false) }} title="Themes"
              className={`dock-item justify-center ${active === 'themes' ? 'active' : ''}`}
              style={{ width: 40, height: 40, padding: 0 }}
            ><Palette size={15} /></button>
            <button onClick={logout} title="Sign Out"
              className="dock-item justify-center text-red-500 hover:text-red-500 hover:bg-red-500/5"
              style={{ width: 40, height: 40, padding: 0 }}
            ><LogOut size={15} /></button>
          </div>
        ) : (
          <div className="px-3 py-3 border-t border-[var(--glass-border)] flex flex-col gap-0.5 shrink-0">
            <button onClick={() => { setActive('themes'); setOpen(false) }} className={`dock-item px-2.5 py-[7px] ${active === 'themes' ? 'active' : ''}`}>
              <div className="dock-icon-wrap" style={{ width: 30, height: 30 }}><Palette size={15} /></div>
              <span className="text-[0.82rem] font-medium">Themes</span>
            </button>
            <button onClick={logout} className="dock-item px-2.5 py-[7px] text-red-500 hover:text-red-500 hover:bg-red-500/5">
              <div className="dock-icon-wrap" style={{ width: 30, height: 30 }}><LogOut size={15} /></div>
              <span className="text-[0.82rem] font-medium">Sign Out</span>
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
    <div className="lg:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 h-[var(--topbar-h)]" style={{ background: 'var(--topbar-bg)', backdropFilter: 'blur(24px) saturate(150%)', WebkitBackdropFilter: 'blur(24px) saturate(150%)', borderBottom: '1px solid var(--glass-border)' }}>
      <span className="font-heading font-semibold text-[0.9rem] tracking-tight text-foreground">
        {current?.label || 'Base Camp'}
      </span>
      <button onClick={() => setOpen(true)} className="p-1.5 text-foreground-muted hover:text-foreground transition-colors">
        <Menu size={18} />
      </button>
    </div>
  )
}
