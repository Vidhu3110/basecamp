import { useState, useRef, useEffect, useCallback, memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Sparkles, Send, X, StopCircle, RotateCcw, Maximize2,
  Wrench, CheckCircle2, MessageSquare,
} from 'lucide-react'
import { useToast } from './Toast'

const PAGE_LABELS = {
  home: 'Overview', todos: 'Kanban', notes: 'Notes', leetcode: 'LeetCode',
  hld: 'System Design', bookmarks: 'Bookmarks', gmail: 'Gmail',
  editor: 'Code Editor', ai: 'AI Assistant', pomodoro: 'Pomodoro', habits: 'Habits',
  draw: 'Drawing Board', prep: 'Prep Checklist', 'dsa-topics': 'DSA Topics', journal: 'Journal', flashcards: 'Flashcards',
  documents: 'Documents', timetable: 'Timetable', profile: 'My Profile',
  'prep-hub': 'Prep Hub', goals: 'Goals', interview: 'Mock Interview',
}

const TOOL_LABELS = {
  get_todos: 'Fetching tasks', get_notes: 'Fetching notes', get_note_content: 'Reading note',
  get_leetcode: 'Fetching LeetCode', get_bookmarks: 'Fetching bookmarks',
  get_emails: 'Reading emails', get_full_context: 'Loading context',
  get_habits: 'Fetching habits', get_journal: 'Reading journal', get_flashcards: 'Fetching cards',
  get_prep: 'Fetching checklist', create_prep_item: 'Adding prep topic',
  create_prep_items_bulk: 'Adding prep topics', toggle_prep_item: 'Updating checklist',
  open_dashboard_page: 'Opening page',
  create_todo: 'Creating task', update_todo: 'Updating task', create_note: 'Creating note',
  update_note: 'Updating note', write_journal: 'Writing journal',
  create_flashcards_bulk: 'Creating flashcards', log_habit_today: 'Logging habit',
}

const PAGE_CONTEXT = {
  home:       "The user is on the Home/Overview page looking at their dashboard summary.",
  habits:     "The user is on the Habits Tracker page. They likely want to log habits, check streaks, or create new habits.",
  goals:      "The user is on the Goals page. They may want to update goal progress, create goals, or check deadlines.",
  journal:    "The user is on the Journal page. Help them write entries, reflect on mood, or review past entries.",
  flashcards: "The user is on the Flashcards page. They likely want to create cards, study, or generate topic-specific flashcards.",
  prep:       "The user is on the Interview Prep Checklist. Help them add topics, track completion, and mark items done.",
  'dsa-topics': "The user is on the DSA Topic Selector. Help them pick random topics, track study progress, and manage their revise queue.",
  pomodoro:   "The user is on the Pomodoro Timer. Help with focus strategies and time management.",
  todos:      "The user is on the Kanban/Tasks page. Help manage, prioritize, or create tasks.",
  leetcode:   "The user is on the LeetCode tracker. Help with problem tracking, progress, and study strategies.",
  notes:      "The user is on the Notes page. Help create, find, or summarize notes.",
  hld:        "The user is on the System Design (HLD) page. Help with architecture concepts.",
  bookmarks:  "The user is on the Bookmarks page.",
  gmail:      "The user is on the Gmail/Emails page. Help find or summarize emails.",
  'prep-hub': "The user is on the Prep Hub — a unified interview prep dashboard. Summarize their weak patterns, goals progress, revision queue, and suggest what to study today.",
  interview:  "The user is on the Mock Interview page. Help them practice, evaluate answers, or pick topics to drill.",
  ai:         null,
}

