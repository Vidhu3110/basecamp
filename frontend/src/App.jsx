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
import useJarvisVoice from './hooks/useJarvisVoice'
import { setJarvisContext } from './stores/jarvisContextStore'
import {
  ArrowLeft, ArrowRight, Maximize2, Minimize2, ChevronLeft, Zap,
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
const MockInterviewPage = lazy(() => import('./pages/MockInterviewPage'))
const StudyCompanionPage = lazy(() => import('./pages/StudyCompanionPage'))
const AIPlannerPage      = lazy(() => import('./pages/AIPlannerPage'))
const JarvisPage         = lazy(() => import('./pages/JarvisPage'))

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
  interview: MockInterviewPage,
  companion: StudyCompanionPage,
  'ai-planner': AIPlannerPage,
  jarvis: JarvisPage,
}

const PAGE_LABELS = {
  home: 'Overview', todos: 'Kanban', notes: 'Notes', leetcode: 'LeetCode',
  hld: 'System Design', bookmarks: 'Bookmarks', gmail: 'Gmail', notion: 'Notion',
  editor: 'Code Editor', ai: 'AI Assistant', pomodoro: 'Pomodoro', habits: 'Habits',
  draw: 'Drawing Board', prep: 'Prep Checklist', journal: 'Journal', flashcards: 'Flashcards',
  documents: 'Documents', timetable: 'Timetable', profile: 'My Profile', themes: 'Themes',
  expenses: 'Expenses', media: 'Media Tracker', sleep: 'Sleep & Energy',
  'cook-tracker': 'Cook Tracker',
  interview: 'Mock Interview',
  companion: 'Study Pet',
  'ai-planner': 'AI Planner',
  jarvis: 'Jarvis',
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
  const { banner, micPermission, requestMicPermission } = useJarvisVoice()

  // Expose mic permission state/request globally so JarvisPage can read it
  useEffect(() => {
    window.__jarvisMicPermission = micPermission
    window.__jarvisRequestMicPermission = requestMicPermission
  }, [micPermission, requestMicPermission])

  // Sync active module name into Jarvis context on every navigation
  const [active, setActive] = useState(() => {
    const saved = localStorage.getItem('dashboard_active_page')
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
      // Morning (5-11): cool blue-shift (-8deg), Afternoon (12-17): neutral (0deg), Evening (18-23): warm (+10deg)
      let hue = 0
      if (hour >= 5 && hour < 12) hue = -8
      else if (hour >= 18 || hour < 5) hue = 10
      document.documentElement.style.setProperty('--aurora-hue', `${hue}deg`)
    }
    updateAuroraHue()
    const interval = setInterval(updateAuroraHue, 60000) // Update every minute
    return () => clearInterval(interval)
  }, [])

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
    setJarvisContext({ activeModule: page })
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
    <div className="flex items-center gap-2 px-5 h-[var(--topbar-h)] shrink-0 sticky top-4 z-40 rounded-2xl border shadow-sm mt-4 mx-5 md:mx-8 liquid-glass-topbar" style={{ backdropFilter: 'blur(var(--lg-blur)) saturate(180%)', WebkitBackdropFilter: 'blur(var(--lg-blur)) saturate(180%)' }}>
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
        const map = { todo:'todos', note:'notes', hld:'hld', flashcard:'flashcards', journal:'journal', leetcode:'leetcode', habit:'habits', goal:'goals' }
        if (map[type]) {
          if (id) {
            const cleanId = String(id).replace(/^[a-z]+-/, '')
            localStorage.setItem('dashboard_pending_item_select', cleanId)
          }
          navigate(map[type])
        }
      }} />

      <TopbarClock />

      <button onClick={() => setIsFullscreen(v => !v)}
        title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (F11)'}
        className={`icon-btn ${isFullscreen ? 'bg-accent-light text-foreground' : ''}`}>
        {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
      </button>
    </div>
  )

  // ── Jarvis listening banner ────────────────────────────────────────────────
  const JarvisBanner = banner ? (
    <div className="fixed top-0 left-0 right-0 z-[200] flex justify-center pointer-events-none">
      <div className="mt-3 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium text-white shadow-lg"
           style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.9), rgba(139,92,246,0.9))', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.2)' }}>
        <Zap size={12} className="animate-pulse" />
        Jarvis listening…
      </div>
    </div>
  ) : null

  // ── Fullscreen overlay ─────────────────────────────────────────────────────
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-hidden">
        {JarvisBanner}
        <NavDock active={active} setActive={navigate} user={user} logout={logout} />

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />
        {TopBar}
        <div className="flex-1 overflow-auto min-h-0 p-5 md:p-8 pb-24">
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <PageTransition pageKey={active}>
                <Page setActive={navigate} onOpenPalette={() => setPaletteOpen(true)} />
              </PageTransition>
            </Suspense>
          </ErrorBoundary>
        </div>
        <FloatingAI active={active} onNavigate={navigate} />
        <LiquidGlass />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {JarvisBanner}
      <NavDock active={active} setActive={navigate} user={user} logout={logout} />

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />

      <main className="flex-1 flex flex-col min-h-screen transition-all duration-200 ease-out">
        {/* Persistent top bar */}
        {TopBar}

        <div className="flex-1 w-full max-w-[1280px] mx-auto p-5 md:p-8 pb-12">
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <PageTransition pageKey={active}>
                <Page setActive={navigate} onOpenPalette={() => setPaletteOpen(true)} />
              </PageTransition>
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>

      <FloatingAI active={active} onNavigate={navigate} />
      <LiquidGlass />
    </div>
  )
}
