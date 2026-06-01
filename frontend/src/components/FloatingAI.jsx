import { useState, useRef, useEffect, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Sparkles, Send, X, StopCircle, RotateCcw, Maximize2 } from 'lucide-react'
import { useToast } from './Toast'

// Page-specific context hints injected into the system prompt
const PAGE_CONTEXT = {
  home:       "The user is on the Home/Overview page looking at their dashboard summary.",
  habits:     "The user is on the Habits Tracker page. They likely want to log habits, check streaks, or create new habits.",
  goals:      "The user is on the Goals page. They may want to update goal progress, create goals, or check deadlines.",
  journal:    "The user is on the Journal page. Help them write entries, reflect on mood, or review past entries.",
  flashcards: "The user is on the Flashcards page. They likely want to create cards, study, or generate topic-specific flashcards.",
  prep:       "The user is on the Interview Prep Checklist. Help them track completion and mark topics done.",
  pomodoro:   "The user is on the Pomodoro Timer. Help with focus strategies and time management.",
  todos:      "The user is on the Kanban/Tasks page. Help manage, prioritize, or create tasks.",
  leetcode:   "The user is on the LeetCode tracker. Help with problem tracking, progress, and study strategies.",
  notes:      "The user is on the Notes page. Help create, find, or summarize notes.",
  hld:        "The user is on the System Design (HLD) page. Help with architecture concepts.",
  bookmarks:  "The user is on the Bookmarks page.",
  gmail:      "The user is on the Gmail/Emails page. Help find or summarize emails.",
  ai:         null, // FloatingAI hidden on AI page
}

// Context-aware quick suggestions
const PAGE_SUGGESTIONS = {
  home:       ["Give me a full daily briefing", "What should I focus on today?", "How am I doing overall?"],
  habits:     ["Log all my habits for today", "What's my best habit streak?", "Add a new habit: Morning run"],
  goals:      ["How am I progressing on my goals?", "Update my LeetCode goal by 5", "Create a goal: 50 LC problems by July"],
  journal:    ["Write a journal entry about today", "How has my mood been this week?", "What did I write yesterday?"],
  flashcards: ["Create 5 BGP flashcards", "Show cards I haven't mastered", "Generate TCP/IP flashcards"],
  prep:       ["What topics haven't I completed?", "How ready am I for my interviews?", "Mark OSPF as done"],
  pomodoro:   ["What should I focus on next session?", "Create a todo for my next task", "How many sessions should I do today?"],
  todos:      ["What are my high priority tasks?", "Add todo: Review system design", "Mark all in-progress as done"],
  leetcode:   ["How many problems have I solved?", "Add Two Sum to my list", "What should I practice next?"],
  notes:      ["List all my notes", "Create a note about BGP", "Search my notes for OSPF"],
  hld:        ["Explain CAP theorem", "Create a note on microservices", "What design patterns should I know?"],
  gmail:      ["Any interview emails?", "Summarize my recent emails", "Any emails from recruiters?"],
}

const SYSTEM_BASE = `You are an intelligent personal assistant embedded in "Base Camp" — a productivity dashboard for a software/systems engineer preparing for technical interviews.

You have FULL access to ALL dashboard data and can read AND write: todos, notes, LeetCode problems, bookmarks, emails, habits, goals, journal entries, flashcards, and the interview prep checklist.

Rules:
1. ALWAYS call the relevant get_* tool before answering data questions.
2. For write operations, call the tool then confirm what was done.
3. For daily briefings or "how am I doing" questions, call get_full_context.
4. When creating flashcards for a topic, use create_flashcards_bulk with 5-10 quality cards.
5. Be concise, direct, technical. Use bullets. Skip filler.`

