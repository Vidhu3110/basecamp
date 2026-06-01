import { useState, useEffect, useCallback, lazy, Suspense, memo } from 'react'
import { useAuth } from './hooks/useAuth'
import { useToast } from './components/Toast'
import Sidebar, { MobileTopbar } from './components/Sidebar'
import CommandPalette from './components/CommandPalette'
import ErrorBoundary from './components/ErrorBoundary'
import LoginPage from './pages/LoginPage'
import FloatingAI from './components/FloatingAI'
import SearchBar from './components/SearchBar'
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
const GoalsPage        = lazy(() => import('./pages/GoalsPage'))
const PrepChecklistPage= lazy(() => import('./pages/PrepChecklistPage'))
const JournalPage      = lazy(() => import('./pages/JournalPage'))
const FlashcardsPage   = lazy(() => import('./pages/FlashcardsPage'))
const DocumentsPage    = lazy(() => import('./pages/DocumentsPage'))
const TimetablePage    = lazy(() => import('./pages/TimetablePage'))
const ProfilePage      = lazy(() => import('./pages/ProfilePage'))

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
  goals: GoalsPage,
  prep: PrepChecklistPage,
  journal: JournalPage,
  flashcards: FlashcardsPage,
  documents: DocumentsPage,
  timetable: TimetablePage,
  profile: ProfilePage,
}

const PAGE_LABELS = {
  home: 'Overview', todos: 'Kanban', notes: 'Notes', leetcode: 'LeetCode',
  hld: 'System Design', bookmarks: 'Bookmarks', gmail: 'Gmail', notion: 'Notion',
  editor: 'Code Editor', ai: 'AI Assistant', pomodoro: 'Pomodoro', habits: 'Habits',
  goals: 'Goals', prep: 'Prep Checklist', journal: 'Journal', flashcards: 'Flashcards',
  documents: 'Documents', timetable: 'Timetable', profile: 'My Profile',
}

// ─── Lightweight page loader skeleton ─────────────────────────────────────
const PageLoader = memo(() => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    height: '60vh', color: 'var(--text-muted)', fontSize: '0.85rem',
    gap: 10,
  }}>
    <div style={{
      width: 18, height: 18, borderRadius: '50%',
      border: '2px solid var(--glass-border)',
      borderTopColor: 'var(--accent)',
      animation: 'spin 0.7s linear infinite',
    }} />
    Loading…
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
))

export default function App() {
  const { user, loading } = useAuth()
  const toast = useToast()
  const [active, setActive] = useState('home')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [history, setHistory] = useState(['home'])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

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
      <div className="min-h-screen flex items-center justify-center">
        <div style={{color:'var(--text-muted)', fontSize:'0.875rem'}}>Loading…</div>
      </div>
    )
  }

  if (!user) return <LoginPage />

  const Page = PAGES[active] || HomePage
  const pageLabel = PAGE_LABELS[active] || active

  // ── Shared top bar (used in both normal + fullscreen) ──────────────────────
  const TopBar = (
    <div className="top-bar">
      {/* Back */}
      <button onClick={goBack} disabled={historyIndex === 0} title="Go back (⌘[)" className="icon-btn"
        style={{ opacity: historyIndex > 0 ? 1 : 0.28, cursor: historyIndex > 0 ? 'pointer' : 'default' }}>
        <ArrowLeft size={14} />
      </button>

      {/* Forward */}
      <button onClick={goForward} disabled={historyIndex >= history.length - 1} title="Go forward (⌘])" className="icon-btn"
        style={{ opacity: historyIndex < history.length - 1 ? 1 : 0.28, cursor: historyIndex < history.length - 1 ? 'pointer' : 'default' }}>
        <ArrowRight size={14} />
      </button>

      {/* Breadcrumb trail */}
      {historyIndex > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', color: 'var(--text-muted)', overflow: 'hidden' }}>
          <button onClick={goBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: '0.72rem', fontWeight: 500, whiteSpace: 'nowrap', fontFamily: 'inherit' }}>
            {PAGE_LABELS[history[historyIndex - 1]]}
          </button>
          <ChevronLeft size={10} style={{ opacity: 0.4, flexShrink: 0 }} />
        </div>
      )}

      {/* Current page label */}
      <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text)', whiteSpace: 'nowrap', letterSpacing: '-0.02em' }}>
        {pageLabel}
      </span>

      <div style={{ flex: 1 }} />

      {/* Search */}
      <SearchBar onNavigate={(type) => {
        const map = { todo:'todos', note:'notes', flashcard:'flashcards', journal:'journal', leetcode:'leetcode', habit:'habits', goal:'goals' }
        if (map[type]) navigate(map[type])
      }} />

      {/* Fullscreen toggle */}
      <button onClick={() => setIsFullscreen(v => !v)}
        title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (F11)'}
        className={`icon-btn ${isFullscreen ? 'active' : ''}`}>
        {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
      </button>
    </div>
  )

  // ── Fullscreen overlay ─────────────────────────────────────────────────────
  if (isFullscreen) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', flexDirection: 'column', background: 'var(--bg)', overflow: 'hidden' }}>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />
        {TopBar}
        <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <div key={active} className="page-enter">
                <Page setActive={navigate} onOpenPalette={() => setPaletteOpen(true)} />
              </div>
            </Suspense>
          </ErrorBoundary>
        </div>
        <FloatingAI active={active} onNavigate={navigate} />
      </div>
    )
  }

  // ── Normal layout ──────────────────────────────────────────────────────────
  return (
    <div style={{display:'flex', minHeight:'100vh'}}>
      <Sidebar active={active} setActive={navigate} open={sidebarOpen} setOpen={setSidebarOpen} />
      <MobileTopbar active={active} setOpen={setSidebarOpen} />

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />

      <main style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        paddingTop: '56px',
        transition: 'margin-left 0.22s cubic-bezier(0.4,0,0.2,1)',
      }}>
        <style>{`
          @media (min-width: 1024px) {
            main { margin-left: var(--sidebar-w); padding-top: 0; }
          }
        `}</style>

        {/* Persistent top bar */}
        {TopBar}

        <div style={{flex:1, maxWidth:'1280px', width:'100%', margin:'0 auto', padding:'20px 20px 40px'}}>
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
    </div>
  )
}
