import { useState, useRef, useEffect, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useToast } from '../components/Toast'
import { PageTransition } from '../components/shared'
import {
  Sparkles, Send, RotateCcw, StopCircle,
  CheckSquare, Code2, FileText, BookOpen, Bookmark, Plus, Mail,
  Wrench, CheckCircle2, AlertCircle, Copy, ExternalLink,
  ChevronRight, ChevronDown, Flame as FlameIcon, Layers, NotebookPen, ClipboardList,
  History, MessageSquare, Trash2, Clock, Mic, ArrowUpRight, X,
  PenSquare
} from 'lucide-react'

// ─── Markdown code block ──────────────────────────────────────────────────────
function CodeBlock({ inline, children }) {
  const text = String(children).replace(/\n$/, '')
  const { toast } = useToast()
  if (inline) return (
    <code style={{
      background: 'rgba(107,92,231,0.10)', color: '#6B5CE7',
      borderRadius: 5, padding: '2px 6px',
      fontFamily: "'SF Mono','Fira Code',monospace", fontSize: '0.82em',
    }}>{children}</code>
  )
  return (
    <div style={{ position: 'relative', margin: '10px 0' }}>
      <pre style={{
        background: 'rgba(0,0,0,0.06)', borderRadius: 12, padding: '14px 16px',
        overflowX: 'auto', margin: 0, border: '1px solid rgba(0,0,0,0.07)',
      }}>
        <code style={{ fontFamily: "'SF Mono','Fira Code',monospace", fontSize: '0.81rem', color: 'var(--text)', lineHeight: 1.65 }}>{text}</code>
      </pre>
      <button
        onClick={() => navigator.clipboard.writeText(text).then(() => toast.success('Copied!'))}
        style={{
          position: 'absolute', top: 8, right: 8,
          background: 'rgba(0,0,0,0.06)', border: '1px solid rgba(0,0,0,0.08)',
          borderRadius: 6, padding: '3px 8px', color: 'var(--text-muted)',
          cursor: 'pointer', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: 4,
        }}
      ><Copy size={10} />copy</button>
    </div>
  )
}

