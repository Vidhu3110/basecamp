import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard, CheckSquare, FileText, Sparkles, Palette,
  LayoutGrid, X, Search, LogOut, Code2, Timer, Flame, PenLine, CalendarClock,
  Mail, Bookmark, FolderOpen, UserCircle,
  Settings, Eye, EyeOff, Target, ChevronLeft, FileSearch,
} from 'lucide-react'
import { HUB_TABS } from '../constants/interviewHub'

const REMOVED_PAGES = new Set([
  'journal', 'ai-planner', 'expenses', 'media', 'sleep', 'cook-tracker',
  'leetcode', 'flashcards', 'hld', 'interview', 'goals', 'dsa-topics', 'prep',
])

const LAUNCHPAD_DEFAULTS_VERSION = 4
const HIDDEN_BY_DEFAULT = [
  'editor', 'profile', 'gmail', 'bookmarks',
]

function loadDisabledItems() {
  let disabled = new Set()
  try {
    const saved = localStorage.getItem('launchpad_disabled_items')
    if (saved) {
      disabled = new Set(JSON.parse(saved).filter((id) => !REMOVED_PAGES.has(id)))
    }
  } catch { /* ignore */ }

  const version = parseInt(localStorage.getItem('launchpad_defaults_version') || '0', 10)
  if (version < LAUNCHPAD_DEFAULTS_VERSION) {
    REMOVED_PAGES.forEach((id) => disabled.delete(id))
    HIDDEN_BY_DEFAULT.forEach((id) => disabled.add(id))
    localStorage.setItem('launchpad_disabled_items', JSON.stringify([...disabled]))
    localStorage.setItem('launchpad_defaults_version', String(LAUNCHPAD_DEFAULTS_VERSION))
  }
  return disabled
}

const GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'home',    label: 'Overview',     icon: LayoutDashboard },
      { id: 'todos',   label: 'Kanban',       icon: CheckSquare },
      { id: 'notes',   label: 'Notes',        icon: FileText },
      { id: 'ai',      label: 'AI Assistant', icon: Sparkles, badge: 'AI' },
      { id: 'editor',  label: 'Code Editor',  icon: Code2 },
      { id: 'profile', label: 'My Profile',   icon: UserCircle },
    ],
  },
  {
    label: 'INTERVIEW PREP',
    items: [
      { id: 'prep-hub', label: 'Interview Hub', icon: Target, badge: 'All' },
    ],
  },
  {
    label: 'TOOLS',
    items: [
      { id: 'draw',      label: 'Drawing Board', icon: PenLine },
      { id: 'documents', label: 'Doc Vault',     icon: FolderOpen },
      { id: 'bookmarks', label: 'Bookmarks',     icon: Bookmark },
      { id: 'gmail',     label: 'Emails',        icon: Mail },
      { id: 'match-scorer', label: 'JD Match',   icon: FileSearch },
    ],
  },
  {
    label: 'DAILY',
    items: [
      { id: 'pomodoro',  label: 'Pomodoro',  icon: Timer },
      { id: 'habits',    label: 'Habits',    icon: Flame },
      { id: 'timetable', label: 'Timetable', icon: CalendarClock },
    ],
  },
]