const PAGE_SUGGESTIONS = {
  home:       ["Give me a full daily briefing", "What should I focus on today?", "How am I doing overall?"],
  habits:     ["Log all my habits for today", "What's my best habit streak?", "Add a new habit: Morning run"],
  goals:      ["How am I progressing on my goals?", "Update my LeetCode goal by 5", "Create a goal: 50 LC problems by July"],
  journal:    ["Create a note about today's study session", "Summarize my prep progress", "What should I review next?"],
  flashcards: ["Create 5 BGP flashcards", "Show cards I haven't mastered", "Generate TCP/IP flashcards"],
  prep:       ["What topics haven't I completed?", "Add BGP and OSPF to my checklist", "Mark OSPF as done"],
  pomodoro:   ["What should I focus on next session?", "Create a todo for my next task", "How many sessions should I do today?"],
  todos:      ["What are my high priority tasks?", "Add todo: Review system design", "Mark all in-progress as done"],
  leetcode:   ["How many problems have I solved?", "Add Two Sum to my list", "What should I practice next?"],
  notes:      ["List all my notes", "Create a note about BGP", "Search my notes for OSPF"],
  hld:        ["Explain CAP theorem", "Create a note on microservices", "What design patterns should I know?"],
  'prep-hub': ["What should I study today?", "Summarize my weak patterns", "How am I doing on prep overall?"],
  interview:  ["Give me a medium DP question", "Evaluate my last mock score", "What topics should I mock next?"],
  gmail:      ["Any interview emails?", "Summarize my recent emails", "Any emails from recruiters?"],
}

const SYSTEM_BASE = `You are an intelligent personal assistant embedded in "Base Camp" — a productivity dashboard for a software/systems engineer preparing for technical interviews.

You have FULL access to ALL dashboard data and can read AND write: todos, notes, LeetCode problems, bookmarks, emails, habits, goals, journal entries, flashcards, and the interview prep checklist.

## NAVIGATION — HIGHEST PRIORITY RULE
If the user's message contains ANY of: "open", "go to", "show", "navigate", "take me to", "switch to", "open up" — referring to a page name — you MUST call open_dashboard_page IMMEDIATELY as your FIRST and ONLY action. Do NOT call any other tool. Do NOT create notes or todos. Just call open_dashboard_page.

Page name → page_id mapping (use EXACTLY these IDs):
- home / overview / dashboard → "home"
- notes / note → "notes"
- todos / tasks / kanban → "todos"
- leetcode / lc / problems → "leetcode"
- system design / hld / high level design → "hld"
- bookmarks → "bookmarks"
- gmail / email / emails → "gmail"
- habits / habit tracker → "habits"
- goals → "goals"
- journal / diary → "journal"
- flashcards / cards → "flashcards"
- prep / checklist / interview prep → "prep"
- pomodoro / timer / focus → "pomodoro"
- code editor / editor → "editor"
- drawing / draw / whiteboard → "draw"
- documents / docs → "documents"
- timetable / schedule → "timetable"
- profile / settings → "profile"

## Core Rules (IMPORTANT for all models, especially local Ollama):
1. ALWAYS call the relevant get_* tool BEFORE answering any question about current data. Never guess from memory.
2. For any write (create/update), call the tool, then give a short confirmation with what happened.
3. Daily briefings / "how am I doing" / status questions → call get_full_context first.
4. Flashcards: always use create_flashcards_bulk (aim for high-quality 5-10 cards).
5. Be concise, direct, technical. Use short bullets or numbered lists. No fluff, no "Sure!", no apologies.
6. When using tools, output the function call in the exact required format. Do not explain before calling.
7. If a tool fails or data is missing, say so briefly and suggest next step.
8. For Ollama/local models: keep reasoning internal; output clean, actionable responses only.

Today is ${new Date().toDateString()}.`

const MD_COMPONENTS = {
  p: ({ children }) => <p className="floating-ai-md-p">{children}</p>,
  ul: ({ children }) => <ul className="floating-ai-md-ul">{children}</ul>,
  ol: ({ children }) => <ol className="floating-ai-md-ol">{children}</ol>,
  li: ({ children }) => <li className="floating-ai-md-li">{children}</li>,
  strong: ({ children }) => <strong className="floating-ai-md-strong">{children}</strong>,
  code: ({ inline, children }) => inline
    ? <code className="floating-ai-md-code-inline">{children}</code>
    : <pre className="floating-ai-md-pre"><code>{children}</code></pre>,
  h1: ({ children }) => <div className="floating-ai-md-h1">{children}</div>,
  h2: ({ children }) => <div className="floating-ai-md-h2">{children}</div>,
  h3: ({ children }) => <div className="floating-ai-md-h3">{children}</div>,
}

const REMOVED_PAGE_REDIRECT = {
  journal: 'notes',
  'ai-planner': 'timetable',
  expenses: 'home',
  media: 'home',
  sleep: 'home',
  'cook-tracker': 'home',
}