const MD_COMPONENTS = {
  code: ({ node, inline, className, children, ...props }) => <CodeBlock inline={inline}>{children}</CodeBlock>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer"
       style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: '2px', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      {children}<ExternalLink size={10} style={{ flexShrink: 0, opacity: 0.7 }} />
    </a>
  ),
  h1: ({ children }) => <h1 style={{ fontSize: '1.05rem', fontWeight: 700, margin: '14px 0 6px', color: 'var(--text)', borderBottom: '1px solid var(--glass-border)', paddingBottom: 6 }}>{children}</h1>,
  h2: ({ children }) => <h2 style={{ fontSize: '0.97rem', fontWeight: 600, margin: '12px 0 4px', color: 'var(--text)' }}>{children}</h2>,
  h3: ({ children }) => <h3 style={{ fontSize: '0.9rem', fontWeight: 600, margin: '10px 0 4px', color: 'var(--text-secondary)' }}>{children}</h3>,
  p: ({ children }) => <p style={{ margin: '0 0 8px', lineHeight: 1.7 }}>{children}</p>,
  ul: ({ children }) => <ul style={{ paddingLeft: 20, margin: '4px 0 8px', lineHeight: 1.75 }}>{children}</ul>,
  ol: ({ children }) => <ol style={{ paddingLeft: 20, margin: '4px 0 8px', lineHeight: 1.75 }}>{children}</ol>,
  li: ({ children }) => <li style={{ marginBottom: 3 }}>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote style={{
      borderLeft: '3px solid var(--accent)', paddingLeft: 12, margin: '8px 0',
      color: 'var(--text-secondary)', fontStyle: 'italic',
    }}>{children}</blockquote>
  ),
  hr: () => <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '14px 0' }} />,
  strong: ({ children }) => <strong style={{ fontWeight: 700, color: 'var(--text)' }}>{children}</strong>,
  em: ({ children }) => <em style={{ color: 'var(--text-secondary)' }}>{children}</em>,
  table: ({ children }) => (
    <div style={{ overflowX: 'auto', margin: '10px 0', borderRadius: 8, border: '1px solid var(--glass-border)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead style={{ background: 'rgba(107,92,231,0.05)' }}>{children}</thead>,
  th: ({ children }) => <th style={{ padding: '8px 12px', borderBottom: '1px solid var(--glass-border)', textAlign: 'left', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap' }}>{children}</th>,
  td: ({ children }) => <td style={{ padding: '7px 12px', borderBottom: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}>{children}</td>,
}

const BASE_SUGGESTED = [
  { icon: Sparkles,      text: "Give me my full daily briefing",           color: '#6B5CE7', topic: null },
  { icon: CheckSquare,   text: "What are my high priority tasks?",          color: '#34C759', topic: 'todos' },
  { icon: Code2,         text: "Summarize my LeetCode progress",            color: '#FF9500', topic: 'leetcode' },
  { icon: FlameIcon,     text: "Log all my habits for today",               color: '#ef4444', topic: 'habits' },
  { icon: BookOpen,      text: "How ready am I for my next interview?",   color: '#3b82f6', topic: 'interview' },
  { icon: Layers,        text: "Create 5 BGP flashcards for me",            color: '#8b5cf6', topic: 'flashcards' },
  { icon: FileText,      text: "Write a journal entry about today",         color: '#6366f1', topic: 'journal' },
  { icon: Mail,          text: "Any interview emails?",                     color: '#007AFF', topic: 'gmail' },
  { icon: Plus,          text: 'Add todo: Review system design notes',      color: '#FF3B30', topic: 'todos' },
  { icon: ClipboardList, text: "What's left on my prep checklist?",         color: '#10b981', topic: 'prep' },
  { icon: ClipboardList, text: 'Add "Consistent Hashing" to prep checklist', color: '#10b981', topic: 'prep' },
]

function buildSuggestions(topTopics = []) {
  if (!topTopics.length) return BASE_SUGGESTED.slice(0, 6)
  const prioritized = BASE_SUGGESTED.filter(s => s.topic && topTopics.includes(s.topic))
  const rest = BASE_SUGGESTED.filter(s => !s.topic || !topTopics.includes(s.topic))
  return [...prioritized, ...rest].slice(0, 6)
}

const SYSTEM = `You are an intelligent personal assistant built into "Base Camp" — a productivity dashboard for a software/systems engineer preparing for technical interviews.

You have FULL access to ALL dashboard data and can read AND write:
- ✅ Todos/Kanban tasks
- ✅ Notes (with full markdown content)
- ✅ LeetCode problem tracker
- ✅ Bookmarks
- ✅ Gmail/interview emails
- ✅ Habits (daily tracking, streaks, logging)
- ✅ Journal entries (write, read, mood tracking)
- ✅ Flashcards (create single or bulk, filter by tag)
- ✅ Interview Prep Checklist (view, add topics, mark items done)

Rules:
1. When asked about data — ALWAYS call the relevant get_* tool first, then answer with real data.
2. For write operations — call the tool and confirm what was done with specifics.
3. For "how am I doing" / daily briefing questions — call get_full_context first.
4. When creating flashcards for a topic — use create_flashcards_bulk with 5-10 high quality cards.
5. Be concise and technical. Use bullet points. Avoid filler.
6. Chain multiple tool calls when a request requires it.
7. After completing actions give a brief confirmation with specifics (names, counts, values).`

const TOOL_ICONS = {
  get_todos: CheckSquare, get_notes: FileText, get_note_content: FileText,
  get_leetcode: Code2, get_bookmarks: Bookmark, get_stats: Sparkles,
  get_emails: Mail, get_full_context: Sparkles,
  get_habits: FlameIcon, log_habit_today: FlameIcon, create_habit: FlameIcon,
  get_journal: NotebookPen, write_journal: NotebookPen,
  get_flashcards: Layers, create_flashcard: Layers, create_flashcards_bulk: Layers,
  get_prep: ClipboardList, create_prep_item: ClipboardList, create_prep_items_bulk: ClipboardList,
  toggle_prep_item: ClipboardList,
  create_todo: Plus, update_todo: CheckSquare, delete_todo: CheckSquare,
  create_note: Plus, update_note: FileText, delete_note: FileText,
  create_leetcode: Plus, update_leetcode: Code2, delete_leetcode: Code2,
  create_bookmark: Plus, delete_bookmark: Bookmark,
}

const TOOL_LABELS = {
  get_todos: "Fetching tasks", get_notes: "Fetching notes",
  get_note_content: "Reading note", get_leetcode: "Fetching LeetCode",
  get_bookmarks: "Fetching bookmarks", get_stats: "Fetching stats",
  get_emails: "Reading emails", get_full_context: "Loading full context",
  get_habits: "Fetching habits", log_habit_today: "Logging habit", create_habit: "Creating habit",
  get_journal: "Reading journal", write_journal: "Writing journal",
  get_flashcards: "Fetching flashcards", create_flashcard: "Creating flashcard", create_flashcards_bulk: "Creating flashcards",
  get_prep: "Fetching prep", create_prep_item: "Adding prep topic",
  create_prep_items_bulk: "Adding prep topics", toggle_prep_item: "Updating prep",
  create_todo: "Creating task", update_todo: "Updating task", delete_todo: "Deleting task",
  create_note: "Creating note", update_note: "Updating note", delete_note: "Deleting note",
  create_leetcode: "Adding LC", update_leetcode: "Updating LC", delete_leetcode: "Deleting LC",
  create_bookmark: "Saving bookmark", delete_bookmark: "Deleting bookmark",
}

function ToolCallBadge({ call }) {
  const Icon = TOOL_ICONS[call.name] || Wrench
  const isWrite = call.name.startsWith('create_') || call.name.startsWith('update_') || call.name.startsWith('delete_')
  const statusIcon = call.status === 'done'
    ? <CheckCircle2 size={12} style={{ color: '#10b981' }} />
    : call.status === 'error'
    ? <AlertCircle size={12} style={{ color: '#ef4444' }} />
    : <span style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: isWrite ? 'rgba(107,92,231,0.08)' : 'rgba(0,0,0,0.04)',
      border: `1px solid ${isWrite ? 'rgba(107,92,231,0.18)' : 'rgba(0,0,0,0.08)'}`,
      borderRadius: 20, padding: '4px 10px', fontSize: '0.75rem',
      color: 'var(--text-secondary)', marginBottom: 4,
    }}>
      {statusIcon}
      <Icon size={12} />
      <span>{TOOL_LABELS[call.name] || call.name}</span>
      {call.summary && call.status === 'done' && (
        <span style={{ color: 'var(--text-muted)', borderLeft: '1px solid var(--glass-border)', paddingLeft: 6 }}>
          {call.summary}
        </span>
      )}
    </div>
  )
}

function TypingDots() {
  return (
    <div style={{ display: 'flex', gap: 5, padding: '4px 2px', alignItems: 'center' }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 7, height: 7, borderRadius: '50%',
          background: 'var(--text-muted)',
          animation: `typingPulse 1.2s ease-in-out ${i * 0.2}s infinite`,
        }} />
      ))}
    </div>
  )
}

