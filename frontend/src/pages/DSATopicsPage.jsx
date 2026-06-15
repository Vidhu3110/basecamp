import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Shuffle, CheckCircle2, RotateCcw, Sparkles, Code2, BookOpen,
  ChevronRight, Trophy, Target, Layers, Search, X, Plus, Trash2
} from 'lucide-react'
import { Card, Button, Input, PageTransition, Badge } from '../components/shared'

const STATUS_META = {
  pending:  { label: 'To Study',  color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
  revise:   { label: 'Revise',    color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  mastered: { label: 'Mastered',  color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
}

const FILTER_TABS = [
  { id: 'all',      label: 'All Topics' },
  { id: 'pending',  label: 'To Study' },
  { id: 'revise',   label: 'Revise' },
  { id: 'mastered', label: 'Mastered' },
]

function TopicPill({ topic, category, status, onAction, onDelete, compact }) {
  const meta = STATUS_META[status] || STATUS_META.pending
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`group relative rounded-2xl border transition-all ${
        status === 'revise'
          ? 'border-amber-500/30 bg-amber-500/5'
          : status === 'mastered'
          ? 'border-emerald-500/20 bg-emerald-500/5'
          : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)]/30'
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-1.5 rounded-full flex-shrink-0 self-stretch min-h-[2.5rem]"
          style={{ background: category.color }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className={`font-semibold text-[var(--text)] ${compact ? 'text-sm' : 'text-[15px]'}`}>
              {topic.name}
            </span>
            <Badge
              className="text-[10px]"
              style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}33` }}
            >
              {meta.label}
            </Badge>
            {topic.custom && (
              <Badge className="text-[10px]" style={{ background: 'rgba(232,121,249,0.12)', color: '#e879f9' }}>
                Custom
              </Badge>
            )}
          </div>
          {!compact && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-2">{topic.description}</p>
          )}
          <span
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: category.color }}
          >
            {category.name}
          </span>
        </div>
        <div className="flex flex-col gap-1.5 flex-shrink-0">
          {status === 'pending' && (
            <button
              onClick={() => onAction(topic.key, 'complete')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border-none cursor-pointer transition-all bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25"
              title="Mark as done → moves to Revise"
            >
              <CheckCircle2 size={13} /> Done
            </button>
          )}
          {status === 'revise' && (
            <button
              onClick={() => onAction(topic.key, 'revise')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border-none cursor-pointer transition-all bg-amber-500/15 text-amber-500 hover:bg-amber-500/25"
              title="Mark as revised"
            >
              <RotateCcw size={13} /> Revised
            </button>
          )}
          {status !== 'pending' && (
            <button
              onClick={() => onAction(topic.key, 'reset')}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] border-none cursor-pointer bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] opacity-0 group-hover:opacity-100 transition-opacity"
            >
              Reset
            </button>
          )}
          {topic.custom && onDelete && (
            <button
              onClick={() => onDelete(topic)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] border-none cursor-pointer bg-transparent text-[var(--text-muted)] hover:text-red-400 opacity-60 group-hover:opacity-100 transition-opacity"
              title="Delete custom topic"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

export default function DSATopicsPage({ setActive }) {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [picking, setPicking] = useState(false)
  const [shuffleSpin, setShuffleSpin] = useState(false)
  const [current, setCurrent] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [collapsedCats, setCollapsedCats] = useState(new Set())
  const [showAdd, setShowAdd] = useState(false)
  const [newTopic, setNewTopic] = useState({ name: '', description: '', category: '' })
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await api.getDSATopics()
      setData(res)
    } catch {
      toast.error('Failed to load DSA topics')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  const getStatus = (key) => data?.progress?.[key]?.status || 'pending'

  const allTopicsFlat = () => {
    if (!data?.categories) return []
    return data.categories.flatMap(cat =>
      cat.topics.map(t => ({ ...t, category: cat, status: getStatus(t.key) }))
    )
  }

  const reviseTopics = allTopicsFlat().filter(t => t.status === 'revise')

  const pickRandom = async () => {
    setPicking(true)
    setShuffleSpin(true)
    try {
      const res = await api.getRandomDSATopic()
      if (!res.topic) {
        toast.info(res.message || 'No topics left to study')
        setCurrent(null)
      } else {
        setCurrent(res)
      }
    } catch {
      toast.error('Failed to pick a topic')
    } finally {
      setPicking(false)
      setTimeout(() => setShuffleSpin(false), 600)
    }
  }

  const categoryNames = data?.categories?.map(c => c.name) || []

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newTopic.name.trim()) return
    setAdding(true)
    try {
      await api.addDSATopic({
        name: newTopic.name.trim(),
        description: newTopic.description.trim(),
        category: newTopic.category.trim() || 'Custom',
      })
      setNewTopic({ name: '', description: '', category: '' })
      setShowAdd(false)
      await load()
      toast.success('Topic added')
    } catch {
      toast.error('Failed to add topic')
    } finally {
      setAdding(false)
    }
  }

  const handleDelete = async (topic) => {
    if (!topic.custom_id) return
    if (!window.confirm(`Delete "${topic.name}"?`)) return
    try {
      await api.deleteDSATopic(topic.custom_id)
      if (current?.topic?.key === topic.key) setCurrent(null)
      await load()
      toast.success('Topic deleted')
    } catch {
      toast.error('Failed to delete topic')
    }
  }

  const handleAction = async (topicKey, action) => {
    try {
      await api.updateDSATopic(topicKey, action)
      await load()
      if (current?.topic?.key === topicKey) {
        if (action === 'complete' || action === 'reset') setCurrent(null)
      }
      const msgs = {
        complete: 'Moved to Revise queue',
        revise: 'Marked as mastered',
        reset: 'Reset to To Study',
      }
      toast.success(msgs[action])
    } catch (e) {
      toast.error(e?.detail || 'Action failed')
    }
  }

  const stats = data?.stats || { total: 0, pending: 0, revise: 0, mastered: 0, studied: 0, pct: 0 }

  const filteredCategories = () => {
    if (!data?.categories) return []
    const q = search.toLowerCase()
    return data.categories
      .map(cat => ({
        ...cat,
        topics: cat.topics.filter(t => {
          const st = getStatus(t.key)
          if (filter !== 'all' && st !== filter) return false
          if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q) && !cat.name.toLowerCase().includes(q))
            return false
          return true
        }),
      }))
      .filter(cat => cat.topics.length > 0)
  }

  if (loading) {
    return (
      <PageTransition>
        <div className="flex items-center justify-center min-h-[50vh] text-[var(--text-muted)]">
          <Sparkles size={20} className="animate-pulse mr-2" /> Loading DSA topics…
        </div>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
      <div className="max-w-6xl mx-auto pb-32 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-bold tracking-tight text-[var(--text)] flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[#a78bfa] flex items-center justify-center shadow-lg shadow-[var(--accent)]/20">
                <Code2 size={22} color="white" />
              </div>
              DSA Topic Selector
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-lg">
              Pick a random topic to study. Mark it done when finished — it moves to your Revise queue for spaced repetition.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge style={{ background: 'rgba(99,102,241,0.15)', color: '#6366f1' }}>
              {stats.total} topics
            </Badge>
            <Badge style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
              {stats.pct}% studied
            </Badge>
            <Button
              onClick={() => setShowAdd(true)}
              variant="primary"
              className="flex items-center gap-2 py-2 px-4 text-sm"
            >
              <Plus size={16} /> Add Topic
            </Button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'To Study', val: stats.pending, icon: Target, color: '#6366f1' },
            { label: 'Revise', val: stats.revise, icon: RotateCcw, color: '#f59e0b' },
            { label: 'Mastered', val: stats.mastered, icon: Trophy, color: '#10b981' },
            { label: 'Total', val: stats.total, icon: Layers, color: 'var(--accent)' },
          ].map(s => (
            <Card key={s.label} hoverable={false} className="p-4 border border-[var(--border)]">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: `${s.color}18`, color: s.color }}
                >
                  <s.icon size={18} />
                </div>
                <div>
                  <div className="text-2xl font-bold tabular-nums text-[var(--text)]">{s.val}</div>
                  <div className="text-xs text-[var(--text-muted)] font-medium">{s.label}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Random picker hero */}
        <Card
          hoverable={false}
          className="relative overflow-hidden p-0 border border-[var(--border)]"
          style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.08) 0%, rgba(167,139,250,0.06) 50%, transparent 100%)' }}
        >
          <div className="absolute top-0 right-0 w-64 h-64 rounded-full blur-3xl opacity-30 pointer-events-none"
            style={{ background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)' }}
          />
          <div className="relative p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row lg:items-center gap-6">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold uppercase tracking-widest text-[var(--accent)] mb-3 flex items-center gap-2">
                  <Sparkles size={14} /> Today's Pick
                </div>
                <AnimatePresence mode="wait">
                  {current?.topic ? (
                    <motion.div
                      key={current.topic.key}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="space-y-2"
                    >
                      <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--text)] leading-tight">
                        {current.topic.name}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                        {current.topic.description}
                      </p>
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg"
                        style={{ background: `${current.category.color}18`, color: current.category.color }}
                      >
                        {current.category.name}
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="space-y-2"
                    >
                      <h2 className="font-heading text-2xl font-bold text-[var(--text-muted)]">
                        {stats.pending > 0 ? 'Ready to study?' : 'All topics covered!'}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)]">
                        {stats.pending > 0
                          ? 'Hit the button to get a random DSA topic from your study pool.'
                          : 'Review topics in your Revise queue below.'}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
                <Button
                  onClick={pickRandom}
                  disabled={picking || stats.pending === 0}
                  variant="primary"
                  className="flex items-center justify-center gap-2 py-3 px-6 text-base font-semibold min-w-[180px]"
                >
                  <motion.span
                    animate={shuffleSpin ? { rotate: 360 } : { rotate: 0 }}
                    transition={{ duration: 0.5 }}
                    className="inline-flex"
                  >
                    <Shuffle size={20} />
                  </motion.span>
                  {picking ? 'Picking…' : 'Random Topic'}
                </Button>
                {current?.topic && (
                  <Button
                    onClick={() => handleAction(current.topic.key, 'complete')}
                    variant="glass"
                    className="flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold border-emerald-500/30 text-emerald-500"
                  >
                    <CheckCircle2 size={18} /> Mark Done
                  </Button>
                )}
                {setActive && (
                  <Button
                    onClick={() => setActive('leetcode')}
                    variant="glass"
                    className="flex items-center justify-center gap-2 py-3 px-4 text-sm"
                  >
                    <BookOpen size={16} /> LeetCode
                  </Button>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-6 pt-5 border-t border-[var(--border)]/50">
              <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-2">
                <span>Overall progress</span>
                <span className="font-mono">{stats.studied}/{stats.total}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-2)] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-emerald-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.pct}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Revise section */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-lg font-bold text-[var(--text)] flex items-center gap-2">
              <RotateCcw size={20} className="text-amber-500" />
              Revise Queue
              {reviseTopics.length > 0 && (
                <Badge style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>
                  {reviseTopics.length}
                </Badge>
              )}
            </h2>
          </div>
          {reviseTopics.length === 0 ? (
            <Card hoverable={false} className="p-8 text-center border border-dashed border-[var(--border)]">
              <RotateCcw size={28} className="mx-auto mb-3 text-[var(--text-muted)] opacity-40" />
              <p className="text-sm text-[var(--text-secondary)]">
                Topics you mark as done appear here for revision.
              </p>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {reviseTopics.map(t => (
                <TopicPill
                  key={t.key}
                  topic={t}
                  category={t.category}
                  status="revise"
                  onAction={handleAction}
                  onDelete={handleDelete}
                  compact
                />
              ))}
            </div>
          )}
        </section>

        {/* All topics */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <h2 className="font-heading text-lg font-bold text-[var(--text)] flex items-center gap-2">
              <Layers size={20} className="text-[var(--accent)]" />
              All DSA Topics
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search topics…"
                  className="pl-8 py-1.5 text-sm w-48"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 border-none bg-transparent cursor-pointer text-[var(--text-muted)]"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1.5 mb-5 p-1 rounded-2xl bg-[var(--bg-2)] border border-[var(--border)]/50 w-fit flex-wrap">
            {FILTER_TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold border-none cursor-pointer transition-all ${
                  filter === tab.id
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                {tab.label}
                {tab.id !== 'all' && (
                  <span className="ml-1.5 opacity-70 font-mono text-xs">
                    {tab.id === 'pending' ? stats.pending : tab.id === 'revise' ? stats.revise : stats.mastered}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Category accordion */}
          <div className="space-y-3">
            {filteredCategories().map(cat => {
              const isOpen = !collapsedCats.has(cat.id)
              const catDone = cat.topics.filter(t => getStatus(t.key) !== 'pending').length
              return (
                <Card key={cat.id} hoverable={false} className="overflow-hidden border border-[var(--border)] p-0">
                  <button
                    onClick={() => setCollapsedCats(prev => {
                      const next = new Set(prev)
                      if (next.has(cat.id)) next.delete(cat.id)
                      else next.add(cat.id)
                      return next
                    })}
                    className="w-full flex items-center justify-between p-4 border-none bg-transparent cursor-pointer text-left hover:bg-[var(--glass-hover)] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ background: cat.color, boxShadow: `0 0 12px ${cat.color}55` }}
                      />
                      <div>
                        <span className="font-semibold text-[var(--text)]">{cat.name}</span>
                        <span className="ml-2 text-xs text-[var(--text-muted)] font-mono">
                          {catDone}/{cat.topics.length}
                        </span>
                      </div>
                    </div>
                    <motion.span
                      animate={{ rotate: isOpen ? 90 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-[var(--text-muted)]"
                    >
                      <ChevronRight size={18} />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 grid sm:grid-cols-2 gap-2.5">
                          {cat.topics.map(t => (
                            <TopicPill
                              key={t.key}
                              topic={t}
                              category={cat}
                              status={getStatus(t.key)}
                              onAction={handleAction}
                              onDelete={handleDelete}
                              compact
                            />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              )
            })}
            {filteredCategories().length === 0 && (
              <Card hoverable={false} className="p-8 text-center text-sm text-[var(--text-muted)]">
                No topics match your filter.
              </Card>
            )}
          </div>
        </section>
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
          <div className="glass-l2 w-full max-w-md p-6 relative rounded-3xl">
            <button
              onClick={() => setShowAdd(false)}
              className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="font-heading text-xl font-bold text-[var(--text)] mb-1 flex items-center gap-2">
              <Plus size={20} className="text-[var(--accent)]" /> Add DSA Topic
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-5">
              Custom topics join the random picker and revise queue like built-in ones.
            </p>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Topic Name
                </label>
                <Input
                  value={newTopic.name}
                  onChange={e => setNewTopic({ ...newTopic, name: e.target.value })}
                  placeholder="e.g. Segment Tree, Rabin-Karp"
                  required
                  autoFocus
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Description <span className="font-normal normal-case text-[var(--text-muted)]">(optional)</span>
                </label>
                <Input
                  value={newTopic.description}
                  onChange={e => setNewTopic({ ...newTopic, description: e.target.value })}
                  placeholder="What to study or practice"
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Category
                </label>
                <Input
                  value={newTopic.category}
                  onChange={e => setNewTopic({ ...newTopic, category: e.target.value })}
                  placeholder="e.g. Trees, Graphs, or My Topics"
                  list="dsa-categories"
                  className="w-full"
                />
                <datalist id="dsa-categories">
                  {categoryNames.map(c => <option key={c} value={c} />)}
                  <option value="My Topics" />
                </datalist>
                <p className="text-[10px] text-[var(--text-muted)] mt-1">
                  Matches an existing category or creates a new section.
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" onClick={() => setShowAdd(false)} variant="secondary" className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" className="flex-1" disabled={adding}>
                  {adding ? 'Adding…' : 'Add Topic'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageTransition>
  )
}