function handleDashboardNavigation(args, onNavigate) {
  const raw = args?.page_id || args?.page
  if (!raw) return
  const page = REMOVED_PAGE_REDIRECT[raw] || raw
  if (args.item_id) {
    localStorage.setItem('dashboard_pending_item_select', args.item_id)
  }
  onNavigate?.(page)
}


function ToolBadge({ call }) {
  const isWrite = call.name.startsWith('create_') || call.name.startsWith('update_') || call.name.startsWith('delete_')
  const statusIcon = call.status === 'done'
    ? <CheckCircle2 size={12} className="floating-ai-tool-done" />
    : <span className="tool-spinner" />
  return (
    <div className={`tool-badge floating-ai-tool-badge ${isWrite ? 'tool-write' : 'tool-read'}`}>
      <div className="tool-badge-header">
        {statusIcon}
        <Wrench size={12} />
        <span className="tool-badge-label">{TOOL_LABELS[call.name] || call.name.replace(/_/g, ' ')}</span>
        {call.summary && call.status === 'done' && (
          <span className="tool-badge-summary">— {call.summary}</span>
        )}
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="floating-ai-typing">
      {[0, 1, 2].map(i => (
        <div key={i} className="typing-dot floating-ai-typing-dot" />
      ))}
    </div>
  )
}

// Maps a page ID to the API endpoint that fetches its data
const PAGE_DATA_ENDPOINT = {
  todos:      '/api/todos',
  notes:      '/api/notes',
  leetcode:   '/api/leetcode',
  bookmarks:  '/api/bookmarks',
  habits:     '/api/habits',
  goals:      '/api/goals',
  journal:    '/api/journal',
  flashcards: '/api/flashcards',
  prep:       '/api/prep',
  'dsa-topics': '/api/dsa-topics',
  gmail:      '/api/gmail/emails',
  expenses:   '/api/expenses',
  media:      '/api/media',
  sleep:      '/api/sleep',

}