export default function NavDock({ active, setActive, user, logout, hubTab = 'overview', setHubTab }) {
  const [launchpadOpen, setLaunchpadOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isCustomizing, setIsCustomizing] = useState(false)
  const [disabledItems, setDisabledItems] = useState(loadDisabledItems)
  const searchInputRef = useRef(null)
  const hubTabsRef = useRef(null)

  const isHubMode = active === 'prep-hub' && !launchpadOpen

  useEffect(() => {
    document.body.classList.toggle('interview-hub-mode', isHubMode)
    return () => document.body.classList.remove('interview-hub-mode')
  }, [isHubMode])

  useEffect(() => {
    if (launchpadOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 80)
    } else {
      setSearchQuery('')
      setIsCustomizing(false)
    }
  }, [launchpadOpen])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && launchpadOpen) {
        setLaunchpadOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [launchpadOpen])

  // Scroll active hub tab into view in dock
  useEffect(() => {
    if (!isHubMode || !hubTabsRef.current) return
    const el = hubTabsRef.current.querySelector(`[data-hub-tab="${hubTab}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [hubTab, isHubMode])

  const toggleItemDisabled = (id) => {
    setDisabledItems(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      localStorage.setItem('launchpad_disabled_items', JSON.stringify(Array.from(next)))
      window.dispatchEvent(new Event('launchpad-disabled-items-changed'))
      return next
    })
  }

  const filteredGroups = GROUPS.map(group => {
    const items = group.items.filter(item => {
      const matches = item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      group.label.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matches) return false
      if (!isCustomizing && disabledItems.has(item.id)) return false
      return true
    })
    return { ...group, items }
  }).filter(group => group.items.length > 0)

  const handlePageSelect = (pageId) => {
    setActive(pageId)
    setLaunchpadOpen(false)
  }

  const selectHubTab = (tabId) => {
    setHubTab?.(tabId)
    localStorage.setItem('interview_hub_tab', tabId)
    if (active !== 'prep-hub') setActive('prep-hub')
  }

  const exitHub = () => setActive('home')

  const dockItems = [
    { id: 'home',      label: 'Overview',   icon: LayoutDashboard },
    { id: 'prep-hub',  label: 'Interview Hub', icon: Target },
    { id: 'todos',     label: 'Kanban',     icon: CheckSquare },
    { id: 'ai',        label: 'AI',         icon: Sparkles },
    { id: 'launchpad', label: 'Launchpad',  icon: LayoutGrid, isSpecial: true, onClick: () => setLaunchpadOpen(true) },
    { id: 'profile',   label: 'Profile',    icon: UserCircle, isAvatar: true },
  ].filter(item => item.id === 'launchpad' || item.id === 'profile' || !disabledItems.has(item.id))

  const currentHubTab = HUB_TABS.find(t => t.id === hubTab) || HUB_TABS[0]

  return (
    <>
      {isHubMode ? (
        <div className="nav-dock-container nav-dock-container--hub">
          <div className="nav-dock-wrapper nav-dock-wrapper--hub">
            <button type="button" onClick={exitHub} className="hub-dock-exit" title="Back to dashboard">
              <ChevronLeft size={16} />
              <span className="hub-dock-exit-label">Exit</span>
            </button>

            <div className="hub-dock-divider" aria-hidden />

            <div className="hub-dock-brand">
              <div className="hub-dock-brand-icon">
                <Target size={15} />
              </div>
              <div className="hub-dock-brand-text">
                <span className="hub-dock-brand-title">Interview Hub</span>
                <span className="hub-dock-brand-sub">{currentHubTab.label}</span>
              </div>
            </div>

            <div className="hub-dock-divider hub-dock-divider--hide-sm" aria-hidden />

            <div className="hub-dock-tabs" ref={hubTabsRef}>
              {HUB_TABS.map(t => {
                const Icon = t.icon
                const isTabActive = hubTab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-hub-tab={t.id}
                    onClick={() => selectHubTab(t.id)}
                    className={`hub-dock-tab ${isTabActive ? 'hub-dock-tab--active' : ''}`}
                    title={t.label}
                  >
                    <span className="hub-dock-tab-icon">
                      <Icon size={16} />
                    </span>
                    <span className="hub-dock-tab-label hub-dock-tab-label--full">{t.label}</span>
                    <span className="hub-dock-tab-label hub-dock-tab-label--short">{t.shortLabel}</span>
                  </button>
                )
              })}
            </div>

            <div className="hub-dock-divider hub-dock-divider--hide-sm" aria-hidden />

            <button
              type="button"
              onClick={() => setActive('ai')}
              className="hub-dock-ai"
              title="AI Assistant"
            >
              <Sparkles size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="nav-dock-container">
          <div className="nav-dock-wrapper">
            {dockItems.map((item) => {
              const Icon = item.icon
              const isActive = active === item.id && !launchpadOpen
              const tooltipText = item.id === 'profile' ? (user?.username || 'Profile') : item.label

              return (
                <div key={item.id} className="nav-dock-item-container">
                  <button
                    type="button"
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
      )}

      {launchpadOpen && (
        <div className="launchpad-overlay">
          <button onClick={() => setLaunchpadOpen(false)} className="launchpad-close-btn" aria-label="Close launchpad">
            <X size={20} />
          </button>

          <div className="launchpad-content">
            <div className="launchpad-header">
              <div>
                <h2 className="launchpad-title">Launchpad</h2>
                <p className="launchpad-subtitle">Jump to any module · press <kbd className="launchpad-kbd">Esc</kbd> to close</p>
              </div>
            </div>

            <div className="launchpad-search-container">
              <Search size={18} className="launchpad-search-icon" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules…"
                className="launchpad-search-input"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="launchpad-clear-search-btn">
                  <X size={14} />
                </button>
              )}
            </div>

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
                          type="button"
                          onClick={() => {
                            if (isCustomizing) toggleItemDisabled(item.id)
                            else handlePageSelect(item.id)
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
                  type="button"
                  onClick={() => setIsCustomizing(!isCustomizing)}
                  className={`launchpad-footer-btn ${isCustomizing ? 'active text-emerald-400 border-emerald-500/30' : ''}`}
                  style={isCustomizing ? { background: 'var(--accent-light)', borderColor: 'var(--accent)' } : {}}
                >
                  <Settings size={15} />
                  {isCustomizing ? 'Done Customizing' : 'Customise'}
                </button>
                <button
                  type="button"
                  onClick={() => { setLaunchpadOpen(false); setActive('themes') }}
                  className="launchpad-footer-btn"
                >
                  <Palette size={15} />
                  Themes
                </button>
                <button
                  type="button"
                  onClick={() => { setLaunchpadOpen(false); logout() }}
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