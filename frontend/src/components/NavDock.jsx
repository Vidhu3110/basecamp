import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard, CheckSquare, FileText, Sparkles, Palette,
  LayoutGrid, X, Search, LogOut, Code2, BookOpen, ClipboardList,
  BookMarked, Mic, Timer, Flame, PenLine, NotebookPen, CalendarClock,
  Wallet, Tv2, MoonStar, CookingPot, Mail, Bookmark, NotebookText,
  FolderOpen, UserCircle, CalendarPlus, Settings, Eye, EyeOff, Target
} from 'lucide-react'

const GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'home',      label: 'Overview',      icon: LayoutDashboard },
      { id: 'todos',     label: 'Kanban',        icon: CheckSquare },
      { id: 'notes',     label: 'Notes',         icon: FileText },
      { id: 'editor',    label: 'Code Editor',   icon: Code2 },
      { id: 'ai',        label: 'AI Assistant',  icon: Sparkles,    badge: 'AI' },
      { id: 'profile',   label: 'My Profile',    icon: UserCircle },
    ],
  },
  {
    label: 'PREP & DSA',
    items: [
      { id: 'leetcode',  label: 'LeetCode',       icon: Code2 },
      { id: 'dsa-topics',label: 'DSA Topics',     icon: Target },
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
      { id: 'ai-planner',label: 'AI Planner',     icon: CalendarPlus, badge: 'AI' },
    ],
  },
  {
    label: 'LIFE',
    items: [
      { id: 'expenses',  label: 'Expenses',       icon: Wallet },
      { id: 'media',     label: 'Media Tracker',  icon: Tv2 },
      { id: 'sleep',     label: 'Sleep & Energy', icon: MoonStar },
      { id: 'cook-tracker', label: 'Cook Tracker', icon: CookingPot },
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

export default function NavDock({ active, setActive, user, logout }) {
  const [launchpadOpen, setLaunchpadOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isCustomizing, setIsCustomizing] = useState(false)
  const [disabledItems, setDisabledItems] = useState(() => {
    try {
      const saved = localStorage.getItem('launchpad_disabled_items')
      return saved ? new Set(JSON.parse(saved)) : new Set()
    } catch {
      return new Set()
    }
  })
  const searchInputRef = useRef(null)

  // Auto-focus search input when launchpad opens
  useEffect(() => {
    if (launchpadOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 80)
    } else {
      setSearchQuery('')
      setIsCustomizing(false)
    }
  }, [launchpadOpen])

  // ESC key listener to close launchpad
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && launchpadOpen) {
        setLaunchpadOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [launchpadOpen])

  const toggleItemDisabled = (id) => {
    setDisabledItems(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      localStorage.setItem('launchpad_disabled_items', JSON.stringify(Array.from(next)))
      // Trigger event so other parts of UI (like dock) can sync
      window.dispatchEvent(new Event('launchpad-disabled-items-changed'))
      return next
    })
  }

  // Filter items based on search query
  const filteredGroups = GROUPS.map(group => {
    const items = group.items.filter(item => {
      const matches = item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      group.label.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matches) return false
      // In normal mode, hide disabled items
      if (!isCustomizing && disabledItems.has(item.id)) return false
      return true
    })
    return { ...group, items }
  }).filter(group => group.items.length > 0)

  const handlePageSelect = (pageId) => {
    setActive(pageId)
    setLaunchpadOpen(false)
  }

  // Minimal dock — only core items; everything else lives in Launchpad
  const dockItems = [
    { id: 'home',      label: 'Overview',   icon: LayoutDashboard },
    { id: 'todos',     label: 'Kanban',     icon: CheckSquare },
    { id: 'notes',     label: 'Notes',      icon: FileText },
    { id: 'ai',        label: 'AI',         icon: Sparkles },
    { id: 'launchpad', label: 'Launchpad',  icon: LayoutGrid, isSpecial: true, onClick: () => setLaunchpadOpen(true) },
    { id: 'profile',   label: 'Profile',    icon: UserCircle, isAvatar: true },
  ].filter(item => item.id === 'launchpad' || item.id === 'profile' || !disabledItems.has(item.id))

  return (
    <>
      {/* ── Floating bottom dock ── */}
      <div className="nav-dock-container">
        <div className="nav-dock-wrapper">
          {dockItems.map((item) => {
            const Icon = item.icon
            const isActive = active === item.id && !launchpadOpen
            const tooltipText = item.id === 'profile' ? (user?.username || 'Profile') : item.label

            return (
              <div key={item.id} className="nav-dock-item-container">
                <button
                  onClick={item.onClick ? item.onClick : () => handlePageSelect(item.id)}
                  className={`nav-dock-btn ${isActive ? 'active' : ''} ${item.isSpecial ? 'special-btn' : ''}`}
                >
                  {item.isAvatar ? (
                    <div className="nav-dock-avatar">
                      {user?.username?.[0]?.toUpperCase() || 'U'}
                    </div>
                  ) : (
                    <Icon size={18} className="nav-dock-icon" />
                  )}
                  {isActive && <span className="nav-dock-active-dot" />}
                </button>
                <span className="nav-dock-tooltip">{tooltipText}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Fullscreen Launchpad Overlay ── */}
      {launchpadOpen && (
        <div className="launchpad-overlay">
          {/* Close button */}
          <button onClick={() => setLaunchpadOpen(false)} className="launchpad-close-btn">
            <X size={20} />
          </button>

          <div className="launchpad-content">
            {/* Search Input */}
            <div className="launchpad-search-container">
              <Search size={18} className="launchpad-search-icon" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search basecamp modules..."
                className="launchpad-search-input"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="launchpad-clear-search-btn">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Grid of Modules */}
            <div className="launchpad-groups-grid">
              {filteredGroups.map((group) => (
                <div key={group.label} className="launchpad-group-card">
                  <h3 className="launchpad-group-title">{group.label}</h3>
                  <div className="launchpad-items-grid">
                    {group.items.map((item) => {
                      const ItemIcon = item.icon
                      const isItemActive = active === item.id
                      const isDisabled = disabledItems.has(item.id)

                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            if (isCustomizing) {
                              toggleItemDisabled(item.id)
                            } else {
                              handlePageSelect(item.id)
                            }
                          }}
                          className={`launchpad-item-btn ${isItemActive ? 'active' : ''}`}
                          style={isDisabled ? { opacity: 0.35 } : {}}
                        >
                          <div className="launchpad-item-icon-wrap">
                            <ItemIcon size={22} />
                            {item.badge && (
                              <span className="launchpad-item-badge">{item.badge}</span>
                            )}
                            {isCustomizing && (
                              <span className="absolute -top-1 -right-1 bg-black/85 rounded-full p-1 border border-white/20 text-white flex items-center justify-center shadow-lg">
                                {isDisabled ? (
                                  <EyeOff size={10} className="text-red-400" />
                                ) : (
                                  <Eye size={10} className="text-emerald-400" />
                                )}
                              </span>
                            )}
                          </div>
                          <span className="launchpad-item-label">{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Footer Details */}
            <div className="launchpad-footer">
              <div className="launchpad-user-info">
                <div className="launchpad-user-avatar">
                  {user?.username?.[0]?.toUpperCase() || 'U'}
                </div>
                <div>
                  <div className="launchpad-user-name">{user?.username || 'User'}</div>
                  <div className="launchpad-user-role">Base Camp Resident</div>
                </div>
              </div>

              <div className="launchpad-actions">
                <button
                  onClick={() => setIsCustomizing(!isCustomizing)}
                  className={`launchpad-footer-btn ${isCustomizing ? 'active text-emerald-400 border-emerald-500/30' : ''}`}
                  style={isCustomizing ? { background: 'var(--accent-light)', borderColor: 'var(--accent)' } : {}}
                >
                  <Settings size={15} />
                  {isCustomizing ? 'Done Customizing' : 'Customise'}
                </button>
                <button
                  onClick={() => {
                    setLaunchpadOpen(false)
                    setActive('themes')
                  }}
                  className="launchpad-footer-btn"
                >
                  <Palette size={15} />
                  Themes
                </button>
                <button
                  onClick={() => {
                    setLaunchpadOpen(false)
                    logout()
                  }}
                  className="launchpad-footer-btn logout"
                >
                  <LogOut size={15} />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
