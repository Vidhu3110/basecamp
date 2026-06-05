import { useState, useEffect, useRef } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Plus, X, ChevronLeft, ChevronRight, BookOpen, Sparkles,
  Brain, Tag, RotateCcw, Check, Layers, Grid3X3, Zap, TrendingUp,
  Pencil, Trophy, Keyboard, HelpCircle
} from 'lucide-react'

/* ─── tiny markdown-like renderer for AI summary ─── */
function AISummaryText({ text }) {
  if (!text) return null
  return (
    <div style={{ fontSize: '0.88rem', lineHeight: 1.75, color: 'var(--text)' }}>
      {text.split('\n').map((line, i) => {
        if (line.startsWith('## ')) return <h3 key={i} style={{ fontWeight: 700, fontSize: '0.95rem', color: '#a78bfa', marginTop: 14, marginBottom: 4 }}>{line.slice(3)}</h3>
        if (line.startsWith('# '))  return <h2 key={i} style={{ fontWeight: 800, fontSize: '1rem', color: '#c4b5fd', marginTop: 16, marginBottom: 6 }}>{line.slice(2)}</h2>
        if (line.startsWith('**') && line.endsWith('**')) return <p key={i} style={{ fontWeight: 700, color: '#ddd6fe', margin: '8px 0 2px' }}>{line.slice(2, -2)}</p>
        if (line.startsWith('- ') || line.startsWith('• ')) return (
          <div key={i} style={{ display: 'flex', gap: 8, margin: '3px 0', paddingLeft: 4 }}>
            <span style={{ color: '#8b5cf6', marginTop: 2, flexShrink: 0 }}>▸</span>
            <span><InlineCode text={line.slice(2)} /></span>
          </div>
        )
        if (line.trim() === '') return <div key={i} style={{ height: 6 }} />
        return <p key={i} style={{ margin: '3px 0' }}><InlineCode text={line} /></p>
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
            <pre key={i} style={{
              background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(139,92,246,0.25)',
              borderRadius: 10, padding: '12px 14px', overflowX: 'auto', textAlign: 'left',
              fontSize: '0.82rem', lineHeight: 1.6, fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
              color: '#e2e8f0', margin: '10px 0', whiteSpace: 'pre'
            }}>{inner.trim()}</pre>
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
          ? <code key={i} style={{ background: 'rgba(139,92,246,0.2)', color: '#c4b5fd', padding: '1px 6px', borderRadius: 5, fontSize: '0.85em', fontFamily: "'JetBrains Mono', 'Fira Code', monospace" }}>{p.slice(1, -1)}</code>
          : <span key={i}>{p}</span>
      )}
    </>
  )
}

export default function FlashcardsPage() {
  const toast = useToast()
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

  // AI Generation State
  const [showAiModal, setShowAiModal] = useState(false)
  const [aiTopic, setAiTopic]         = useState('')
  const [aiLoading, setAiLoading]     = useState(false)

  // Editing State
  const [editingCard, setEditingCard] = useState(null)
  const [editForm, setEditForm]       = useState({ front: '', back: '', tags: '' })

  // Study Session Queue State
  const [sessionQueue, setSessionQueue] = useState([])
  const [sessionCompleted, setSessionCompleted] = useState(false)
  const [sessionStats, setSessionStats] = useState({ hard: 0, okay: 0, easy: 0 })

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

  // Start study session with filtered deck
  const startStudySession = () => {
    setView('study')
    setSessionQueue([...filtered])
    setIdx(0)
    setFlipped(false)
    setSessionCompleted(false)
    setSessionStats({ hard: 0, okay: 0, easy: 0 })
  }

  // Auto-sync session queue when study view or filters update
  useEffect(() => {
    if (view === 'study') {
      setSessionQueue([...filtered])
      setIdx(0)
      setFlipped(false)
      setSessionCompleted(false)
    }
  }, [filter, view])

  const card = view === 'study' ? (sessionQueue[idx] || null) : (filtered[idx] || null)

  const navigate = (dir) => {
    const activeList = view === 'study' ? sessionQueue : filtered
    if (activeList.length <= 1) return
    setAnimDir(dir)
    setFlipped(false)
    setTimeout(() => {
      setIdx(i => dir === 'right'
        ? (i + 1) % activeList.length
        : (i - 1 + activeList.length) % activeList.length)
      setAnimDir(null)
    }, 180)
  }

  const skipCard = () => {
    if (sessionQueue.length <= 1) return
    setAnimDir('right')
    setFlipped(false)
    setTimeout(() => {
      setIdx(i => (i + 1) % sessionQueue.length)
      setAnimDir(null)
    }, 180)
  }

  const rate = async (ease) => {
    const activeCard = view === 'study' ? sessionQueue[idx] : card
    if (!activeCard) return
    
    // Save in DB
    await api.put(`/flashcards/${activeCard.id}`, { ease })
    
    if (view === 'study') {
      // Record session stat
      setSessionStats(prev => {
        const next = { ...prev }
        if (ease === 1) next.hard += 1
        if (ease === 2) next.okay += 1
        if (ease === 4) next.easy += 1
        return next
      })

      // Animate and pop from study queue
      setAnimDir('right')
      setFlipped(false)
      
      setTimeout(() => {
        const newQueue = sessionQueue.filter((_, i) => i !== idx)
        setSessionQueue(newQueue)
        
        if (newQueue.length === 0) {
          setSessionCompleted(true)
        } else {
          setIdx(i => i >= newQueue.length ? 0 : i)
        }
        setAnimDir(null)
      }, 180)
    } else {
      navigate('right')
    }

    load() // refresh stats
  }

  const add = async (e) => {
    e.preventDefault()
    await api.post('/flashcards', { front: form.front, back: form.back, tags: form.tags })
    setForm({ front: '', back: '', tags: '' })
    setShowAdd(false)
    toast.success('Flashcard added!')
    load()
  }

  const openEditModal = (c) => {
    setEditingCard(c)
    setEditForm({
      front: c.front || '',
      back: c.back || '',
      tags: c.tags || ''
    })
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    if (!editForm.front.trim() || !editForm.back.trim()) return
    try {
      const res = await api.put(`/flashcards/${editingCard.id}`, {
        front: editForm.front,
        back: editForm.back,
        tags: editForm.tags
      })
      if (res.ok) {
        toast.success('Flashcard updated!')
        setEditingCard(null)
        load()
      } else {
        toast.error('Failed to update card')
      }
    } catch {
      toast.error('Failed to update card')
    }
  }

  const del = async (id) => {
    if (!confirm('Are you sure you want to delete this flashcard?')) return
    await api.delete(`/flashcards/${id}`)
    toast.success('Flashcard deleted')
    load()
  }

  // Keyboard Shortcuts in Study Mode
  useEffect(() => {
    if (view !== 'study' || !card || sessionCompleted) return

    const handleKeyDown = (e) => {
      // Ignore when typing in inputs/textareas
      if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') {
        return
      }

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped(f => !f)
      } else if (e.key === '1') {
        rate(1)
      } else if (e.key === '2') {
        rate(2)
      } else if (e.key === '3') {
        rate(4)
      } else if (e.key === 'ArrowLeft') {
        navigate('left')
      } else if (e.key === 'ArrowRight') {
        if (flipped) {
          rate(2)
        } else {
          navigate('right')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [view, card, flipped, sessionCompleted, sessionQueue, idx])

  // AI Flashcard Generator
  const generateCardsWithAi = async (topic) => {
    if (!topic.trim()) return
    setAiLoading(true)
    try {
      const token = localStorage.getItem('dashboard_token')
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
      const prompt = `Topic: ${topic}`
      const systemPrompt = `You are a study assistant. Generate a list of exactly 5 relevant, high-quality flashcards for learning the given topic. Output only a JSON array of objects, where each object has 'front' (the question or prompt) and 'back' (the answer or explanation, supporting markdown and code blocks) and 'tags' (a comma-separated string of relevant tags). Output nothing else but the raw JSON array.`
      
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: [{ role: 'user', content: prompt }],
          system: systemPrompt,
          max_tokens: 2048,
          temperature: 0.7
        })
      })
      if (!res.ok) throw new Error('AI generation failed')
      const data = await res.json()
      
      let raw = (data.content || '').trim()
      const jsonMatch = raw.match(/\[[\s\S]*\]/)
      if (!jsonMatch) throw new Error('Invalid AI response format')
      const parsed = JSON.parse(jsonMatch[0])
      
      if (Array.isArray(parsed)) {
        for (const card of parsed) {
          await api.post('/flashcards', {
            front: card.front,
            back: card.back,
            tags: card.tags || topic
          })
        }
        toast.success(`Generated ${parsed.length} flashcards for "${topic}"!`)
        load()
        setShowAiModal(false)
        setAiTopic('')
      } else {
        throw new Error('Parsed data is not an array')
      }
    } catch (err) {
      console.error(err)
      toast.error('AI failed to generate cards. Please try again.')
    } finally {
      setAiLoading(false)
    }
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
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 4px' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '1.5rem' }}>🎴</span> Flashcards
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: 4 }}>
            {cards.length} cards · {mastered} mastered · {learning} learning
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={() => setShowAiModal(true)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px',
            borderRadius: 10, background: 'rgba(124,58,237,0.12)', color: '#a78bfa',
            border: '1px solid rgba(124,58,237,0.35)', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem',
            transition: 'all 0.15s'
          }}>
            <Sparkles size={14} /> AI Generate
          </button>
          <button onClick={generateSummary} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px',
            borderRadius: 10, background: 'rgba(168,85,247,0.12)', color: '#a855f7',
            border: '1px solid rgba(168,85,247,0.3)', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem',
            transition: 'all 0.15s'
          }}>
            <Brain size={14} /> AI Summary
          </button>
          <button onClick={() => setView(v => v === 'browse' ? 'study' : 'browse')} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '9px 14px',
            borderRadius: 10, background: view === 'study' ? 'rgba(99,102,241,0.2)' : 'rgba(139,92,246,0.08)',
            color: view === 'study' ? '#818cf8' : 'var(--text-muted)',
            border: `1px solid ${view === 'study' ? 'rgba(99,102,241,0.4)' : 'rgba(139,92,246,0.15)'}`,
            cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem',
            transition: 'all 0.15s'
          }}>
            {view === 'study' ? <><Grid3X3 size={14} /> Browse</> : <><Zap size={14} /> Study</>}
          </button>
          <button onClick={() => setShowAdd(true)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px',
            borderRadius: 10, background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
            color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem',
            boxShadow: '0 4px 20px rgba(124,58,237,0.35)', transition: 'all 0.15s'
          }}>
            <Plus size={15} /> Add Card
          </button>
        </div>
      </div>

      {/* ── Stats bar ── */}
      {cards.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
          {[
            { label: 'Total', value: cards.length, icon: <Layers size={16} />, color: '#8b5cf6' },
            { label: 'Mastered', value: mastered, icon: <Check size={16} />, color: '#10b981' },
            { label: 'Progress', value: `${progress}%`, icon: <TrendingUp size={16} />, color: '#f59e0b' },
          ].map(s => (
            <div key={s.label} style={{
              padding: '12px 16px', borderRadius: 12,
              background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.12)',
              display: 'flex', alignItems: 'center', gap: 10
            }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <div>
                <p style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text)' }}>{s.value}</p>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 1 }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Progress bar ── */}
      {cards.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ height: 6, borderRadius: 99, background: 'rgba(139,92,246,0.1)', overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 99, width: `${progress}%`,
              background: 'linear-gradient(90deg, #7c3aed, #10b981)',
              transition: 'width 0.5s ease'
            }} />
          </div>
        </div>
      )}

      {/* ── Add Card Modal ── */}
      {showAdd && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1100, padding: 16
        }} onClick={() => setShowAdd(false)}>
          <div style={{
            background: 'var(--surface)', border: '1px solid rgba(139,92,246,0.3)',
            borderRadius: 20, padding: 28, width: '100%', maxWidth: 500,
            boxShadow: '0 25px 60px rgba(0,0,0,0.4)'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Brain size={20} style={{ color: '#8b5cf6' }} />
                <h3 style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1rem' }}>New Flashcard</h3>
              </div>
              <button onClick={() => setShowAdd(false)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>
                  Front — Question / Term
                </label>
                <textarea value={form.front} onChange={e => setForm({ ...form, front: e.target.value })} placeholder="e.g. What is the time complexity of QuickSort?" required
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid rgba(139,92,246,0.25)', background: 'rgba(139,92,246,0.07)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', resize: 'vertical', minHeight: 80, fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>
                  Back — Answer / Definition (Supports markdown and ```code blocks```)
                </label>
                <textarea value={form.back} onChange={e => setForm({ ...form, back: e.target.value })} placeholder="e.g. O(n log n) average, O(n²) worst case..." required
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid rgba(52,211,153,0.2)', background: 'rgba(52,211,153,0.05)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', resize: 'vertical', minHeight: 80, fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>
                  <Tag size={11} style={{ display: 'inline', marginRight: 4 }} /> Tags
                </label>
                <input value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} placeholder="e.g. Sorting, DP, OS, DBMS"
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(245,158,11,0.2)', background: 'rgba(245,158,11,0.05)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <button type="submit" style={{ padding: '12px', borderRadius: 12, marginTop: 4, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', boxShadow: '0 4px 20px rgba(124,58,237,0.4)' }}>
                ✨ Add Flashcard
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Card Modal ── */}
      {editingCard && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1100, padding: 16
        }} onClick={() => setEditingCard(null)}>
          <div style={{
            background: 'var(--surface)', border: '1px solid rgba(139,92,246,0.3)',
            borderRadius: 20, padding: 28, width: '100%', maxWidth: 500,
            boxShadow: '0 25px 60px rgba(0,0,0,0.4)'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Pencil size={18} style={{ color: '#8b5cf6' }} />
                <h3 style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1rem' }}>Edit Flashcard</h3>
              </div>
              <button onClick={() => setEditingCard(null)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={saveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>
                  Front — Question / Term
                </label>
                <textarea value={editForm.front} onChange={e => setEditForm({ ...editForm, front: e.target.value })} required
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid rgba(139,92,246,0.25)', background: 'rgba(139,92,246,0.07)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', resize: 'vertical', minHeight: 80, fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>
                  Back — Answer / Definition (Supports markdown and ```code blocks```)
                </label>
                <textarea value={editForm.back} onChange={e => setEditForm({ ...editForm, back: e.target.value })} required
                  style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid rgba(52,211,153,0.2)', background: 'rgba(52,211,153,0.05)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', resize: 'vertical', minHeight: 80, fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>
                  <Tag size={11} style={{ display: 'inline', marginRight: 4 }} /> Tags
                </label>
                <input value={editForm.tags} onChange={e => setEditForm({ ...editForm, tags: e.target.value })} placeholder="e.g. Sorting, DP, OS, DBMS"
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(245,158,11,0.2)', background: 'rgba(245,158,11,0.05)', color: 'var(--text)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <button type="submit" style={{ padding: '12px', borderRadius: 12, marginTop: 4, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', boxShadow: '0 4px 20px rgba(124,58,237,0.4)' }}>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── AI Summary Modal ── */}
      {showSummary && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1100, padding: 16
        }} onClick={() => setShowSummary(false)}>
          <div style={{
            background: 'var(--surface)', border: '1px solid rgba(168,85,247,0.35)',
            borderRadius: 20, padding: 28, width: '100%', maxWidth: 620,
            maxHeight: '80vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 25px 60px rgba(0,0,0,0.5)'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} style={{ color: '#a855f7' }} />
                <div>
                  <h3 style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1rem' }}>AI Key Points Summary</h3>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Based on {filtered.length > 0 ? filtered.length : cards.length} {filter !== 'all' ? `"${filter}"` : ''} cards
                  </p>
                </div>
              </div>
              <button onClick={() => setShowSummary(false)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={15} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, paddingRight: 4 }}>
              {summaryLoading ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                  <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid rgba(168,85,247,0.2)', borderTopColor: '#a855f7', animation: 'spin 0.8s linear infinite', margin: '0 auto 14px' }} />
                  <p style={{ fontSize: '0.85rem' }}>Analysing your flashcards…</p>
                  <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
                </div>
              ) : (
                <AISummaryText text={summary} />
              )}
            </div>
            {!summaryLoading && (
              <button onClick={generateSummary} style={{ marginTop: 16, padding: '9px', borderRadius: 10, fontSize: '0.82rem', background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.25)', color: '#a855f7', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <RotateCcw size={13} /> Regenerate
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── AI Generation Modal ── */}
      {showAiModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1100, padding: 16
        }} onClick={() => !aiLoading && setShowAiModal(false)}>
          <div style={{
            background: 'var(--surface)', border: '1px solid var(--glass-border)',
            borderRadius: 20, padding: 28, width: '100%', maxWidth: 450,
            boxShadow: '0 25px 60px rgba(0,0,0,0.4)'
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={20} style={{ color: '#a855f7' }} />
                <h3 style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1rem' }}>AI Generate Flashcards</h3>
              </div>
              {!aiLoading && (
                <button onClick={() => setShowAiModal(false)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  <X size={15} />
                </button>
              )}
            </div>

            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
              Enter a study topic or concept. AI will automatically generate 5 cards with questions, explanations, code blocks, and tags.
            </p>

            <form onSubmit={e => { e.preventDefault(); generateCardsWithAi(aiTopic); }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#a855f7', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 6 }}>Topic or Concept</label>
                <input 
                  value={aiTopic} 
                  onChange={e => setAiTopic(e.target.value)} 
                  placeholder="e.g. SQL Joins, Redux Saga, Dijkstra's Algorithm" 
                  required
                  disabled={aiLoading}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(139,92,246,0.25)', background: 'rgba(139,92,246,0.06)', color: 'var(--text)', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }} 
                />
              </div>

              {aiLoading ? (
                <div style={{ textAlign: 'center', padding: '10px 0' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', border: '3px solid rgba(168,85,247,0.2)', borderTopColor: '#a855f7', animation: 'spin 0.8s linear infinite', margin: '0 auto 10px' }} />
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Generating cards with AI (takes 5-10s)...</p>
                </div>
              ) : (
                <button 
                  type="submit" 
                  disabled={!aiTopic.trim()}
                  style={{ padding: '11px', borderRadius: 12, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem', boxShadow: '0 4px 20px rgba(124,58,237,0.35)', opacity: aiTopic.trim() ? 1 : 0.5 }}
                >
                  Generate 5 Cards
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {cards.length === 0 && (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: 'var(--text-muted)' }}>
          <div style={{ width: 70, height: 70, borderRadius: 20, background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <BookOpen size={30} style={{ color: '#8b5cf6' }} />
          </div>
          <p style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1rem' }}>No flashcards yet</p>
          <p style={{ fontSize: '0.82rem', marginTop: 6, maxWidth: 280, margin: '6px auto 0' }}>Add cards for DS/Algo patterns, OS concepts, DBMS, system design and more.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 20 }}>
            <button onClick={() => setShowAiModal(true)} style={{ padding: '10px 22px', borderRadius: 10, background: 'rgba(124,58,237,0.12)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.35)', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem' }}>
              <Sparkles size={13} style={{ display: 'inline', marginRight: 4 }} /> AI Generate
            </button>
            <button onClick={() => setShowAdd(true)} style={{ padding: '10px 22px', borderRadius: 10, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.85rem' }}>
              Create First Card
            </button>
          </div>
        </div>
      )}

      {/* ── Content ── */}
      {cards.length > 0 && (
        <>
          {/* Filter + Search */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
            <input value={search} onChange={e => { setSearch(e.target.value); setIdx(0) }} placeholder="🔍  Search cards…"
              style={{ flex: 1, minWidth: 160, padding: '8px 14px', borderRadius: 10, border: '1px solid rgba(139,92,246,0.2)', background: 'rgba(139,92,246,0.06)', color: 'var(--text)', fontSize: '0.85rem', outline: 'none' }} />
            <div style={{ display: 'flex', gap: 6 }}>
              {[
                { key: 'all', label: 'All' },
                { key: 'learning', label: '📖 Learning' },
                { key: 'mastered', label: '✅ Mastered' },
              ].map(f => (
                <button key={f.key} onClick={() => { setFilter(f.key); setIdx(0); setFlipped(false) }} style={{ padding: '7px 14px', borderRadius: 20, fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', border: 'none', whiteSpace: 'nowrap', background: filter === f.key ? '#8b5cf6' : 'rgba(139,92,246,0.1)', color: filter === f.key ? '#fff' : 'var(--text-muted)' }}>{f.label}</button>
              ))}
            </div>
          </div>

          {/* ── STUDY MODE ── */}
          {view === 'study' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
              
              {sessionCompleted ? (
                /* Completed Screen */
                <div style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  padding: '36px 28px', textAlign: 'center', background: 'var(--surface)',
                  borderRadius: 24, border: '1px solid var(--glass-border)', maxWidth: 400, width: '100%',
                  boxShadow: '0 20px 48px rgba(0,0,0,0.25)', animation: 'scale-in 0.3s ease-out'
                }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: '50%', background: 'rgba(16,185,129,0.1)',
                    border: '1px solid rgba(16,185,129,0.25)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: '#10b981', marginBottom: 16
                  }}>
                    <Trophy size={26} />
                  </div>
                  <h3 style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1.05rem', marginBottom: 6 }}>Review Complete! 🎉</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: 280, marginBottom: 20, lineHeight: 1.45 }}>
                    You have successfully reviewed all active cards in this session.
                  </p>
                  
                  {/* Session Stats */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, width: '100%', marginBottom: 24 }}>
                    <div style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)', padding: '10px 6px', borderRadius: 12 }}>
                      <span style={{ color: '#ef4444', fontSize: '0.95rem', fontWeight: 800 }}>{sessionStats.hard}</span>
                      <p style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginTop: 2 }}>😓 Hard</p>
                    </div>
                    <div style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.15)', padding: '10px 6px', borderRadius: 12 }}>
                      <span style={{ color: '#f59e0b', fontSize: '0.95rem', fontWeight: 800 }}>{sessionStats.okay}</span>
                      <p style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginTop: 2 }}>🤔 Okay</p>
                    </div>
                    <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.15)', padding: '10px 6px', borderRadius: 12 }}>
                      <span style={{ color: '#10b981', fontSize: '0.95rem', fontWeight: 800 }}>{sessionStats.easy}</span>
                      <p style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginTop: 2 }}>🚀 Easy</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                    <button onClick={startStudySession} style={{ flex: 1, padding: '10px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 600, background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: '#fff', border: 'none', cursor: 'pointer', boxShadow: '0 4px 14px rgba(124,58,237,0.3)' }}>Study Again</button>
                    <button onClick={() => setView('browse')} style={{ flex: 1, padding: '10px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 600, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text)', cursor: 'pointer' }}>Go Browse</button>
                  </div>
                </div>
              ) : (
                /* Card Review View */
                <>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {sessionQueue.length === 0 ? 'No cards match' : `Card ${idx + 1} of ${sessionQueue.length} left`}
                  </p>

                  {card ? (
                    <>
                      {/* Flip card with CSS 3D */}
                      <div style={{ width: '100%', maxWidth: 540, perspective: '1000px' }}>
                        <div ref={cardRef} onClick={() => setFlipped(f => !f)} style={{
                          width: '100%', minHeight: 260, cursor: 'pointer', position: 'relative',
                          transformStyle: 'preserve-3d',
                          transition: 'transform 0.45s cubic-bezier(0.4,0,0.2,1)',
                          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                        }}>
                          {/* Front */}
                          <div style={{
                            position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden',
                            borderRadius: 20, padding: '32px 28px',
                            background: 'linear-gradient(135deg, rgba(124,58,237,0.12), rgba(139,92,246,0.06))',
                            border: '1px solid rgba(139,92,246,0.25)',
                            display: 'flex', flexDirection: 'column', alignItems: 'center',
                            justifyContent: 'center', gap: 14, textAlign: 'center',
                            boxShadow: '0 8px 32px rgba(124,58,237,0.15)'
                          }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: '0.1em', background: 'rgba(139,92,246,0.15)', padding: '4px 12px', borderRadius: 99 }}>❓ Question</span>
                            <div style={{ fontSize: '1.05rem', color: 'var(--text)', lineHeight: 1.65, fontWeight: 500, textAlign: 'center' }}>
                              <CardText text={card.front} />
                            </div>
                            {card.tags && (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                                {card.tags.split(',').map(t => (
                                  <span key={t} style={{ fontSize: '0.68rem', color: '#f59e0b', background: 'rgba(245,158,11,0.12)', padding: '2px 10px', borderRadius: 99, fontWeight: 600 }}>{t.trim()}</span>
                                ))}
                              </div>
                            )}
                            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>Tap or Space to reveal →</p>
                          </div>
                          {/* Back */}
                          <div style={{
                            position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)', borderRadius: 20, padding: '32px 28px',
                            background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(6,182,212,0.06))',
                            border: '1px solid rgba(16,185,129,0.25)',
                            display: 'flex', flexDirection: 'column', alignItems: 'center',
                            justifyContent: 'center', gap: 14, textAlign: 'center',
                            boxShadow: '0 8px 32px rgba(16,185,129,0.1)'
                          }}>
                            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.1em', background: 'rgba(16,185,129,0.12)', padding: '4px 12px', borderRadius: 99 }}>✅ Answer</span>
                            <div style={{ fontSize: '1.05rem', color: 'var(--text)', lineHeight: 1.65, textAlign: 'center' }}>
                              <CardText text={card.back} />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Controls */}
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 }}>
                        <button onClick={() => navigate('left')} style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                          <ChevronLeft size={18} />
                        </button>
                        {flipped ? (
                          <>
                            <button onClick={() => rate(1)} style={{ padding: '10px 18px', borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem', transition: 'all 0.15s' }}>😓 Hard [1]</button>
                            <button onClick={() => rate(2)} style={{ padding: '10px 18px', borderRadius: 10, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', color: '#fbbf24', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem', transition: 'all 0.15s' }}>🤔 Okay [2]</button>
                            <button onClick={() => rate(4)} style={{ padding: '10px 18px', borderRadius: 10, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem', transition: 'all 0.15s' }}>🚀 Easy [3]</button>
                          </>
                        ) : (
                          <button onClick={skipCard} style={{ padding: '10px 22px', borderRadius: 10, background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', color: 'var(--text-muted)', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem' }}>Skip →</button>
                        )}
                        <button onClick={() => navigate('right')} style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                          <ChevronRight size={18} />
                        </button>
                      </div>

                      {/* Keyboard shortcuts helper bar */}
                      <div style={{
                        display: 'flex', alignItems: 'center', justify: 'center', gap: 6,
                        background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)',
                        padding: '6px 14px', borderRadius: 12, marginTop: 10, fontSize: '0.68rem', color: 'var(--text-muted)'
                      }}>
                        <Keyboard size={11} />
                        <span><strong>Space/Enter</strong> to Flip &middot; <strong>1, 2, 3</strong> to Rate &middot; <strong>← / →</strong> to Navigate</span>
                      </div>
                    </>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>No cards match this filter</div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── BROWSE MODE ── */}
          {view === 'browse' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 14 }}>
              {filtered.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', gridColumn: '1/-1', textAlign: 'center', padding: '30px 0' }}>No cards match your search / filter.</p>
              ) : filtered.map(c => (
                <div key={c.id} className="flashcard-browse-card" style={{
                  background: c.ease >= 3 ? 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(6,182,212,0.04))' : 'linear-gradient(135deg, rgba(124,58,237,0.07), rgba(139,92,246,0.04))',
                  border: `1px solid ${c.ease >= 3 ? 'rgba(16,185,129,0.2)' : 'rgba(139,92,246,0.18)'}`,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: c.ease >= 3 ? '#34d399' : '#a78bfa', background: c.ease >= 3 ? 'rgba(16,185,129,0.12)' : 'rgba(139,92,246,0.12)', padding: '3px 9px', borderRadius: 99 }}>
                      {c.ease >= 3 ? '✅ Mastered' : '📖 Learning'}
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => openEditModal(c)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', opacity: 0.45, padding: 4, borderRadius: 6, display: 'flex', alignItems: 'center', transition: 'all 0.1s' }}
                        onMouseEnter={e => e.currentTarget.style.opacity = 1}
                        onMouseLeave={e => e.currentTarget.style.opacity = 0.45}
                        title="Edit Card"
                      ><Pencil size={11} /></button>
                      <button onClick={() => del(c.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', opacity: 0.45, padding: 4, borderRadius: 6, display: 'flex', alignItems: 'center', transition: 'all 0.1s' }}
                        onMouseEnter={e => e.currentTarget.style.opacity = 1}
                        onMouseLeave={e => e.currentTarget.style.opacity = 0.45}
                        title="Delete Card"
                      ><X size={13} /></button>
                    </div>
                  </div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text)', marginBottom: 8, lineHeight: 1.4 }}>
                    <CardText text={c.front} />
                  </p>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', borderTop: '1px solid rgba(139,92,246,0.1)', paddingTop: 8, lineHeight: 1.5 }}>
                    <CardText text={c.back} />
                  </div>
                  {c.tags && (
                     <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 10 }}>
                       {c.tags.split(',').map(t => (
                         <span key={t} style={{ fontSize: '0.65rem', color: '#f59e0b', background: 'rgba(245,158,11,0.1)', padding: '2px 8px', borderRadius: 99, fontWeight: 600 }}>{t.trim()}</span>
                       ))}
                     </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      
      {/* CSS Keyframe definition helper */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes scale-in { from { transform: scale(0.95); opacity: 0 } to { transform: scale(1); opacity: 1 } }
        
        .flashcard-browse-card {
          border-radius: 16px;
          padding: 18px 18px 14px;
          cursor: default;
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
          transition: transform 0.15s, box-shadow 0.15s;
          position: relative;
        }
        .flashcard-browse-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
        }
        .flashcard-browse-card::after {
          content: '';
          position: absolute;
          inset: 0;
          pointer-events: auto;
          z-index: -1;
          transition: transform 0.15s ease;
        }
        .flashcard-browse-card:hover::after {
          transform: translateY(2px);
        }
      `}</style>
    </div>
  )
}
