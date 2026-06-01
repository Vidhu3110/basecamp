import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'
import {
  LayoutDashboard, CheckSquare, FileText, Code2, BookOpen,
  Bookmark, Mail, LogOut, Sun, Moon, Monitor, Tent, X, Menu, Sparkles, NotebookText, SquareTerminal,
  Timer, Flame, Trophy, ClipboardList, BookMarked, NotebookPen, CalendarClock, FolderOpen,
  ChevronDown, ChevronRight, UserCircle, PanelLeftClose, PanelLeftOpen,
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
      { id: 'goals',     label: 'Goals',          icon: Trophy },
      { id: 'journal',   label: 'Journal',        icon: NotebookPen },
      { id: 'timetable', label: 'Timetable',      icon: CalendarClock },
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

const THEME_MAP = { auto: Monitor, light: Sun, dark: Moon }
const THEME_LABEL = { auto: 'Auto', light: 'Light', dark: 'Dark' }

export default function Sidebar({ active, setActive, open, setOpen }) {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const ThemeIcon = THEME_MAP[theme]

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar_collapsed') === 'true')

  // Sync CSS variable so main content adjusts width
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', collapsed ? '60px' : '228px')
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
        <div className="fixed inset-0 z-40 lg:hidden"
             style={{backdropFilter:'blur(4px)', background:'rgba(0,0,0,0.28)'}}
             onClick={() => setOpen(false)} />
      )}

      <aside
        className={`fixed top-0 left-0 h-screen z-50 flex flex-col
          ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
        style={{
          width: collapsed ? '60px' : '228px',
          transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1), transform 0.3s ease-out',
          background: 'var(--glass)',
          backdropFilter: 'blur(40px) saturate(200%)',
          WebkitBackdropFilter: 'blur(40px) saturate(200%)',
          borderRight: '1px solid var(--glass-border-subtle)',
          boxShadow: '2px 0 20px rgba(0,0,0,0.06)',
          overflow: 'hidden',
        }}>

        {/* Logo row */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          padding: collapsed ? '18px 0 14px' : '16px 12px 14px 16px',
          flexShrink: 0,
          transition: 'padding 0.22s',
        }}>
          <div style={{display:'flex', alignItems:'center', gap:9, overflow:'hidden', minWidth:0}}>
            <div style={{
              width:32, height:32, borderRadius:10, flexShrink:0,
              display:'flex', alignItems:'center', justifyContent:'center',
              background:'linear-gradient(135deg, var(--accent), var(--accent-2))',
              boxShadow:'0 2px 12px var(--accent-glow)',
            }}>
              <Tent size={15} color="#fff" />
            </div>
            {!collapsed && (
              <span style={{fontWeight:800, fontSize:'0.96rem', letterSpacing:'-0.03em', color:'var(--text)', whiteSpace:'nowrap'}}>
                Base Camp
              </span>
            )}
          </div>

          {/* Desktop collapse button */}
          {!collapsed && (
            <button onClick={() => setCollapsed(true)} className="icon-btn hidden lg:flex" title="Collapse sidebar" style={{flexShrink:0}}>
              <PanelLeftClose size={13} />
            </button>
          )}
          {/* Mobile close */}
          {!collapsed && (
            <button onClick={() => setOpen(false)} className="icon-btn flex lg:hidden" style={{flexShrink:0}}>
              <X size={15} />
            </button>
          )}
        </div>

        {/* Expand button (collapsed mode only) */}
        {collapsed && (
          <div style={{display:'flex', justifyContent:'center', marginBottom:6, flexShrink:0}}>
            <button onClick={() => setCollapsed(false)} className="icon-btn" title="Expand sidebar">
              <PanelLeftOpen size={13} />
            </button>
          </div>
        )}

        {/* User pill — click navigates to profile */}
        {collapsed ? (
          <div style={{display:'flex', justifyContent:'center', marginBottom:10, flexShrink:0}}>
            <button
              onClick={() => { setActive('profile'); setOpen(false) }}
              title={`${user?.username} — View Profile`}
              style={{
                width:30, height:30, borderRadius:'50%',
                display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:'0.7rem', fontWeight:800,
                background:'linear-gradient(135deg, var(--accent), var(--accent-2))',
                color:'#fff', cursor:'pointer', border:'none',
                transition:'box-shadow 0.15s, transform 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow='0 0 0 3px var(--accent-glow)'; e.currentTarget.style.transform='scale(1.08)' }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow='none'; e.currentTarget.style.transform='scale(1)' }}
            >
              {user?.username?.[0]?.toUpperCase()}
            </button>
          </div>
        ) : (
          <button
            onClick={() => { setActive('profile'); setOpen(false) }}
            style={{
              margin:'0 10px 10px', padding:'9px 10px', borderRadius:10,
              display:'flex', alignItems:'center', gap:9, width:'calc(100% - 20px)',
              background: active === 'profile' ? 'var(--accent-light)' : 'var(--glass)',
              border: active === 'profile' ? '1px solid var(--glass-border-strong)' : '1px solid var(--glass-border-subtle)',
              flexShrink:0, overflow:'hidden', cursor:'pointer',
              transition:'all 0.15s ease', textAlign:'left',
            }}
            onMouseEnter={e => { if (active !== 'profile') e.currentTarget.style.background='var(--glass-hover)' }}
            onMouseLeave={e => { if (active !== 'profile') e.currentTarget.style.background='var(--glass)' }}
          >
            <div style={{
              width:28, height:28, borderRadius:'50%', flexShrink:0,
              display:'flex', alignItems:'center', justifyContent:'center',
              fontSize:'0.68rem', fontWeight:800,
              background:'linear-gradient(135deg, var(--accent), var(--accent-2))', color:'#fff',
            }}>
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div style={{minWidth:0, flex:1, overflow:'hidden'}}>
              <p style={{fontSize:'0.78rem', fontWeight:600, color:'var(--text)', letterSpacing:'-0.01em', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap'}}>
                {user?.username}
              </p>
              <p style={{fontSize:'0.67rem', color:'var(--text-muted)'}}>Engineer · View profile</p>
            </div>
          </button>
        )}

        {/* Nav */}
        <nav style={{flex:1, overflowY:'auto', overflowX:'hidden', paddingBottom:8}}>
          {collapsed ? (
            /* Icon-only list */
            <div style={{display:'flex', flexDirection:'column', alignItems:'center', gap:2, padding:'0 8px'}}>
              {GROUPS.flatMap(g => g.items).map(item => (
                <button
                  key={item.id}
                  onClick={() => { setActive(item.id); setOpen(false) }}
                  title={item.label}
                  style={{
                    width:36, height:36, borderRadius:7,
                    display:'flex', alignItems:'center', justifyContent:'center',
                    cursor:'pointer', border:'none', transition:'all 0.14s ease',
                    background: active === item.id ? 'var(--accent-light)' : 'transparent',
                    color: active === item.id ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                  onMouseEnter={e => { if (active !== item.id) { e.currentTarget.style.background='var(--glass)'; e.currentTarget.style.color='var(--text)' } }}
                  onMouseLeave={e => { if (active !== item.id) { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='var(--text-muted)' } }}
                >
                  <item.icon size={16} />
                </button>
              ))}
            </div>
          ) : (
            /* Full grouped nav */
            <div style={{padding:'0 10px', display:'flex', flexDirection:'column', gap:1}}>
              {GROUPS.map((group, gi) => {
                const isOpen = openGroups.has(gi)
                const hasActive = group.items.some(it => it.id === active)
                return (
                  <div key={group.label}>
                    <button
                      onClick={() => toggleGroup(gi)}
                      style={{
                        width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between',
                        padding:'5px 10px', borderRadius:6, background:'none', border:'none',
                        cursor:'pointer', marginTop: gi > 0 ? 6 : 2,
                      }}
                      onMouseEnter={e => e.currentTarget.style.background='var(--glass)'}
                      onMouseLeave={e => e.currentTarget.style.background='none'}
                    >
                      <span style={{
                        fontSize:'0.62rem', fontWeight:700, letterSpacing:'0.07em',
                        color: hasActive ? 'var(--accent)' : 'var(--text-muted-2)',
                      }}>{group.label}</span>
                      {isOpen
                        ? <ChevronDown size={10} style={{color:'var(--text-muted-2)'}} />
                        : <ChevronRight size={10} style={{color:'var(--text-muted-2)'}} />
                      }
                    </button>

                    {isOpen && (
                      <div style={{display:'flex', flexDirection:'column', gap:1, marginTop:1}}>
                        {group.items.map(item => (
                          <button key={item.id}
                            onClick={() => { setActive(item.id); setOpen(false) }}
                            className={`nav-item ${active === item.id ? 'active' : ''}`}>
                            <item.icon size={15} className="nav-icon" style={{flexShrink:0}} />
                            <span style={{overflow:'hidden', textOverflow:'ellipsis'}}>{item.label}</span>
                            {item.badge && (
                              <span style={{
                                marginLeft:'auto', fontSize:'0.6rem', fontWeight:700, flexShrink:0,
                                background:'linear-gradient(135deg,var(--accent),var(--accent-2))',
                                WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
                                letterSpacing:'0.04em',
                              }}>{item.badge}</span>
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
          <div style={{
            display:'flex', flexDirection:'column', alignItems:'center', gap:3,
            padding:'10px 0 12px', borderTop:'1px solid var(--glass-border-subtle)', flexShrink:0,
          }}>
            <button onClick={toggleTheme} title={`${THEME_LABEL[theme]} Mode`}
              style={{width:34,height:34,borderRadius:7,display:'flex',alignItems:'center',justifyContent:'center',
                background:'transparent',border:'none',cursor:'pointer',color:'var(--text-muted)',transition:'all 0.14s'}}
              onMouseEnter={e=>{e.currentTarget.style.background='var(--glass)';e.currentTarget.style.color='var(--text)'}}
              onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='var(--text-muted)'}}
            ><ThemeIcon size={15} /></button>
            <button onClick={logout} title="Sign Out"
              style={{width:34,height:34,borderRadius:7,display:'flex',alignItems:'center',justifyContent:'center',
                background:'transparent',border:'none',cursor:'pointer',color:'var(--accent-danger)',transition:'all 0.14s'}}
              onMouseEnter={e=>e.currentTarget.style.background='rgba(220,38,38,0.08)'}
              onMouseLeave={e=>e.currentTarget.style.background='transparent'}
            ><LogOut size={15} /></button>
          </div>
        ) : (
          <div style={{padding:'8px 10px 12px', borderTop:'1px solid var(--glass-border-subtle)', display:'flex', flexDirection:'column', gap:1, flexShrink:0}}>
            <button onClick={toggleTheme} className="nav-item">
              <ThemeIcon size={15} />
              <span>{THEME_LABEL[theme]} Mode</span>
            </button>
            <button onClick={logout} className="nav-item" style={{color:'var(--accent-danger)'}}>
              <LogOut size={15} />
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
    <div className="lg:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4"
         style={{
           height: '56px',
           background: 'var(--glass)',
           backdropFilter: 'blur(30px) saturate(180%)',
           WebkitBackdropFilter: 'blur(30px) saturate(180%)',
           borderBottom: '1px solid var(--glass-border-subtle)',
         }}>
      <span style={{fontWeight:600, fontSize:'1rem', letterSpacing:'-0.01em', color:'var(--text)'}}>
        {current?.label || 'Base Camp'}
      </span>
      <button onClick={() => setOpen(true)} style={{background:'none', border:'none', cursor:'pointer', color:'var(--text)', padding:'6px'}}>
        <Menu size={20} />
      </button>
    </div>
  )
}