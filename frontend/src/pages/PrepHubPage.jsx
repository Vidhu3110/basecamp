import { useState, useEffect, lazy, Suspense } from 'react'
import { api } from '../utils/api'
import {
  Target, Code2, BookMarked, Mic, RotateCcw,
  Flame, ArrowRight, Layers, AlertTriangle, NotebookText, ClipboardList,
} from 'lucide-react'
import { Card, Button, Badge, PageTransition } from '../components/shared'
import { HUB_TABS, PREP_PAGE_TO_TAB, getHubTabLabel } from '../constants/interviewHub'

const LeetCodePage = lazy(() => import('./LeetCodePage'))
const FlashcardsPage = lazy(() => import('./FlashcardsPage'))
const HLDPage = lazy(() => import('./HLDPage'))
const MockInterviewPage = lazy(() => import('./MockInterviewPage'))
const GoalsPage = lazy(() => import('./GoalsPage'))
const DSATopicsPage = lazy(() => import('./DSATopicsPage'))
const PrepChecklistPage = lazy(() => import('./PrepChecklistPage'))

function TabLoader() {
  return (
    <div className="flex items-center justify-center py-20 text-foreground-muted text-sm gap-2">
      <div className="w-5 h-5 rounded-full border-2 border-border border-t-accent animate-spin" />
      Loading…
    </div>
  )
}

function StatCard({ label, value, sub, color, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left w-full rounded-2xl p-4 border border-[var(--glass-border)] transition-all hover:-translate-y-0.5 hover:shadow-md"
      style={{ background: 'var(--card)' }}
    >
      <div className="text-[0.62rem] font-bold uppercase tracking-wider text-foreground-muted mb-1">{label}</div>
      <div className="text-2xl font-extrabold font-heading" style={{ color: color || 'var(--text)' }}>{value}</div>
      {sub && <div className="text-xs text-foreground-muted mt-1">{sub}</div>}
    </button>
  )
}

function ProgressBar({ pct, color }) {
  return (
    <div className="h-2 rounded-full bg-border overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.min(pct, 100)}%`, background: color || 'var(--accent)' }}
      />
    </div>
  )
}

