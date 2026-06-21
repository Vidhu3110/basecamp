import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '../utils/api'
import {
  Plus, X, ChevronLeft, ChevronRight, BookOpen, Sparkles,
  Brain, RotateCcw, Check, Layers, TrendingUp,
  Search, Home, Tag, Play, BarChart2,
  FlipHorizontal, Trash2, Edit3, CheckCircle2, Keyboard,
} from 'lucide-react'
import { PageTransition, Button, Badge, EmptyState } from '../components/shared'

/* ─── Card Text renderer with inline code support ─── */
function CardText({ text }) {
  if (!text) return null
  const parts = text.split(/(`[^`]+`)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('`') && p.endsWith('`') && p.length > 2
          ? <code key={i} style={{ background: 'var(--accent-light)', color: 'var(--accent-2)', padding: '2px 6px', borderRadius: 4, fontFamily: 'monospace', fontSize: '0.85em' }}>{p.slice(1, -1)}</code>
          : <span key={i}>{p}</span>
      )}
    </>
  )
}

/* ─── Deck color palette ─── */
const DECK_COLORS = [
  { bg: 'linear-gradient(135deg, #7C6CFF 0%, #a78bfa 100%)', text: '#fff', accent: '#7C6CFF' },
  { bg: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)', text: '#fff', accent: '#10b981' },
  { bg: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)', text: '#fff', accent: '#f59e0b' },
  { bg: 'linear-gradient(135deg, #ec4899 0%, #f472b6 100%)', text: '#fff', accent: '#ec4899' },
  { bg: 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)', text: '#fff', accent: '#3b82f6' },
  { bg: 'linear-gradient(135deg, #ef4444 0%, #f87171 100%)', text: '#fff', accent: '#ef4444' },
]

/* ─── Group cards by first tag (deck) ─── */
function groupByDeck(cards) {
  const decks = {}
  cards.forEach(c => {
    const tag = c.tags ? c.tags.split(',')[0].trim() : 'General'
    if (!decks[tag]) decks[tag] = []
    decks[tag].push(c)
  })
  return decks
}

function isMastered(c) { return c.ease >= 3 }

function ProgressBar({ pct, color, className = '' }) {
  return (
    <div className={`h-2 rounded-full bg-[var(--bg-2)] overflow-hidden border border-[var(--border)] ${className}`}>
      <div
        className="h-full rounded-full transition-all duration-700 ease-out"
        style={{ width: `${Math.min(pct, 100)}%`, background: color || 'linear-gradient(90deg, var(--accent), #10b981)' }}
      />
    </div>
  )
}

const RATING_OPTS = [
  { label: 'Hard', ease: 1, color: '#ef4444', key: '1' },
  { label: 'Okay', ease: 2, color: '#f59e0b', key: '2' },
  { label: 'Easy', ease: 4, color: '#10b981', key: '3' },
]

const cardSlide = {
  initial: { opacity: 0, x: 40, scale: 0.96 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: -40, scale: 0.96 },
  transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] },
}

export default function FlashcardsPage() {
  const [cards, setCards]             = useState([])
  const [view, setView]               = useState('home')   // home | browse | study | create
  const [activeDeck, setActiveDeck]   = useState(null)
  const [idx, setIdx]                 = useState(0)
  const [flipped, setFlipped]         = useState(false)
  const [form, setForm]               = useState({ front: '', back: '', tags: '' })
  const [filter, setFilter]           = useState('all')
  const [search, setSearch]           = useState('')
  const [summary, setSummary]         = useState('')
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [sessionResults, setSessionResults] = useState([]) // {id, ease}
  const [showCreate, setShowCreate]   = useState(false)
  const [editCard, setEditCard]       = useState(null)
  const [activeNav, setActiveNav]     = useState('home')
  const [studyFilter, setStudyFilter] = useState('all') // all | learning
  const [cardKey, setCardKey]         = useState(0)
  const [rating, setRating]           = useState(false)
  const cardRef = useRef(null)

  useEffect(() => { load() }, [])

  const load = async () => {
    const res = await api.get('/flashcards')
    if (res.ok) setCards(await res.json())
  }

  const decks = useMemo(() => groupByDeck(cards), [cards])
  const deckNames = useMemo(() => Object.keys(decks), [decks])

  const mastered = useMemo(() => cards.filter(isMastered).length, [cards])
  const learning = cards.length - mastered
  const progress = cards.length > 0 ? Math.round((mastered / cards.length) * 100) : 0

  const getDeckCards = useCallback((opts = {}) => {
    const { forStudy = false } = opts
    let base = activeDeck ? (decks[activeDeck] || []) : cards
    const f = forStudy ? studyFilter : filter
    if (f === 'mastered') base = base.filter(isMastered)
    if (f === 'learning') base = base.filter(c => !isMastered(c))
    if (!forStudy && search) {
      const q = search.toLowerCase()
      base = base.filter(c =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        (c.tags || '').toLowerCase().includes(q)
      )
    }
    return base
  }, [activeDeck, cards, decks, filter, search, studyFilter])

  const browseCards = useMemo(() => getDeckCards(), [getDeckCards])
  const studyCards = useMemo(() => getDeckCards({ forStudy: true }), [getDeckCards])
  const card = studyCards[idx] || null

  const goToCard = useCallback((nextIdx) => {
    setFlipped(false)
    setCardKey(k => k + 1)
    setIdx(nextIdx)
  }, [])

  const navigate = useCallback((dir) => {
    if (studyCards.length <= 1) return
    const next = dir === 'right'
      ? (idx + 1) % studyCards.length
      : (idx - 1 + studyCards.length) % studyCards.length
    goToCard(next)
  }, [studyCards.length, idx, goToCard])

  const rate = useCallback(async (ease) => {
    if (!card || rating) return
    setRating(true)
    await api.put(`/flashcards/${card.id}`, { ease })
    setSessionResults(r => [...r, { id: card.id, ease }])
    await load()
    if (idx < studyCards.length - 1) {
      goToCard(idx + 1)
    } else {
      setView('complete')
    }
    setRating(false)
  }, [card, rating, idx, studyCards.length, goToCard])

  const saveCard = async (e) => {
    e.preventDefault()
    if (editCard) {
      await api.put(`/flashcards/${editCard.id}`, { front: form.front, back: form.back, tags: form.tags })
    } else {
      await api.post('/flashcards', { front: form.front, back: form.back, tags: form.tags })
    }
    setForm({ front: '', back: '', tags: '' })
    setShowCreate(false)
    setEditCard(null)
    load()
  }

  const del = async (id) => {
    if (!confirm('Delete this flashcard?')) return
    await api.delete(`/flashcards/${id}`)
    load()
  }

  const openCreate = () => {
    setEditCard(null)
    setForm({ front: '', back: '', tags: activeDeck || '' })
    setShowCreate(true)
  }

  const openEdit = (c) => {
    setEditCard(c)
    setForm({ front: c.front, back: c.back, tags: c.tags || '' })
    setShowCreate(true)
  }

  const startStudy = (deckName, { learningOnly = false } = {}) => {
    setActiveDeck(deckName ?? null)
    setStudyFilter(learningOnly ? 'learning' : 'all')
    setIdx(0)
    setFlipped(false)
    setCardKey(k => k + 1)
    setSessionResults([])
    setView('study')
  }

  const exitStudy = useCallback(() => {
    setView(activeDeck ? 'browse' : 'home')
    setActiveNav(activeDeck ? 'browse' : 'home')
  }, [activeDeck])

  useEffect(() => {
    if (view !== 'study') return
    const onKey = (e) => {
      if (showCreate || showSummary) return
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped(f => !f)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        navigate('left')
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (flipped) return
        navigate('right')
      } else if (e.key === 'Escape') {
        exitStudy()
      } else if (flipped && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault()
        const opt = RATING_OPTS.find(r => r.key === e.key)
        if (opt) rate(opt.ease)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, flipped, showCreate, showSummary, navigate, rate, exitStudy])

  const generateSummary = async () => {
    const toSummarise = studyCards.length > 0 ? studyCards : cards
    if (toSummarise.length === 0) return
    setSummaryLoading(true)
    setShowSummary(true)
    setSummary('')
    try {
      const res = await api.post('/flashcards/summarize', { cards: toSummarise })
      if (res.ok) {
        const data = await res.json()
        setSummary(data.summary)
      } else {
        setSummary('Failed to generate summary. Please check your AI API key.')
      }
    } catch {
      setSummary('Error connecting to AI service.')
    }
    setSummaryLoading(false)
  }

  // Nav items
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'browse', label: 'Browse', icon: Layers },
    { id: 'stats', label: 'Stats', icon: BarChart2 },
  ]

  const navBtn = (item, isActive) => {
    const Icon = item.icon
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => { setActiveNav(item.id); setView(item.id) }}
        className={`flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl border-none cursor-pointer text-[0.85rem] transition-all ${
          isActive
            ? 'bg-accent-light text-accent font-bold'
            : 'bg-transparent text-foreground-muted font-medium hover:bg-[var(--glass)] hover:text-foreground'
        }`}
      >
        <Icon size={16} />
        {item.label}
        {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-accent" />}
      </button>
    )
  }

  return (
    <PageTransition>
      <div className="flex flex-col lg:flex-row -mx-5 md:-mx-8 min-h-[calc(100vh-var(--topbar-h)-4rem)] bg-background font-sans">

        {/* ── MOBILE TOP NAV ── */}
        <div className="lg:hidden flex items-center gap-2 px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)] overflow-x-auto shrink-0">
          {navItems.map(item => {
            const Icon = item.icon
            const isActive = activeNav === item.id && view !== 'study' && view !== 'complete'
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setActiveNav(item.id); setView(item.id) }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                  isActive ? 'bg-accent text-white' : 'bg-[var(--surface)] text-foreground-muted border border-[var(--border)]'
                }`}
              >
                <Icon size={13} />
                {item.label}
              </button>
            )
          })}
          <button type="button" onClick={openCreate} className="ml-auto flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-accent text-white shrink-0">
            <Plus size={13} /> New
          </button>
        </div>

        {/* ── LEFT SIDEBAR (desktop) ── */}
        <aside className="hidden lg:flex w-[220px] shrink-0 flex-col py-7 gap-1 bg-[var(--bg-2)] border-r border-[var(--border)]">
          {/* Brand */}
          <div style={{ padding: '0 20px 20px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px var(--accent-glow)'
              }}>
                <Brain size={18} color="#fff" />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text)', lineHeight: 1 }}>Flash</div>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--accent)', lineHeight: 1 }}>Cards</div>
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav className="px-3 pt-3 flex-1">
            {navItems.map(item => navBtn(item, activeNav === item.id))}

            {/* Decks section */}
            {deckNames.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '0 12px', marginBottom: 8 }}>
                  Decks
                </div>
                {deckNames.map((name, i) => {
                  const color = DECK_COLORS[i % DECK_COLORS.length]
                  const isActive = activeDeck === name && (view === 'browse' || view === 'study')
                  return (
                    <button key={name} onClick={() => { setActiveDeck(name); setActiveNav('browse'); setView('browse'); setIdx(0) }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                        padding: '9px 12px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        background: isActive ? color.accent + '15' : 'transparent',
                        color: isActive ? color.accent : 'var(--text-secondary)',
                        fontWeight: isActive ? 700 : 500, fontSize: '0.82rem',
                        transition: 'all 0.15s', marginBottom: 2,
                      }}
                      onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = 'var(--glass)'; e.currentTarget.style.color = 'var(--text)' } }}
                      onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)' } }}
                    >
                      <div style={{ width: 8, height: 8, borderRadius: 3, background: color.accent, flexShrink: 0 }} />
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>{name}</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>{decks[name].length}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </nav>

          {/* Add Card button */}
          <div style={{ padding: '12px 12px 0' }}>
            <button onClick={openCreate}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%',
                padding: '10px 12px', borderRadius: 10, border: 'none', cursor: 'pointer',
                background: 'var(--accent)', color: '#fff',
                fontWeight: 700, fontSize: '0.82rem',
                transition: 'all 0.15s', boxShadow: '0 4px 12px var(--accent-glow)',
              }}
              onMouseEnter={e => { e.currentTarget.style.opacity = '0.9'; e.currentTarget.style.transform = 'translateY(-1px)' }}
              onMouseLeave={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'translateY(0)' }}
            >
              <Plus size={15} /> New Card
            </button>
          </div>
        </aside>

        {/* ── MAIN CONTENT ── */}
        <main style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>

          {/* ── HOME VIEW ── */}
          {view === 'home' && (
            <div className="p-6 md:p-8 max-w-[1000px] w-full">
              {/* Greeting */}
              <div className="mb-7">
                <h1 className="text-[1.8rem] font-extrabold text-foreground m-0 tracking-tight font-heading">
                  Your Flashcards
                </h1>
                <p className="text-foreground-muted text-sm mt-1.5">
                  Keep learning, one card at a time.
                </p>
              </div>

              {/* Quick review CTA */}
              {learning > 0 && (
                <div className="mb-7 p-4 rounded-2xl border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 6%, var(--card)), var(--card))' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-accent-light flex items-center justify-center">
                      <Play size={18} className="text-accent" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-foreground">{learning} card{learning !== 1 ? 's' : ''} to review</div>
                      <div className="text-xs text-foreground-muted">Focus on what you haven&apos;t mastered yet</div>
                    </div>
                  </div>
                  <Button onClick={() => startStudy(null, { learningOnly: true })} className="shrink-0 gap-1.5">
                    <Play size={14} fill="currentColor" /> Review learning
                  </Button>
                </div>
              )}

              {/* Stats Row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
                {[
                  { label: 'Total Cards', value: cards.length, icon: Layers, color: '#7C6CFF', bg: 'rgba(124,108,255,0.08)' },
                  { label: 'Mastered', value: mastered, icon: CheckCircle2, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
                  { label: 'Learning', value: learning, icon: TrendingUp, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)' },
                ].map((s, i) => {
                  const Icon = s.icon
                  return (
                    <div key={i} style={{
                      background: 'var(--surface)', border: '1px solid var(--border)',
                      borderRadius: 16, padding: '20px 24px',
                      display: 'flex', alignItems: 'center', gap: 16,
                      transition: 'all 0.2s',
                    }}
                      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--glass-shadow)' }}
                      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
                    >
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon size={20} color={s.color} />
                      </div>
                      <div>
                        <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text)', lineHeight: 1 }}>{s.value}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4, fontWeight: 600 }}>{s.label}</div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Progress bar */}
              {cards.length > 0 && (
                <div className="mb-8">
                  <div className="flex justify-between mb-2">
                    <span className="text-xs font-bold text-foreground-muted">Overall Progress</span>
                    <span className="text-xs font-extrabold text-accent">{progress}%</span>
                  </div>
                  <ProgressBar pct={progress} />
                </div>
              )}

              {/* Deck Cards */}
              {deckNames.length > 0 ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>Your Decks</h2>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>{deckNames.length} deck{deckNames.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
                    {deckNames.map((name, i) => {
                      const color = DECK_COLORS[i % DECK_COLORS.length]
                      const deckCards = decks[name]
                      const deckMastered = deckCards.filter(c => c.ease >= 3).length
                      const deckPct = Math.round((deckMastered / deckCards.length) * 100)
                      return (
                        <div key={name} style={{
                          background: 'var(--surface)', border: '1px solid var(--border)',
                          borderRadius: 20, padding: '24px', cursor: 'pointer',
                          transition: 'all 0.2s', position: 'relative', overflow: 'hidden',
                        }}
                          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = `0 12px 40px ${color.accent}20` }}
                          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
                        >
                          {/* Color bar top */}
                          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: color.bg, borderRadius: '20px 20px 0 0' }} />

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                            <div style={{ width: 44, height: 44, borderRadius: 12, background: color.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <Tag size={20} style={{ color: color.accent }} />
                            </div>
                            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', background: 'var(--bg-2)', padding: '4px 10px', borderRadius: 20, border: '1px solid var(--border)' }}>
                              {deckCards.length} cards
                            </span>
                          </div>

                          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>{name}</h3>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 16px' }}>{deckMastered} mastered · {deckCards.length - deckMastered} learning</p>

                          {/* Mini progress */}
                          <div style={{ height: 5, borderRadius: 100, background: 'var(--bg-2)', overflow: 'hidden', marginBottom: 16 }}>
                            <div style={{ height: '100%', borderRadius: 100, background: color.accent, width: `${deckPct}%`, transition: 'width 0.6s ease' }} />
                          </div>

                          <div style={{ display: 'flex', gap: 8 }}>
                            <button onClick={() => { setActiveDeck(name); setActiveNav('browse'); setView('browse'); setIdx(0) }}
                              style={{
                                flex: 1, padding: '9px 0', borderRadius: 10, border: `1px solid ${color.accent}40`,
                                background: color.accent + '10', color: color.accent,
                                fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s',
                              }}
                              onMouseEnter={e => { e.currentTarget.style.background = color.accent + '20' }}
                              onMouseLeave={e => { e.currentTarget.style.background = color.accent + '10' }}
                            >
                              Browse
                            </button>
                            <button onClick={() => startStudy(name)}
                              style={{
                                flex: 1, padding: '9px 0', borderRadius: 10, border: 'none',
                                background: color.accent, color: '#fff',
                                fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                              }}
                              onMouseEnter={e => { e.currentTarget.style.opacity = '0.9' }}
                              onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}
                            >
                              <Play size={13} fill="#fff" /> Study
                            </button>
                            {deckCards.length - deckMastered > 0 && (
                              <button
                                onClick={() => startStudy(name, { learningOnly: true })}
                                title="Study learning cards only"
                                style={{
                                  padding: '9px 10px', borderRadius: 10, border: `1px solid ${color.accent}40`,
                                  background: 'transparent', color: color.accent,
                                  fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer',
                                }}
                              >
                                <RotateCcw size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}

                    {/* Add new deck card */}
                    <div onClick={openCreate} style={{
                      background: 'var(--bg-2)', border: '2px dashed var(--border)',
                      borderRadius: 20, padding: '24px', cursor: 'pointer',
                      transition: 'all 0.2s', display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 180,
                    }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--accent-light)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-2)' }}
                    >
                      <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Plus size={20} color="var(--accent)" />
                      </div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)' }}>New Flashcard</span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Empty state */
                <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                  <div style={{ width: 80, height: 80, borderRadius: 24, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                    <Brain size={36} color="var(--accent)" />
                  </div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 8px' }}>No flashcards yet</h3>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: '0 0 24px' }}>Create your first deck to start learning smarter.</p>
                  <button onClick={openCreate} style={{
                    padding: '12px 28px', borderRadius: 12, border: 'none', background: 'var(--accent)',
                    color: '#fff', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer',
                    boxShadow: '0 4px 12px var(--accent-glow)', transition: 'all 0.15s',
                  }}>
                    + Create First Card
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── BROWSE VIEW ── */}
          {view === 'browse' && (
            <div style={{ padding: '32px 36px', maxWidth: 1000, width: '100%' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button onClick={() => { setActiveDeck(null); setView('home'); setActiveNav('home') }}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                    <ChevronLeft size={14} /> Back
                  </button>
                  <div>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>
                      {activeDeck || 'All Cards'}
                    </h2>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '2px 0 0', fontWeight: 500 }}>
                      {browseCards.length} card{browseCards.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={generateSummary}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-light)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'var(--surface)'}
                  >
                    <Sparkles size={14} /> AI Summary
                  </button>
                  {activeDeck && (
                    <button onClick={() => startStudy(activeDeck)}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 10, border: 'none', background: 'var(--accent)', color: '#fff', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 12px var(--accent-glow)' }}>
                      <Play size={13} fill="#fff" /> Study
                    </button>
                  )}
                </div>
              </div>

              {/* Search + Filter */}
              <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input value={search} onChange={e => { setSearch(e.target.value); setIdx(0) }}
                    placeholder="Search cards…"
                    style={{
                      width: '100%', padding: '10px 12px 10px 36px', borderRadius: 10,
                      border: '1px solid var(--border)', background: 'var(--surface)',
                      color: 'var(--text)', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box',
                    }} />
                </div>
                <div style={{ display: 'flex', gap: 4, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 4 }}>
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'learning', label: 'Learning' },
                    { key: 'mastered', label: 'Mastered' },
                  ].map(f => (
                    <button key={f.key} onClick={() => { setFilter(f.key); setIdx(0) }}
                      style={{
                        padding: '6px 14px', borderRadius: 7, border: 'none', cursor: 'pointer',
                        background: filter === f.key ? 'var(--accent)' : 'transparent',
                        color: filter === f.key ? '#fff' : 'var(--text-secondary)',
                        fontWeight: 700, fontSize: '0.78rem', transition: 'all 0.15s',
                      }}>
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Card Grid */}
              {browseCards.length === 0 ? (
                <EmptyState icon={BookOpen} title="No cards match your search" />
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                  {browseCards.map((c, i) => {
                    const masteredCard = isMastered(c)
                    const tag = c.tags ? c.tags.split(',')[0].trim() : 'General'
                    const deckIdx = deckNames.indexOf(tag)
                    const color = DECK_COLORS[Math.max(0, deckIdx) % DECK_COLORS.length]
                    return (
                      <div key={c.id} role="button" tabIndex={0}
                        onClick={() => { setStudyFilter(filter); setIdx(i); setFlipped(false); setCardKey(k => k + 1); setView('study') }}
                        onKeyDown={e => { if (e.key === 'Enter') { setStudyFilter(filter); setIdx(i); setFlipped(false); setCardKey(k => k + 1); setView('study') } }}
                        style={{
                        background: 'var(--surface)', border: '1px solid var(--border)',
                        borderRadius: 16, padding: '20px', display: 'flex', flexDirection: 'column', gap: 12,
                        transition: 'all 0.2s', cursor: 'pointer', position: 'relative', overflow: 'hidden',
                      }}
                        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--glass-shadow)' }}
                        onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
                      >
                        {/* Top row */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Badge color={masteredCard ? '#10b981' : 'var(--accent)'}>
                            {masteredCard ? 'Mastered' : 'Learning'}
                          </Badge>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button type="button" onClick={e => { e.stopPropagation(); openEdit(c) }}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4, borderRadius: 6, transition: 'color 0.15s' }}
                              onMouseEnter={e => e.currentTarget.style.color = 'var(--accent)'}
                              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                            >
                              <Edit3 size={13} />
                            </button>
                            <button type="button" onClick={e => { e.stopPropagation(); del(c.id) }}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4, borderRadius: 6, transition: 'color 0.15s' }}
                              onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Front */}
                        <div>
                          <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Question</div>
                          <p style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text)', margin: 0, lineHeight: 1.5 }}>
                            <CardText text={c.front} />
                          </p>
                        </div>

                        {/* Divider */}
                        <div style={{ height: 1, background: 'var(--border)', opacity: 0.5 }} />

                        {/* Back */}
                        <div>
                          <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Answer</div>
                          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            <CardText text={c.back} />
                          </p>
                        </div>

                        {/* Tags */}
                        {c.tags && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                            {c.tags.split(',').map(t => (
                              <span key={t} style={{
                                fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px',
                                borderRadius: 20, background: color.accent + '12', color: color.accent,
                                border: `1px solid ${color.accent}25`,
                              }}>
                                {t.trim()}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── STATS VIEW ── */}
          {view === 'stats' && (
            <div style={{ padding: '32px 36px', maxWidth: 700 }}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text)', marginBottom: 24 }}>Learning Stats</h2>

              {/* Deck breakdown */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {deckNames.map((name, i) => {
                  const color = DECK_COLORS[i % DECK_COLORS.length]
                  const dc = decks[name]
                  const dm = dc.filter(c => c.ease >= 3).length
                  const pct = Math.round((dm / dc.length) * 100)
                  return (
                    <div key={name} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '18px 20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 10, height: 10, borderRadius: 3, background: color.accent }} />
                          <span style={{ fontWeight: 700, color: 'var(--text)', fontSize: '0.9rem' }}>{name}</span>
                        </div>
                        <span style={{ fontWeight: 700, color: color.accent, fontSize: '0.85rem' }}>{pct}%</span>
                      </div>
                      <div style={{ height: 7, borderRadius: 100, background: 'var(--bg-2)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', borderRadius: 100, background: color.accent, width: `${pct}%`, transition: 'width 0.6s ease' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                        <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{dm} mastered</span>
                        <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{dc.length} total</span>
                      </div>
                    </div>
                  )
                })}
                {deckNames.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
                    <BarChart2 size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
                    <p>No stats yet — start studying!</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── STUDY VIEW ── */}
          {view === 'study' && (
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 md:py-10">
              {/* Header */}
              <div className="w-full max-w-[560px] flex items-center justify-between mb-5 gap-2">
                <Button variant="secondary" onClick={exitStudy} className="gap-1.5 text-xs !py-2 !px-3">
                  <ChevronLeft size={14} /> Back
                </Button>
                <div className="text-center min-w-0">
                  <div className="text-xs font-bold text-foreground-muted font-mono">
                    {studyCards.length === 0 ? 'No cards' : `${idx + 1} / ${studyCards.length}`}
                  </div>
                  <div className="text-[0.7rem] text-accent font-semibold truncate">
                    {activeDeck || (studyFilter === 'learning' ? 'Learning queue' : 'All cards')}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => navigate('left')} className="icon-btn" aria-label="Previous card">
                    <ChevronLeft size={16} />
                  </button>
                  <button type="button" onClick={() => navigate('right')} className="icon-btn" aria-label="Next card">
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* Study filter toggle */}
              <div className="w-full max-w-[560px] flex gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] mb-5">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'learning', label: 'Learning' },
                  { key: 'mastered', label: 'Mastered' },
                ].map(f => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => { setStudyFilter(f.key); setIdx(0); setFlipped(false); setCardKey(k => k + 1) }}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      studyFilter === f.key ? 'bg-accent text-white' : 'text-foreground-muted hover:text-foreground'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Progress bar */}
              <div className="w-full max-w-[560px] mb-8">
                <ProgressBar
                  pct={studyCards.length ? ((idx + 1) / studyCards.length) * 100 : 0}
                  className="!h-1.5"
                />
              </div>

              {/* Flip Card with stack */}
              {card ? (
                <div className="w-full max-w-[560px] flex flex-col items-center">
                  <div className="relative w-full h-[min(360px,55vh)] mb-7" style={{ perspective: '1400px' }}>
                    {/* Stack shadows */}
                    {studyCards.length > 1 && (
                      <>
                        <div className="absolute inset-x-3 top-3 bottom-0 rounded-3xl border border-[var(--border)] bg-[var(--surface)] opacity-40 scale-[0.96] -z-10" />
                        {studyCards.length > 2 && (
                          <div className="absolute inset-x-6 top-6 bottom-0 rounded-3xl border border-[var(--border)] bg-[var(--surface)] opacity-25 scale-[0.92] -z-20" />
                        )}
                      </>
                    )}

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`${card.id}-${cardKey}`}
                        className="absolute inset-0 cursor-pointer"
                        {...cardSlide}
                      >
                        <div
                          ref={cardRef}
                          role="button"
                          tabIndex={0}
                          onClick={() => setFlipped(f => !f)}
                          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlipped(f => !f) } }}
                          className="fc-flip-inner w-full h-full"
                          style={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
                        >
                          {/* Front */}
                          <div className="fc-flip-face fc-flip-front">
                            <Badge color="var(--accent)">Question</Badge>
                            <div className="text-[1.05rem] font-bold text-foreground leading-relaxed max-h-[55%] overflow-auto px-2">
                              <CardText text={card.front} />
                            </div>
                            {card.tags && (
                              <div className="flex gap-1.5 flex-wrap justify-center">
                                {card.tags.split(',').map(t => {
                                  const dn = deckNames.indexOf(t.trim())
                                  const c2 = DECK_COLORS[Math.max(0, dn) % DECK_COLORS.length]
                                  return (
                                    <span key={t} className="text-[0.68rem] font-bold px-2.5 py-1 rounded-full" style={{ background: c2.accent + '15', color: c2.accent }}>
                                      {t.trim()}
                                    </span>
                                  )
                                })}
                              </div>
                            )}
                            <p className="text-xs text-foreground-muted mt-1">Space to flip</p>
                          </div>

                          {/* Back */}
                          <div className="fc-flip-face fc-flip-back">
                            <Badge color="#10b981">Answer</Badge>
                            <div className="text-base font-semibold text-foreground leading-relaxed max-h-[65%] overflow-auto px-2 whitespace-pre-wrap">
                              <CardText text={card.back} />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Rating / reveal */}
                  {flipped ? (
                    <div className="flex gap-3 w-full max-w-[400px]">
                      {RATING_OPTS.map(r => (
                        <button
                          key={r.label}
                          type="button"
                          disabled={rating}
                          onClick={() => rate(r.ease)}
                          className="flex-1 py-3 rounded-xl border text-sm font-extrabold transition-all hover:-translate-y-0.5 disabled:opacity-50"
                          style={{
                            color: r.color,
                            background: `color-mix(in srgb, ${r.color} 8%, transparent)`,
                            borderColor: `color-mix(in srgb, ${r.color} 25%, transparent)`,
                          }}
                        >
                          <span className="opacity-60 text-[0.65rem] mr-1">{r.key}</span>
                          {r.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex gap-2.5 flex-wrap justify-center">
                      <Button onClick={() => setFlipped(true)} className="gap-2">
                        <FlipHorizontal size={16} /> Reveal
                      </Button>
                      <Button variant="secondary" onClick={() => navigate('right')}>Skip</Button>
                    </div>
                  )}

                  {/* Keyboard hints */}
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.68rem] text-foreground-muted">
                    <span className="flex items-center gap-1"><Keyboard size={11} /> <kbd className="fc-kbd">Space</kbd> flip</span>
                    <span><kbd className="fc-kbd">←</kbd><kbd className="fc-kbd ml-0.5">→</kbd> navigate</span>
                    {flipped && <span><kbd className="fc-kbd">1</kbd><kbd className="fc-kbd ml-0.5">2</kbd><kbd className="fc-kbd ml-0.5">3</kbd> rate</span>}
                    <span><kbd className="fc-kbd">Esc</kbd> exit</span>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={BookOpen}
                  title="No cards to study"
                  description={studyFilter === 'learning' ? 'All cards in this deck are mastered!' : 'Add some cards or change your filter.'}
                  actionLabel="Back to home"
                  onAction={exitStudy}
                />
              )}
            </div>
          )}

          {/* ── SESSION COMPLETE VIEW ── */}
          {view === 'complete' && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', gap: 20 }}>
              <div style={{ width: 80, height: 80, borderRadius: 24, background: 'linear-gradient(135deg, #10b981, #34d399)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 32px rgba(16,185,129,0.3)' }}>
                <Check size={36} color="#fff" strokeWidth={3} />
              </div>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)', margin: 0, textAlign: 'center' }}>
                Well done! 🎉
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
                You've completed all the cards in <strong>{activeDeck || 'this deck'}</strong>.
              </p>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
                {[
                  { label: 'Easy', count: sessionResults.filter(r => r.ease >= 3).length, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
                  { label: 'Okay', count: sessionResults.filter(r => r.ease === 2).length, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
                  { label: 'Hard', count: sessionResults.filter(r => r.ease === 1).length, color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
                ].map(r => (
                  <div key={r.label} style={{ padding: '14px 24px', borderRadius: 14, background: r.bg, textAlign: 'center' }}>
                    <div style={{ fontSize: '1.8rem', fontWeight: 800, color: r.color }}>{r.count}</div>
                    <div style={{ fontSize: '0.73rem', color: r.color, fontWeight: 600, opacity: 0.8 }}>{r.label}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => { setIdx(0); setFlipped(false); setSessionResults([]); setView('study') }}
                  style={{ padding: '12px 24px', borderRadius: 12, border: 'none', background: 'var(--accent)', color: '#fff', fontSize: '0.88rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 12px var(--accent-glow)' }}>
                  Study Again
                </button>
                <button onClick={() => { setView('home'); setActiveNav('home'); setActiveDeck(null) }}
                  style={{ padding: '12px 24px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-secondary)', fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }}>
                  Back to Home
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── CREATE / EDIT MODAL ── */}
      {showCreate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1100 }}>
          <div style={{
            width: '100%', maxWidth: 520, background: 'var(--surface)',
            border: '1px solid var(--border)', borderRadius: 24, padding: '32px',
            boxShadow: 'var(--glass-shadow-lg)', position: 'relative',
          }}>
            <button onClick={() => { setShowCreate(false); setEditCard(null) }}
              style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 6, borderRadius: 8, transition: 'color 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
            >
              <X size={20} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {editCard ? <Edit3 size={18} color="var(--accent)" /> : <Plus size={18} color="var(--accent)" />}
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>{editCard ? 'Edit Flashcard' : 'Create Flash Card'}</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>Fill in the front and back of your card</p>
              </div>
            </div>

            <form onSubmit={saveCard} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {[
                { key: 'front', label: 'Front — Question / Term', placeholder: 'e.g. What is the time complexity of QuickSort?', rows: 3 },
                { key: 'back', label: 'Back — Answer / Definition', placeholder: 'e.g. O(n log n) average, O(n²) worst case…', rows: 3 },
                { key: 'tags', label: 'Tags / Deck', placeholder: 'e.g. Sorting, DP, OS, DBMS', rows: 1 },
              ].map(field => (
                <div key={field.key}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: 6 }}>
                    {field.label}
                  </label>
                  {field.rows > 1 ? (
                    <textarea value={form[field.key]} onChange={e => setForm({ ...form, [field.key]: e.target.value })}
                      placeholder={field.placeholder} rows={field.rows} required={field.key !== 'tags'}
                      style={{
                        width: '100%', padding: '12px', borderRadius: 12,
                        border: '1px solid var(--border)', background: 'var(--bg-2)',
                        color: 'var(--text)', fontSize: '0.88rem', resize: 'vertical',
                        outline: 'none', fontFamily: 'inherit', lineHeight: 1.5, boxSizing: 'border-box',
                      }}
                      onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                      onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
                    />
                  ) : (
                    <input value={form[field.key]} onChange={e => setForm({ ...form, [field.key]: e.target.value })}
                      placeholder={field.placeholder}
                      style={{
                        width: '100%', padding: '12px', borderRadius: 12,
                        border: '1px solid var(--border)', background: 'var(--bg-2)',
                        color: 'var(--text)', fontSize: '0.88rem',
                        outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
                      }}
                      onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                      onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
                    />
                  )}
                </div>
              ))}

              <button type="submit" style={{
                width: '100%', padding: '13px', borderRadius: 12, border: 'none',
                background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
                color: '#fff', fontSize: '0.9rem', fontWeight: 800, cursor: 'pointer',
                boxShadow: '0 4px 16px var(--accent-glow)', transition: 'all 0.15s', marginTop: 4,
              }}
                onMouseEnter={e => { e.currentTarget.style.opacity = '0.92'; e.currentTarget.style.transform = 'translateY(-1px)' }}
                onMouseLeave={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'translateY(0)' }}
              >
                {editCard ? '✏️ Save Changes' : '✨ Create Flashcard'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── AI SUMMARY MODAL ── */}
      {showSummary && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1100 }}>
          <div style={{
            width: '100%', maxWidth: 600, maxHeight: '80vh', background: 'var(--surface)',
            border: '1px solid var(--border)', borderRadius: 24, padding: '32px',
            boxShadow: 'var(--glass-shadow-lg)', position: 'relative',
            display: 'flex', flexDirection: 'column',
          }}>
            <button onClick={() => setShowSummary(false)}
              style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 6 }}>
              <X size={20} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={16} color="var(--accent)" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text)', margin: 0 }}>AI Key Points</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>Based on {browseCards.length || cards.length} cards</p>
              </div>
            </div>
            <div style={{ flex: 1, overflow: 'auto', fontSize: '0.87rem', color: 'var(--text)', lineHeight: 1.7 }}>
              {summaryLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '60px 0' }}>
                  <div style={{ width: 36, height: 36, border: '3px solid var(--border)', borderTop: '3px solid var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Analysing flashcard concepts…</p>
                </div>
              ) : (
                <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{summary}</pre>
              )}
            </div>
            {!summaryLoading && (
              <div style={{ paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
                <button onClick={generateSummary} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-2)', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                  <RotateCcw size={13} /> Regenerate
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .fc-flip-inner {
          position: relative;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          transition: transform 0.55s cubic-bezier(.4,0,.2,1);
        }
        .fc-flip-face {
          position: absolute;
          inset: 0;
          border-radius: 24px;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--glass-shadow-lg);
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 2rem;
          gap: 1rem;
          text-align: center;
        }
        .fc-flip-back {
          transform: rotateY(180deg);
          border-color: color-mix(in srgb, #10b981 25%, var(--border));
          box-shadow: 0 20px 60px color-mix(in srgb, #10b981 8%, transparent);
        }
        .fc-kbd {
          display: inline-block;
          padding: 2px 6px;
          border-radius: 5px;
          font-size: 0.62rem;
          font-weight: 700;
          font-family: ui-monospace, monospace;
          background: var(--bg-2);
          border: 1px solid var(--border);
          color: var(--text-secondary);
        }
      `}</style>
    </PageTransition>
  )
}