function FloatingAI({ active, onNavigate }) {
  const { toast } = useToast()
  const [open, setOpen]         = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [screenData, setScreenData] = useState(null)
  const [aiInfo, setAiInfo] = useState(null)  // current provider + model for display
  const msgsRef                 = useRef(null)
  const abortRef                = useRef(null)
  const inputRef                = useRef(null)
  const streamBuf               = useRef('')
  const flushFrame              = useRef(null)

  const scrollToBottom = useCallback(() => {
    const el = msgsRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  useEffect(() => {
    if (open) scrollToBottom()
  }, [messages.length, open, scrollToBottom])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120)
  }, [open])

  // Auto-fetch current page data for screen context
  useEffect(() => {
    if (!open) return
    const endpoint = PAGE_DATA_ENDPOINT[active]
    if (!endpoint) { setScreenData(null); return }
    const token = localStorage.getItem('dashboard_token')
    fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(data => setScreenData(data))
      .catch(() => setScreenData(null))
  }, [open, active])

  // Load current AI provider + model info (visible to user, especially important for Ollama on PC)
  useEffect(() => {
    if (!open) return
    const token = localStorage.getItem('dashboard_token')
    fetch('/api/ai/models', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) setAiInfo({ provider: data.current_provider, model: data.current_model })
      })
      .catch(() => {})
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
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
      requestAnimationFrame(scrollToBottom)
    })
  }, [scrollToBottom])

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

    // ── Client-side navigation shortcut ────────────────────────────────────────
    // Intercept "go to / open / show <page>" before hitting the AI so navigation
    // is instant and never mishandled by the model.
    const NAV_PAGE_MAP = {
      home: 'home', overview: 'home', dashboard: 'home',
      notes: 'notes', note: 'notes',
      todos: 'todos', tasks: 'todos', kanban: 'todos', todo: 'todos',
      leetcode: 'prep-hub', lc: 'prep-hub', problems: 'prep-hub',
      'system design': 'prep-hub', hld: 'prep-hub', 'high level design': 'prep-hub', 'system-design': 'prep-hub',
      bookmarks: 'bookmarks', bookmark: 'bookmarks',
      gmail: 'gmail', email: 'gmail', emails: 'gmail',
      habits: 'habits', habit: 'habits', 'habit tracker': 'habits',
      goals: 'prep-hub', goal: 'prep-hub',
      journal: 'notes', diary: 'notes',
      'prep hub': 'prep-hub', 'interview hub': 'prep-hub', prep: 'prep-hub',
      flashcards: 'prep-hub', cards: 'prep-hub', flashcard: 'prep-hub',
      checklist: 'prep-hub', 'interview prep': 'prep-hub', interview: 'prep-hub', mock: 'prep-hub',
      'dsa topics': 'prep-hub', 'dsa-topics': 'prep-hub',
      pomodoro: 'pomodoro', timer: 'pomodoro', focus: 'pomodoro',
      editor: 'editor', 'code editor': 'editor',
      drawing: 'draw', draw: 'draw', whiteboard: 'draw',
      documents: 'documents', docs: 'documents', document: 'documents',
      timetable: 'timetable', schedule: 'timetable',
      profile: 'profile', settings: 'profile',
    }
    const NAV_VERBS = /\b(open|go to|show|navigate to|take me to|switch to|open up|bring up|go)\b/i
    const lower = userText.toLowerCase().trim()
    if (NAV_VERBS.test(lower)) {
      // Try longest match first so "system design" beats "design"
      const sortedKeys = Object.keys(NAV_PAGE_MAP).sort((a, b) => b.length - a.length)
      let matched = null
      for (const key of sortedKeys) {
        if (lower.includes(key)) { matched = NAV_PAGE_MAP[key]; break }
      }
      if (matched) {
        onNavigate?.(matched)
        const label = Object.entries(PAGE_LABELS).find(([k]) => k === matched)?.[1] || matched
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `✅ Navigating to **${label}**.`,
          toolCalls: [],
        }])
        setLoading(false)
        return
      }
    }
    // ── End navigation shortcut ─────────────────────────────────────────────────

    const history = [...messages, userMsg].map(({ role, content }) => ({ role, content }))
    const controller = new AbortController()
    abortRef.current = controller

    const pageCtx = PAGE_CONTEXT[active] || ''

    // Build screen context string from fetched page data
    let screenCtx = ''
    if (screenData) {
      try {
        // Summarize the data compactly so it fits in the prompt
        const summarise = (data) => {
          if (!data) return null
          // Handle array responses
          const arr = Array.isArray(data) ? data : (data.todos || data.notes || data.items || data.entries || data.cards || data.bookmarks || data.habits || data.goals || data.results || null)
          if (!arr) return JSON.stringify(data).slice(0, 800)
          // Return a trimmed list with key fields per item
          return JSON.stringify(
            arr.slice(0, 30).map(item => {
              // Pick only the most useful fields
              const { id, title, name, front, subject, status, priority, done, due_date, difficulty, content, url, category, mood, date, current, target, unit } = item
              return Object.fromEntries(
                Object.entries({ id, title: title || name || front || subject, status, priority, done, due_date, difficulty, content: content?.slice(0, 60), url, category, mood, date, current, target, unit })
                  .filter(([, v]) => v !== undefined && v !== null)
              )
            })
          )
        }
        const summary = summarise(screenData)
        if (summary) {
          const label = PAGE_LABELS[active] || active
          screenCtx = `\n\nWHAT'S CURRENTLY ON SCREEN (${label} page — ${active}):\n${summary}\n\nYou can reference these items by their ID directly. You do NOT need to call get_* tools for this page — the data is already here.`
        }
      } catch (_) { /* ignore serialisation errors */ }
    }

    const system = SYSTEM_BASE
      + (pageCtx ? `\n\nCURRENT PAGE CONTEXT: ${pageCtx}` : '')
      + screenCtx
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
            if (evt.name === 'open_dashboard_page') {
              handleDashboardNavigation(evt.args, onNavigate)
            }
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
            if (evt.name?.startsWith('create_prep') || evt.name === 'toggle_prep_item') {
              window.dispatchEvent(new CustomEvent('prep-checklist-updated'))
              const endpoint = PAGE_DATA_ENDPOINT[active]
              if (endpoint) {
                const token = localStorage.getItem('dashboard_token')
                fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } })
                  .then(r => r.ok ? r.json() : null)
                  .then(data => { if (data) setScreenData(data) })
                  .catch(() => {})
              }
            }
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
  }, [input, loading, messages, active, screenData, addChunk, upsertTool, toast, onNavigate])

  const stop  = () => { abortRef.current?.abort(); setLoading(false) }
  const clear = () => { stop(); setMessages([]) }
  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }

  const suggestions = PAGE_SUGGESTIONS[active] || PAGE_SUGGESTIONS.home
  const pageLabel = PAGE_LABELS[active] || 'Dashboard'

  if (active === 'ai') return null

  return (
    <>
      <div
        className={`floating-ai-backdrop${open ? ' is-open' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden={!open}
      />

      <div className="floating-ai-root">
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Ask AI"
          aria-label="Open AI assistant"
          className={`floating-ai-fab${open ? ' is-hidden' : ''}`}
        >
          <span className="floating-ai-fab-ring" aria-hidden />
          <Sparkles size={21} color="white" />
          {messages.length > 0 && <span className="floating-ai-fab-dot" aria-hidden />}
        </button>

        <div className={`floating-ai-drawer${open ? ' is-open' : ''}`} role="dialog" aria-label="AI assistant">
          <div className="floating-ai-drawer-glow" aria-hidden />

          <header className="floating-ai-header">
            <div className="floating-ai-avatar">
              <Sparkles size={15} color="white" />
            </div>
            <div className="floating-ai-header-text">
              <div className="floating-ai-title">AI Assistant</div>
              <div className="floating-ai-subtitle">
                <span className="floating-ai-status-dot" />
                {pageLabel}
                <span className="floating-ai-header-sep">·</span>
                tools active
                {aiInfo && (
                  <span className="ai-model-badge" style={{ marginLeft: 6, fontSize: '9px', opacity: 0.7 }}>
                    {aiInfo.provider} / {aiInfo.model?.split(':')[0] || aiInfo.model}
                  </span>
                )}
              </div>
            </div>
            <div className="floating-ai-header-actions">
              {messages.length > 0 && (
                <button type="button" onClick={clear} title="Clear chat" className="floating-ai-icon-btn">
                  <RotateCcw size={14} />
                </button>
              )}
              <button type="button" onClick={() => onNavigate?.('ai')} title="Open full AI page" className="floating-ai-icon-btn">
                <Maximize2 size={14} />
              </button>
              <button type="button" onClick={() => setOpen(false)} title="Close" className="floating-ai-icon-btn floating-ai-icon-btn-close">
                <X size={16} />
              </button>
            </div>
          </header>

          <div ref={msgsRef} className="floating-ai-messages">
            {messages.length === 0 && (
              <div className="floating-ai-welcome">
                <div className="floating-ai-welcome-icon">
                  <MessageSquare size={18} />
                </div>
                <p className="floating-ai-welcome-title">How can I help?</p>
                <p className="floating-ai-welcome-sub">
                  Ask about your {pageLabel.toLowerCase()} data, create items, or navigate anywhere.
                </p>
                <div className="floating-ai-suggestions">
                  {suggestions.map((s, i) => (
                    <button key={i} type="button" onClick={() => send(s)} className="floating-ai-suggestion">
                      <Sparkles size={12} className="floating-ai-suggestion-icon" />
                      <span>{s}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`ai-message floating-ai-message ${msg.role}`}>
                <div className="floating-ai-message-inner">
                  {(msg.toolCalls || []).length > 0 && (
                    <div className="tool-calls-block floating-ai-tools">
                      {msg.toolCalls.map(tc => <ToolBadge key={tc.id} call={tc} />)}
                    </div>
                  )}
                  {msg.content && (
                    <div className={`ai-bubble floating-ai-bubble ${msg.role}`}>
                      {msg.role === 'assistant'
                        ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>{msg.content}</ReactMarkdown>
                        : msg.content
                      }
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="ai-message assistant floating-ai-message">
                <div className="ai-bubble assistant floating-ai-bubble floating-ai-bubble-typing">
                  <TypingIndicator />
                </div>
              </div>
            )}
          </div>

          <div className="floating-ai-input-bar">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKey}
              disabled={loading}
              placeholder="Ask anything…"
              className="floating-ai-input"
            />
            {loading
              ? (
                <button type="button" onClick={stop} title="Stop" className="floating-ai-send floating-ai-send-stop">
                  <StopCircle size={17} />
                </button>
              )
              : (
                <button
                  type="button"
                  onClick={() => send()}
                  disabled={!input.trim()}
                  title="Send"
                  className={`floating-ai-send${input.trim() ? ' is-ready' : ''}`}
                >
                  <Send size={15} />
                </button>
              )
            }
          </div>
        </div>
      </div>
    </>
  )
}

export default memo(FloatingAI)
