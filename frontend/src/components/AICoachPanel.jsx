import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from './Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { X, Bot, Loader, RotateCcw, Plus, Trash2, AlertTriangle } from 'lucide-react'

/* ── AI Coach modal: paste C++ solution, get a review tuned to recurring bugs ── */
export function CoachModal({ open, onClose, problems }) {
  const toast = useToast()
  const [problemId, setProblemId] = useState('')
  const [code, setCode] = useState('')
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState(false)

  if (!open) return null

  const runReview = async () => {
    if (!problemId || !code.trim()) { toast.warning('Pick a problem and paste your solution'); return }
    setBusy(true)
    setReview('')
    try {
      const res = await api.reviewLeetcode(Number(problemId), code)
      setReview(res.review)
      if (res.patterns_touched?.length) {
        toast.info(`Patterns refreshed: ${res.patterns_touched.join(', ')}`)
      }
    } catch (e) {
      toast.error(e.message || 'Review failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9000, display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(6px)',
      }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="glass scale-in" style={{
        width: 'min(960px, 94vw)', height: 'min(680px, 88vh)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: '20px',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 18px', borderBottom: '1px solid var(--glass-border)' }}>
          <Bot size={18} style={{ color: 'var(--accent)' }} />
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>AI LeetCode Coach</h3>
            <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              Checks your recurring bugs: missing recursive returns · DP table sizing · off-by-one bounds
            </p>
          </div>
          <button className="icon-btn" onClick={onClose}><X size={15} /></button>
        </div>

        <div style={{ flex: 1, display: 'flex', gap: '14px', padding: '14px 18px', minHeight: 0 }}>
          {/* Left: input */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            <select className="input" value={problemId} onChange={e => setProblemId(e.target.value)}>
              <option value="">Select problem…</option>
              {problems.map(p => (
                <option key={p.id} value={p.id}>{p.title} ({p.difficulty})</option>
              ))}
            </select>
            <textarea
              className="input"
              style={{ flex: 1, resize: 'none', fontFamily: "'JetBrains Mono', monospace", fontSize: '0.78rem', lineHeight: 1.5 }}
              placeholder={'// Paste your C++ solution here\nclass Solution {\npublic:\n    ...\n};'}
              value={code}
              onChange={e => setCode(e.target.value)}
            />
            <button className="btn btn-primary" onClick={runReview} disabled={busy}>
              {busy ? <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Bot size={14} />}
              {busy ? 'Reviewing…' : 'Review Solution'}
            </button>
          </div>

          {/* Right: review output */}
          <div style={{
            flex: 1, minWidth: 0, overflowY: 'auto', borderRadius: '14px',
            border: '1px solid var(--glass-border)', background: 'var(--glass)', padding: '14px 16px',
            fontSize: '0.82rem', lineHeight: 1.6, color: 'var(--text-secondary)',
          }}>
            {review
              ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{review}</ReactMarkdown>
              : <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', textAlign: 'center', gap: '8px' }}>
                  <Bot size={28} style={{ opacity: 0.4 }} />
                  <span style={{ fontSize: '0.78rem' }}>The review will check complexity and your three recurring bug classes — every time.</span>
                </div>
            }
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Revision queue card with spaced-repetition suggestions ── */
export function RevisionCard() {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [expanded, setExpanded] = useState(true)

  const load = () => {
    api.getRevisionQueue().then(setItems).catch(() => {})
    api.getRevisionSuggestions().then(setSuggestions).catch(() => {})
  }
  useEffect(() => { load() }, [])

  const addSuggestion = async (s) => {
    try {
      await api.addRevisionItem({ topic: s.pattern, reason: s.reason })
      toast.success(`Added “${s.pattern}” to revision queue`)
      load()
    } catch (e) { toast.error(e.message) }
  }

  const remove = async (id) => {
    try { await api.deleteRevisionItem(id); load() } catch (e) { toast.error(e.message) }
  }

  const pendingSuggestions = suggestions.filter(s => !items.some(i => i.topic === s.pattern))

  return (
    <div className="glass" style={{ padding: '14px 16px', borderRadius: '14px' }}>
      <button
        onClick={() => setExpanded(v => !v)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
      >
        <RotateCcw size={13} style={{ color: 'var(--accent)' }} />
        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '0.05em', textTransform: 'uppercase', flex: 1, textAlign: 'left' }}>
          Revision Queue
        </span>
        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>{items.length}</span>
      </button>

      {expanded && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {items.length === 0 && pendingSuggestions.length === 0 && (
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center', padding: '6px 0' }}>
              Nothing to revise. All patterns fresh.
            </p>
          )}

          {items.map(it => (
            <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 9px', borderRadius: '9px', background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.topic}</p>
                {it.reason && <p style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>{it.reason}</p>}
              </div>
              <button onClick={() => remove(it.id)} title="Done / remove"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px', display: 'flex' }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}

          {pendingSuggestions.map(s => (
            <div key={s.pattern} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 9px', borderRadius: '9px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.18)' }}>
              <AlertTriangle size={12} style={{ color: '#f59e0b', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text)' }}>{s.pattern}</p>
                <p style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>{s.reason}</p>
              </div>
              <button onClick={() => addSuggestion(s)} title="Add to revision queue"
                style={{ background: 'var(--accent-light)', border: '1px solid var(--glass-border)', borderRadius: '7px', cursor: 'pointer', color: 'var(--accent)', padding: '3px 6px', display: 'flex' }}>
                <Plus size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
