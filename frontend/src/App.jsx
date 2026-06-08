import { useState, useEffect, useCallback, lazy, Suspense, memo } from 'react'
import { useAuth } from './hooks/useAuth'
import { useToast } from './components/Toast'
import Sidebar, { MobileTopbar } from './components/Sidebar'
import CommandPalette from './components/CommandPalette'
import ErrorBoundary from './components/ErrorBoundary'
import LoginPage from './pages/LoginPage'
import FloatingAI from './components/FloatingAI'
import SearchBar from './components/SearchBar'
import OfflineBanner from './components/OfflineBanner'
import {
  ArrowLeft, ArrowRight, Maximize2, Minimize2, ChevronLeft,
} from 'lucide-react'

// ─── Lazy-load all pages (code-split into separate chunks) ─────────────────
const HomePage         = lazy(() => import('./pages/HomePage'))
const TodosPage        = lazy(() => import('./pages/TodosPage'))
const NotesPage        = lazy(() => import('./pages/NotesPage'))
const LeetCodePage     = lazy(() => import('./pages/LeetCodePage'))
const HLDPage          = lazy(() => import('./pages/HLDPage'))
const BookmarksPage    = lazy(() => import('./pages/BookmarksPage'))
const GmailPage        = lazy(() => import('./pages/GmailPage'))
const AIPage           = lazy(() => import('./pages/AIPage'))
const NotionPage       = lazy(() => import('./pages/NotionPage'))
const CodeEditorPage   = lazy(() => import('./pages/CodeEditorPage'))
const PomodoroPage     = lazy(() => import('./pages/PomodoroPage'))
const HabitsPage       = lazy(() => import('./pages/HabitsPage'))
const DrawingPage      = lazy(() => import('./pages/DrawingPage'))
const PrepChecklistPage= lazy(() => import('./pages/PrepChecklistPage'))
const JournalPage      = lazy(() => import('./pages/JournalPage'))
const FlashcardsPage   = lazy(() => import('./pages/FlashcardsPage'))
const DocumentsPage    = lazy(() => import('./pages/DocumentsPage'))
const TimetablePage    = lazy(() => import('./pages/TimetablePage'))
const ProfilePage      = lazy(() => import('./pages/ProfilePage'))
const ThemesPage       = lazy(() => import('./pages/ThemesPage'))
const ExpensePage      = lazy(() => import('./pages/ExpensePage'))
const MediaTrackerPage = lazy(() => import('./pages/MediaTrackerPage'))
const SleepPage        = lazy(() => import('./pages/SleepPage'))
const CookTrackerPage  = lazy(() => import('./pages/CookTracker'))

const PAGES = {
  home: HomePage,
  todos: TodosPage,
  notes: NotesPage,
  leetcode: LeetCodePage,
  hld: HLDPage,
  bookmarks: BookmarksPage,
  gmail: GmailPage,
  notion: NotionPage,
  editor: CodeEditorPage,
  ai: AIPage,
  pomodoro: PomodoroPage,
  habits: HabitsPage,
  draw: DrawingPage,
  prep: PrepChecklistPage,
  journal: JournalPage,
  flashcards: FlashcardsPage,
  documents: DocumentsPage,
  timetable: TimetablePage,
  profile: ProfilePage,
  themes: ThemesPage,
  expenses: ExpensePage,
  media: MediaTrackerPage,
  sleep: SleepPage,
  'cook-tracker': CookTrackerPage,
}

const PAGE_LABELS = {
  home: 'Overview', todos: 'Kanban', notes: 'Notes', leetcode: 'LeetCode',
  hld: 'System Design', bookmarks: 'Bookmarks', gmail: 'Gmail', notion: 'Notion',
  editor: 'Code Editor', ai: 'AI Assistant', pomodoro: 'Pomodoro', habits: 'Habits',
  draw: 'Drawing Board', prep: 'Prep Checklist', journal: 'Journal', flashcards: 'Flashcards',
  documents: 'Documents', timetable: 'Timetable', profile: 'My Profile', themes: 'Themes',
  expenses: 'Expenses', media: 'Media Tracker', sleep: 'Sleep & Energy',
  'cook-tracker': 'Cook Tracker',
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
    <div className="hidden md:flex items-center gap-2 rounded-xl border border-[var(--glass-border)] bg-[var(--glass)] px-3 py-1.5 text-xs font-semibold text-foreground-muted backdrop-blur-xl">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.75)]" />
      <span className="font-mono text-foreground tracking-normal">
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
      <span className="font-mono text-[var(--accent)] tracking-normal">
        {now.toLocaleTimeString([], { second: '2-digit' })}
      </span>
    </div>
  )
})

