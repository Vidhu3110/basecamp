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
  History, MessageSquare, Trash2, Clock, Monitor, Eye, X
} from 'lucide-react'

// ─── Digital Clock ────────────────────────────────────────────────────────────
function DigitalClock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const pad = n => String(n).padStart(2, '0')
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      fontFamily: "'SF Mono','Fira Code',monospace",
      fontSize: '0.92rem', fontWeight: 600,
      color: 'var(--text-secondary)',
      background: 'var(--glass)',
      border: '1px solid var(--glass-border)',
      borderRadius: 8, padding: '4px 10px', letterSpacing: '0.05em',
    }}>
      <Clock size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
      <span style={{ color: 'var(--text)' }}>{pad(time.getHours())}</span>
      <span style={{ color: 'var(--accent)', opacity: time.getSeconds() % 2 === 0 ? 1 : 0.3 }}>:</span>
      <span style={{ color: 'var(--text)' }}>{pad(time.getMinutes())}</span>
      <span style={{ color: 'var(--accent)', opacity: time.getSeconds() % 2 === 0 ? 1 : 0.3 }}>:</span>
      <span style={{ color: 'var(--accent-3)' }}>{pad(time.getSeconds())}</span>
    </div>
  )
}

// ─── Custom markdown components ───────────────────────────────────────────────
function CodeBlock({ inline, children }) {
  const text = String(children).replace(/\n$/, '')
  const { toast } = useToast()
  if (inline) return (
    <code style={{
      background:'rgba(175,82,222,0.12)', color:'#d4a8ff',
      borderRadius:5, padding:'2px 6px',
      fontFamily:"'SF Mono','Fira Code',monospace", fontSize:'0.82em',
    }}>{children}</code>
  )
  return (
    <div style={{position:'relative', margin:'10px 0'}}>
      <pre style={{
        background:'rgba(0,0,0,0.35)', borderRadius:10, padding:'14px 16px',
        overflowX:'auto', margin:0, border:'1px solid rgba(255,255,255,0.07)',
      }}>
        <code style={{fontFamily:"'SF Mono','Fira Code',monospace", fontSize:'0.81rem', color:'#e2e8f0', lineHeight:1.65}}>{text}</code>
      </pre>
      <button
        onClick={() => navigator.clipboard.writeText(text).then(() => toast.success('Copied!'))}
        style={{
          position:'absolute', top:8, right:8,
          background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.12)',
          borderRadius:6, padding:'3px 8px', color:'var(--text-muted)',
          cursor:'pointer', fontSize:'0.7rem', display:'flex', alignItems:'center', gap:4,
        }}
      ><Copy size={10}/>copy</button>
    </div>
  )
}

