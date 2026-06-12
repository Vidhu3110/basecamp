import { useState, useEffect, useRef } from 'react'
import { api } from '../utils/api'
import {
  Plus, X, ChevronLeft, ChevronRight, BookOpen, Sparkles,
  Brain, Tag, RotateCcw, Check, Layers, Grid3X3, Zap, TrendingUp
} from 'lucide-react'
import { Card, Button, Input, Badge, EmptyState, PageTransition } from '../components/shared'

/* ─── tiny markdown-like renderer for AI summary ─── */
function AISummaryText({ text }) {
  if (!text) return null
  return (
    <div className="text-sm leading-relaxed text-[var(--text)] space-y-3">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('## ')) return <h3 key={i} className="font-heading font-bold text-base text-[var(--accent-2)] mt-4 mb-2">{line.slice(3)}</h3>
        if (line.startsWith('# '))  return <h2 key={i} className="font-heading font-extrabold text-lg text-[var(--accent)] mt-6 mb-3">{line.slice(2)}</h2>
        if (line.startsWith('**') && line.endsWith('**')) return <p key={i} className="font-bold text-[var(--text)] mt-2">{line.slice(2, -2)}</p>
        if (line.startsWith('- ') || line.startsWith('• ')) return (
          <div key={i} className="flex gap-2 items-start my-1 pl-1">
            <span className="text-[var(--accent)] mt-1 shrink-0">▸</span>
            <span><InlineCode text={line.slice(2)} /></span>
          </div>
        )
        if (line.trim() === '') return <div key={i} className="h-2" />
        return <p key={i} className="my-1"><InlineCode text={line} /></p>
      })}
    </div>
  )
}

/* ─── renders text with `inline code` and ```code blocks``` support ─── */
function CardText({ text }) {
  if (!text) return null
  const blockParts = text.split(/(```[\s\S]*?```)/g)
  return (
    <>
      {blockParts.map((part, i) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3).replace(/^\w+\n/, '') // strip optional lang hint
          return (
            <pre key={i} className="bg-[var(--bg-2)] border border-[var(--border)] rounded-xl p-3.5 overflow-x-auto text-left text-xs font-mono text-[var(--text-secondary)] my-3 leading-relaxed">
              {inner.trim()}
            </pre>
          )
        }
        return <InlineCode key={i} text={part} />
      })}
    </>
  )
}

