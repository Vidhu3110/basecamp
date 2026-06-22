import { useState, useEffect, useCallback, lazy, Suspense, memo } from 'react'
import { useAuth } from './hooks/AuthContext'
import { useToast } from './components/Toast'
import NavDock from './components/NavDock'
import CommandPalette from './components/CommandPalette'
import ErrorBoundary from './components/ErrorBoundary'
import LoginPage from './pages/LoginPage'
import FloatingAI from './components/FloatingAI'
import SearchBar from './components/SearchBar'
import LiquidGlass from './components/LiquidGlass'
import { PageTransition } from './components/shared'
import {
  ArrowLeft, ArrowRight, Maximize2, Minimize2, ChevronLeft,
} from 'lucide-react'

// ─── Lazy-load all pages (code-split into separate chunks) ─────────────────
const HomePage          = lazy(() => import('./pages/HomePage'))
const TodosPage         = lazy(() => import('./pages/TodosPage'))
const NotesPage         = lazy(() => import('./pages/NotesPage'))

const BookmarksPage     = lazy(() => import('./pages/BookmarksPage'))
const GmailPage         = lazy(() => import('./pages/GmailPage'))
const AIPage            = lazy(() => import('./pages/AIPage'))
const CodeEditorPage    = lazy(() => import('./pages/CodeEditorPage'))
const PomodoroPage      = lazy(() => import('./pages/PomodoroPage'))
const HabitsPage        = lazy(() => import('./pages/HabitsPage'))
const DrawingPage       = lazy(() => import('./pages/DrawingPage'))

const DocumentsPage     = lazy(() => import('./pages/DocumentsPage'))
const TimetablePage     = lazy(() => import('./pages/TimetablePage'))
const ProfilePage       = lazy(() => import('./pages/ProfilePage'))
const ThemesPage        = lazy(() => import('./pages/ThemesPage'))
const PrepHubPage       = lazy(() => import('./pages/PrepHubPage'))
const MatchScorer       = lazy(() => import('./pages/MatchScorer'))

const PAGES = {
  home:           HomePage,
  todos:          TodosPage,
  notes:          NotesPage,
  leetcode:       PrepHubPage,
  hld:            PrepHubPage,
  bookmarks:      BookmarksPage,
  gmail:          GmailPage,
  editor:         CodeEditorPage,
  ai:             AIPage,
  pomodoro:       PomodoroPage,
  habits:         HabitsPage,
  draw:           DrawingPage,
  prep:           PrepHubPage,
  'dsa-topics':   PrepHubPage,
  flashcards:     PrepHubPage,
  documents:      DocumentsPage,
  timetable:      TimetablePage,
  profile:        ProfilePage,
  themes:         ThemesPage,
  interview:      PrepHubPage,
  'prep-hub':     PrepHubPage,
  goals:          PrepHubPage,
  'match-scorer': MatchScorer,
}

const PAGE_LABELS = {
  home:           'Overview',
  todos:          'Kanban',
  notes:          'Notes',
  leetcode:       'Interview Hub',
  hld:            'Interview Hub',
  bookmarks:      'Bookmarks',
  gmail:          'Gmail',
  editor:         'Code Editor',
  ai:             'AI Assistant',
  pomodoro:       'Pomodoro',
  habits:         'Habits',
  draw:           'Drawing Board',
  prep:           'Interview Hub',
  'dsa-topics':   'Interview Hub',
  flashcards:     'Interview Hub',
  documents:      'Documents',
  timetable:      'Timetable',
  profile:        'My Profile',
  themes:         'Themes',
  interview:      'Interview Hub',
  'prep-hub':     'Interview Hub',
  goals:          'Interview Hub',
  'match-scorer': 'JD Match Scorer',
}

// ─── Lightweight page loader skeleton ─────────────────────────────────────
const PageLoader = memo(() => (
  <div className="flex items-center justify-center h-[60vh] text-foreground-muted text-sm gap-2">
    <div className="w-5 h-5 rounded-full border-2 border-border border-t-accent animate-spin" />
    Loading…
  </div>
))

const TopbarClock = memo(() => {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="hidden md:flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-foreground-muted" style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)' }}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
      <span className="font-mono text-foreground tracking-normal">
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
      <span className="font-mono text-foreground-muted tracking-normal">
        {now.toLocaleTimeString([], { second: '2-digit' })}s
      </span>
    </div>
  )
})