function OverviewPanel({ data, onTab }) {
  const lc = data.leetcode || {}
  const fc = data.flashcards || {}
  const prep = data.prep_checklist || {}
  const dsa = data.dsa_topics || {}
  const mock = data.mock_interviews || {}
  const goals = data.goals || []
  const patterns = data.patterns || []
  const revision = data.revision_queue || []

  const quickActions = [
    { label: 'Study flashcards', sub: fc.due_today ? `${fc.due_today} learning` : 'All caught up', tab: 'flashcards', icon: BookMarked },
    { label: 'LeetCode tracker', sub: `${lc.done || 0}/${lc.total || 0} solved`, tab: 'leetcode', icon: Code2 },
    { label: 'Mock interview', sub: mock.avg_score_7d != null ? `Avg ${mock.avg_score_7d}/5 this week` : 'Start a session', tab: 'interview', icon: Mic },
    { label: 'System design', sub: 'HLD notes & patterns', tab: 'hld', icon: Layers },
    { label: 'DSA topics', sub: `${dsa.studied || 0}/${dsa.total || 0} studied`, tab: 'dsa-topics', icon: NotebookText },
    { label: 'Prep checklist', sub: `${prep.done || 0}/${prep.total || 0} done`, tab: 'checklist', icon: ClipboardList },
  ]

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="LeetCode" value={`${lc.done || 0}/${lc.total || 0}`} sub={lc.streak_days ? `${lc.streak_days}-day streak` : 'No streak yet'} color="var(--accent)" onClick={() => onTab('leetcode')} />
        <StatCard label="Flashcards" value={fc.due_today || 0} sub={`${fc.mastered || 0} mastered`} color="#ec4899" onClick={() => onTab('flashcards')} />
        <StatCard label="Checklist" value={`${prep.pct || 0}%`} sub={`${prep.done || 0}/${prep.total || 0} done`} color="#10b981" onClick={() => onTab('checklist')} />
        <StatCard label="Mock avg (7d)" value={mock.avg_score_7d != null ? `${mock.avg_score_7d}/5` : '—'} sub={`${mock.sessions_7d || 0} sessions`} color="#f59e0b" onClick={() => onTab('interview')} />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {quickActions.map(a => (
          <Card key={a.tab} hoverable className="p-4 cursor-pointer" onClick={() => onTab(a.tab)}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent-light flex items-center justify-center text-accent shrink-0">
                <a.icon size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm text-foreground">{a.label}</div>
                <div className="text-xs text-foreground-muted truncate">{a.sub}</div>
              </div>
              <ArrowRight size={14} className="text-foreground-muted shrink-0" />
            </div>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card hoverable={false} className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-foreground flex items-center gap-2">
              <Target size={16} className="text-accent" /> Goals
            </h2>
            <button type="button" onClick={() => onTab('goals')} className="text-xs font-bold text-accent hover:underline bg-transparent border-none cursor-pointer">View all</button>
          </div>
          {goals.length === 0 ? (
            <p className="text-sm text-foreground-muted">No goals set. Track milestones like “100 LC problems”.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {goals.slice(0, 4).map(g => (
                <div key={g.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-foreground truncate pr-2">{g.title}</span>
                    <span className="font-mono text-xs text-foreground-muted shrink-0">{g.pct}%</span>
                  </div>
                  <ProgressBar pct={g.pct} color={g.color} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card hoverable={false} className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-foreground flex items-center gap-2">
              <Flame size={16} className="text-amber-500" /> Weak patterns
            </h2>
            <Badge color="#f59e0b">{patterns.length} stale</Badge>
          </div>
          {patterns.length === 0 ? (
            <p className="text-sm text-foreground-muted">All canonical patterns practiced recently.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {patterns.slice(0, 5).map(p => (
                <div key={p.pattern} className="flex items-center justify-between text-sm py-1.5 border-b border-border/30 last:border-0">
                  <span className="font-medium text-foreground capitalize">{p.pattern}</span>
                  <span className="text-xs text-foreground-muted">{p.reason}</span>
                </div>
              ))}
            </div>
          )}
          <Button variant="ghost" className="self-start text-xs !h-auto !px-0" onClick={() => onTab('leetcode')}>
            Practice on LeetCode <ArrowRight size={12} className="ml-1" />
          </Button>
        </Card>

        <Card hoverable={false} className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-foreground flex items-center gap-2">
              <RotateCcw size={16} className="text-accent-2" /> Revision queue
            </h2>
            <Badge color="var(--accent)">{revision.length}</Badge>
          </div>
          {revision.length === 0 ? (
            <p className="text-sm text-foreground-muted">Queue is empty. Add topics from LeetCode.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {revision.slice(0, 6).map(r => (
                <div key={r.id} className="text-sm">
                  <div className="font-medium text-foreground">{r.topic}</div>
                  {r.reason && <div className="text-xs text-foreground-muted">{r.reason}</div>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card hoverable={false} className="p-5 flex flex-col gap-4">
          <h2 className="font-heading font-bold text-foreground flex items-center gap-2">
            <Layers size={16} className="text-accent" /> Topic coverage
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-foreground-muted mb-2">DSA Topics</div>
              <div className="text-lg font-bold text-foreground">{dsa.studied || 0} / {dsa.total || 0}</div>
              <ProgressBar pct={dsa.pct || 0} color="var(--accent)" />
              <div className="flex gap-2 mt-2 text-xs text-foreground-muted">
                <span>{dsa.pending || 0} pending</span><span>·</span><span>{dsa.revise || 0} revise</span>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-foreground-muted mb-2">Prep checklist</div>
              <div className="text-lg font-bold text-foreground">{prep.done || 0} / {prep.total || 0}</div>
              <ProgressBar pct={prep.pct || 0} color="#10b981" />
              <Button variant="ghost" className="mt-2 text-xs !h-auto !px-0" onClick={() => onTab('checklist')}>
                Open checklist <ArrowRight size={12} className="ml-1" />
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {lc.total > 0 && (
        <Card hoverable={false} className="p-5">
          <h2 className="font-heading font-bold text-foreground flex items-center gap-2 mb-4">
            <Code2 size={16} /> LeetCode by difficulty
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {['Easy', 'Medium', 'Hard'].map(diff => {
              const total = lc.by_difficulty?.[diff] || 0
              const done = lc.done_by_difficulty?.[diff] || 0
              const pct = total ? Math.round(done / total * 100) : 0
              const colors = { Easy: '#10b981', Medium: '#f59e0b', Hard: '#ef4444' }
              return (
                <div key={diff}>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="font-medium" style={{ color: colors[diff] }}>{diff}</span>
                    <span className="font-mono text-xs text-foreground-muted">{done}/{total}</span>
                  </div>
                  <ProgressBar pct={pct} color={colors[diff]} />
                </div>
              )
            })}
          </div>
        </Card>
      )}
    </div>
  )
}

export default function PrepHubPage({ setActive, hubTab, setHubTab }) {
  const [tab, setTab] = useState(hubTab || 'overview')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const selectTab = (id) => {
    setTab(id)
    setHubTab?.(id)
    localStorage.setItem('interview_hub_tab', id)
  }

  useEffect(() => {
    if (hubTab && hubTab !== tab) setTab(hubTab)
  }, [hubTab]) // eslint-disable-line react-hooks/exhaustive-deps

  const hubNavigate = (page) => {
    const mapped = PREP_PAGE_TO_TAB[page]
    if (mapped && mapped !== 'overview') {
      selectTab(mapped)
      return
    }
    setActive?.(page)
  }

  const load = async () => {
    try {
      setError(null)
      const overview = await api.getPrepOverview()
      setData(overview)
    } catch (e) {
      setError(e.message || 'Failed to load prep overview')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const renderTabContent = () => {
    if (tab === 'overview') {
      if (loading) return <TabLoader />
      if (error || !data) {
        return (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-foreground-muted">
            <AlertTriangle size={24} className="text-amber-500" />
            <p className="text-sm">{error || 'Something went wrong'}</p>
            <Button onClick={load} variant="ghost" className="text-xs">Retry</Button>
          </div>
        )
      }
      return <OverviewPanel data={data} onTab={selectTab} />
    }

    const wrap = (child) => (
      <Suspense fallback={<TabLoader />}>
        <div className="hub-embedded-module -mx-2 md:-mx-0">{child}</div>
      </Suspense>
    )

    switch (tab) {
      case 'leetcode': return wrap(<LeetCodePage setActive={hubNavigate} />)
      case 'flashcards': return wrap(<FlashcardsPage />)
      case 'hld': return wrap(<HLDPage setActive={hubNavigate} />)
      case 'interview': return wrap(<MockInterviewPage />)
      case 'goals': return wrap(<GoalsPage />)
      case 'dsa-topics': return wrap(<DSATopicsPage setActive={hubNavigate} />)
      case 'checklist': return wrap(<PrepChecklistPage />)
      default: return null
    }
  }

  const activeTabMeta = HUB_TABS.find(t => t.id === tab) || HUB_TABS[0]
  const ActiveIcon = activeTabMeta.icon

  return (
    <PageTransition>
      <div className="interview-hub-page mx-auto flex max-w-6xl flex-col gap-0 pb-32 min-h-[70vh]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border/40 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-white shadow-lg shadow-[rgba(var(--accent-rgb),0.25)]">
              <ActiveIcon size={20} />
            </div>
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-widest text-accent mb-0.5">Interview Hub</p>
              <h1 className="text-2xl font-bold text-foreground font-heading leading-tight">{getHubTabLabel(tab)}</h1>
            </div>
          </div>
          <p className="text-foreground-muted text-sm font-medium md:text-right max-w-sm">
            {tab === 'overview'
              ? 'Your prep command center — pick a module from the dock below'
              : `Use the dock below to switch modules`}
          </p>
        </div>

        <div className="flex-1 min-h-0">
          {renderTabContent()}
        </div>
      </div>
    </PageTransition>
  )
}