export default function FloatingAI({ active, onNavigate }) {
  const { toast } = useToast()
  const [open, setOpen]         = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const bottomRef               = useRef(null)
  const abortRef                = useRef(null)
  const inputRef                = useRef(null)
  // ── Streaming batch: buffer deltas, flush once per rAF frame ─────────────
  const streamBuf   = useRef('')
  const flushFrame  = useRef(null)

  // Always call hooks unconditionally — hide via render, not early return
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120)
  }, [open])

  const addChunk = useCallback((delta) => {
    streamBuf.current += delta
    if (flushFrame.current) return
    flushFrame.current = requestAnimationFrame(() => {
      flushFrame.current = null
      const chunk = streamBuf.current
      streamBuf.current = ''
      if (!chunk) return
      setMessages(prev => {
        const last = prev[prev.length - 1]
        if (last?.role === 'assistant') {
          return [...prev.slice(0, -1), { ...last, content: last.content + chunk }]
        }
        return [...prev, { role: 'assistant', content: chunk, toolCalls: [] }]
      })
    })
  }, [])

  const upsertTool = useCallback((id, patch) => {
    setMessages(prev => prev.map(m => {
      if (m.role !== 'assistant') return m
      const tc = m.toolCalls || []
      const ei = tc.findIndex(t => t.id === id)
      return {
        ...m,
        toolCalls: ei >= 0
          ? tc.map((t, i) => i === ei ? { ...t, ...patch } : t)
          : [...tc, { id, status: 'pending', ...patch }]
      }
    }))
  }, [])

  const send = useCallback(async (text) => {
    const userText = (text ?? input).trim()
    if (!userText || loading) return
    setInput('')
    const userMsg = { role: 'user', content: userText }
    setMessages(prev => [...prev, userMsg])
    setLoading(true)

    const history = [...messages, userMsg].map(({ role, content }) => ({ role, content }))
    const controller = new AbortController()
    abortRef.current = controller

    const pageCtx = PAGE_CONTEXT[active] || ''
    const system = SYSTEM_BASE
      + (pageCtx ? `\n\nCURRENT PAGE CONTEXT: ${pageCtx}` : '')
      + `\n\nToday is ${new Date().toDateString()}.`

    try {
      const token = localStorage.getItem('dashboard_token')
      const res = await fetch('/api/ai/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ messages: history, system }),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (raw === '[DONE]') { setLoading(false); return }
          let evt; try { evt = JSON.parse(raw) } catch { continue }
          if (evt.type === 'delta') addChunk(evt.delta)
          else if (evt.type === 'tool_call') {
            setMessages(prev => {
              const last = prev[prev.length - 1]
              const tool = { id: evt.id, name: evt.name, status: 'pending' }
              if (last?.role === 'assistant') {
                return [...prev.slice(0, -1), { ...last, toolCalls: [...(last.toolCalls || []), tool] }]
              }
              return [...prev, { role: 'assistant', content: '', toolCalls: [tool] }]
            })
          } else if (evt.type === 'tool_result') {
            upsertTool(evt.id, { status: 'done', summary: evt.summary })
          } else if (evt.type === 'error') {
            toast.error(evt.message || 'AI error'); setLoading(false); return
          }
        }
      }
    } catch (e) {
      if (e.name !== 'AbortError') toast.error(e.message || 'Failed to reach AI')
    } finally {
      setLoading(false)
    }
  }, [input, loading, messages, active, addChunk, upsertTool, toast])

  const stop  = () => { abortRef.current?.abort(); setLoading(false) }
  const clear = () => { stop(); setMessages([]) }
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }

  const suggestions = PAGE_SUGGESTIONS[active] || PAGE_SUGGESTIONS.home

  // Hide on the AI page — it has its own full interface
  if (active === 'ai') return null

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          title="Ask AI"
          style={{
            position: 'fixed', bottom: 28, right: 28, zIndex: 1000,
            width: 54, height: 54, borderRadius: '50%',
            background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
            border: '2px solid rgba(255,255,255,0.15)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 24px rgba(139,92,246,0.55)',
            transition: 'transform 0.2s, box-shadow 0.2s',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.12)'; e.currentTarget.style.boxShadow = '0 6px 32px rgba(139,92,246,0.75)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 4px 24px rgba(139,92,246,0.55)' }}
        >
          <Sparkles size={22} color="white" />
        </button>
      )}

      {/* Chat Drawer */}
      {open && (
        <div style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 1000,
          width: 390, height: 540,
          background: 'var(--card)', border: '1px solid var(--glass-border)',
          borderRadius: 20, display: 'flex', flexDirection: 'column',
          boxShadow: '0 16px 70px rgba(0,0,0,0.5)',
          overflow: 'hidden',
          animation: 'floatUp 0.22s cubic-bezier(0.16,1,0.3,1)',
        }}>
          {/* Header */}
          <div style={{
            padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8,
            borderBottom: '1px solid var(--glass-border)',
            background: 'linear-gradient(135deg, rgba(124,58,237,0.18), rgba(168,85,247,0.08))',
            flexShrink: 0,
          }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Sparkles size={14} color="white" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.2 }}>AI Assistant</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1 }}>
                {active ? `${active.charAt(0).toUpperCase() + active.slice(1)} page` : 'Dashboard'} · all tools active
              </div>
            </div>
            {messages.length > 0 && (
              <button onClick={clear} title="Clear chat"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '3px 5px', borderRadius: 6 }}>
                <RotateCcw size={13} />
              </button>
            )}
            <button onClick={() => onNavigate?.('ai')} title="Open full AI page"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '3px 5px', borderRadius: 6 }}>
              <Maximize2 size={13} />
            </button>
            <button onClick={() => setOpen(false)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '3px 5px', borderRadius: 6 }}>
              <X size={16} />
            </button>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 12px 4px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {messages.length === 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', margin: '4px 0 6px' }}>
                  Ask me anything about your dashboard
                </p>
                {suggestions.map((s, i) => (
                  <button key={i} onClick={() => send(s)} style={{
                    background: 'var(--glass)', border: '1px solid var(--glass-border)',
                    borderRadius: 8, padding: '7px 11px', textAlign: 'left',
                    color: 'var(--text-secondary)', fontSize: '0.75rem', cursor: 'pointer',
                    transition: 'all 0.15s', lineHeight: 1.4,
                  }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.12)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.3)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'var(--glass)'; e.currentTarget.style.borderColor = 'var(--glass-border)' }}
                  >
                    <span style={{ marginRight: 6, opacity: 0.6 }}>✦</span>{s}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: 3 }}>
                {/* Tool call badges */}
                {(msg.toolCalls || []).map(tc => (
                  <div key={tc.id} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.22)',
                    borderRadius: 6, padding: '3px 9px', fontSize: '0.7rem',
                    color: 'var(--text-muted)', marginBottom: 1,
                  }}>
                    <span style={{ color: tc.status === 'done' ? '#34C759' : '#a855f7', fontSize: '0.65rem' }}>
                      {tc.status === 'done' ? '✓' : '⟳'}
                    </span>
                    {tc.name.replace(/_/g, ' ')}
                    {tc.summary && <span style={{ opacity: 0.65 }}>— {tc.summary}</span>}
                  </div>
                ))}
                {/* Message bubble */}
                {msg.content && (
                  <div style={{
                    maxWidth: '88%', padding: '8px 12px', borderRadius: 12,
                    fontSize: '0.8rem', lineHeight: 1.6, wordBreak: 'break-word',
                    ...(msg.role === 'user' ? {
                      background: 'linear-gradient(135deg, #7c3aed, #a855f7)', color: 'white',
                      borderBottomRightRadius: 4,
                    } : {
                      background: 'var(--glass)', border: '1px solid var(--glass-border)',
                      color: 'var(--text)', borderBottomLeftRadius: 4,
                    })
                  }}>
                    {msg.role === 'assistant'
                      ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                          p: ({ children }) => <p style={{ margin: '0 0 5px' }}>{children}</p>,
                          ul: ({ children }) => <ul style={{ paddingLeft: 16, margin: '3px 0' }}>{children}</ul>,
                          ol: ({ children }) => <ol style={{ paddingLeft: 16, margin: '3px 0' }}>{children}</ol>,
                          li: ({ children }) => <li style={{ marginBottom: 2 }}>{children}</li>,
                          strong: ({ children }) => <strong style={{ fontWeight: 700, color: 'var(--accent)' }}>{children}</strong>,
                          code: ({ inline, children }) => inline
                            ? <code style={{ background: 'rgba(175,82,222,0.15)', borderRadius: 3, padding: '1px 5px', fontSize: '0.78em' }}>{children}</code>
                            : <pre style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 7, padding: '8px 10px', overflowX: 'auto', fontSize: '0.75rem', margin: '5px 0' }}><code>{children}</code></pre>,
                          h1: ({ children }) => <div style={{ fontWeight: 700, fontSize: '0.88rem', margin: '6px 0 3px', borderBottom: '1px solid var(--glass-border)', paddingBottom: 3 }}>{children}</div>,
                          h2: ({ children }) => <div style={{ fontWeight: 600, fontSize: '0.83rem', margin: '5px 0 2px' }}>{children}</div>,
                          h3: ({ children }) => <div style={{ fontWeight: 600, fontSize: '0.8rem', margin: '4px 0 2px', color: 'var(--text-secondary)' }}>{children}</div>,
                        }}>{msg.content}</ReactMarkdown>
                      : msg.content
                    }
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div style={{
                display: 'flex', gap: 4, padding: '8px 12px',
                background: 'var(--glass)', border: '1px solid var(--glass-border)',
                borderRadius: 12, width: 'fit-content', borderBottomLeftRadius: 4,
              }}>
                {[0, 1, 2].map(i => (
                  <div key={i} className="typing-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--text-muted)' }} />
                ))}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div style={{
            padding: '10px 12px', borderTop: '1px solid var(--glass-border)',
            display: 'flex', gap: 8, alignItems: 'flex-end', flexShrink: 0,
          }}>
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKey}
              disabled={loading}
              placeholder="Ask anything…"
              style={{
                flex: 1, resize: 'none', background: 'var(--glass)',
                border: '1px solid var(--glass-border)', borderRadius: 11,
                padding: '8px 11px', color: 'var(--text)', fontSize: '0.82rem',
                outline: 'none', fontFamily: 'inherit', lineHeight: 1.45,
                maxHeight: 80, overflowY: 'auto', transition: 'border-color 0.15s',
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(139,92,246,0.5)'}
              onBlur={e => e.target.style.borderColor = 'var(--glass-border)'}
            />
            {loading
              ? <button onClick={stop} style={{
                width: 36, height: 36, borderRadius: 10, border: 'none', cursor: 'pointer', flexShrink: 0,
                background: 'rgba(239,68,68,0.15)', color: '#ef4444',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}><StopCircle size={16} /></button>
              : <button onClick={() => send()} disabled={!input.trim()} style={{
                width: 36, height: 36, borderRadius: 10, cursor: 'pointer', flexShrink: 0,
                background: input.trim() ? 'linear-gradient(135deg,#7c3aed,#a855f7)' : 'var(--glass)',
                color: input.trim() ? 'white' : 'var(--text-muted)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 0.15s',
                border: input.trim() ? 'none' : '1px solid var(--glass-border)',
              }}><Send size={15} /></button>
            }
          </div>
        </div>
      )}

      <style>{`
        @keyframes floatUp {
          from { opacity: 0; transform: translateY(20px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </>
  )
}