export default function App() {
  const { user, loading } = useAuth()
  const toast = useToast()
  const [active, setActive] = useState(() => {
    const saved = localStorage.getItem('dashboard_active_page')
    return saved && PAGES[saved] ? saved : 'home'
  })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('dashboard_active_page')
    return saved && PAGES[saved] ? [saved] : ['home']
  })
  const [historyIndex, setHistoryIndex] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Persist page selections to localStorage
  useEffect(() => {
    localStorage.setItem('dashboard_active_page', active)
  }, [active])

  // Show toast when session expires (user goes from logged-in to null after loading)
  const [wasLoggedIn, setWasLoggedIn] = useState(false)
  useEffect(() => {
    if (!loading) {
      if (user) setWasLoggedIn(true)
      else if (wasLoggedIn) toast.warning('Session expired — please log in again')
    }
  }, [user, loading])

  const navigate = useCallback((page) => {
    if (page === active) return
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

  // ── Shared top bar (used in both normal + fullscreen) ──────────────────────
  const TopBar = (
    <div className="flex items-center gap-2 px-5 h-[var(--topbar-h)] shrink-0 bg-[var(--surface)] backdrop-blur-2xl border-b border-border sticky top-0 z-40 shadow-[0_12px_42px_rgba(0,0,0,0.08)]">
      {/* Back */}
      <button onClick={goBack} disabled={historyIndex === 0} title="Go back (⌘[)" className="icon-btn"
        style={{ opacity: historyIndex > 0 ? 1 : 0.28, cursor: historyIndex > 0 ? 'pointer' : 'default' }}>
        <ArrowLeft size={16} />
      </button>

      {/* Forward */}
      <button onClick={goForward} disabled={historyIndex >= history.length - 1} title="Go forward (⌘])" className="icon-btn"
        style={{ opacity: historyIndex < history.length - 1 ? 1 : 0.28, cursor: historyIndex < history.length - 1 ? 'pointer' : 'default' }}>
        <ArrowRight size={16} />
      </button>

      {/* Breadcrumb trail */}
      {historyIndex > 0 && (
        <div className="flex items-center gap-1.5 text-xs text-foreground-muted overflow-hidden ml-1">
          <button onClick={goBack} className="bg-transparent border-none cursor-pointer text-foreground font-medium whitespace-nowrap hover:underline">
            {PAGE_LABELS[history[historyIndex - 1]]}
          </button>
          <ChevronLeft size={12} className="opacity-40 shrink-0" />
        </div>
      )}

      {/* Current page label */}
      <span className="font-semibold text-sm text-foreground whitespace-nowrap ml-1">
        {pageLabel}
      </span>

      <div className="flex-1" />

      {/* Search */}
      <SearchBar onNavigate={(type) => {
        const map = { todo:'todos', note:'notes', flashcard:'flashcards', journal:'journal', leetcode:'leetcode', habit:'habits', goal:'goals' }
        if (map[type]) navigate(map[type])
      }} />

      <TopbarClock />

      {/* Fullscreen toggle */}
      <button onClick={() => setIsFullscreen(v => !v)}
        title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (F11)'}
        className={`icon-btn ${isFullscreen ? 'bg-accent-light text-foreground' : ''}`}>
        {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </button>
    </div>
  )

  // ── Fullscreen overlay ─────────────────────────────────────────────────────
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-hidden">
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />
        {TopBar}
        <div className="flex-1 overflow-auto min-h-0 p-5 md:p-8">
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <div key={active} className="page-enter">
                <Page setActive={navigate} onOpenPalette={() => setPaletteOpen(true)} />
              </div>
            </Suspense>
          </ErrorBoundary>
        </div>
        <FloatingAI active={active} onNavigate={navigate} />
        <OfflineBanner />
      </div>
    )
  }

  // ── Normal layout ──────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar active={active} setActive={navigate} open={sidebarOpen} setOpen={setSidebarOpen} />
      <MobileTopbar active={active} setOpen={setSidebarOpen} />

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />

      <main className="flex-1 flex flex-col min-h-screen pt-[56px] lg:pt-0 lg:ml-[var(--sidebar-w)] transition-[margin] duration-200 ease-out">
        {/* Persistent top bar */}
        {TopBar}

        <div className="flex-1 w-full max-w-[1440px] mx-auto p-5 md:p-8 pb-12">
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <div key={active} className="page-enter">
                <Page setActive={navigate} onOpenPalette={() => setPaletteOpen(true)} />
              </div>
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>

      <FloatingAI active={active} onNavigate={navigate} />
      <OfflineBanner />
    </div>
  )
}
