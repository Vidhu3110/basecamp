import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Shuffle, CheckCircle2, RotateCcw, Sparkles, Code2, BookOpen,
  ChevronRight, Trophy, Target, Layers, Search, X, Plus, Trash2, FileText,
  Zap, Orbit, Cpu, LayoutGrid, ChevronsDown, ChevronsUp, Hash, Undo2
} from 'lucide-react'
import { Card, Button, Input, PageTransition, Badge, AnimatedNumber } from '../components/shared'

const STATUS_META = {
  pending:  { label: 'To Study',  color: '#6366f1', bg: 'rgba(99,102,241,0.12)', glow: 'rgba(99,102,241,0.35)' },
  revise:   { label: 'Revise',    color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', glow: 'rgba(245,158,11,0.35)' },
  mastered: { label: 'Mastered',  color: '#10b981', bg: 'rgba(16,185,129,0.12)', glow: 'rgba(16,185,129,0.35)' },
}

const FILTER_TABS = [
  { id: 'all',      label: 'All',       icon: LayoutGrid },
  { id: 'pending',  label: 'To Study',  icon: Target },
  { id: 'revise',   label: 'Revise',    icon: RotateCcw },
  { id: 'mastered', label: 'Mastered',  icon: Trophy },
]

function StatusDot({ color, glow }) {
  return (
    <span
      className="w-2 h-2 rounded-full flex-shrink-0"
      style={{ background: color, boxShadow: `0 0 8px ${glow}` }}
    />
  )
}

function TopicPill({ topic, category, status, onAction, onDelete, compact }) {
  const meta = STATUS_META[status] || STATUS_META.pending
  const pillClass = status === 'revise'
    ? 'dsa-topic-pill dsa-topic-pill--revise'
    : status === 'mastered'
    ? 'dsa-topic-pill dsa-topic-pill--mastered'
    : 'dsa-topic-pill'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`group ${pillClass} ${compact ? 'p-3' : 'p-4'}`}
      style={{ '--pill-accent': category.color }}
    >
      <div
        className="absolute top-0 left-0 right-0 h-0.5"
        style={{ background: `linear-gradient(90deg, ${category.color}, transparent)` }}
      />
      <div className="flex items-start gap-3">
        <div className="flex flex-col items-center gap-2 flex-shrink-0 pt-0.5">
          <StatusDot color={meta.color} glow={meta.glow} />
          <div
            className="w-1 rounded-full flex-shrink-0"
            style={{
              background: `linear-gradient(180deg, ${category.color}, transparent)`,
              minHeight: compact ? '2rem' : '2.75rem',
            }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className={`font-semibold text-[var(--text)] tracking-tight ${compact ? 'text-sm' : 'text-[15px]'}`}>
              {topic.name}
            </span>
            <Badge
              className="text-[10px] font-mono"
              style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}33` }}
            >
              {meta.label}
            </Badge>
          </div>
          {!compact && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-2">{topic.description}</p>
          )}
          <span
            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest font-mono"
            style={{ color: category.color }}
          >
            <Cpu size={10} />
            {category.name}
          </span>
        </div>
        <div className="flex flex-col gap-1.5 flex-shrink-0">
          {status === 'pending' && (
            <button
              onClick={() => onAction(topic.key, 'complete')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border-none cursor-pointer transition-all bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 hover:shadow-[0_0_12px_rgba(16,185,129,0.25)]"
              title="Mark as done → moves to Revise"
            >
              <CheckCircle2 size={13} /> Done
            </button>
          )}
          {status === 'revise' && (
            <button
              onClick={() => onAction(topic.key, 'revise')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border-none cursor-pointer transition-all bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 hover:shadow-[0_0_12px_rgba(245,158,11,0.25)]"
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
          {onDelete && (
            <button
              onClick={() => onDelete(topic)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] border-none cursor-pointer bg-transparent text-[var(--text-muted)] hover:text-red-400 opacity-60 group-hover:opacity-100 transition-opacity"
              title="Delete topic"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

function StatOrb({ label, val, icon: Icon, color }) {
  return (
    <div className="dsa-stat-orb p-4">
      <div className="flex items-center gap-3">
        <div
          className="relative w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: `${color}14`, color }}
        >
          <div
            className="absolute inset-0 rounded-xl border opacity-40"
            style={{ borderColor: color }}
          />
          <Icon size={18} />
        </div>
        <div>
          <div className="text-2xl font-bold tabular-nums text-[var(--text)]">
            <AnimatedNumber value={val} />
          </div>
          <div className="text-[10px] text-[var(--text-muted)] font-bold uppercase tracking-widest">{label}</div>
        </div>
      </div>
    </div>
  )
}

function FilterSegment({ tabs, active, onChange, stats }) {
  const containerRef = useRef(null)
  const [indicator, setIndicator] = useState({ left: 0, width: 0 })

  useEffect(() => {
    const el = containerRef.current?.querySelector(`[data-tab="${active}"]`)
    if (el && containerRef.current) {
      const parent = containerRef.current.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      setIndicator({ left: rect.left - parent.left, width: rect.width })
    }
  }, [active, stats])

  return (
    <div ref={containerRef} className="dsa-filter-segment w-fit flex-wrap">
      <div
        className="dsa-filter-indicator"
        style={{ left: indicator.left, width: indicator.width }}
      />
      {tabs.map(tab => {
        const Icon = tab.icon
        const count = tab.id === 'pending' ? stats.pending : tab.id === 'revise' ? stats.revise : tab.id === 'mastered' ? stats.mastered : null
        return (
          <button
            key={tab.id}
            data-tab={tab.id}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold border-none cursor-pointer transition-colors ${
              active === tab.id
                ? 'text-white'
                : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text)]'
            }`}
          >
            <Icon size={14} className="opacity-80" />
            <span>{tab.label}</span>
            {count != null && (
              <span className="opacity-70 font-mono text-[10px]">{count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function CategoryRing({ pct, color, size = 44 }) {
  const r = (size - 6) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (pct / 100) * circ
  return (
    <div className="dsa-category-ring" style={{ width: size, height: size, '--ring-color': color }}>
      <svg width={size} height={size} className="dsa-category-ring__svg">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(var(--accent-rgb), 0.08)"
          strokeWidth="3"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="dsa-category-ring__progress"
        />
      </svg>
      <span className="dsa-category-ring__label font-mono">{pct}%</span>
    </div>
  )
}

function TopicNode({ topic, category, status, index, onAction, onDelete }) {
  const meta = STATUS_META[status] || STATUS_META.pending
  const nodeClass = status === 'revise'
    ? 'dsa-topic-node dsa-topic-node--revise'
    : status === 'mastered'
    ? 'dsa-topic-node dsa-topic-node--mastered'
    : 'dsa-topic-node'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.24) }}
      className={`group ${nodeClass}`}
      style={{ '--node-accent': category.color, '--node-status': meta.color }}
    >
      <div className="dsa-topic-node__rail" />
      <div className="dsa-topic-node__index font-mono">
        {String(index + 1).padStart(2, '0')}
      </div>
      <div className="flex-1 min-w-0 py-3.5 pl-1 pr-3">
        <div className="flex items-start gap-2 flex-wrap mb-1">
          <StatusDot color={meta.color} glow={meta.glow} />
          <span className="font-semibold text-[var(--text)] text-sm tracking-tight truncate">
            {topic.name}
          </span>
          <Badge
            className="text-[9px] font-mono shrink-0"
            style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}33` }}
          >
            {meta.label}
          </Badge>
        </div>
        {topic.description && (
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2 mb-1.5 pl-4">
            {topic.description}
          </p>
        )}
        <span
          className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest font-mono pl-4"
          style={{ color: category.color }}
        >
          <Hash size={9} />
          {category.name}
        </span>
      </div>
      <div className="dsa-topic-node__actions flex items-center gap-1 pr-3">
        {status === 'pending' && (
          <button
            onClick={() => onAction(topic.key, 'complete')}
            className="dsa-topic-node__btn dsa-topic-node__btn--done"
            title="Mark as done"
          >
            <CheckCircle2 size={14} />
          </button>
        )}
        {status === 'revise' && (
          <button
            onClick={() => onAction(topic.key, 'revise')}
            className="dsa-topic-node__btn dsa-topic-node__btn--revise"
            title="Mark as revised"
          >
            <RotateCcw size={14} />
          </button>
        )}
        {status !== 'pending' && (
          <button
            onClick={() => onAction(topic.key, 'reset')}
            className="dsa-topic-node__btn dsa-topic-node__btn--ghost"
            title="Reset to To Study"
          >
            <Undo2 size={13} />
          </button>
        )}
        {onDelete && (
          <button
            onClick={() => onDelete(topic)}
            className="dsa-topic-node__btn dsa-topic-node__btn--ghost dsa-topic-node__btn--danger"
            title="Delete topic"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
    </motion.div>
  )
}

function CategoryModule({ cat, isOpen, catDone, catPct, onToggle, getStatus, onAction, onDelete }) {
  const pendingInCat = cat.topics.filter(t => getStatus(t.key) === 'pending').length
  const masteredInCat = cat.topics.filter(t => getStatus(t.key) === 'mastered').length

  return (
    <motion.div
      layout
      className={`dsa-category-module ${isOpen ? 'dsa-category-module--open' : ''}`}
      style={{ '--module-color': cat.color }}
    >
      <button
        onClick={onToggle}
        className="dsa-category-module__header w-full flex items-center gap-4 p-4 sm:p-5 border-none bg-transparent cursor-pointer text-left"
      >
        <CategoryRing pct={catPct} color={cat.color} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] font-mono text-[var(--text-muted)]">
              Module
            </span>
            <span
              className="text-[10px] font-mono px-2 py-0.5 rounded-md"
              style={{ background: `${cat.color}14`, color: cat.color, border: `1px solid ${cat.color}28` }}
            >
              {cat.topics.length} nodes
            </span>
          </div>
          <h3 className="font-heading text-base sm:text-lg font-bold text-[var(--text)] tracking-tight">
            {cat.name}
          </h3>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              {catDone}/{cat.topics.length} synced
            </span>
            <div className="flex items-center gap-2">
              {pendingInCat > 0 && (
                <span className="dsa-category-module__chip" style={{ color: '#6366f1', background: 'rgba(99,102,241,0.1)' }}>
                  {pendingInCat} study
                </span>
              )}
              {masteredInCat > 0 && (
                <span className="dsa-category-module__chip" style={{ color: '#10b981', background: 'rgba(16,185,129,0.1)' }}>
                  {masteredInCat} done
                </span>
              )}
            </div>
          </div>
        </div>
        <motion.span
          animate={{ rotate: isOpen ? 90 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-[var(--text-muted)] flex-shrink-0"
        >
          <ChevronRight size={20} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="dsa-category-module__body px-3 sm:px-4 pb-4 space-y-2">
              {cat.topics.map((t, i) => (
                <TopicNode
                  key={t.key}
                  topic={t}
                  category={cat}
                  status={getStatus(t.key)}
                  index={i}
                  onAction={onAction}
                  onDelete={onDelete}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function TopicIndexSection({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  stats,
  categories,
  collapsedCats,
  onToggleCat,
  onExpandAll,
  onCollapseAll,
  getStatus,
  onAction,
  onDelete,
}) {
  const filteredCount = categories.reduce((sum, c) => sum + c.topics.length, 0)
  const allCollapsed = categories.length > 0 && categories.every(c => collapsedCats.has(c.id))

  return (
    <section className="dsa-index-panel">
      <div className="dsa-oracle-corner dsa-oracle-corner--tl" />
      <div className="dsa-oracle-corner dsa-oracle-corner--tr" />
      <div className="dsa-oracle-corner dsa-oracle-corner--bl" />
      <div className="dsa-oracle-corner dsa-oracle-corner--br" />
      <div className="absolute inset-0 dsa-grid-bg opacity-40 pointer-events-none" />

      <div className="relative p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--accent)]/10 border border-[var(--accent)]/25 shadow-[0_0_20px_rgba(var(--accent-rgb),0.12)]">
              <Layers size={18} className="text-[var(--accent)]" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] font-mono text-[var(--accent)]">
                  Data Index
                </span>
                <Badge className="font-mono text-[9px]" style={{ background: 'rgba(var(--accent-rgb),0.12)', color: 'var(--accent)' }}>
                  {filteredCount} visible
                </Badge>
              </div>
              <h2 className="font-heading text-xl font-bold text-[var(--text)]">Topic Index</h2>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={allCollapsed ? onExpandAll : onCollapseAll}
              className="dsa-index-ctrl flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border-none cursor-pointer"
            >
              {allCollapsed ? <ChevronsDown size={14} /> : <ChevronsUp size={14} />}
              {allCollapsed ? 'Expand all' : 'Collapse all'}
            </button>
          </div>
        </div>

        <div className="dsa-index-toolbar flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="dsa-index-search relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)] opacity-70" />
            <input
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Query nodes by name, description, or module…"
              className="dsa-index-search__input w-full pl-10 pr-9 py-2.5 text-sm font-mono rounded-xl border-none outline-none"
            />
            {search && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 border-none bg-transparent cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <FilterSegment tabs={FILTER_TABS} active={filter} onChange={onFilterChange} stats={stats} />
        </div>

        <div className="space-y-3">
          {categories.map(cat => {
            const isOpen = !collapsedCats.has(cat.id)
            const catDone = cat.topics.filter(t => getStatus(t.key) !== 'pending').length
            const catPct = cat.topics.length ? Math.round((catDone / cat.topics.length) * 100) : 0
            return (
              <CategoryModule
                key={cat.id}
                cat={cat}
                isOpen={isOpen}
                catDone={catDone}
                catPct={catPct}
                onToggle={() => onToggleCat(cat.id)}
                getStatus={getStatus}
                onAction={onAction}
                onDelete={onDelete}
              />
            )
          })}
          {categories.length === 0 && (
            <div className="dsa-index-empty py-12 text-center">
              <Search size={32} className="mx-auto mb-3 text-[var(--text-muted)] opacity-30" />
              <p className="text-sm text-[var(--text-secondary)] font-medium">No nodes match your query</p>
              <p className="text-xs text-[var(--text-muted)] mt-1 font-mono">Try a different filter or search term</p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function RandomTopicOracle({
  current,
  slotPreview,
  picking,
  shuffleSpin,
  stats,
  onPick,
  onMarkDone,
  onLeetCode,
  setActive,
}) {
  const displayTopic = picking && slotPreview ? slotPreview : current?.topic
  const displayCategory = picking && slotPreview ? slotPreview.category : current?.category

  return (
    <div className="dsa-oracle">
      <div className="dsa-oracle-corner dsa-oracle-corner--tl" />
      <div className="dsa-oracle-corner dsa-oracle-corner--tr" />
      <div className="dsa-oracle-corner dsa-oracle-corner--bl" />
      <div className="dsa-oracle-corner dsa-oracle-corner--br" />

      <div className="absolute inset-0 dsa-grid-bg opacity-60 pointer-events-none" />

      <div className="relative p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-[0.2em] font-mono text-[var(--accent)] border border-[var(--accent)]/20 bg-[var(--accent)]/8">
              <Orbit size={12} className={picking ? 'animate-spin' : ''} style={{ animationDuration: '2s' }} />
              Neural Pick
            </span>
            <span className="text-[10px] font-mono text-[var(--text-muted)] hidden sm:inline">v2.4</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--text-muted)]">
            <Zap size={11} className="text-[var(--accent)]" />
            <span>{stats.pending} queued</span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-stretch gap-6">
          <div className="flex-1 min-w-0">
            <div className="dsa-oracle-display p-5 sm:p-6 flex items-center gap-5">
              <AnimatePresence mode="wait">
                {!displayTopic && !picking ? (
                  <motion.div
                    key="idle"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-5 w-full"
                  >
                    <div className="relative flex-shrink-0">
                      <div className="dsa-oracle-orb flex items-center justify-center">
                        <Shuffle size={24} className="text-[var(--accent)] opacity-70" />
                      </div>
                      <div className="dsa-oracle-orb-ring" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <h2 className="font-heading text-xl sm:text-2xl font-bold text-[var(--text-muted)]">
                        {stats.pending > 0 ? 'Awaiting selection' : stats.total === 0 ? 'No data loaded' : 'Queue complete'}
                      </h2>
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {stats.total === 0
                          ? 'Import your DSA syllabus to initialize the neural picker.'
                          : stats.pending > 0
                          ? 'Initialize randomization to draw a topic from your study queue.'
                          : 'All topics processed. Review your revise queue below.'}
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={displayTopic?.key || 'picking'}
                    initial={{ opacity: 0, y: 16, filter: 'blur(4px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: -12, filter: 'blur(4px)' }}
                    transition={{ duration: 0.35 }}
                    className="w-full space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles size={14} className="text-[var(--accent)]" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] font-mono text-[var(--accent)]">
                        {picking ? 'Scanning…' : 'Selected'}
                      </span>
                    </div>
                    <h2
                      className={`font-heading text-2xl sm:text-3xl font-bold text-[var(--text)] leading-tight ${
                        picking ? 'dsa-slot-text' : ''
                      }`}
                    >
                      {displayTopic?.name}
                    </h2>
                    {displayTopic?.description && (
                      <p className={`text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed ${picking ? 'opacity-60' : ''}`}>
                        {displayTopic.description}
                      </p>
                    )}
                    {displayCategory && (
                      <span
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg font-mono"
                        style={{ background: `${displayCategory.color}18`, color: displayCategory.color, boxShadow: `0 0 12px ${displayCategory.color}22` }}
                      >
                        <Cpu size={11} />
                        {displayCategory.name}
                      </span>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex flex-col gap-3 flex-shrink-0 lg:w-52 justify-center">
            <button
              onClick={onPick}
              disabled={picking || stats.pending === 0}
              className="dsa-shuffle-btn flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl text-sm font-bold text-white border-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none"
            >
              <motion.span
                animate={shuffleSpin ? { rotate: 360 } : { rotate: 0 }}
                transition={{ duration: 0.5 }}
                className="inline-flex"
              >
                <Shuffle size={18} />
              </motion.span>
              {picking ? 'Randomizing…' : 'Randomize'}
            </button>
            {current?.topic && !picking && (
              <Button
                onClick={onMarkDone}
                variant="glass"
                className="flex items-center justify-center gap-2 py-3 px-5 text-sm font-semibold border-emerald-500/30 text-emerald-500 hover:shadow-[0_0_16px_rgba(16,185,129,0.2)]"
              >
                <CheckCircle2 size={18} /> Mark Done
              </Button>
            )}
            {setActive && (
              <Button
                onClick={onLeetCode}
                variant="glass"
                className="flex items-center justify-center gap-2 py-3 px-4 text-sm"
              >
                <BookOpen size={16} /> LeetCode
              </Button>
            )}
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[var(--border)]/40">
          <div className="flex justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2.5">
            <span>Sync progress</span>
            <span>{stats.studied}/{stats.total} · {stats.pct}%</span>
          </div>
          <div className="dsa-progress-track">
            <motion.div
              className="dsa-progress-fill"
              initial={{ width: 0 }}
              animate={{ width: `${stats.pct}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function DSATopicsPage({ setActive }) {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [picking, setPicking] = useState(false)
  const [shuffleSpin, setShuffleSpin] = useState(false)
  const [slotPreview, setSlotPreview] = useState(null)
  const [current, setCurrent] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [collapsedCats, setCollapsedCats] = useState(new Set())
  const [showAdd, setShowAdd] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const [importReplace, setImportReplace] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importHelp, setImportHelp] = useState('')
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

  useEffect(() => {
    api.getDSAImportHelp().then(r => setImportHelp(r.format || '')).catch(() => {})
  }, [])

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
    setCurrent(null)

    const pending = allTopicsFlat().filter(t => t.status === 'pending')
    let slotIdx = 0
    const slotInterval = setInterval(() => {
      if (pending.length > 0) {
        setSlotPreview(pending[slotIdx % pending.length])
        slotIdx++
      }
    }, 70)

    const minSpin = new Promise(r => setTimeout(r, 550))

    try {
      const [res] = await Promise.all([api.getRandomDSATopic(), minSpin])
      clearInterval(slotInterval)
      setSlotPreview(null)
      if (!res.topic) {
        toast.info(res.message || 'No topics left to study')
        setCurrent(null)
      } else {
        setCurrent(res)
      }
    } catch {
      clearInterval(slotInterval)
      setSlotPreview(null)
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

  const handleImport = async (e) => {
    e.preventDefault()
    if (!importText.trim()) return
    setImporting(true)
    try {
      const res = await api.importDSATopics(importText, importReplace)
      setImportText('')
      setShowImport(false)
      setImportReplace(false)
      await load()
      toast.success(`Imported ${res.created} topic${res.created !== 1 ? 's' : ''}${res.skipped ? ` (${res.skipped} duplicates skipped)` : ''}`)
    } catch (err) {
      toast.error(err?.detail || 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  const handleClearAll = async () => {
    if (!window.confirm('Delete ALL topics and progress? You can re-import your list after.')) return
    try {
      await api.clearDSATopics()
      setCurrent(null)
      await load()
      toast.success('All topics cleared')
    } catch {
      toast.error('Failed to clear topics')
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
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 text-[var(--text-muted)]">
          <div className="relative">
            <div className="dsa-oracle-orb flex items-center justify-center">
              <Sparkles size={22} className="text-[var(--accent)] animate-pulse" />
            </div>
            <div className="dsa-oracle-orb-ring" />
          </div>
          <span className="text-sm font-mono uppercase tracking-widest">Initializing neural index…</span>
        </div>
      </PageTransition>
    )
  }

  return (
    <PageTransition>
      <div className="dsa-page max-w-6xl mx-auto pb-32 space-y-8">
        {/* Header */}
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.25em] font-mono text-[var(--accent)]">
                Interview Hub
              </span>
              <span className="w-1 h-1 rounded-full bg-[var(--accent)] opacity-50" />
              <span className="text-[10px] font-mono text-[var(--text-muted)]">DSA Module</span>
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight flex items-center gap-3">
              <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[var(--accent)] via-[#5b4cdb] to-[#34d399] flex items-center justify-center shadow-lg shadow-[var(--accent)]/30">
                <Code2 size={22} color="white" />
                <div className="absolute inset-0 rounded-2xl border border-white/20" />
              </div>
              <span className="dsa-title-gradient">DSA Topic Selector</span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-2.5 max-w-lg leading-relaxed">
              Import your syllabus, let the neural picker surface random topics, track mastery, and cycle through revision.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {stats.total > 0 && (
              <>
                <Badge className="font-mono text-[10px]" style={{ background: 'rgba(99,102,241,0.15)', color: '#6366f1', border: '1px solid rgba(99,102,241,0.2)' }}>
                  {stats.total} nodes
                </Badge>
                <Badge className="font-mono text-[10px]" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.2)' }}>
                  {stats.pct}% synced
                </Badge>
              </>
            )}
            <Button
              onClick={() => setShowImport(true)}
              variant="primary"
              className="flex items-center gap-2 py-2 px-4 text-sm"
            >
              <FileText size={16} /> Import List
            </Button>
            <Button
              onClick={() => setShowAdd(true)}
              variant="glass"
              className="flex items-center gap-2 py-2 px-4 text-sm"
            >
              <Plus size={16} /> Add One
            </Button>
            {stats.total > 0 && (
              <Button onClick={handleClearAll} variant="danger" className="flex items-center gap-2 py-2 px-3 text-sm">
                <Trash2 size={14} /> Clear
              </Button>
            )}
          </div>
        </div>

        {/* Empty state */}
        {stats.total === 0 && (
          <Card
            hoverable={false}
            className="relative overflow-hidden p-8 sm:p-12 border border-dashed border-[var(--accent)]/30 text-center"
            style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.06), transparent)' }}
          >
            <div className="absolute inset-0 dsa-grid-bg opacity-40 pointer-events-none" />
            <div className="relative">
              <div className="relative w-16 h-16 mx-auto mb-5">
                <div className="dsa-oracle-orb flex items-center justify-center w-full h-full">
                  <FileText size={28} className="text-[var(--accent)] opacity-80" />
                </div>
                <div className="dsa-oracle-orb-ring" />
              </div>
              <h2 className="font-heading text-xl font-bold text-[var(--text)] mb-2">Initialize your topic graph</h2>
              <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto mb-6 leading-relaxed">
                One topic per line. Use <code className="text-[var(--accent)] font-mono text-xs">## Category</code> for sections,
                or <code className="text-[var(--accent)] font-mono text-xs">Graphs: BFS</code> per line. Your list is saved — nothing is hardcoded.
              </p>
              <Button onClick={() => setShowImport(true)} variant="primary" className="gap-2">
                <FileText size={16} /> Import Topic List
              </Button>
            </div>
          </Card>
        )}

        {/* Stats row */}
        {stats.total > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatOrb label="To Study" val={stats.pending} icon={Target} color="#6366f1" />
            <StatOrb label="Revise" val={stats.revise} icon={RotateCcw} color="#f59e0b" />
            <StatOrb label="Mastered" val={stats.mastered} icon={Trophy} color="#10b981" />
            <StatOrb label="Total" val={stats.total} icon={Layers} color="var(--accent)" />
          </div>
        )}

        {/* Random picker */}
        {stats.total > 0 && (
          <RandomTopicOracle
            current={current}
            slotPreview={slotPreview}
            picking={picking}
            shuffleSpin={shuffleSpin}
            stats={stats}
            onPick={pickRandom}
            onMarkDone={() => handleAction(current.topic.key, 'complete')}
            onLeetCode={() => setActive('leetcode')}
            setActive={setActive}
          />
        )}

        {/* Revise section */}
        {stats.total > 0 && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-lg font-bold text-[var(--text)] flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-amber-500/10 border border-amber-500/20">
                  <RotateCcw size={16} className="text-amber-500" />
                </div>
                Revise Queue
                {reviseTopics.length > 0 && (
                  <Badge className="font-mono text-[10px]" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>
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
        )}

        {/* Topic index */}
        {stats.total > 0 && (
          <TopicIndexSection
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            stats={stats}
            categories={filteredCategories()}
            collapsedCats={collapsedCats}
            onToggleCat={(catId) => setCollapsedCats(prev => {
              const next = new Set(prev)
              if (next.has(catId)) next.delete(catId)
              else next.add(catId)
              return next
            })}
            onExpandAll={() => setCollapsedCats(new Set())}
            onCollapseAll={() => setCollapsedCats(new Set(data.categories.map(c => c.id)))}
            getStatus={getStatus}
            onAction={handleAction}
            onDelete={handleDelete}
          />
        )}
      </div>

      {showImport && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
          <div className="glass-l2 w-full max-w-2xl p-6 relative rounded-3xl max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowImport(false)}
              className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] border-none bg-transparent cursor-pointer"
            >
              <X size={20} />
            </button>
            <h3 className="font-heading text-xl font-bold text-[var(--text)] mb-1 flex items-center gap-2">
              <FileText size={20} className="text-[var(--accent)]" /> Import DSA Topic List
            </h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Paste plain text — one topic per line. Categories group automatically.
            </p>
            <form onSubmit={handleImport} className="space-y-4">
              <textarea
                value={importText}
                onChange={e => setImportText(e.target.value)}
                placeholder={`## Arrays\nTwo Pointers\nSliding Window\n\n## Graphs\nGraphs: BFS\nGraphs: DFS\nTopological Sort`}
                rows={14}
                autoFocus
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-2)] text-[var(--text)] text-sm font-mono p-4 resize-y focus:outline-none focus:border-[var(--accent)]/50"
              />
              {importHelp && (
                <pre className="text-[10px] text-[var(--text-muted)] whitespace-pre-wrap bg-[var(--bg-2)] rounded-xl p-3 border border-[var(--border)]/50">
                  {importHelp}
                </pre>
              )}
              <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={importReplace}
                  onChange={e => setImportReplace(e.target.checked)}
                  className="rounded accent-[var(--accent)]"
                />
                Replace existing list (clears all topics and progress)
              </label>
              <div className="flex gap-3 pt-1">
                <Button type="button" onClick={() => setShowImport(false)} variant="secondary" className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" className="flex-1" disabled={importing || !importText.trim()}>
                  {importing ? 'Importing…' : 'Import Topics'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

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