const MD_COMPONENTS = {
  code: ({ node, inline, className, children, ...props }) => <CodeBlock inline={inline}>{children}</CodeBlock>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer"
       style={{color:'var(--accent)', textDecoration:'underline', textUnderlineOffset:'2px', display:'inline-flex', alignItems:'center', gap:3}}>
      {children}<ExternalLink size={10} style={{flexShrink:0, opacity:0.7}}/>
    </a>
  ),
  h1: ({ children }) => <h1 style={{fontSize:'1.05rem', fontWeight:700, margin:'14px 0 6px', color:'var(--text)', borderBottom:'1px solid var(--glass-border)', paddingBottom:6}}>{children}</h1>,
  h2: ({ children }) => <h2 style={{fontSize:'0.97rem', fontWeight:600, margin:'12px 0 4px', color:'var(--text)'}}>{children}</h2>,
  h3: ({ children }) => <h3 style={{fontSize:'0.9rem',  fontWeight:600, margin:'10px 0 4px', color:'var(--text-secondary)'}}>{children}</h3>,
  p:  ({ children }) => <p  style={{margin:'0 0 8px', lineHeight:1.7}}>{children}</p>,
  ul: ({ children }) => <ul style={{paddingLeft:20, margin:'4px 0 8px', lineHeight:1.75}}>{children}</ul>,
  ol: ({ children }) => <ol style={{paddingLeft:20, margin:'4px 0 8px', lineHeight:1.75}}>{children}</ol>,
  li: ({ children }) => <li style={{marginBottom:3}}>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote style={{
      borderLeft:'3px solid var(--accent)', paddingLeft:12, margin:'8px 0',
      color:'var(--text-secondary)', fontStyle:'italic', opacity:0.9,
    }}>{children}</blockquote>
  ),
  hr: () => <hr style={{border:'none', borderTop:'1px solid var(--glass-border)', margin:'14px 0'}}/>,
  strong: ({ children }) => <strong style={{fontWeight:700, color:'var(--text)'}}>{children}</strong>,
  em: ({ children }) => <em style={{color:'var(--text-secondary)'}}>{children}</em>,
  table: ({ children }) => (
    <div style={{overflowX:'auto', margin:'10px 0', borderRadius:8, border:'1px solid var(--glass-border)'}}>
      <table style={{width:'100%', borderCollapse:'collapse', fontSize:'0.82rem'}}>{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead style={{background:'rgba(255,255,255,0.04)'}}>{children}</thead>,
  th: ({ children }) => <th style={{padding:'8px 12px', borderBottom:'1px solid var(--glass-border)', textAlign:'left', fontWeight:600, color:'var(--text)', whiteSpace:'nowrap'}}>{children}</th>,
  td: ({ children }) => <td style={{padding:'7px 12px', borderBottom:'1px solid rgba(255,255,255,0.04)', color:'var(--text-secondary)'}}>{children}</td>,
}

const BASE_SUGGESTED = [
  { icon: Sparkles,     text: "Give me my full daily briefing",           color: '#a855f7', topic: null },
  { icon: CheckSquare,  text: "What are my high priority tasks?",          color: '#34C759', topic: 'todos' },
  { icon: Code2,        text: "Summarize my LeetCode progress",            color: '#FF9500', topic: 'leetcode' },
  { icon: FlameIcon,    text: "Log all my habits for today",               color: '#ef4444', topic: 'habits' },
  { icon: BookOpen,     text: "How ready am I for my next interview?",   color: '#3b82f6', topic: 'interview' },
  { icon: Layers,       text: "Create 5 BGP flashcards for me",            color: '#8b5cf6', topic: 'flashcards' },
  { icon: FileText,     text: "Write a journal entry about today",         color: '#6366f1', topic: 'journal' },
  { icon: Mail,         text: "Any interview emails?",                     color: '#007AFF', topic: 'gmail' },
  { icon: Plus,         text: 'Add todo: Review system design notes',      color: '#FF3B30', topic: 'todos' },
  { icon: ClipboardList,text: "What's left on my prep checklist?",         color: '#10b981', topic: 'prep' },
  { icon: NotebookPen,  text: "Show me my recent journal entries",         color: '#6366f1', topic: 'journal' },
  { icon: Code2,        text: "Add a new LeetCode problem I solved",       color: '#FF9500', topic: 'leetcode' },
  { icon: Layers,       text: "Quiz me on my flashcards",                  color: '#8b5cf6', topic: 'flashcards' },
]

// Build suggestions prioritizing user's top topics
function buildSuggestions(topTopics = []) {
  if (!topTopics.length) return BASE_SUGGESTED.slice(0, 10)
  const prioritized = BASE_SUGGESTED.filter(s => s.topic && topTopics.includes(s.topic))
  const rest = BASE_SUGGESTED.filter(s => !s.topic || !topTopics.includes(s.topic))
  return [...prioritized, ...rest].slice(0, 10)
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
- ✅ Interview Prep Checklist (view, mark items done)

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
  get_prep: ClipboardList, toggle_prep_item: ClipboardList,
  create_todo: Plus, update_todo: CheckSquare, delete_todo: CheckSquare,
  create_note: Plus, update_note: FileText, delete_note: FileText,
  create_leetcode: Plus, update_leetcode: Code2, delete_leetcode: Code2,
  create_bookmark: Plus, delete_bookmark: Bookmark,
}

const TOOL_LABELS = {
  get_todos: "Fetching tasks", get_notes: "Fetching notes",
  get_note_content: "Reading note", get_leetcode: "Fetching LeetCode",
  get_bookmarks: "Fetching bookmarks", get_stats: "Fetching stats",
  get_emails: "Reading emails", get_full_context: "Loading full dashboard context",
  get_habits: "Fetching habits", log_habit_today: "Logging habit", create_habit: "Creating habit",
  get_journal: "Reading journal", write_journal: "Writing journal entry",
  get_flashcards: "Fetching flashcards", create_flashcard: "Creating flashcard", create_flashcards_bulk: "Creating flashcards",
  get_prep: "Fetching prep checklist", toggle_prep_item: "Updating prep item",
  create_todo: "Creating task", update_todo: "Updating task", delete_todo: "Deleting task",
  create_note: "Creating note", update_note: "Updating note", delete_note: "Deleting note",
  create_leetcode: "Adding LC problem", update_leetcode: "Updating LC", delete_leetcode: "Deleting LC",
  create_bookmark: "Saving bookmark", delete_bookmark: "Deleting bookmark",
}

function ToolCallBadge({ call }) {
  const [open, setOpen] = useState(false)
  const Icon = TOOL_ICONS[call.name] || Wrench
  const isWrite = call.name.startsWith('create_') || call.name.startsWith('update_') || call.name.startsWith('delete_')
  const statusIcon = call.status === 'done'
    ? <CheckCircle2 size={13} style={{ color: '#34C759' }} />
    : call.status === 'error'
    ? <AlertCircle size={13} style={{ color: '#FF3B30' }} />
    : <span className="tool-spinner" />
  return (
    <div className={`tool-badge ${isWrite ? 'tool-write' : 'tool-read'}`} onClick={() => call.summary && setOpen(o=>!o)}>
      <div className="tool-badge-header">
        {statusIcon}
        <Icon size={13} />
        <span className="tool-badge-label">{TOOL_LABELS[call.name] || call.name}</span>
        {call.summary && call.status === 'done' && (
          <>
            <span className="tool-badge-summary">— {call.summary}</span>
            {open ? <ChevronDown size={11}/> : <ChevronRight size={11}/>}
          </>
        )}
      </div>
    </div>
  )
}

function TypingDots() {
  return (
    <div style={{ display:'flex', gap:'5px', padding:'4px 2px', alignItems:'center' }}>
      {[0,1,2].map(i => (
        <div key={i} className="typing-dot" style={{
          width:'7px', height:'7px', borderRadius:'50%',
          background:'var(--text-muted)'
        }}/>
      ))}
    </div>
  )
}

export default function AIPage({ setActive }) {
  const { toast } = useToast()
  const [activeTab, setActiveTab]   = useState('chat')  // 'chat' | 'history'
  const [messages, setMessages]     = useState([])
  const [input, setInput]           = useState('')
  const [loading, setLoading]       = useState(false)
  const [modelsData, setModelsData] = useState(null)
  const [selectedProvider, setSelectedProvider] = useState(localStorage.getItem('ai_provider') || '')
  const [selectedModel, setSelectedModel]       = useState(localStorage.getItem('ai_model') || '')
  const [localRec, setLocalRec]     = useState(null)
  const [conversations, setConversations] = useState([])  // history list
  const [historyLoading, setHistoryLoading] = useState(false)
  const [currentConvId, setCurrentConvId]   = useState(null)  // id of active conversation
  const [userPatterns, setUserPatterns]     = useState({ top_topics: [] })
  
  const [useContextEnabled, setUseContextEnabled] = useState(true)
  const [showContextPreview, setShowContextPreview] = useState(false)
  const [scrapedText, setScrapedText] = useState('')
  const [scrapedPageName, setScrapedPageName] = useState('')

  // Load screen context on mount (which was saved by the previous page)
  useEffect(() => {
    const text = localStorage.getItem('dashboard_last_page_context') || ''
    const name = localStorage.getItem('dashboard_last_page_name') || ''
    setScrapedText(text)
    setScrapedPageName(name)
  }, [])
  const bottomRef    = useRef(null)
  const abortRef     = useRef(null)
  const messagesRef  = useRef([])   // mirrors messages state — always current, no stale closure
  const convIdRef    = useRef(null) // mirrors currentConvId — avoids stale closure in send()
  // ── Streaming batch: accumulate deltas in a ref, flush once per rAF frame ──
  const streamBuf   = useRef('')
  const flushFrame  = useRef(null)

  const suggestions = buildSuggestions(userPatterns.top_topics)

  // Keep refs in sync with state
  useEffect(() => { messagesRef.current = messages }, [messages])
  useEffect(() => { convIdRef.current = currentConvId }, [currentConvId])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  // ── Load models + patterns on mount ────────────────────────────────────────
  useEffect(() => {
    let alive = true
    const token = localStorage.getItem('dashboard_token')
    const headers = token ? { Authorization: `Bearer ${token}` } : {}

    Promise.all([
      fetch('/api/ai/models', { headers }).then(r => r.ok ? r.json() : Promise.reject(r.status)),
      fetch('/api/ai/local-recommendation', { headers }).then(r => r.ok ? r.json() : Promise.reject(r.status)),
      fetch('/api/ai/patterns', { headers }).then(r => r.ok ? r.json() : Promise.resolve({ top_topics: [] })),
    ])
      .then(([modelInfo, rec, patterns]) => {
        if (!alive) return
        setModelsData(modelInfo)
        setLocalRec(rec)
        setUserPatterns(patterns)

        const provider = selectedProvider || modelInfo.current_provider || ''
        const p = modelInfo.providers?.find(x => x.id === provider)
        const fallbackModel = selectedModel || p?.default_model || modelInfo.current_model || ''

        setSelectedProvider(provider)
        setSelectedModel(fallbackModel)
      })
      .catch(() => {
        if (alive) toast.error('Failed to load AI model metadata')
      })

    return () => { alive = false }
  }, [])

  // ── Load conversation history when History tab opened ──────────────────────
  useEffect(() => {
    if (activeTab !== 'history') return
    const token = localStorage.getItem('dashboard_token')
    setHistoryLoading(true)
    fetch('/api/ai/conversations', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : [])
      .then(data => setConversations(data))
      .catch(() => {})
      .finally(() => setHistoryLoading(false))
  }, [activeTab])

  // ── Save conversation to backend ───────────────────────────────────────────
  const saveConversation = useCallback(async (msgs, convId) => {
    if (msgs.length < 2) return convId  // need at least user+assistant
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
        return data.id
      }
    } catch { /* silent */ }
    return convId
  }, [])

  // ── Load a past conversation into chat ─────────────────────────────────────
  const loadConversation = useCallback(async (convId) => {
    const token = localStorage.getItem('dashboard_token')
    try {
      const res = await fetch(`/api/ai/conversations/${convId}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) return
      const data = await res.json()
      const loaded = (data.messages || []).map(m => ({
        role: m.role,
        content: m.content || '',
        toolCalls: [],
      }))
      setMessages(loaded)
      setCurrentConvId(data.id)
      setActiveTab('chat')
      toast.info('Conversation loaded')
    } catch { toast.error('Failed to load conversation') }
  }, [toast])

  // ── Delete a past conversation ─────────────────────────────────────────────
  const deleteConversation = useCallback(async (convId) => {
    const token = localStorage.getItem('dashboard_token')
    try {
      await fetch(`/api/ai/conversations/${convId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      setConversations(prev => prev.filter(c => c.id !== convId))
      if (currentConvId === convId) setCurrentConvId(null)
    } catch { toast.error('Failed to delete') }
  }, [currentConvId, toast])

  useEffect(() => {
    if (selectedProvider) localStorage.setItem('ai_provider', selectedProvider)
  }, [selectedProvider])

  useEffect(() => {
    if (selectedModel) localStorage.setItem('ai_model', selectedModel)
  }, [selectedModel])

  const providerConfig = modelsData?.providers?.find(p => p.id === selectedProvider)
  const providerModels = providerConfig?.models || []

  const addAssistantChunk = useCallback((delta) => {
    streamBuf.current += delta
    if (flushFrame.current) return          // already scheduled
    flushFrame.current = requestAnimationFrame(() => {
      flushFrame.current = null
      const chunk = streamBuf.current
      streamBuf.current = ''
      if (!chunk) return
      setMessages(prev => {
        const last = prev[prev.length - 1]
        if (last?.role === 'assistant') {
          return [...prev.slice(0,-1), { ...last, content: last.content + chunk }]
        }
        return [...prev, { role:'assistant', content: chunk, toolCalls:[] }]
      })
    })
  }, [])

  const upsertToolCall = useCallback((id, patch) => {
    setMessages(prev => {
      const copy = [...prev]
      let idx = copy.length - 1
      // find last assistant message, or push one
      while (idx >= 0 && copy[idx].role !== 'assistant') idx--
      if (idx < 0) {
        copy.push({ role:'assistant', content:'', toolCalls:[] })
        idx = copy.length - 1
      }
      const aiMsg = copy[idx]
      const tc    = aiMsg.toolCalls || []
      const ei    = tc.findIndex(t => t.id === id)
      const next  = ei >= 0
        ? tc.map((t,i) => i===ei ? {...t,...patch} : t)
        : [...tc, { id, status:'pending', ...patch }]
      copy[idx] = { ...aiMsg, toolCalls: next }
      return copy
    })
  }, [])

  const send = useCallback(async (text) => {
    const userText = (text ?? input).trim()
    if (!userText || loading) return
    setInput('')
    const userMsg = { role:'user', content: userText }
    setMessages(prev => [...prev, userMsg])
    setLoading(true)
    const history = [...messages, userMsg].map(({ role, content }) => ({ role, content }))
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const systemPrompt = SYSTEM
        + (useContextEnabled && scrapedText ? `\n\nUSER'S ON-SCREEN DATA (Use this context if they ask about what is currently visible or open on screen): """\n${scrapedText}\n"""` : '')

      const token = localStorage.getItem('dashboard_token')
      const res = await fetch('/api/ai/agent', {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'Authorization':`Bearer ${token}` },
        body: JSON.stringify({
          messages: history,
          system: systemPrompt,
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
        signal: controller.signal,
      })
      if (!res.ok) {
        const err = await res.json().catch(()=>({}))
        throw new Error(err.detail || `HTTP ${res.status}`)
      }
      const reader = res.body.getReader()
      const dec    = new TextDecoder()
      let buf = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream:true })
        const lines = buf.split('\n')
        buf = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (raw === '[DONE]') { setLoading(false); return }
          let evt
          try { evt = JSON.parse(raw) } catch { continue }
          switch (evt.type) {
            case 'sources':
              setMessages(prev => {
                const copy = [...prev]
                let idx = copy.length - 1
                while (idx >= 0 && copy[idx].role !== 'assistant') idx--
                if (idx < 0) {
                  copy.push({ role: 'assistant', content: '', toolCalls: [], sources: evt.sources })
                } else {
                  copy[idx] = { ...copy[idx], sources: evt.sources }
                }
                return copy
              })
              break
            case 'tool_call':
              if (evt.name === 'open_dashboard_page') {
                const args = evt.args || {}
                if (args.page) {
                  if (args.item_id) {
                    localStorage.setItem('dashboard_pending_item_select', args.item_id)
                  }
                  setActive?.(args.page)
                }
              }
              upsertToolCall(evt.id, { name: evt.name, args: evt.args, status:'pending' }); break
            case 'tool_result':
              upsertToolCall(evt.id, { status: evt.summary?.startsWith('⚠') ? 'error' : 'done', summary: evt.summary }); break
            case 'delta':
              addAssistantChunk(evt.delta); break
            case 'error':
              toast.error(evt.message || 'AI error'); setLoading(false); return
          }
        }
      }
    } catch(e) {
      if (e.name !== 'AbortError') toast.error(e.message || 'Failed to reach AI')
    } finally {
      setLoading(false)
      // Use refs to read latest state — avoids stale closures and StrictMode double-calls
      const latestMsgs = messagesRef.current
      const latestConvId = convIdRef.current
      if (latestMsgs.length >= 2) {
        saveConversation(latestMsgs, latestConvId).then(newId => {
          if (newId && newId !== latestConvId) {
            setCurrentConvId(newId)
            convIdRef.current = newId
          }
        })
      }
    }
  }, [input, loading, messages, addAssistantChunk, upsertToolCall, toast, selectedProvider, selectedModel, saveConversation, useContextEnabled, scrapedText])

  const stop  = () => { abortRef.current?.abort(); setLoading(false) }
  const reset = () => {
    stop()
    setMessages([])
    setCurrentConvId(null)
    messagesRef.current = []
    convIdRef.current = null
    toast.info('Conversation cleared')
  }
  const onKey = (e) => { if (e.key==='Enter' && !e.shiftKey) { e.preventDefault(); send() } }

  return (
    <PageTransition>
      <div className="ai-page">
      <div className="ai-header">
        <div style={{ display:'flex', alignItems:'center', gap:'10px', flexWrap:'wrap' }}>
          <Sparkles size={20} style={{ color:'var(--accent)' }} />
          <h2 style={{ margin:0, fontSize:'1.15rem', fontWeight:600 }}>AI Assistant</h2>
          <span className="ai-model-badge">{selectedModel || 'Select model'} · 15 tools</span>
          <DigitalClock />
        </div>
        <div style={{display:'flex', gap:8, alignItems:'center'}}>
          <select
            value={selectedProvider}
            onChange={(e) => {
              const nextProvider = e.target.value
              setSelectedProvider(nextProvider)
              const nextConfig = modelsData?.providers?.find(p => p.id === nextProvider)
              const nextModel = nextConfig?.default_model || nextConfig?.models?.[0]?.id || ''
              setSelectedModel(nextModel)
            }}
            style={{
              background:'var(--glass)', color:'var(--text)', border:'1px solid var(--glass-border)',
              borderRadius:10, padding:'7px 9px', fontSize:'0.78rem', minWidth:110,
            }}
          >
            {(modelsData?.providers || []).map(p => (
              <option key={p.id} value={p.id}>{p.id}{p.configured ? '' : ' (no key)'}</option>
            ))}
          </select>

          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            style={{
              background:'var(--glass)', color:'var(--text)', border:'1px solid var(--glass-border)',
              borderRadius:10, padding:'7px 9px', fontSize:'0.78rem', minWidth:210,
            }}
          >
            {providerModels.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>

          {localRec?.recommended && (
            <button
              className="btn btn-glass py-1.5 px-2.5 text-xs"
              title={`Use recommended local model (${localRec.recommended.model})`}
              onClick={() => {
                setSelectedProvider(localRec.recommended.provider)
                setSelectedModel(localRec.recommended.model)
                toast.success(`Using local recommendation: ${localRec.recommended.model}`)
              }}
            >
              Local
            </button>
          )}

          <button className="icon-btn" onClick={reset} title="Clear chat"><RotateCcw size={16}/></button>
        </div>
      </div>

      {/* ── Tab nav ─────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', gap: 4, padding: '0 16px 0',
        borderBottom: '1px solid var(--glass-border)',
        background: 'var(--glass)',
      }}>
        {[
          { id: 'chat',    label: 'Chat',    icon: MessageSquare },
          { id: 'history', label: 'History', icon: History },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 14px', border: 'none', cursor: 'pointer',
              background: 'none', fontSize: '0.82rem', fontWeight: 500,
              color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
              marginBottom: -1, transition: 'color 0.15s',
            }}
          >
            <tab.icon size={14}/>{tab.label}
            {tab.id === 'history' && conversations.length > 0 && (
              <span style={{
                background: 'rgba(168,85,247,0.2)', color: '#a855f7',
                borderRadius: 10, padding: '1px 6px', fontSize: '0.7rem', fontWeight: 600,
              }}>{conversations.length}</span>
            )}
          </button>
        ))}
        {userPatterns.top_topics?.length > 0 && activeTab === 'chat' && (
          <div style={{
            marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6,
            padding: '0 4px', fontSize: '0.72rem', color: 'var(--text-muted)',
          }}>
            <Sparkles size={11} style={{ color: '#a855f7' }}/>
            Focus:
            {userPatterns.top_topics.slice(0, 3).map(t => (
              <span key={t} style={{
                background: 'rgba(168,85,247,0.12)', color: '#c084fc',
                borderRadius: 6, padding: '2px 7px', fontSize: '0.7rem',
              }}>{t}</span>
            ))}
          </div>
        )}
      </div>

      {/* ── History Panel ───────────────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          {historyLoading ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', fontSize: '0.85rem' }}>
              Loading history…
            </div>
          ) : conversations.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '60px 0' }}>
              <History size={36} style={{ opacity: 0.25, marginBottom: 12 }}/>
              <div style={{ fontSize: '0.85rem' }}>No conversation history yet.</div>
              <div style={{ fontSize: '0.78rem', marginTop: 4 }}>Start chatting and your conversations will be saved here.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 760, margin: '0 auto' }}>
              {conversations.map(conv => (
                <div key={conv.id} style={{
                  background: 'var(--glass)', border: '1px solid var(--glass-border)',
                  borderRadius: 12, padding: '12px 14px',
                  display: 'flex', alignItems: 'flex-start', gap: 12,
                  cursor: 'pointer', transition: 'border-color 0.15s',
                }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(168,85,247,0.4)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--glass-border)'}
                >
                  <MessageSquare size={16} style={{ color: '#a855f7', flexShrink: 0, marginTop: 2 }}/>
                  <div style={{ flex: 1, minWidth: 0 }} onClick={() => loadConversation(conv.id)}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)', marginBottom: 3,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {conv.title}
                    </div>
                    {conv.summary && (
                      <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginBottom: 5,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {conv.summary}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {new Date(conv.updated_at).toLocaleString(undefined, { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })}
                      </span>
                      {conv.topics?.map(t => (
                        <span key={t} style={{
                          background: 'rgba(168,85,247,0.1)', color: '#c084fc',
                          borderRadius: 5, padding: '1px 6px', fontSize: '0.68rem',
                        }}>{t}</span>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); deleteConversation(conv.id) }}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'var(--text-muted)', padding: 4, borderRadius: 6,
                      opacity: 0.5, transition: 'opacity 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '0.5'}
                    title="Delete conversation"
                  >
                    <Trash2 size={14}/>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Chat Panel ──────────────────────────────────────────────────── */}
      {activeTab === 'chat' && (<>
      <div className="ai-messages">
        {messages.length === 0 && (
          <div className="ai-welcome">
            <Sparkles size={36} style={{ color:'var(--accent)', marginBottom:'12px' }}/>
            <p style={{ color:'var(--text-secondary)', marginBottom:'24px', textAlign:'center', lineHeight:1.6 }}>
              I can read <em>and write</em> everything in your dashboard —<br/>
              tasks, habits, journal, flashcards, prep checklist, notes, LeetCode &amp; more.<br/>
              Ask anything or give me a command.
            </p>

            {localRec?.system && (
              <div style={{
                width:'100%', maxWidth:760, margin:'0 auto 18px',
                border:'1px solid var(--glass-border)', borderRadius:12,
                background:'rgba(255,255,255,0.03)', padding:'10px 12px',
                textAlign:'left',
              }}>
                <div style={{fontSize:'0.78rem', color:'var(--text-secondary)', marginBottom:5}}>
                  Local Model Recommendation
                </div>
                <div style={{fontSize:'0.8rem', color:'var(--text)'}}>
                  RAM: <strong>{localRec.system.ram_gb || 'Unknown'} GB</strong>
                  {' · '}
                  GPU: <strong>{(localRec.system.gpus || []).map(g => `${g.name} (${g.vram_gb} GB)`).join(', ') || 'Not detected'}</strong>
                </div>
                <div style={{fontSize:'0.8rem', color:'var(--text)', marginTop:4}}>
                  Recommended: <strong>{localRec.recommended?.model}</strong> ({localRec.recommended?.provider})
                </div>
                <div style={{fontSize:'0.76rem', color:'var(--text-secondary)', marginTop:4}}>
                  {localRec.recommended?.why}
                </div>
              </div>
            )}

            {userPatterns.top_topics?.length > 0 && (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 10, textAlign: 'center' }}>
                <Sparkles size={11} style={{ color: '#a855f7', verticalAlign: 'middle', marginRight: 4 }}/>
                Suggestions tailored to your focus areas
              </div>
            )}

            <div className="ai-suggestions">
              {suggestions.map((s,i) => (
                <button key={i} className="suggestion-chip" onClick={()=>send(s.text)}>
                  <s.icon size={14} style={{ color:s.color, flexShrink:0 }}/>
                  <span>{s.text}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg,i) => (
          <div key={i} className={`ai-message ${msg.role}`}>
            {msg.role === 'assistant' && msg.toolCalls?.length > 0 && (
              <div className="tool-calls-block">
                {msg.toolCalls.map(tc => <ToolCallBadge key={tc.id} call={tc}/>)}
              </div>
            )}
            {msg.content && (
              <div className={`ai-bubble ${msg.role}`}>
                {msg.role === 'assistant'
                  ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>{msg.content}</ReactMarkdown>
                  : <span>{msg.content}</span>
                }
                {msg.role === 'assistant' && msg.sources?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid var(--glass-border)' }}>
                    <span style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', alignSelf: 'center' }}>Sources</span>
                    {msg.sources.map((s, si) => (
                      <button
                        key={si}
                        onClick={() => {
                          localStorage.setItem('dashboard_pending_item_select', String(s.source_id))
                          setActive?.(s.source_type === 'bookmark' ? 'bookmarks' : s.source_type === 'hld-note' ? 'hld' : 'notes')
                        }}
                        title={s.content?.slice(0, 200)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '5px',
                          padding: '3px 9px', borderRadius: '999px', cursor: 'pointer',
                          background: 'var(--accent-light)', border: '1px solid var(--glass-border)',
                          color: 'var(--accent)', fontSize: '0.7rem', fontWeight: 600,
                        }}
                      >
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
          <div className="ai-message assistant">
            <div className="ai-bubble assistant"><TypingDots/></div>
          </div>
        )}
        <div ref={bottomRef}/>
      </div>

      {/* Screen Context Control Panel */}
      {scrapedPageName && (
        <div style={{
          padding: '8px 20px',
          background: 'rgba(var(--accent-rgb), 0.05)',
          borderTop: '1px solid var(--glass-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.78rem',
          color: 'var(--text-secondary)',
          gap: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Monitor size={14} style={{ color: useContextEnabled && scrapedText ? 'var(--accent)' : 'var(--text-muted)', flexShrink: 0 }} />
            <span style={{
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              fontWeight: useContextEnabled && scrapedText ? 600 : 400,
              color: useContextEnabled && scrapedText ? 'var(--text)' : 'var(--text-muted)'
            }}>
              {useContextEnabled && scrapedText ? `On-Screen Context: ${scrapedPageName} (scraped on last page)` : `On-Screen Context disabled`}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
            {scrapedText && (
              <button 
                onClick={() => setShowContextPreview(p => !p)} 
                style={{
                  background: 'rgba(var(--accent-rgb), 0.06)', border: '1px solid var(--glass-border)', 
                  color: 'var(--accent)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
                  padding: '4px 10px', borderRadius: 8, transition: 'all 0.2s',
                  fontSize: '0.74rem', fontWeight: 500,
                }}
                className="hover:bg-[rgba(var(--accent-rgb),0.12)] text-xs"
              >
                <Eye size={13} />
                {showContextPreview ? 'Hide Scanned' : 'Preview Scanned'}
              </button>
            )}
            
            <button 
              disabled={true} 
              title="Rescan is only available while viewing other pages with the floating drawer"
              style={{
                background: 'none', border: 'none', color: 'var(--text-muted)', 
                cursor: 'not-allowed', display: 'flex', alignItems: 'center', gap: 3,
                padding: '2px 4px', opacity: 0.5,
                fontSize: '0.74rem',
              }}
            >
              <RotateCcw size={11} />
              Rescan (Active Page only)
            </button>

            {/* Toggle Switch */}
            <label style={{
              position: 'relative', display: 'inline-block', width: 28, height: 16,
              cursor: 'pointer', flexShrink: 0
            }}>
              <input 
                type="checkbox" 
                checked={useContextEnabled}
                onChange={(e) => setUseContextEnabled(e.target.checked)}
                style={{ opacity: 0, width: 0, height: 0 }} 
              />
              <span style={{
                position: 'absolute', cursor: 'pointer', inset: 0,
                backgroundColor: useContextEnabled && scrapedText ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
                borderRadius: 34, transition: '0.2s',
                border: '1px solid var(--glass-border)'
              }}>
                <span style={{
                  position: 'absolute', content: '""', height: 12, width: 12,
                  left: useContextEnabled && scrapedText ? 13 : 2, bottom: 1,
                  backgroundColor: useContextEnabled && scrapedText ? '#00111c' : 'var(--text-muted)',
                  borderRadius: '50%', transition: '0.2s'
                }} />
              </span>
            </label>
          </div>
        </div>
      )}

      {/* Context Preview Modal */}
      {showContextPreview && scrapedText && (
        <div style={{
          position: 'relative', margin: '0 20px 10px',
          background: 'rgba(0, 0, 0, 0.2)', border: '1px solid var(--glass-border)',
          borderRadius: 12, padding: 14,
          maxHeight: 180, overflowY: 'auto',
          animation: 'floatUp 0.15s ease-out'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, borderBottom: '1px solid var(--glass-border)', paddingBottom: 6 }}>
            <span style={{ fontWeight: 600, fontSize: '0.78rem', color: 'var(--text)' }}>Scraped Screen Content ({scrapedPageName})</span>
            <button onClick={() => setShowContextPreview(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }} className="hover:text-foreground">
              <X size={13} />
            </button>
          </div>
          <pre style={{
            fontFamily: 'monospace', fontSize: '0.72rem', color: 'var(--text-secondary)',
            whiteSpace: 'pre-wrap', wordBreak: 'break-all', margin: 0,
            lineHeight: 1.45
          }}>
            {scrapedText}
          </pre>
        </div>
      )}

      <div className="ai-input-bar">
        <textarea
          className="ai-input"
          rows={1}
          placeholder='Ask anything or say "add task: …"'
          value={input}
          onChange={e=>setInput(e.target.value)}
          onKeyDown={onKey}
          disabled={loading}
        />
        {loading
          ? <button className="ai-send-btn stop" onClick={stop} title="Stop"><StopCircle size={18}/></button>
          : <button className="ai-send-btn" onClick={()=>send()} disabled={!input.trim()} title="Send"><Send size={18}/></button>
        }
      </div>
      </>)}
      </div>
    </PageTransition>
  )
}
