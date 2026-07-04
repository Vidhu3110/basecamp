import { useState, useEffect, lazy, Suspense, memo } from 'react'
import { useAuth } from './hooks/AuthContext'
import { useToast } from './components/Toast'
import FloatingNav from './components/FloatingNav'
import FloatingAI from './components/FloatingAI'
import DailyLeetCodeGate from './components/DailyLeetCodeGate'
import PomodoroTimer from './components/PomodoroTimer'
import GlobalSearch from './components/GlobalSearch'
import ErrorBoundary from './components/ErrorBoundary'
import LoginPage from './pages/LoginPage'
import { PageTransition } from './components/shared'
import { APP_SHORT } from './constants/branding'

const HomePage       = lazy(() => import('./pages/HomePage'))
const NotesPage      = lazy(() => import('./pages/NotesPage'))
const HLDPage        = lazy(() => import('./pages/HLDPage'))
const LeetCodePage      = lazy(() => import('./pages/LeetCodePage'))
const FlashcardsPage    = lazy(() => import('./pages/FlashcardsPage'))
const CodingPatternsPage = lazy(() => import('./pages/CodingPatternsPage'))
const CodeEditorPage    = lazy(() => import('./pages/CodeEditorPage'))
const JobTrackerPage = lazy(() => import('./pages/JobTrackerPage'))
const BookmarksPage  = lazy(() => import('./pages/BookmarksPage'))
const ResumePage     = lazy(() => import('./pages/ResumePage'))
const DrawingPage    = lazy(() => import('./pages/DrawingPage'))

const PAGES = {
  home:      HomePage,
  notes:     NotesPage,
  hld:       HLDPage,
  lld:       HLDPage,
  leetcode:   LeetCodePage,
  patterns:   CodingPatternsPage,
  flashcards: FlashcardsPage,
  editor:     CodeEditorPage,
  bookmarks: BookmarksPage,
  jobs:      JobTrackerPage,
  resume:    ResumePage,
  draw:      DrawingPage,
}

const PageLoader = memo(() => (
  <div className="flex items-center justify-center h-[50vh] text-foreground-muted text-sm gap-3">
    <div className="w-5 h-5 rounded-full border-2 border-border border-t-accent animate-spin" />
    Loading…
  </div>
))

export default function App() {
  const { user, logout, loading } = useAuth()
  const toast = useToast()

  const [active, setActive] = useState(() => {
    const saved = localStorage.getItem('dashboard_active_page')
    const legacy = { latex: 'bookmarks' }
    const resolved = legacy[saved] || saved
    return resolved && PAGES[resolved] ? resolved : 'home'
  })

  useEffect(() => {
    if (!PAGES[active]) setActive('home')
  }, [active])

  useEffect(() => {
    localStorage.setItem('dashboard_active_page', active)
  }, [active])

  const [wasLoggedIn, setWasLoggedIn] = useState(false)
  useEffect(() => {
    if (!loading) {
      if (user) setWasLoggedIn(true)
      else if (wasLoggedIn) toast.warning('Session expired — please log in again')
    }
  }, [user, loading])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-3">
        <div className="w-9 h-9 rounded-xl bg-accent-light flex items-center justify-center text-accent font-heading font-bold text-sm">{APP_SHORT}</div>
        <div className="w-5 h-5 rounded-full border-2 border-border border-t-accent animate-spin" />
      </div>
    )
  }

  if (!user) return <LoginPage />

  const Page = PAGES[active]
  const isHome = active === 'home'

  const pageProps = active === 'hld'
    ? { lockedFolder: 'HLD', pageTitle: 'High Level Design' }
    : active === 'lld'
      ? { lockedFolder: 'LLD', pageTitle: 'Low Level Design' }
      : {}

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="fixed top-3 right-3 z-[60] flex items-start gap-2">
        <GlobalSearch setActive={setActive} />
        <PomodoroTimer />
      </div>
      <FloatingNav active={active} setActive={setActive} user={user} logout={logout} />
      <FloatingAI />

      <main className={`min-h-screen pl-14 sm:pl-16 ${isHome ? '' : 'pr-4 sm:pr-6 py-5 md:py-7 max-w-[1320px] mx-auto'}`}>
        <DailyLeetCodeGate setActive={setActive}>
          <ErrorBoundary key={active}>
            <Suspense fallback={<PageLoader />}>
              <PageTransition pageKey={active}>
                <Page setActive={setActive} {...pageProps} />
              </PageTransition>
            </Suspense>
          </ErrorBoundary>
        </DailyLeetCodeGate>
      </main>
    </div>
  )
}