/* ─── renders inline `code` spans ─── */
function InlineCode({ text }) {
  if (!text) return null
  const parts = text.split(/(`[^`]+`)/g)
  if (parts.length === 1) return <>{text}</>
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('`') && p.endsWith('`') && p.length > 2
          ? <code key={i} className="bg-[var(--accent-light)] text-[var(--accent-2)] px-1.5 py-0.5 rounded font-mono text-xs">{p.slice(1, -1)}</code>
          : <span key={i}>{p}</span>
      )}
    </>
  )
}

export default function FlashcardsPage() {
  const [cards, setCards]         = useState([])
  const [idx, setIdx]             = useState(0)
  const [flipped, setFlipped]     = useState(false)
  const [showAdd, setShowAdd]     = useState(false)
  const [form, setForm]           = useState({ front: '', back: '', tags: '' })
  const [filter, setFilter]       = useState('all')
  const [view, setView]           = useState('browse') // browse | study
  const [summary, setSummary]     = useState('')
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [search, setSearch]       = useState('')
  const [animDir, setAnimDir]     = useState(null)
  const cardRef                   = useRef(null)

  useEffect(() => { load() }, [])

  const load = async () => {
    const res = await api.get('/flashcards')
    if (res.ok) setCards(await res.json())
  }

  const filtered = cards.filter(c => {
    const matchFilter = filter === 'all' ? true : filter === 'mastered' ? c.ease >= 3 : c.ease < 3
    const matchSearch = search === '' || c.front.toLowerCase().includes(search.toLowerCase()) || c.back.toLowerCase().includes(search.toLowerCase()) || (c.tags || '').toLowerCase().includes(search.toLowerCase())
    return matchFilter && matchSearch
  })

  const card = filtered[idx] || null

  const navigate = (dir) => {
    if (filtered.length <= 1) return
    setAnimDir(dir)
    setFlipped(false)
    setTimeout(() => {
      setIdx(i => dir === 'right'
        ? (i + 1) % filtered.length
        : (i - 1 + filtered.length) % filtered.length)
      setAnimDir(null)
    }, 180)
  }

  const rate = async (ease) => {
    if (!card) return
    await api.put(`/flashcards/${card.id}`, { ease })
    load()
    navigate('right')
  }

  const add = async (e) => {
    e.preventDefault()
    await api.post('/flashcards', { front: form.front, back: form.back, tags: form.tags })
    setForm({ front: '', back: '', tags: '' })
    setShowAdd(false)
    load()
  }

  const del = async (id) => {
    if (!confirm('Delete this flashcard?')) return
    await api.delete(`/flashcards/${id}`)
    load()
  }

  const generateSummary = async () => {
    const toSummarise = filtered.length > 0 ? filtered : cards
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

  const mastered = cards.filter(c => c.ease >= 3).length
  const learning = cards.length - mastered
  const progress = cards.length > 0 ? Math.round((mastered / cards.length) * 100) : 0

  return (
    <PageTransition>
      <div className="max-w-6xl mx-auto pb-24">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <Layers size={26} className="text-[var(--accent)]" /> Flashcards
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">
              {cards.length} cards · {mastered} mastered · {learning} learning
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button onClick={generateSummary} variant="ghost" className="flex items-center gap-1.5 py-2 text-xs">
              <Sparkles size={14} className="text-[var(--accent)]" /> AI Summary
            </Button>
            <Button onClick={() => setView(v => v === 'browse' ? 'study' : 'browse')} variant="glass" className="flex items-center gap-1.5 py-2 text-xs border border-[var(--border)]">
              {view === 'study' ? <><Grid3X3 size={14} /> Browse</> : <><Zap size={14} /> Study Mode</>}
            </Button>
            <Button onClick={() => setShowAdd(true)} variant="primary" className="flex items-center gap-1.5 py-2 text-xs">
              <Plus size={15} /> Add Card
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        {cards.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {[
              { label: 'Total Cards', value: cards.length, icon: <Layers size={18} />, color: 'var(--accent)' },
              { label: 'Mastered', value: mastered, icon: <Check size={18} />, color: '#10b981' },
              { label: 'Progress', value: `${progress}%`, icon: <TrendingUp size={18} />, color: '#f59e0b' },
            ].map((s, index) => (
              <Card key={index} hoverable={false} className="flex items-center gap-4 p-4 border border-[var(--border)] bg-[var(--surface)]">
                <span className="p-3 rounded-xl bg-[var(--glass)]" style={{ color: s.color }}>{s.icon}</span>
                <div>
                  <p className="text-2xl font-black font-heading text-[var(--text)]">{s.value}</p>
                  <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">{s.label}</p>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Progress bar */}
        {cards.length > 0 && (
          <div className="mb-6">
            <div className="h-2 rounded-full bg-[var(--bg-2)] overflow-hidden border border-[var(--border)]/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[#10b981] transition-all duration-500 ease-out" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {/* Add Modal */}
        {showAdd && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
            <div className="glass-l2 w-full max-w-lg p-6 relative">
              <button onClick={() => setShowAdd(false)} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-2 mb-4">
                <Brain size={20} className="text-[var(--accent)]" />
                <h3 className="font-heading text-lg font-bold text-[var(--text)]">New Flashcard</h3>
              </div>
              <form onSubmit={add} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                    Front — Question / Term
                  </label>
                  <Input as="textarea" value={form.front} onChange={e => setForm({ ...form, front: e.target.value })} placeholder="e.g. What is the time complexity of QuickSort?" required className="w-full h-24" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                    Back — Answer / Definition
                  </label>
                  <Input as="textarea" value={form.back} onChange={e => setForm({ ...form, back: e.target.value })} placeholder="e.g. O(n log n) average, O(n²) worst case..." required className="w-full h-24" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                    Tags
                  </label>
                  <Input value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} placeholder="e.g. Sorting, DP, OS, DBMS" className="w-full" />
                </div>
                <Button type="submit" variant="primary" className="w-full py-2.5">
                  ✨ Add Flashcard
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* AI Summary Modal */}
        {showSummary && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-[1100]">
            <div className="glass-l2 w-full max-w-2xl p-6 relative max-h-[85vh] flex flex-col">
              <button onClick={() => setShowSummary(false)} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
                <X size={20} />
              </button>
              <div className="flex items-center gap-2 mb-4 border-b border-[var(--border)]/30 pb-3">
                <Sparkles size={20} className="text-[var(--accent)]" />
                <div>
                  <h3 className="font-heading text-lg font-bold text-[var(--text)]">AI Key Points Summary</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Based on {filtered.length > 0 ? filtered.length : cards.length} cards
                  </p>
                </div>
              </div>
              <div className="overflow-y-auto flex-1 pr-2 scrollbar-thin">
                {summaryLoading ? (
                  <div className="text-center py-12 text-[var(--text-secondary)] flex flex-col items-center justify-center gap-3">
                    <RefreshCw size={24} className="animate-spin text-[var(--accent)]" />
                    <p className="text-sm">Analysing flashcard concepts…</p>
                  </div>
                ) : (
                  <AISummaryText text={summary} />
                )}
              </div>
              {!summaryLoading && (
                <div className="mt-4 pt-3 border-t border-[var(--border)]/30 flex justify-end">
                  <Button onClick={generateSummary} variant="ghost" className="flex items-center gap-1.5 text-xs py-2">
                    <RotateCcw size={13} /> Regenerate
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Empty state */}
        {cards.length === 0 && (
          <EmptyState 
            icon={BookOpen}
            iconColor="var(--accent)"
            title="No flashcards yet"
            description="Add cards for DS/Algo patterns, OS concepts, DBMS, system design and more."
            actionLabel="Create First Card"
            onAction={() => setShowAdd(true)}
          />
        )}

        {/* Content */}
        {cards.length > 0 && (
          <>
            {/* Filter + Search */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6 items-stretch sm:items-center">
              <Input value={search} onChange={e => { setSearch(e.target.value); setIdx(0) }} placeholder="Search cards by question, answer, tags…" className="flex-1 text-sm py-2 px-3 bg-[var(--surface)] border-[var(--border)]" />
              <div className="flex gap-1.5 self-start">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'learning', label: 'Learning' },
                  { key: 'mastered', label: 'Mastered' },
                ].map(f => (
                  <button key={f.key} onClick={() => { setFilter(f.key); setIdx(0); setFlipped(false) }}
                    className={`text-xs px-3.5 py-2 rounded-full font-semibold cursor-pointer border transition-all
                      ${filter === f.key 
                        ? 'bg-[var(--accent)] text-white border-transparent shadow-sm' 
                        : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--glass-hover)] hover:text-[var(--text)]'}`}>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* STUDY MODE */}
            {view === 'study' && (
              <div className="flex flex-col items-center gap-6 max-w-xl mx-auto">
                <p className="text-xs text-[var(--text-muted)] font-semibold font-mono">
                  {filtered.length === 0 ? 'No cards match filters' : `Card ${idx + 1} of ${filtered.length}`}
                </p>

                {card ? (
                  <>
                    {/* Flip card container */}
                    <div className="w-full h-80 relative select-none" style={{ perspective: '1000px' }}>
                      <div ref={cardRef} onClick={() => setFlipped(f => !f)} className="w-full h-full cursor-pointer relative transition-transform duration-500 ease-out" style={{ transformStyle: 'preserve-3d', transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
                        
                        {/* Front Face */}
                        <div className="absolute inset-0 rounded-2xl p-8 border border-[var(--border)] bg-[var(--surface)] flex flex-col items-center justify-center gap-4 text-center shadow-lg backface-hidden" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                          <span className="text-[10px] font-bold tracking-wider uppercase text-[var(--accent)] bg-[var(--accent-light)] px-3 py-1 rounded-full">❓ Question</span>
                          <div className="text-base text-[var(--text)] font-semibold leading-relaxed overflow-y-auto max-h-[70%] pr-1 scrollbar-thin">
                            <CardText text={card.front} />
                          </div>
                          {card.tags && (
                            <div className="flex gap-1.5 flex-wrap justify-center mt-2">
                              {card.tags.split(',').map(t => (
                                <Badge key={t} color="var(--accent)" className="normal-case text-[9px] py-0 px-2.5 font-bold">
                                  {t.trim()}
                                </Badge>
                              ))}
                            </div>
                          )}
                          <p className="text-[10px] text-[var(--text-muted)] mt-2">Click card to reveal answer</p>
                        </div>

                        {/* Back Face */}
                        <div className="absolute inset-0 rounded-2xl p-8 border border-[var(--border)] bg-[var(--surface)] flex flex-col items-center justify-center gap-4 text-center shadow-lg backface-hidden" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                          <span className="text-[10px] font-bold tracking-wider uppercase text-emerald-400 bg-emerald-400/10 px-3 py-1 rounded-full border border-emerald-400/20">✅ Answer</span>
                          <div className="text-base text-[var(--text)] font-medium leading-relaxed overflow-y-auto max-h-[80%] pr-1 scrollbar-thin">
                            <CardText text={card.back} />
                          </div>
                        </div>

                      </div>
                    </div>

                    {/* Study Controls */}
                    <div className="flex items-center gap-2 justify-center flex-wrap mt-4">
                      <Button onClick={() => navigate('left')} variant="ghost" className="p-2 border border-[var(--border)]">
                        <ChevronLeft size={18} />
                      </Button>
                      {flipped ? (
                        <>
                          <Button onClick={() => rate(1)} variant="danger" className="text-xs px-4 py-2 font-bold">Hard</Button>
                          <Button onClick={() => rate(2)} variant="glass" className="text-xs px-4 py-2 font-bold text-amber-500 hover:text-amber-600 border border-amber-500/20">Okay</Button>
                          <Button onClick={() => rate(4)} variant="glass" className="text-xs px-4 py-2 font-bold text-emerald-500 hover:text-emerald-600 border border-emerald-500/20">Easy</Button>
                        </>
                      ) : (
                        <Button onClick={() => navigate('right')} variant="secondary" className="text-xs px-5 py-2">Skip Card</Button>
                      )}
                      <Button onClick={() => navigate('right')} variant="ghost" className="p-2 border border-[var(--border)]">
                        <ChevronRight size={18} />
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-12 text-[var(--text-secondary)] text-sm">No flashcards match active filters</div>
                )}
              </div>
            )}

            {/* BROWSE MODE */}
            {view === 'browse' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filtered.length === 0 ? (
                  <p className="text-[var(--text-secondary)] text-sm col-span-full text-center py-12">No cards matched your query.</p>
                ) : filtered.map(c => (
                  <Card key={c.id} hoverable={true} className="border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4 relative group">
                    <div>
                      <div className="flex justify-between items-center mb-3">
                        <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          c.ease >= 3 
                            ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-400' 
                            : 'bg-[var(--accent-light)] border-[var(--accent)]/20 text-[var(--accent-2)]'
                        }`}>
                          {c.ease >= 3 ? 'Mastered' : 'Learning'}
                        </span>
                        <button onClick={() => del(c.id)} className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-[var(--text-muted)] hover:text-red-400 border-none bg-transparent cursor-pointer">
                          <X size={14} />
                        </button>
                      </div>
                      <h4 className="text-sm font-bold text-[var(--text)] leading-snug mb-2 pr-4">
                        <CardText text={c.front} />
                      </h4>
                      <div className="text-xs text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border)]/30 pt-2.5">
                        <CardText text={c.back} />
                      </div>
                    </div>
                    {c.tags && (
                      <div className="flex gap-1.5 flex-wrap mt-2">
                        {c.tags.split(',').map(t => (
                          <Badge key={t} color="var(--accent)" className="normal-case text-[9px] py-0 px-2.5 font-bold">
                            {t.trim()}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </PageTransition>
  )
}