// ─── Feature card for welcome screen ─────────────────────────────────────────
function FeatureCard({ icon: Icon, label, desc, color, onClick }) {
  return (
    <button onClick={onClick} style={{
      background: 'var(--card)',
      border: '1.5px solid var(--glass-border)',
      borderRadius: 20, padding: '20px',
      textAlign: 'left', cursor: 'pointer',
      transition: 'all 0.2s ease',
      boxShadow: 'var(--glass-shadow)',
      flex: '1 1 140px',
      minWidth: 0,
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 32px rgba(0,0,0,0.10)' }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--glass-shadow)' }}
    >
      <div style={{
        width: 40, height: 40, borderRadius: 12,
        background: `${color}18`, display: 'flex', alignItems: 'center',
        justifyContent: 'center', marginBottom: 12,
      }}>
        <Icon size={18} color={color} />
      </div>
      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{desc}</div>
    </button>
  )
}

export default function AIPage({ setActive }) {
  const { toast } = useToast()
  const [messages, setMessages]     = useState([])
  const [input, setInput]           = useState('')
  const [loading, setLoading]       = useState(false)
  const [modelsData, setModelsData] = useState(null)
  const [selectedProvider, setSelectedProvider] = useState(localStorage.getItem('ai_provider') || '')
  const [selectedModel, setSelectedModel]       = useState(localStorage.getItem('ai_model') || '')
  const [localRec, setLocalRec]     = useState(null)
  const [conversations, setConversations] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [currentConvId, setCurrentConvId]   = useState(null)
  const [userPatterns, setUserPatterns]     = useState({ top_topics: [] })
  const [showHistory, setShowHistory] = useState(true)

  const bottomRef   = useRef(null)
  const abortRef    = useRef(null)
  const messagesRef = useRef([])
  const convIdRef   = useRef(null)
  const streamBuf   = useRef('')
  const flushFrame  = useRef(null)

  const suggestions = buildSuggestions(userPatterns.top_topics)

  useEffect(() => { messagesRef.current = messages }, [messages])
  useEffect(() => { convIdRef.current = currentConvId }, [currentConvId])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  // Load models + history on mount
  useEffect(() => {
    let alive = true
    const token = localStorage.getItem('dashboard_token')
    const headers = token ? { Authorization: `Bearer ${token}` } : {}

    Promise.all([
      fetch('/api/ai/models', { headers }).then(r => r.ok ? r.json() : Promise.reject()),
      fetch('/api/ai/local-recommendation', { headers }).then(r => r.ok ? r.json() : Promise.reject()),
      fetch('/api/ai/patterns', { headers }).then(r => r.ok ? r.json() : Promise.resolve({ top_topics: [] })),
      fetch('/api/ai/conversations', { headers }).then(r => r.ok ? r.json() : []),
    ]).then(([modelInfo, rec, patterns, convs]) => {
      if (!alive) return
      setModelsData(modelInfo)
      setLocalRec(rec)
      setUserPatterns(patterns)
      setConversations(Array.isArray(convs) ? convs : [])

      const provider = selectedProvider || modelInfo.current_provider || ''
      const p = modelInfo.providers?.find(x => x.id === provider)
      const fallbackModel = selectedModel || p?.default_model || modelInfo.current_model || ''
      setSelectedProvider(provider)
      setSelectedModel(fallbackModel)
    }).catch(() => {})

    return () => { alive = false }
  }, [])

  useEffect(() => { if (selectedProvider) localStorage.setItem('ai_provider', selectedProvider) }, [selectedProvider])
  useEffect(() => { if (selectedModel) localStorage.setItem('ai_model', selectedModel) }, [selectedModel])

  const providerConfig = modelsData?.providers?.find(p => p.id === selectedProvider)
  const providerModels = providerConfig?.models || []

  const saveConversation = useCallback(async (msgs, convId) => {
    if (msgs.length < 2) return convId
    const token = localStorage.getItem('dashboard_token')
    try {
      const body = { messages: msgs.map(({ role, content }) => ({ role, content })) }
      if (convId) body.conversation_id = convId
      const res = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const data = await res.json()
        // Refresh history list
        const convRes = await fetch('/api/ai/conversations', { headers: { Authorization: `Bearer ${token}` } })
        if (convRes.ok) setConversations(await convRes.json())
        return data.id
      }
    } catch { }
    return convId
  }, [])

  const loadConversation = useCallback(async (convId) => {
    const token = localStorage.getItem('dashboard_token')
    try {
      const res = await fetch(`/api/ai/conversations/${convId}`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) return
      const data = await res.json()
      const loaded = (data.messages || []).map(m => ({ role: m.role, content: m.content || '', toolCalls: [] }))
      setMessages(loaded)
      setCurrentConvId(data.id)
      toast.info('Conversation loaded')
    } catch { toast.error('Failed to load conversation') }
  }, [toast])

  const deleteConversation = useCallback(async (convId) => {
    const token = localStorage.getItem('dashboard_token')
    try {
      await fetch(`/api/ai/conversations/${convId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
      setConversations(prev => prev.filter(c => c.id !== convId))
      if (currentConvId === convId) setCurrentConvId(null)
    } catch { toast.error('Failed to delete') }
  }, [currentConvId, toast])

  const addAssistantChunk = useCallback((delta) => {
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

  const upsertToolCall = useCallback((id, patch) => {
    setMessages(prev => {
      const copy = [...prev]
      let idx = copy.length - 1
      while (idx >= 0 && copy[idx].role !== 'assistant') idx--
      if (idx < 0) { copy.push({ role: 'assistant', content: '', toolCalls: [] }); idx = copy.length - 1 }
      const aiMsg = copy[idx]
      const tc = aiMsg.toolCalls || []
      const ei = tc.findIndex(t => t.id === id)
      const next = ei >= 0 ? tc.map((t, i) => i === ei ? { ...t, ...patch } : t) : [...tc, { id, status: 'pending', ...patch }]
      copy[idx] = { ...aiMsg, toolCalls: next }
      return copy
    })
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
    try {
      const token = localStorage.getItem('dashboard_token')
      const res = await fetch('/api/ai/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ messages: history, system: SYSTEM, provider: selectedProvider || undefined, model: selectedModel || undefined }),
        signal: controller.signal,
      })
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.detail || `HTTP ${res.status}`) }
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
          let evt
          try { evt = JSON.parse(raw) } catch { continue }
          switch (evt.type) {
            case 'tool_call':
              if (evt.name === 'open_dashboard_page') {
                const args = evt.args || {}
                if (args.page) { if (args.item_id) localStorage.setItem('dashboard_pending_item_select', args.item_id); setActive?.(args.page) }
              }
              upsertToolCall(evt.id, { name: evt.name, args: evt.args, status: 'pending' }); break
            case 'tool_result':
              upsertToolCall(evt.id, { status: evt.summary?.startsWith('⚠') ? 'error' : 'done', summary: evt.summary }); break
            case 'delta': addAssistantChunk(evt.delta); break
            case 'error': toast.error(evt.message || 'AI error'); setLoading(false); return
          }
        }
      }
    } catch (e) {
      if (e.name !== 'AbortError') toast.error(e.message || 'Failed to reach AI')
    } finally {
      setLoading(false)
      const latestMsgs = messagesRef.current
      const latestConvId = convIdRef.current
      if (latestMsgs.length >= 2) {
        saveConversation(latestMsgs, latestConvId).then(newId => {
          if (newId && newId !== latestConvId) { setCurrentConvId(newId); convIdRef.current = newId }
        })
      }
    }
  }, [input, loading, messages, addAssistantChunk, upsertToolCall, toast, selectedProvider, selectedModel, saveConversation])

  const stop = () => { abortRef.current?.abort(); setLoading(false) }
  const reset = () => { stop(); setMessages([]); setCurrentConvId(null); messagesRef.current = []; convIdRef.current = null }
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }

  const isEmpty = messages.length === 0

  return (
    <PageTransition>
      <div style={{ display: 'flex', height: 'calc(100vh - 96px)', minHeight: 0, gap: 0, borderRadius: 24, overflow: 'hidden', background: 'var(--card)', border: '1.5px solid var(--glass-border)', boxShadow: 'var(--glass-shadow-lg)' }}>

        {/* ── LEFT SIDEBAR ──────────────────────────────────────────────── */}
        <div style={{
          width: showHistory ? 280 : 0, flexShrink: 0, overflow: 'hidden',
          borderRight: showHistory ? '1.5px solid var(--glass-border)' : 'none',
          display: 'flex', flexDirection: 'column',
          background: 'var(--bg)',
          transition: 'width 0.3s ease',
        }}>
          {/* Sidebar header */}
          <div style={{ padding: '20px 16px 12px', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Chats</span>
              <button onClick={reset} style={{
                background: 'var(--accent)', color: '#fff', border: 'none',
                borderRadius: 10, padding: '6px 12px', fontSize: '0.75rem', fontWeight: 700,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5,
                boxShadow: '0 2px 12px rgba(107,92,231,0.3)',
              }}>
                <PenSquare size={13} /> New
              </button>
            </div>
          </div>

          {/* Conversations list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 10px 16px' }}>
            {historyLoading ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px 0', fontSize: '0.8rem' }}>Loading…</div>
            ) : conversations.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 16px', fontSize: '0.8rem', lineHeight: 1.5 }}>
                <MessageSquare size={28} style={{ opacity: 0.2, marginBottom: 8 }} />
                <div>No chats yet</div>
                <div style={{ fontSize: '0.72rem', marginTop: 4 }}>Start a conversation</div>
              </div>
            ) : (
              conversations.map(conv => (
                <div
                  key={conv.id}
                  onClick={() => loadConversation(conv.id)}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                    padding: '10px 12px', borderRadius: 14, cursor: 'pointer',
                    marginBottom: 4,
                    background: currentConvId === conv.id ? 'rgba(107,92,231,0.10)' : 'transparent',
                    border: `1.5px solid ${currentConvId === conv.id ? 'rgba(107,92,231,0.20)' : 'transparent'}`,
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => { if (currentConvId !== conv.id) e.currentTarget.style.background = 'rgba(0,0,0,0.04)' }}
                  onMouseLeave={e => { if (currentConvId !== conv.id) e.currentTarget.style.background = 'transparent' }}
                >
                  <div style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(107,92,231,0.10)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <MessageSquare size={14} color="var(--accent)" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 2 }}>
                      {conv.title || 'Untitled'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {new Date(conv.updated_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </div>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); deleteConversation(conv.id) }}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, borderRadius: 6, opacity: 0.5, transition: 'opacity 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '0.5'}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Model selectors at bottom */}
          <div style={{ padding: '12px 14px 16px', borderTop: '1px solid var(--glass-border)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <select
              value={selectedProvider}
              onChange={e => {
                const nextProvider = e.target.value
                setSelectedProvider(nextProvider)
                const nextConfig = modelsData?.providers?.find(p => p.id === nextProvider)
                setSelectedModel(nextConfig?.default_model || nextConfig?.models?.[0]?.id || '')
              }}
              style={{ background: 'var(--bg-2)', color: 'var(--text)', border: '1px solid var(--glass-border)', borderRadius: 10, padding: '7px 10px', fontSize: '0.76rem', width: '100%' }}
            >
              {(modelsData?.providers || []).map(p => (
                <option key={p.id} value={p.id}>{p.id}{p.configured ? '' : ' (no key)'}</option>
              ))}
            </select>
            <select
              value={selectedModel}
              onChange={e => setSelectedModel(e.target.value)}
              style={{ background: 'var(--bg-2)', color: 'var(--text)', border: '1px solid var(--glass-border)', borderRadius: 10, padding: '7px 10px', fontSize: '0.76rem', width: '100%' }}
            >
              {providerModels.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
        </div>

        {/* ── MAIN CHAT AREA ────────────────────────────────────────────── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, position: 'relative' }}>

          {/* Chat topbar */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 20px', borderBottom: '1.5px solid var(--glass-border)',
            flexShrink: 0, background: 'var(--card)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button onClick={() => setShowHistory(h => !h)} style={{
                background: showHistory ? 'rgba(107,92,231,0.10)' : 'var(--bg)',
                border: '1px solid var(--glass-border)',
                borderRadius: 10, padding: '7px 10px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 5,
                fontSize: '0.78rem', fontWeight: 600, color: showHistory ? 'var(--accent)' : 'var(--text-secondary)',
              }}>
                <History size={14} />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, #6B5CE7, #a78bfa)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkles size={15} color="#fff" />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text)' }}>Base Camp AI</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{selectedModel || 'Select model'} · 15 tools</div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {!isEmpty && (
                <button onClick={reset} title="New chat" style={{
                  background: 'var(--bg)', border: '1px solid var(--glass-border)',
                  borderRadius: 10, padding: '7px 12px', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 5,
                  fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)',
                }}>
                  <PenSquare size={13} /> New Chat
                </button>
              )}
            </div>
          </div>

          {/* Messages area */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', display: 'flex', flexDirection: 'column' }}>
            {isEmpty ? (
              /* ── Welcome Screen ── */
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 28 }}>

                {/* Gradient orb */}
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: 90, height: 90, borderRadius: '50%',
                    background: 'linear-gradient(135deg, #6B5CE7 0%, #a78bfa 50%, #34d399 100%)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 8px 40px rgba(107,92,231,0.35)',
                    animation: 'pulse 3s ease-in-out infinite',
                  }}>
                    <Sparkles size={36} color="white" />
                  </div>
                </div>

                <div>
                  <h2 style={{ fontWeight: 800, fontSize: '1.8rem', color: 'var(--text)', marginBottom: 10, letterSpacing: '-0.02em' }}>
                    Start New Chat
                  </h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6, maxWidth: 380 }}>
                    Your AI can read and write all your tasks, habits, notes, LeetCode problems, and more.
                  </p>
                </div>

                {/* Feature cards */}
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 560 }}>
                  <FeatureCard
                    icon={ClipboardList} label="Daily Briefing" color="#6B5CE7"
                    desc="Get a summary of tasks, habits & progress"
                    onClick={() => send("Give me my full daily briefing")}
                  />
                  <FeatureCard
                    icon={Layers} label="Flashcards" color="#34d399"
                    desc="Create or quiz BGP, routing, system design"
                    onClick={() => send("Create 5 BGP flashcards for me")}
                  />
                  <FeatureCard
                    icon={Code2} label="LeetCode" color="#f59e0b"
                    desc="Track progress and add new problems"
                    onClick={() => send("Summarize my LeetCode progress")}
                  />
                </div>

                {/* Suggestion chips */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: 600 }}>
                  {suggestions.map((s, i) => (
                    <button key={i} onClick={() => send(s.text)} style={{
                      display: 'flex', alignItems: 'center', gap: 7,
                      background: 'var(--bg)', border: '1.5px solid var(--glass-border)',
                      borderRadius: 20, padding: '8px 14px', cursor: 'pointer',
                      fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)',
                      transition: 'all 0.15s',
                    }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--glass-border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
                    >
                      <s.icon size={13} style={{ color: s.color }} />
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* ── Messages ── */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760, width: '100%', margin: '0 auto' }}>
                {messages.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start', gap: 6 }}>
                    {msg.role === 'assistant' && msg.toolCalls?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, paddingLeft: 4 }}>
                        {msg.toolCalls.map(tc => <ToolCallBadge key={tc.id} call={tc} />)}
                      </div>
                    )}
                    {msg.content && (
                      <div style={{
                        maxWidth: '80%',
                        background: msg.role === 'user'
                          ? 'linear-gradient(135deg, #6B5CE7, #8b74f5)'
                          : 'var(--bg)',
                        color: msg.role === 'user' ? '#fff' : 'var(--text)',
                        borderRadius: msg.role === 'user' ? '20px 20px 6px 20px' : '20px 20px 20px 6px',
                        padding: '12px 18px',
                        fontSize: '0.88rem', lineHeight: 1.65,
                        border: msg.role === 'user' ? 'none' : '1.5px solid var(--glass-border)',
                        boxShadow: msg.role === 'user' ? '0 4px 16px rgba(107,92,231,0.3)' : 'var(--glass-shadow)',
                      }}>
                        {msg.role === 'assistant'
                          ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>{msg.content}</ReactMarkdown>
                          : <span>{msg.content}</span>
                        }
                        {msg.role === 'assistant' && msg.sources?.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--glass-border)' }}>
                            <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', alignSelf: 'center' }}>Sources</span>
                            {msg.sources.map((s, si) => (
                              <button key={si} onClick={() => { localStorage.setItem('dashboard_pending_item_select', String(s.source_id)); setActive?.(s.source_type === 'bookmark' ? 'bookmarks' : 'notes') }}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: '999px', cursor: 'pointer', background: 'rgba(107,92,231,0.08)', border: '1px solid rgba(107,92,231,0.15)', color: 'var(--accent)', fontSize: '0.7rem', fontWeight: 600 }}>
                                {s.source_type === 'bookmark' ? '🔖' : '📄'} {s.title || 'Untitled'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                    <div style={{ background: 'var(--bg)', border: '1.5px solid var(--glass-border)', borderRadius: '20px 20px 20px 6px', padding: '12px 18px', boxShadow: 'var(--glass-shadow)' }}>
                      <TypingDots />
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* ── Input bar ─────────────────────────────────────────────── */}
          <div style={{ padding: '16px 20px 20px', flexShrink: 0, background: 'var(--card)', borderTop: '1.5px solid var(--glass-border)' }}>
            <div style={{
              display: 'flex', alignItems: 'flex-end', gap: 10,
              background: 'var(--bg)', border: '1.5px solid var(--glass-border)',
              borderRadius: 24, padding: '8px 8px 8px 18px',
              boxShadow: '0 2px 20px rgba(0,0,0,0.06)',
              transition: 'border-color 0.2s',
            }}
              onFocusCapture={e => e.currentTarget.style.borderColor = 'rgba(107,92,231,0.4)'}
              onBlurCapture={e => e.currentTarget.style.borderColor = 'var(--glass-border)'}
            >
              <textarea
                rows={1}
                placeholder='Ask anything or give a command…'
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={onKey}
                disabled={loading}
                style={{
                  flex: 1, background: 'none', border: 'none', outline: 'none',
                  resize: 'none', fontSize: '0.9rem', color: 'var(--text)',
                  fontFamily: 'inherit', lineHeight: 1.5, maxHeight: 160, overflowY: 'auto',
                  padding: '4px 0',
                }}
              />
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button style={{
                  width: 38, height: 38, borderRadius: 16, border: '1px solid var(--glass-border)',
                  background: 'var(--card)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--text-muted)',
                }}>
                  <Mic size={16} />
                </button>
                {loading
                  ? <button onClick={stop} style={{ width: 38, height: 38, borderRadius: 16, background: '#ef4444', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><StopCircle size={16} /></button>
                  : <button onClick={() => send()} disabled={!input.trim()} style={{ width: 38, height: 38, borderRadius: 16, background: input.trim() ? 'linear-gradient(135deg, #6B5CE7, #8b74f5)' : 'var(--bg)', border: '1px solid var(--glass-border)', cursor: input.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', color: input.trim() ? '#fff' : 'var(--text-muted)', boxShadow: input.trim() ? '0 2px 12px rgba(107,92,231,0.3)' : 'none', transition: 'all 0.2s' }}><Send size={15} /></button>
                }
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline animations */}
      <style>{`
        @keyframes pulse { 0%,100%{transform:scale(1);box-shadow:0 8px 40px rgba(107,92,231,0.35)} 50%{transform:scale(1.04);box-shadow:0 12px 60px rgba(107,92,231,0.45)} }
        @keyframes typingPulse { 0%,80%,100%{transform:scale(0.6);opacity:0.4} 40%{transform:scale(1);opacity:1} }
        @keyframes spin { to{transform:rotate(360deg)} }
      `}</style>
    </PageTransition>
  )
}