export default function App() {
  const { user, logout, loading } = useAuth()
  const toast = useToast()

  const PREP_ALIASES = ['leetcode', 'flashcards', 'hld', 'interview', 'goals', 'dsa-topics', 'prep']

  const [hubTab, setHubTab] = useState(() => {
    const savedTab = localStorage.getItem('interview_hub_tab')
    const savedPage = localStorage.getItem('dashboard_active_page')
    if (savedTab) return savedTab
    const map = { leetcode: 'leetcode', flashcards: 'flashcards', hld: 'hld', interview: 'interview', goals: 'goals', 'dsa-topics': 'dsa-topics', prep: 'checklist' }
    return map[savedPage] || 'overview'
  })

  const [active, setActive] = useState(() => {
    const saved = localStorage.getItem('dashboard_active_page')
    if (saved && PREP_ALIASES.includes(saved)) return 'prep-hub'
    return saved && PAGES[saved] ? saved : 'home'
  })
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('dashboard_active_page')
    return saved && PAGES[saved] ? [saved] : ['home']
  })
  const [historyIndex, setHistoryIndex] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(() => {
    const saved = localStorage.getItem('dashboard_fullscreen')
    return saved !== null ? saved === 'true' : true
  })

  // Reset stale routes from removed modules; migrate old prep routes to hub
  useEffect(() => {
    const removed = ['journal', 'ai-planner', 'expenses', 'media', 'sleep', 'cook-tracker']
    if (removed.includes(active)) {
      setActive('home')
      setHistory(['home'])
      setHistoryIndex(0)
      return
    }
    if (PREP_ALIASES.includes(active) && active !== 'prep-hub') {
      const tabMap = { leetcode: 'leetcode', flashcards: 'flashcards', hld: 'hld', interview: 'interview', goals: 'goals', 'dsa-topics': 'dsa-topics', prep: 'checklist' }
      setHubTab(tabMap[active] || 'overview')
      setActive('prep-hub')
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Persist page selections and view mode to localStorage
  useEffect(() => {
    localStorage.setItem('dashboard_active_page', active)
  }, [active])

  useEffect(() => {
    localStorage.setItem('dashboard_fullscreen', String(isFullscreen))
  }, [isFullscreen])

  // Aurora hue shift by time of day: cooler in morning, warmer in evening
  useEffect(() => {
    const updateAuroraHue = () => {
      const hour = new Date().getHours()
      let hue = 0
      if (hour >= 5 && hour < 12) hue = -8
      else if (hour >= 18 || hour < 5) hue = 10
      document.documentElement.style.setProperty('--aurora-hue', `${hue}deg`)
    }
    updateAuroraHue()
    const interval = setInterval(updateAuroraHue, 60000)
    return () => clearInterval(interval)
  }, [])

  // Show toast when session expires
  const [wasLoggedIn, setWasLoggedIn] = useState(false)
  useEffect(() => {
    if (!loading) {
      if (user) setWasLoggedIn(true)
      else if (wasLoggedIn) toast.warning('Session expired — please log in again')
    }
  }, [user, loading])

  const prepToTab = {
    leetcode: 'leetcode', flashcards: 'flashcards', hld: 'hld',
    interview: 'interview', goals: 'goals', 'dsa-topics': 'dsa-topics', prep: 'checklist',
  }

  const navigate = useCallback((page, hubTabOverride) => {
    let nextTab = hubTabOverride
    if (prepToTab[page]) {
      nextTab = nextTab || prepToTab[page]
      page = 'prep-hub'
    }
    if (nextTab) {
      setHubTab(nextTab)
      localStorage.setItem('interview_hub_tab', nextTab)
    }
    if (page === active && !nextTab) return
    const newHistory = [...history.slice(0, historyIndex + 1), page]
    setHistory(newHistory)
    setHistoryIndex(newHistory.length - 1)
    setActive(page)
  }, [active, history, historyIndex])

  const goBack = useCallback(() => {
    if (historyIndex > 0) {
      const prev = history[historyIndex - 1]
      setHistoryIndex(i => i - 1)
      setActive(prev)
    }
  }, [historyIndex, history])

  const goForward = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const next = history[historyIndex + 1]
      setHistoryIndex(i => i + 1)
      setActive(next)
    }
  }, [historyIndex, history])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setPaletteOpen(v => !v)
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '[') { e.preventDefault(); goBack(); return }
      if ((e.metaKey || e.ctrlKey) && e.key === ']') { e.preventDefault(); goForward(); return }
      if (e.key === 'F11' || ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'F')) {
        e.preventDefault(); setIsFullscreen(v => !v); return
      }
      if (e.key === 'Escape' && isFullscreen) { setIsFullscreen(false); return }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [historyIndex, history, isFullscreen, goBack, goForward])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-foreground-muted text-sm">Loading…</div>
      </div>
    )
  }

  if (!user) return <LoginPage />

  const Page = PAGES[active] || HomePage
  const pageLabel = PAGE_LABELS[active] || active

  const TopBar = (
    <div
      className="w-full sticky top-0 left-0 z-40 liquid-glass-topbar transition-all duration-200"
      style={{
        backdropFilter: 'blur(var(--lg-blur)) saturate(180%)',
        WebkitBackdropFilter: 'blur(var(--lg-blur)) saturate(180%)',
      }}
    >
      <div className={`${isFullscreen ? 'w-full px-5 md:px-8' : 'max-w-[1280px] mx-auto w-full px-5 md:px-8'} flex items-center gap-2 h-[var(--topbar-h)]`}>
        <button onClick={goBack} disabled={historyIndex === 0} title="Go back (⌘[)" className="icon-btn"
          style={{ opacity: historyIndex > 0 ? 1 : 0.28, cursor: historyIndex > 0 ? 'pointer' : 'default' }}>
          <ArrowLeft size={15} />
        </button>

        <button onClick={goForward} disabled={historyIndex >= history.length - 1} title="Go forward (⌘])" className="icon-btn"
          style={{ opacity: historyIndex < history.length - 1 ? 1 : 0.28, cursor: historyIndex < history.length - 1 ? 'pointer' : 'default' }}>
          <ArrowRight size={15} />
        </button>

        {historyIndex > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-foreground-muted overflow-hidden ml-1">
            <button onClick={goBack} className="bg-transparent border-none cursor-pointer text-foreground-muted font-medium whitespace-nowrap hover:text-foreground transition-colors">
              {PAGE_LABELS[history[historyIndex - 1]]}
            </button>
            <ChevronLeft size={11} className="opacity-40 shrink-0" />
          </div>
        )}

        <span className="font-semibold text-sm text-foreground whitespace-nowrap ml-0.5 tracking-tight">
          {pageLabel}
        </span>

        <div className="flex-1" />

        <SearchBar onNavigate={(type, id) => {
          const map = { todo:'todos', note:'notes', hld:'prep-hub', flashcard:'prep-hub', journal:'notes', leetcode:'prep-hub', habit:'habits', goal:'prep-hub' }
          const hubTabs = { hld:'hld', flashcard:'flashcards', leetcode:'leetcode', goal:'goals' }
          if (map[type]) {
            if (id) {
              const cleanId = String(id).replace(/^[a-z]+-/, '')
              localStorage.setItem('dashboard_pending_item_select', cleanId)
            }
            navigate(map[type], hubTabs[type])
          }
        }} />

        <TopbarClock />

        <button onClick={() => setIsFullscreen(v => !v)}
          title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (F11)'}
          className={`icon-btn ${isFullscreen ? 'bg-accent-light text-foreground' : ''}`}>
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>
    </div>
  )

  // ── Fullscreen overlay ─────────────────────────────────────────────────────
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-hidden">
        <NavDock active={active} setActive={navigate} user={user} logout={logout} hubTab={hubTab} setHubTab={setHubTab} />
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />
        {TopBar}
        <div className={`flex-1 overflow-auto min-h-0 p-5 md:p-8 ${active === 'prep-hub' ? 'pb-36' : 'pb-24'}`}>
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <PageTransition pageKey={active}>
                <Page setActive={navigate} hubTab={hubTab} setHubTab={setHubTab} onOpenPalette={() => setPaletteOpen(true)} />
              </PageTransition>
            </Suspense>
          </ErrorBoundary>
        </div>
        <FloatingAI active={active} onNavigate={navigate} />
        <LiquidGlass headless />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <NavDock active={active} setActive={navigate} user={user} logout={logout} hubTab={hubTab} setHubTab={setHubTab} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />

      <main className="flex-1 flex flex-col min-h-screen transition-all duration-200 ease-out">
        {TopBar}
        <div className={`flex-1 w-full max-w-[1280px] mx-auto p-5 md:p-8 ${active === 'prep-hub' ? 'pb-36' : 'pb-12'}`}>
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <PageTransition pageKey={active}>
                <Page setActive={navigate} hubTab={hubTab} setHubTab={setHubTab} onOpenPalette={() => setPaletteOpen(true)} />
              </PageTransition>
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>

      <FloatingAI active={active} onNavigate={navigate} />
      <LiquidGlass headless />
    </div>
  )
}
