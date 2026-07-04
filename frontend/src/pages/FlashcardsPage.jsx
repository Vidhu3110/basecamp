import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import {
  Plus, Trash2, RotateCcw, Layers, ChevronLeft, ChevronRight, X,
  Brain, Zap, CheckCircle2, BookOpen,
} from 'lucide-react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { PageTransition } from '../components/shared'

function shuffleList(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function StudyCard({ card, flipped, onFlip }) {
  const isConcept = (card.tags || '').includes('concept')
  return (
    <div className="fc-stage w-full max-w-2xl mx-auto">
      <button
        type="button"
        onClick={onFlip}
        className="fc-scene w-full focus:outline-none"
        aria-label={flipped ? 'Show question' : 'Show answer'}
      >
        <div className={`fc-inner ${flipped ? 'is-flipped' : ''}`}>
          {/* Front */}
          <div className="fc-face fc-front">
            <div className="fc-face-glow fc-glow-front" />
            <div className="relative z-10 flex flex-col items-center justify-center h-full px-8 py-10 text-center">
              <span className="fc-label fc-label-front">
                {isConcept ? 'Concept' : 'Question'}
              </span>
              <p className="fc-text-front font-mono">{card.front}</p>
              <span className="fc-hint mt-8">Tap to reveal</span>
            </div>
          </div>
          {/* Back */}
          <div className="fc-face fc-back">
            <div className="fc-face-glow fc-glow-back" />
            <div className="relative z-10 flex flex-col items-center justify-center h-full px-8 py-10 text-center">
              <span className="fc-label fc-label-back">Answer</span>
              <p className="fc-text-back whitespace-pre-wrap">{card.back}</p>
            </div>
          </div>
        </div>
      </button>
    </div>
  )
}

function ProgressRing({ current, total }) {
  const pct = total > 0 ? (current / total) * 100 : 0
  const r = 18
  const c = 2 * Math.PI * r
  const offset = c - (pct / 100) * c
  return (
    <svg width={44} height={44} className="shrink-0 -rotate-90">
      <circle cx={22} cy={22} r={r} fill="none" stroke="var(--border)" strokeWidth={3} />
      <circle
        cx={22} cy={22} r={r} fill="none"
        stroke="url(#fc-grad)" strokeWidth={3}
        strokeDasharray={c} strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.5s cubic-bezier(0.16,1,0.3,1)' }}
      />
      <defs>
        <linearGradient id="fc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export default function FlashcardsPage() {
  const toast = useToast()
  const [cards, setCards] = useState([])
  const [deck, setDeck] = useState([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [deckFilter, setDeckFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ front: '', back: '', tags: '' })
  const initialLoad = useRef(true)

  const filterCards = useCallback((list, filter) => {
    if (filter === 'all') return list
    if (filter === 'concepts') return list.filter(c => (c.tags || '').includes('concept'))
    if (filter === 'learning') return list.filter(c => (c.ease || 1) < 3)
    if (filter === 'mastered') return list.filter(c => (c.ease || 1) >= 3)
    return list
  }, [])

  const load = useCallback(() => {
    api.getFlashcards().then(data => {
      setCards(data)
      if (initialLoad.current) {
        initialLoad.current = false
        setDeck(shuffleList(filterCards(data, deckFilter)))
        setIndex(0)
      }
    }).catch(() => toast.error('Failed to load flashcards'))
  }, [deckFilter, filterCards, toast])

  useEffect(() => { load() }, [load])

  const applyDeckFilter = (f) => {
    setDeckFilter(f)
    setDeck(shuffleList(filterCards(cards, f)))
    setIndex(0)
    setFlipped(false)
  }

  const current = deck[index]
  const stats = useMemo(() => ({
    total: cards.length,
    concepts: cards.filter(c => (c.tags || '').includes('concept')).length,
    learning: cards.filter(c => (c.ease || 1) < 3).length,
    mastered: cards.filter(c => (c.ease || 1) >= 3).length,
  }), [cards])

  const goTo = (i) => {
    if (i < 0 || i >= deck.length) return
    setIndex(i)
    setFlipped(false)
  }

  const shuffle = () => {
    setDeck(shuffleList(deck))
    setIndex(0)
    setFlipped(false)
  }

  const rate = async (ease) => {
    if (!current) return
    try {
      await api.rateFlashcard(current.id, { ease })
      setCards(prev => prev.map(c => c.id === current.id ? { ...c, ease } : c))
      setDeck(prev => prev.map(c => c.id === current.id ? { ...c, ease } : c))
      setFlipped(false)
      if (index < deck.length - 1) setIndex(i => i + 1)
      else toast.success('Deck complete!')
    } catch {
      toast.error('Failed to save')
    }
  }

  useEffect(() => {
    const onKey = (e) => {
      if (showForm) return
      if (e.key === 'ArrowLeft') goTo(index - 1)
      if (e.key === 'ArrowRight') goTo(index + 1)
      if (e.key === ' ' && !['TEXTAREA', 'INPUT'].includes(e.target.tagName)) {
        e.preventDefault()
        setFlipped(f => !f)
      }
      if (flipped && e.key === '1') rate(1)
      if (flipped && e.key === '2') rate(2)
      if (flipped && e.key === '3') rate(4)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, deck.length, showForm, flipped])

  const handleAdd = async () => {
    if (!form.front.trim() || !form.back.trim()) {
      toast.warning('Front and back are required')
      return
    }
    try {
      await api.addFlashcard(form)
      setForm({ front: '', back: '', tags: '' })
      setShowForm(false)
      const fresh = await api.getFlashcards()
      setCards(fresh)
      setDeck(prev => [...prev, fresh[fresh.length - 1]])
      toast.success('Card added')
    } catch {
      toast.error('Failed to add card')
    }
  }

  const DECK_FILTERS = [
    { id: 'all', label: 'All', count: stats.total },
    { id: 'concepts', label: 'Concepts', count: stats.concepts },
    { id: 'learning', label: 'Learning', count: stats.learning },
    { id: 'mastered', label: 'Mastered', count: stats.mastered },
  ]

  return (
    <PageTransition pageKey="flashcards">
      <div className="fc-page flex flex-col h-[calc(100vh-80px)]">
        {/* Header */}
        <header className="fc-header shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-4">
            <div className="fc-header-icon">
              <Brain size={22} />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-tight">Flashcards</h1>
              <p className="text-xs text-foreground-muted mt-0.5">
                {stats.mastered} mastered · {stats.learning} learning
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={shuffle} className="fc-ghost-btn">
              <RotateCcw size={14} /> Shuffle
            </button>
            <button type="button" onClick={() => setShowForm(true)} className="fc-primary-btn">
              <Plus size={15} /> New card
            </button>
          </div>
        </header>

        {/* Deck filter pills */}
        <div className="fc-filter-row shrink-0 flex gap-2 overflow-x-auto pb-1 scrollbar-hide mb-4">
          {DECK_FILTERS.map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => applyDeckFilter(f.id)}
              className={`fc-filter-pill ${deckFilter === f.id ? 'active' : ''}`}
            >
              {f.label}
              <span className="fc-filter-count">{f.count}</span>
            </button>
          ))}
        </div>

        {/* Study area */}
        <div className="flex-1 flex flex-col min-h-0">
          {deck.length === 0 ? (
            <div className="fc-empty flex-1 flex flex-col items-center justify-center text-center rounded-3xl border border-dashed border-[var(--border)]">
              <div className="fc-empty-icon mb-5">
                <BookOpen size={28} />
              </div>
              <p className="text-xl font-semibold text-foreground mb-2">Nothing to study</p>
              <p className="text-sm text-foreground-muted max-w-sm mb-6">
                Add cards here or log new concepts from the Patterns page — they sync automatically.
              </p>
              <button type="button" onClick={() => setShowForm(true)} className="fc-primary-btn">
                <Plus size={15} /> Create a card
              </button>
            </div>
          ) : (
            <>
              {/* Progress bar */}
              <div className="fc-progress-bar shrink-0 mb-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <ProgressRing current={index + 1} total={deck.length} />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Card {index + 1} of {deck.length}</p>
                      <p className="text-[10px] text-foreground-muted uppercase tracking-wider">
                        {(current?.ease || 1) >= 3 ? 'Mastered' : 'Learning'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" disabled={index === 0} onClick={() => goTo(index - 1)} className="fc-nav-btn">
                      <ChevronLeft size={18} />
                    </button>
                    <button type="button" disabled={index >= deck.length - 1} onClick={() => goTo(index + 1)} className="fc-nav-btn">
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
                <div className="fc-progress-track">
                  <div className="fc-progress-fill" style={{ width: `${((index + 1) / deck.length) * 100}%` }} />
                </div>
              </div>

              {/* Card */}
              <div className="flex-1 flex flex-col items-center justify-center min-h-0 py-4">
                {current && (
                  <StudyCard card={current} flipped={flipped} onFlip={() => setFlipped(f => !f)} />
                )}
              </div>

              {/* Rating */}
              <div className={`fc-rating-bar shrink-0 transition-all duration-300 ${flipped ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-foreground-muted text-center mb-3">How well did you know it?</p>
                <div className="flex items-center justify-center gap-3">
                  <button type="button" onClick={() => rate(1)} className="fc-rate fc-rate-again">
                    <span className="fc-rate-key">1</span>
                    Again
                  </button>
                  <button type="button" onClick={() => rate(2)} className="fc-rate fc-rate-good">
                    <span className="fc-rate-key">2</span>
                    Good
                  </button>
                  <button type="button" onClick={() => rate(4)} className="fc-rate fc-rate-easy">
                    <Zap size={14} />
                    <span className="fc-rate-key">3</span>
                    Easy
                  </button>
                </div>
              </div>

              {!flipped && (
                <p className="text-center text-[11px] text-foreground-muted/70 shrink-0 py-3">
                  Space to flip · ← → navigate · 1 2 3 to rate
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/55 backdrop-blur-md" onClick={() => setShowForm(false)}>
          <div className="w-full max-w-md rounded-3xl border border-[var(--glass-border)] bg-[var(--surface)] p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-heading font-bold text-lg">New flashcard</h3>
              <button type="button" onClick={() => setShowForm(false)} className="fc-nav-btn"><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <input
                className="fc-input w-full font-mono"
                placeholder="Front — function name or question"
                value={form.front}
                onChange={e => setForm(f => ({ ...f, front: e.target.value }))}
              />
              <textarea
                className="fc-input w-full min-h-[100px] resize-none"
                placeholder="Back — description or answer"
                value={form.back}
                onChange={e => setForm(f => ({ ...f, back: e.target.value }))}
              />
            </div>
            <button type="button" onClick={handleAdd} className="fc-primary-btn w-full mt-5 justify-center py-3">
              <CheckCircle2 size={16} /> Create card
            </button>
          </div>
        </div>
      )}
    </PageTransition>
  )
}