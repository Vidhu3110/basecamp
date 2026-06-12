import { useEffect, useState, useRef } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { useTheme, useFont } from '../hooks/useTheme'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import mermaid from 'mermaid'
import {
  Plus, Trash2, Tag, Search, Edit3, X, Save, BookOpen, Network, Database,
  Server, Cpu, Globe, Calculator, ChevronRight, Activity, CornerDownLeft,
  Sparkles, Heading1, Heading2, Heading3, List, CheckSquare, Code, Quote,
  Bold, Italic, Check, ExternalLink, FileText, ArrowRight, Layers, Loader2,
  ImageIcon, ChevronLeft, Copy, Columns2, Minus, BookMarked, Hash
} from 'lucide-react'
import Editor from '@monaco-editor/react'
import Card from '../components/shared/Card'
import Button from '../components/shared/Button'
import Input from '../components/shared/Input'
import Badge from '../components/shared/Badge'
import PageTransition from '../components/shared/PageTransition'

// Initialize Mermaid
mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'loose',
})

// Mermaid diagram renderer component
function Mermaid({ chart }) {
  const [svg, setSvg] = useState('')
  const [error, setError] = useState(false)
  const idRef = useRef(`mermaid-${Math.floor(Math.random() * 1000000)}`)

  useEffect(() => {
    let active = true
    const renderChart = async () => {
      try {
        setError(false)
        const { svg: renderedSvg } = await mermaid.render(idRef.current, chart)
        if (active) {
          setSvg(renderedSvg)
        }
      } catch (err) {
        console.error('Mermaid render error:', err)
        const badEl = document.getElementById(idRef.current)
        if (badEl) badEl.remove()
        const bindEl = document.getElementById(`d${idRef.current}`)
        if (bindEl) bindEl.remove()

        if (active) {
          setError(true)
        }
      }
    }
    renderChart()
    return () => {
      active = false
    }
  }, [chart])

  if (error) {
    return (
      <pre style={{ color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)', padding: '10px', borderRadius: '8px', fontSize: '0.75rem', overflowX: 'auto' }}>
        Failed to render diagram
      </pre>
    )
  }

  return (
    <div 
      className="flex justify-center bg-black/20 p-3.5 rounded-xl overflow-x-auto border border-[var(--glass-border-subtle)] my-4"
      dangerouslySetInnerHTML={{ __html: svg }} 
    />
  )
}

const SLASH_COMMANDS = [
  { id: 'h1', icon: Heading1, label: 'Heading 1', text: '# ' },
  { id: 'h2', icon: Heading2, label: 'Heading 2', text: '## ' },
  { id: 'h3', icon: Heading3, label: 'Heading 3', text: '### ' },
  { id: 'bullet', icon: List, label: 'Bullet List', text: '- ' },
  { id: 'task', icon: CheckSquare, label: 'Task List', text: '- [ ] ' },
  { id: 'code', icon: Code, label: 'Code Block', text: '```\n\n```', offset: -4 },
  { id: 'mermaid', icon: Network, label: 'Mermaid Diagram', text: '```mermaid\ngraph TD\n    A[Client] --> B[Server]\n```\n', offset: 0 },
  { id: 'quote', icon: Quote, label: 'Blockquote', text: '> ' },
  { id: 'bold', icon: Bold, label: 'Bold', text: '****', offset: -2 },
  { id: 'italic', icon: Italic, label: 'Italic', text: '**', offset: -1 },
  { id: 'difftable', icon: Columns2, label: 'Diff Table', text: '| Criteria | Option A | Option B |\n| :--- | :--- | :--- |\n| **Criteria 1** | A | B |\n| **Criteria 2** | A | B |\n| **Criteria 3** | A | B |\n', offset: 0 },
  { id: 'hr', icon: Minus, label: 'Divider (---)', text: '\n\n---\n\n' },
]

const MERMAID_TEMPLATES = [
  {
    name: "System Architecture (LB-Servers-DB)",
    code: `\`\`\`mermaid
graph TD
    LB[Load Balancer] --> Web1[Web Server 1]
    LB --> Web2[Web Server 2]
    Web1 --> DB[(Primary SQL DB)]
    Web2 --> DB
    Web1 --> Cache[(Redis Cache)]
    Web2 --> Cache
\`\`\`\n`
  },
  {
    name: "Cache-Aside Pattern Flow",
    code: `\`\`\`mermaid
sequenceDiagram
    participant Client
    participant Server
    participant Cache
    participant DB
    Client->>Server: Get Data (ID)
    Server->>Cache: Check Cache (ID)
    alt Cache Hit
        Cache-->>Server: Return Data
        Server-->>Client: Return Data
    else Cache Miss
        Cache-->>Server: Miss (null)
        Server->>DB: Query Database (ID)
        DB-->>Server: Return Data
        Server->>Cache: Write Cache (ID, Data)
        Server-->>Client: Return Data
    end
\`\`\`\n`
  },
  {
    name: "Pub-Sub/Message Queue Flow",
    code: `\`\`\`mermaid
graph LR
    Producer1[API Service] --> MQ[Message Queue / Kafka]
    Producer2[Worker Service] --> MQ
    MQ --> Consumer1[Notification Worker]
    MQ --> Consumer2[Analytics Database]
    MQ --> Consumer3[Email Service]
\`\`\`\n`
  }
]

const HLD_TOPICS = [
  { name: 'Consistent Hashing', icon: Network, color: '#0ea5e9' },
  { name: 'API Design', icon: Globe, color: '#8b5cf6' },
  { name: 'CAP Theorem', icon: Database, color: '#10b981' },
  { name: 'DB Indexing', icon: Database, color: '#f59e0b' },
  { name: 'Load Balancing', icon: Server, color: '#ec4899' },
  { name: 'Caching', icon: Cpu, color: '#ef4444' },
  { name: 'Message Queues', icon: Network, color: '#06b6d4' },
  { name: 'LLD Patterns', icon: BookOpen, color: '#84cc16' },
]

const HLD_TEMPLATES = {
  tinyurl: {
    title: 'URL Shortener (TinyURL)',
    folder: 'System Design',
    tags: ['hld', 'system design', 'tinyurl'],
    content: `# Design a URL Shortener (TinyURL)

## 1. System Requirements
- **Functional**:
  - Given a long URL, return a shorter link (e.g. \`tinyurl.com/a7b8c9d\`).
  - Redirect short links to original long URLs.
  - Custom short link aliases.
- **Non-Functional**:
  - Ultra-low latency redirection (< 100ms).
  - High availability (99.99%).
  - Short links should not be predictable.

## 2. Capacity Estimation
- **DAU**: 100 Million
- **Write QPS**: ~115 writes/sec (10M writes/day)
- **Read QPS**: ~11,500 reads/sec (1B reads/day)
- **Storage (5 years)**: ~15 TB for URLs database

## 3. High-Level Architecture
\`\`\`mermaid
graph TD
    Client[Client Application] --> DNS[DNS Lookup]
    Client --> LB[Load Balancer]
    LB --> Web[API Gateway / Web Servers]
    Web --> Cache[Redis Cache: URL Mappings]
    Web --> DB[(NoSQL DB: Key-Value URL Store)]
    Web --> KGS[Key Generation Service]
    KGS --> DBKGS[(KGS Token DB)]
\`\`\`

## 4. Key Components
- **Key Generation Service (KGS)**: Pre-generate unique 7-character base62 keys to prevent duplicate keys and avoid slow DB lookups.
- **Cache**: Keep 20% of hot URLs in memory (Redis) using LRU eviction.

## 5. Trade-offs & Deep Dives
- **Database Selection**: NoSQL (e.g., Cassandra or DynamoDB) is preferred for horizontal scalability and high write throughput, as we don't need complex relations/joins.

## 6. Design Options Comparison

| Criteria | Option A: Pre-generated Keys (KGS) | Option B: Hash-based (MD5 + truncate) |
| :--- | :--- | :--- |
| **Uniqueness** | Guaranteed — keys are pre-checked | Collision possible; needs retry logic |
| **Latency** | Very low — key is fetched, not computed | Slightly higher due to hash + collision check |
| **Complexity** | Needs a separate Key Generation Service | Simpler, no extra service required |
| **Scalability** | KGS can become a bottleneck; needs HA | Stateless and horizontally scalable |
| **Predictability** | Keys are random (not guessable) | MD5 output is deterministic for same input |
| **Best For** | High-traffic production systems | Simple prototypes / low-scale deployments |
`
  },
  crawler: {
    title: 'Web Crawler',
    folder: 'System Design',
    tags: ['hld', 'system design', 'crawler'],
    content: `# Design a Web Crawler

## 1. System Requirements
- **Functional**:
  - Given a list of seed URLs, download all web pages recursively.
  - Parse text, images, and links from pages.
  - Extract links and add them to a URL Frontier.
- **Non-Functional**:
  - **Politeness**: Don't flood target servers with requests (respect \`robots.txt\`).
  - **Robustness**: Handle dead links, bad HTML, spider traps, and infinite redirect loops.
  - **Scalability**: Crawl billions of web pages.

## 2. Capacity Estimation
- **Pages Crawled**: 1 Billion per month
- **Download Rate**: ~400 pages/sec
- **Storage Rate**: Assuming 500 KB per page (HTML + metadata) = 500 TB/month

## 3. High-Level Architecture
\`\`\`mermaid
graph TD
    Seeds[Seed URLs] --> Frontier[URL Frontier Queue]
    Frontier --> DNS[DNS Resolver Cache]
    DNS --> Downloader[HTML Downloader Workers]
    Downloader --> ContentFilter[Content Duplicate Filter]
    ContentFilter --> Parse[HTML Parser]
    Parse --> LinkFilter[URL Filter & Deduplication]
    LinkFilter --> Frontier
    ContentFilter --> Storage[(Document Store: Crawled Data)]
\`\`\`

## 4. Key Components
- **URL Frontier**: Prioritizes which URLs to download first (BFS vs. DFS) and maintains politeness constraints by delaying requests to the same domain.
- **Deduplication Filter**: Uses a MinHash or SimHash algorithm on page contents to avoid storing duplicate/similar pages.

## 5. Design Options Comparison

| Criteria | Option A: BFS (Breadth-First Search) | Option B: DFS (Depth-First Search) |
| :--- | :--- | :--- |
| **Coverage** | Broad — discovers many domains quickly | Deep — exhausts one site before moving on |
| **Politeness** | Naturally spreads requests across domains | Hammers a single domain, violating politeness |
| **Memory** | High — queue grows wide | Lower — stack stays shallow per path |
| **Link Priority** | Good for PageRank-style importance scoring | Poor — buries high-value links deeper |
| **Spider Traps** | Less vulnerable — depth naturally bounded | Highly vulnerable to infinite loops |
| **Best For** | General-purpose web crawlers (e.g., Google) | Targeted / deep crawls of a single domain |
`
  },
  uber: {
    title: 'Uber (Ridesharing System)',
    folder: 'System Design',
    tags: ['hld', 'system design', 'uber'],
    content: `# Design Uber (Ridesharing System)

## 1. System Requirements
- **Functional**:
  - Passengers can request rides, specifying pickup and destination coordinates.
  - Show real-time ETA and location of nearby drivers.
  - Match passengers with the closest available driver.
- **Non-Functional**:
  - Low latency location updates for drivers (< 3s).
  - High availability for matching and ride booking.
  - Accurate map visualization.

## 2. Capacity Estimation
- **DAU**: 20 Million active users, 1 Million active drivers
- **Location Updates**: 1 Million drivers pinging location every 4 seconds = 250,000 pings/sec
- **Ride Requests**: Peak QPS ~500 rides/sec

## 3. High-Level Architecture
\`\`\`mermaid
graph TD
    Passenger[Passenger App] --> LB[Load Balancer]
    Driver[Driver App] --> WebSockets[WebSocket Manager Gateway]
    WebSockets --> LocationSvc[Driver Location Service]
    LocationSvc --> Redis[(Redis Geospatial Index: H3/S2)]
    LB --> MatchSvc[Ride Match Engine]
    MatchSvc --> Redis
    MatchSvc --> TripSvc[Trip Management Service]
    TripSvc --> DB[(RDBMS: Trips Store)]
\`\`\`

## 4. Key Components
- **Geospatial Indexing**: Uses Google S2 or Uber H3 hexagonal grid cells to index driver coordinates. Redis is used to store driver locations dynamically with expiry.
- **WebSocket Manager Gateway**: Maintains long-lived TCP connections with active drivers and passengers for instant messaging and location updates.

## 5. Design Options Comparison

| Criteria | Option A: WebSocket (Persistent Connection) | Option B: Short Polling (HTTP) |
| :--- | :--- | :--- |
| **Latency** | Near real-time (< 100ms push) | Higher — depends on poll interval (1–5s) |
| **Server Load** | Lower — one persistent connection per driver | Higher — millions of requests per second |
| **Infrastructure** | Needs sticky sessions or a WS gateway | Standard REST servers, simpler setup |
| **Battery (Mobile)** | Slightly higher (keep-alive pings) | Higher — frequent wakeups drain battery |
| **Scalability** | Complex — horizontal scaling needs pub/sub | Easier to scale stateless HTTP servers |
| **Best For** | High-frequency updates (driver location pings) | Low-frequency polling (fare estimate checks) |
`
  },
  whatsapp: {
    title: 'WhatsApp (Instant Chat)',
    folder: 'System Design',
    tags: ['hld', 'system design', 'whatsapp'],
    content: `# Design a Chat System (WhatsApp)

## 1. System Requirements
- **Functional**:
  - 1-on-1 and group instant messaging.
  - Online/offline presence status.
  - Read/delivered indicators (double blue ticks).
- **Non-Functional**:
  - Real-time instant delivery (< 500ms).
  - Reliable message delivery (no lost messages).
  - End-to-end encryption.

## 2. Capacity Estimation
- **DAU**: 500 Million
- **Messages/Day**: 50 Billion
- **Write QPS**: ~600,000 messages/sec
- **Payload Size**: 100 bytes average = 5 TB/day

## 3. High-Level Architecture
\`\`\`mermaid
graph TD
    UserA[User A App] --> WS_A[WebSocket Server A]
    UserB[User B App] --> WS_B[WebSocket Server B]
    WS_A --> ChatSvc[Chat Gateway Service]
    ChatSvc --> MsgQueue[Message Broker / Queue]
    MsgQueue --> WS_B
    ChatSvc --> DB[(Cassandra: Message History Store)]
    UserA --> PresenceSvc[Presence Service]
    PresenceSvc --> Redis[(Redis Cache: Online Status)]
\`\`\`

## 4. Key Components
- **WebSocket Gateway**: WebSocket connections keep persistent channels open. If User B is offline, WebSocket Server pushes the message to a Queue and stores it in Cassandra.
- **Database Selection**: Cassandra (wide-column) is preferred for scaling write operations. Message history is clustered by \`chat_id\` and sorted by \`message_id\` (time-uuid) for fast scrollback.

## 5. Design Options Comparison

| Criteria | Option A: NoSQL — Cassandra (Wide-Column) | Option B: SQL — MySQL / PostgreSQL |
| :--- | :--- | :--- |
| **Write Throughput** | Extremely high — append-only writes | Moderate — write locks on high contention |
| **Scalability** | Linear horizontal scaling across nodes | Vertical scaling; sharding is complex |
| **Query Flexibility** | Limited — no ad-hoc joins or filters | Full SQL — flexible queries and reports |
| **Message Ordering** | Uses time-uuid clustering key per chat\_id | ORDER BY on timestamp; slower at scale |
| **Message History** | Append-only store for large logs | Relational indexing; slower queries |
| **Best For** | 600K+ msg/sec write-heavy message stores | Low-scale apps, analytics, admin dashboards |
`
  }
}

const STATUS_MAP = {
  todo: { label: 'To Do', color: 'var(--text-muted)', bg: 'rgba(100, 116, 139, 0.12)', border: 'rgba(100, 116, 139, 0.25)', glow: 'shadow-[0_0_10px_rgba(100,116,139,0.2)]' },
  studying: { label: 'Studying', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.25)', glow: 'shadow-[0_0_10px_rgba(245,158,11,0.35)]' },
  mastered: { label: 'Mastered', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.25)', glow: 'shadow-[0_0_10px_rgba(16,185,129,0.35)]' }
}

export default function HLDPage({ setActive }) {
  const toast = useToast()
  const { theme } = useTheme() || {}
  const { font } = useFont() || {}
  const [notes, setNotes] = useState([])
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [search, setSearch] = useState('')
  const [activeFolder, setActiveFolder] = useState('All')
  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState({ title: '', content: '', folder: 'HLD', tags: ['hld'] })
  const [tagInput, setTagInput] = useState('')
  const [mobileView, setMobileView] = useState('list') // 'list' | 'detail'
  
  // Custom Drawers
  const [showCalc, setShowCalc] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [calcInput, setCalcInput] = useState({
    dau: '100',
    writeRatio: '5',
    readRatio: '20',
    payloadSize: '2',
    retention: '5',
    replication: '3'
  })

  // Monaco Editor Reference
  const editorRef = useRef(null)

  // Autosave
  const autosaveTimer = useRef(null)
  const [saveStatus, setSaveStatus] = useState('idle') // 'idle' | 'pending' | 'saving' | 'saved'

  // Slash command overlay
  const slashRef  = useRef({ active: false, filter: '', index: 0, top: 0, left: 0 })
  const [slashMenu, setSlashMenu] = useState({ active: false, filter: '', index: 0, top: 0, left: 0 })
  const updateSlash = (patch) => {
    slashRef.current = { ...slashRef.current, ...patch }
    setSlashMenu({ ...slashRef.current })
  }
  const closeSlash = () => updateSlash({ active: false, filter: '', index: 0 })

  // Custom states for image uploads
  const [uploadingImage, setUploadingImage] = useState(false)
  const [showPatternModal, setShowPatternModal] = useState(false)

  // Table of Contents
  const [showTOC, setShowTOC] = useState(false)

  // Diff table builder
  const [showDiffTable, setShowDiffTable] = useState(false)
  const [diffTable, setDiffTable] = useState({
    optionA: 'Option A',
    optionB: 'Option B',
    rows: [
      { criteria: '', a: '', b: '' },
      { criteria: '', a: '', b: '' },
      { criteria: '', a: '', b: '' },
    ]
  })

  const [organizing, setOrganizing] = useState(false)
  const handleOrganize = async () => {
    setOrganizing(true)
    try {
      await api.autoOrganizeNotes()
      const all = await api.getNotes()
      const hld = all.filter(n =>
        n.folder === 'HLD' || n.folder === 'LLD' || n.folder === 'System Design' ||
        (n.tags && n.tags.some(t => ['hld','lld','system design','design'].includes(t.toLowerCase())))
      )
      setNotes(hld)
      if (selected) {
        const u = hld.find(x => x.id === selected.id)
        if (u) setSelected(u)
      }
      toast.success('AI organized notes tags ✨')
    } catch {
      toast.error('Failed to organize tags')
    } finally {
      setOrganizing(false)
    }
  }

  const getContentSnippet = (content) => {
    if (!content) return "No content yet. Click to start drafting..."
    const clean = content
      .replace(/^#+\s+/gm, '') 
      .replace(/```[\s\S]*?```/gm, '') 
      .replace(/!\[.*?\]\(.*?\)/g, '') 
      .replace(/\|.*?\|/g, '') 
      .replace(/^\s*[-*+]\s+/gm, '') 
      .replace(/\s+/g, ' ') 
      .trim()
    return clean.length > 120 ? clean.substring(0, 120) + '...' : clean || "No text content yet. Click to edit."
  }

  useEffect(() => {
    api.getNotes().then(all => {
      const hld = all.filter(n =>
        n.folder === 'HLD' || n.folder === 'LLD' || n.folder === 'System Design' ||
        (n.tags && n.tags.some(t => ['hld','lld','system design','design'].includes(t.toLowerCase())))
      )
      setNotes(hld)
    })
  }, [])

  useEffect(() => {
    if (notes.length > 0) {
      const pending = localStorage.getItem('dashboard_pending_item_select')
      if (pending) {
        const match = notes.find(n =>
          String(n.id) === pending ||
          n.title.toLowerCase().includes(pending.toLowerCase()) ||
          n.tags?.some(t => t.toLowerCase() === pending.toLowerCase())
        )
        if (match) {
          setSelected(match)
          setEditing(false)
          setMobileView('detail')
          localStorage.removeItem('dashboard_pending_item_select')
        }
      }
    }
  }, [notes])

  const filtered = notes.filter(n => {
    const matchSearch = !search || n.title.toLowerCase().includes(search.toLowerCase())
    const matchFolder = activeFolder === 'All' || n.folder === activeFolder
    return matchSearch && matchFolder
  })

  const getNoteStatus = (note) => {
    if (!note || !note.tags) return 'todo'
    const st = note.tags.find(t => t.startsWith('status:'))
    return st ? st.split(':')[1] : 'todo'
  }

  const updateNoteStatus = async (note, newStatus) => {
    const cleanTags = (note.tags || []).filter(t => !t.startsWith('status:'))
    const updatedTags = [...cleanTags, `status:${newStatus}`]
    try {
      const n = await api.updateNote(note.id, { 
        title: note.title, 
        content: note.content, 
        folder: note.folder, 
        tags: updatedTags 
      })
      setNotes(prev => prev.map(x => x.id === n.id ? n : x))
      setSelected(n)
      toast.success(`Marked as ${STATUS_MAP[newStatus]?.label}`)
    } catch {
      toast.error('Failed to update status')
    }
  }

  const createNote = async () => {
    if (!newForm.title.trim()) return
    const initialTags = [...newForm.tags, 'status:todo']
    try {
      const n = await api.createNote({ ...newForm, tags: initialTags })
      setNotes(prev => [n, ...prev])
      setNewForm({ title: '', content: '', folder: 'HLD', tags: ['hld'] })
      setShowNew(false)
      setSelected(n)
      setMobileView('detail')
      toast.success('System design note added!')
    } catch {
      toast.error('Failed to create note')
    }
  }

  const startEditing = () => {
    setEditForm({
      title: selected.title,
      content: selected.content || '',
      folder: selected.folder || 'HLD',
      tags: [...(selected.tags || [])]
    })
    setEditing(true)
  }

  const saveEdit = async () => {
    clearTimeout(autosaveTimer.current)
    setSaveStatus('saving')
    try {
      const n = await api.updateNote(selected.id, editForm)
      setNotes(prev => prev.map(x => x.id === n.id ? n : x))
      setSelected(n)
      setEditing(false)
      setSaveStatus('idle')
      toast.success('Note saved!')
    } catch {
      setSaveStatus('idle')
      toast.error('Failed to save note')
    }
  }

  // Autosave
  const editFormRef = useRef(editForm)
  useEffect(() => { editFormRef.current = editForm }, [editForm])

  const triggerAutosave = () => {
    setSaveStatus('pending')
    clearTimeout(autosaveTimer.current)
    autosaveTimer.current = setTimeout(async () => {
      if (!selected) return
      setSaveStatus('saving')
      try {
        const n = await api.updateNote(selected.id, editFormRef.current)
        setNotes(prev => prev.map(x => x.id === n.id ? n : x))
        setSelected(n)
        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      } catch {
        setSaveStatus('idle')
      }
    }, 1500)
  }

  const filteredCmds = SLASH_COMMANDS.filter(c =>
    c.label.toLowerCase().includes(slashMenu.filter.toLowerCase()) ||
    c.id.toLowerCase().includes(slashMenu.filter.toLowerCase())
  )

  const triggerImageUpload = () => {
    if (!editorRef.current) {
      toast.error('Editor is not ready')
      return
    }
    const editor = editorRef.current
    const selection = editor.getSelection() 

    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      
      const formData = new FormData()
      formData.append('file', file)
      
      setUploadingImage(true)
      const token = localStorage.getItem('dashboard_token')
      try {
        const res = await fetch('/api/hld/upload-image', {
          method: 'POST',
          body: formData,
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!res.ok) {
          throw new Error('Upload failed')
        }
        const data = await res.json()
        const imgMarkdown = `\n![Architecture Diagram](${data.url})\n`
        
        editor.executeEdits("image-upload", [{
          range: selection, 
          text: imgMarkdown,
          forceMoveMarkers: true
        }])
        editor.focus()
        toast.success('Image uploaded and inserted successfully!')
      } catch (err) {
        console.error('Image upload failed:', err)
        toast.error('Failed to upload image')
      } finally {
        setUploadingImage(false)
      }
    }
    input.click()
  }

  const applySlashCommand = (cmd) => {
    if (!editorRef.current) return
    const editor = editorRef.current
    const pos    = editor.getPosition()
    const model  = editor.getModel()
    const line   = model.getLineContent(pos.lineNumber)
    const before = line.substring(0, pos.column - 1)
    const slashIdx = before.lastIndexOf('/')

    const replaceRange = {
      startLineNumber: pos.lineNumber,
      endLineNumber:   pos.lineNumber,
      startColumn:     slashIdx + 1,   
      endColumn:       pos.column,
    }
    editor.executeEdits('slash-cmd', [{ range: replaceRange, text: cmd.text, forceMoveMarkers: true }])
    closeSlash()
    editor.focus()
  }

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor

    editor.onDidChangeModelContent(() => {
      const pos = editor.getPosition()
      if (!pos) return
      const model  = editor.getModel()
      const line   = model.getLineContent(pos.lineNumber)
      const before = line.substring(0, pos.column - 1)

      const match = before.match(/\/(\w*)$/)
      if (match) {
        const pixelPos  = editor.getScrolledVisiblePosition(pos)
        const domNode   = editor.getDomNode()
        const domRect   = domNode.getBoundingClientRect()
        const top  = domRect.top  + pixelPos.top  + 24   
        const left = domRect.left + pixelPos.left
        updateSlash({ active: true, filter: match[1], index: 0, top, left })
      } else {
        if (slashRef.current.active) closeSlash()
      }
    })

    editor.onKeyDown((e) => {
      const s = slashRef.current
      if (!s.active) return

      if (e.keyCode === monaco.KeyCode.Escape) {
        e.preventDefault(); e.stopPropagation()
        closeSlash(); return
      }
      if (e.keyCode === monaco.KeyCode.DownArrow) {
        e.preventDefault(); e.stopPropagation()
        updateSlash({ index: Math.min(s.index + 1, filteredCmds.length - 1) }); return
      }
      if (e.keyCode === monaco.KeyCode.UpArrow) {
        e.preventDefault(); e.stopPropagation()
        updateSlash({ index: Math.max(s.index - 1, 0) }); return
      }
      if (e.keyCode === monaco.KeyCode.Enter || e.keyCode === monaco.KeyCode.Tab) {
        const cmds = SLASH_COMMANDS.filter(c =>
          c.label.toLowerCase().includes(s.filter.toLowerCase()) ||
          c.id.toLowerCase().includes(s.filter.toLowerCase())
        )
        if (cmds[s.index]) {
          e.preventDefault(); e.stopPropagation()
          applySlashCommand(cmds[s.index]); return
        }
      }
    })

    editor.onKeyDown((e) => {
      if (e.keyCode !== monaco.KeyCode.Enter) return
      const model = editor.getModel()
      const sel   = editor.getSelection()
      if (!sel.isEmpty()) return

      const line      = model.getLineContent(sel.startLineNumber)
      const listMatch = line.match(/^(\s*)([-*+]|\d+\.)\s(.*)$/)
      if (!listMatch) return

      const [, indent, bullet, content] = listMatch
      e.preventDefault()
      e.stopPropagation()

      if (!content.trim()) {
        const lineLen = model.getLineLength(sel.startLineNumber)
        editor.executeEdits('list-exit', [{
          range: { startLineNumber: sel.startLineNumber, endLineNumber: sel.startLineNumber, startColumn: 1, endColumn: lineLen + 1 },
          text: '\n',
          forceMoveMarkers: true,
        }])
        return
      }

      const isOrdered = /^\d+$/.test(bullet.replace('.', ''))
      const nextBullet = isOrdered ? `${parseInt(bullet, 10) + 1}.` : bullet
      const isTask = /^\[([ xX])\] /.test(content)
      const continuation = `\n${indent}${nextBullet} ${isTask ? '[ ] ' : ''}`

      editor.executeEdits('list-continue', [{ range: sel, text: continuation, forceMoveMarkers: true }])
    })

    editor.addAction({
      id: 'md-list-tab',
      label: 'Indent list item',
      keybindings: [monaco.KeyCode.Tab],
      run: (ed) => {
        const model = ed.getModel()
        const sel   = ed.getSelection()
        if (!sel.isEmpty()) {
          ed.getContribution('editor.contrib.indentationToSpaces')
          ed.trigger('', 'tab', null)
          return
        }
        const line = model.getLineContent(sel.startLineNumber)
        if (line.match(/^\s*[-*+]\s|^\s*\d+\.\s/)) {
          ed.executeEdits('list-indent', [{
            range: { startLineNumber: sel.startLineNumber, endLineNumber: sel.startLineNumber, startColumn: 1, endColumn: 1 },
            text: '  ',
            forceMoveMarkers: true,
          }])
        } else {
          ed.executeEdits('tab-spaces', [{ range: sel, text: '  ', forceMoveMarkers: true }])
        }
      }
    })

    editor.addAction({
      id: 'md-list-shift-tab',
      label: 'Dedent list item',
      keybindings: [monaco.KeyMod.Shift | monaco.KeyCode.Tab],
      run: (ed) => {
        const model = ed.getModel()
        const sel   = ed.getSelection()
        if (!sel.isEmpty()) return
        const line = model.getLineContent(sel.startLineNumber)
        if (!line.match(/^\s*[-*+]\s|^\s*\d+\.\s/)) return
        const stripped = line.replace(/^  /, '')
        if (stripped === line) return
        ed.executeEdits('list-dedent', [{
          range: { startLineNumber: sel.startLineNumber, endLineNumber: sel.startLineNumber, startColumn: 1, endColumn: line.length + 1 },
          text: stripped,
          forceMoveMarkers: true,
        }])
      }
    })
  }

  const insertDiffTable = () => {
    if (!editorRef.current) return
    const { optionA, optionB, rows } = diffTable
    const filledRows = rows.filter(r => r.criteria.trim())
    if (!filledRows.length) { toast.error('Add at least one criteria row'); return }
    const header = `| Criteria | ${optionA} | ${optionB} |\n| :--- | :--- | :--- |\n`
    const body = filledRows.map(r => `| **${r.criteria}** | ${r.a || '—'} | ${r.b || '—'} |`).join('\n')
    const table = `\n${header}${body}\n`
    const editor = editorRef.current
    const selection = editor.getSelection()
    editor.executeEdits('diff-table', [{ range: selection, text: table, forceMoveMarkers: true }])
    editor.focus()
    setShowDiffTable(false)
    setDiffTable({ optionA: 'Option A', optionB: 'Option B', rows: [{ criteria: '', a: '', b: '' }, { criteria: '', a: '', b: '' }, { criteria: '', a: '', b: '' }] })
    toast.success('Comparison table inserted!')
  }

  const applyToolbarCommand = (cmd) => {
    if (cmd.id === 'difftable') { setShowDiffTable(true); return }
    if (!editorRef.current) return
    const editor = editorRef.current
    const selection = editor.getSelection()
    const model = editor.getModel()
    const selectedText = model.getValueInRange(selection)

    let replacement = ''
    if (cmd.id === 'bold') {
      replacement = `**${selectedText || 'bold text'}**`
    } else if (cmd.id === 'italic') {
      replacement = `*${selectedText || 'italic text'}*`
    } else if (cmd.id === 'code') {
      replacement = selectedText.includes('\n')
        ? `\`\`\`\n${selectedText}\n\`\`\``
        : `\`${selectedText || 'code'}\``
    } else if (cmd.id === 'mermaid') {
      replacement = `\`\`\`mermaid\ngraph TD\n    A[Client] --> B[Server]\n\`\`\`\n`
    } else {
      replacement = cmd.text + selectedText
    }
    
    editor.executeEdits("toolbar", [{
      range: selection,
      text: replacement,
      forceMoveMarkers: true
    }])
    editor.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      saveEdit()
      return
    }
  }

  const deleteNote = async (id) => {
    if (!confirm('Delete this design note?')) return
    try {
      await api.deleteNote(id)
      setNotes(prev => prev.filter(x => x.id !== id))
      if (selected?.id === id) {
        setSelected(null)
        setMobileView('list')
      }
      toast.success('Note deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const quickAdd = async (topic) => {
    const template = `# ${topic.name}\n\n## 1. Key Concepts\n- Write down key concepts here.\n\n## 2. Core Architecture\n- Design flow details.\n\n## 3. Capacity & Estimations\n- QPS and storage math goes here.\n`
    try {
      const n = await api.createNote({ title: topic.name, content: template, folder: 'HLD', tags: ['hld', 'status:todo', topic.name.toLowerCase()] })
      setNotes(prev => [n, ...prev])
      setSelected(n)
      setMobileView('detail')
      startEditing()
    } catch {
      toast.error('Failed to quick add topic')
    }
  }

  const loadTemplate = async (template) => {
    try {
      const n = await api.createNote({
        title: template.title,
        content: template.content,
        folder: template.folder,
        tags: [...template.tags, 'status:todo']
      })
      setNotes(prev => [n, ...prev])
      setSelected(n)
      setEditing(false)
      setMobileView('detail')
      setShowTemplates(false)
      toast.success(`"${template.title}" template loaded!`)
    } catch {
      toast.error('Failed to load template')
    }
  }

  // Calculator formulas
  const calculateEstimates = () => {
    const dau = parseFloat(calcInput.dau || 0) * 1000000
    const writeRatio = parseFloat(calcInput.writeRatio || 0)
    const readRatio = parseFloat(calcInput.readRatio || 0)
    const payloadSize = parseFloat(calcInput.payloadSize || 0) * 1024
    const retention = parseFloat(calcInput.retention || 0)
    const replication = parseFloat(calcInput.replication || 0)

    const totalWritesDay = dau * writeRatio
    const totalReadsDay = dau * readRatio

    const writeQps = Math.round(totalWritesDay / 86400)
    const readQps = Math.round(totalReadsDay / 86400)

    const dailyIngestBytes = totalWritesDay * payloadSize
    const totalBytesRetention = dailyIngestBytes * 365 * retention * replication

    let dailyIngestStr = ''
    if (dailyIngestBytes >= 1024 * 1024 * 1024 * 1024) {
      dailyIngestStr = `${(dailyIngestBytes / (1024 * 1024 * 1024 * 1024)).toFixed(2)} TB/day`
    } else {
      dailyIngestStr = `${(dailyIngestBytes / (1024 * 1024 * 1024)).toFixed(2)} GB/day`
    }

    let totalStorageStr = ''
    if (totalBytesRetention >= 1024 * 1024 * 1024 * 1024 * 1024) {
      totalStorageStr = `${(totalBytesRetention / (1024 * 1024 * 1024 * 1024 * 1024)).toFixed(2)} PB`
    } else {
      totalStorageStr = `${(totalBytesRetention / (1024 * 1024 * 1024 * 1024)).toFixed(2)} TB`
    }

    const dailyIngestBits = dailyIngestBytes * 8
    const bandwidthBps = dailyIngestBits / 86400
    let bandwidthStr = ''
    if (bandwidthBps >= 1000000000) {
      bandwidthStr = `${(bandwidthBps / 1000000000).toFixed(2)} Gbps`
    } else {
      bandwidthStr = `${(bandwidthBps / 1000000).toFixed(2)} Mbps`
    }

    return { writeQps, readQps, dailyIngestStr, totalStorageStr, bandwidthStr }
  }

  const { writeQps, readQps, dailyIngestStr, totalStorageStr, bandwidthStr } = calculateEstimates()

  const slugify = (text) =>
    text.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/^-+|-+$/g, '')

  const parseTOC = (content) => {
    if (!content) return []
    const items = []
    for (const line of content.split('\n')) {
      const m = line.match(/^(#{1,4})\s+(.+)/)
      if (m) items.push({ level: m[1].length, text: m[2].trim(), id: `hd-${slugify(m[2].trim())}` })
    }
    return items
  }

  const tocItems = parseTOC(selected?.content)

  const handleCopyCalc = () => {
    const table = `### Capacity & Storage Estimations

| Metric | Input Parameter | Calculated Output |
| :--- | :--- | :--- |
| **Daily Active Users (DAU)** | ${calcInput.dau} Million | - |
| **Read/Write QPS** | Writes: ${calcInput.writeRatio}/day \| Reads: ${calcInput.readRatio}/day | Write QPS: **${writeQps}** \| Read QPS: **${readQps}** |
| **Daily Ingest Rate** | Payload Size: ${calcInput.payloadSize} KB | **${dailyIngestStr}** |
| **Network Bandwidth** | - | **${bandwidthStr}** |
| **Total Storage Required** | Replication: ${calcInput.replication}x \| Retention: ${calcInput.retention} yrs | **${totalStorageStr}** (Retention: ${calcInput.retention} yrs) |
`;
    navigator.clipboard.writeText(table)
    toast.success('Generated capacity estimation table copied to clipboard!')
  }

  const handleInsertCalc = () => {
    if (!editing || !editorRef.current) {
      toast.error('Please enter Edit Mode first to insert the table.')
      return
    }
    const table = `\n### Capacity & Storage Estimations

| Metric | Input Parameter | Calculated Output |
| :--- | :--- | :--- |
| **Daily Active Users (DAU)** | ${calcInput.dau} Million | - |
| **Read/Write QPS** | Writes: ${calcInput.writeRatio}/day \| Reads: ${calcInput.readRatio}/day | Write QPS: **${writeQps}** \| Read QPS: **${readQps}** |
| **Daily Ingest Rate** | Payload Size: ${calcInput.payloadSize} KB | **${dailyIngestStr}** |
| **Network Bandwidth** | - | **${bandwidthStr}** |
| **Total Storage Required** | Replication: ${calcInput.replication}x \| Retention: ${calcInput.retention} yrs | **${totalStorageStr}** (Retention: ${calcInput.retention} yrs) |
\n`;
    const editor = editorRef.current
    const selection = editor.getSelection()
    editor.executeEdits("calculator-insert", [{
      range: selection,
      text: table,
      forceMoveMarkers: true
    }])
    editor.focus()
    toast.success('Estimation table inserted into editor!')
  }

  return (
    <PageTransition pageKey="hld">
      <div className="flex flex-col gap-4 h-[calc(100vh-120px)] min-h-0">
        {!selected ? (
          /* GRID LIST VIEW */
          <>
            {/* Header Dashboard section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[var(--border)]/40 pb-5 shrink-0">
              <div>
                <h1 className="font-heading text-2xl font-bold text-[var(--text)] flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-indigo-500/10 text-indigo-400 shrink-0">
                    <Network size={20} />
                  </div>
                  System Design & Architecture Notes
                </h1>
                <p className="text-[var(--text-secondary)] text-sm mt-1 font-sans">Study distributed systems, capacity metrics, LLD patterns, and architecture flows.</p>
              </div>

              {/* Utility / Control Row */}
              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <div className="relative flex-1 md:w-64 md:flex-initial">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted pointer-events-none" />
                  <Input 
                    className="pl-9 text-xs py-2 bg-[var(--glass)] border-[var(--glass-border)] placeholder:text-foreground-muted w-full" 
                    placeholder="Search notes or tags…" 
                    value={search} 
                    onChange={e => setSearch(e.target.value)} 
                  />
                </div>

                <div className="flex gap-2 shrink-0">
                  <Button variant="glass" className="text-xs py-2 px-3.5 flex items-center justify-center gap-1.5 font-bold hover:text-white" onClick={() => setShowTemplates(true)}>
                    <Sparkles size={12} className="text-amber-400" /> Templates
                  </Button>
                  <Button variant="glass" className="text-xs py-2 px-3.5 flex items-center justify-center gap-1.5 font-bold hover:text-white" onClick={() => setShowCalc(true)}>
                    <Calculator size={12} className="text-[var(--accent)]" /> Calculator
                  </Button>
                  <Button 
                    variant="secondary" 
                    className="w-9 h-9 p-0 flex items-center justify-center shrink-0 border-[var(--border)] hover:bg-[var(--glass-hover)]"
                    onClick={handleOrganize}
                    disabled={organizing || notes.length === 0}
                    title="Auto-tag notes with AI"
                  >
                    {organizing ? <Loader2 size={13} className="animate-spin text-[var(--accent)]" /> : <Sparkles size={13} className="text-indigo-400" />}
                  </Button>
                  <Button variant="primary" className="py-2 px-3.5 flex items-center gap-1.5 text-background font-bold text-xs" onClick={() => setShowNew(true)}>
                    <Plus size={14} /> Add Note
                  </Button>
                </div>
              </div>
            </div>

            {/* Folder tabs filter selection */}
            <div className="flex bg-[var(--bg-2)] p-1 rounded-xl border border-[var(--border)] shadow-inner select-none max-w-md shrink-0">
              {['All', 'HLD', 'LLD', 'System Design'].map(f => {
                const isActive = activeFolder === f
                return (
                  <button 
                    key={f} 
                    onClick={() => setActiveFolder(f)}
                    className={`flex-1 border-none text-[10px] uppercase font-bold py-2 rounded-lg cursor-pointer transition-all
                      ${isActive ? 'bg-[var(--accent)] text-background shadow-sm' : 'bg-transparent text-foreground-muted hover:text-foreground'}`}
                  >
                    {f === 'System Design' ? 'SD' : f}
                  </button>
                )
              })}
            </div>

            {/* New note form modal overlay / inline form */}
            {showNew && (
              <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setShowNew(false)}>
                <div className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4 animate-fade-in" onClick={e => e.stopPropagation()}>
                  <Button variant="icon" onClick={() => setShowNew(false)} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
                    <X size={16} />
                  </Button>
                  <div className="flex justify-between items-center border-b border-white/5 pb-2">
                    <p className="font-bold text-sm uppercase tracking-wider text-foreground font-heading">Create HLD/LLD Note</p>
                  </div>
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted block mb-1 font-heading">Title</label>
                      <Input className="text-xs py-2 bg-[var(--glass)]" placeholder="e.g. Design Rate Limiter" autoFocus
                             value={newForm.title} onChange={e => setNewForm(f => ({...f, title: e.target.value}))} />
                    </div>
                    
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted block mb-1 font-heading">Folder</label>
                      <select className="input text-xs py-2 bg-[var(--glass)] text-foreground border-[var(--border)] w-full outline-none font-bold" value={newForm.folder}
                              onChange={e => setNewForm(f => ({...f, folder: e.target.value}))}>
                        <option>HLD</option>
                        <option>LLD</option>
                        <option>System Design</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted block mb-1 font-heading">Tags</label>
                      <Input className="text-xs py-2 bg-[var(--glass)]" placeholder="e.g. rate-limiting (Press Enter)" value={tagInput}
                             onChange={e => setTagInput(e.target.value)}
                             onKeyDown={e => {
                               if (e.key === 'Enter' && tagInput.trim()) {
                                 setNewForm(f => ({...f, tags: [...f.tags, tagInput.trim()]}))
                                 setTagInput('')
                               }
                             }} />
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {newForm.tags.map(t => (
                        <span key={t} className="cursor-pointer text-[10px] font-semibold flex items-center gap-1 border border-[var(--border)] px-2 py-0.5 rounded-lg hover:bg-rose-500/10 hover:text-rose-400 font-sans"
                              onClick={() => setNewForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                          #{t} <X size={8} />
                        </span>
                      ))}
                    </div>

                    <Button variant="primary" className="w-full justify-center text-xs py-2.5 font-bold text-background mt-2" onClick={createNote}>
                      Create Design Document
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Quick topic buttons (only when notes are empty) */}
            {notes.length === 0 && (
              <div className="max-w-2xl mx-auto w-full mt-4">
                <Card
                  hoverable={false}
                  moduleHue="var(--accent)"
                  className="p-6 rounded-2xl border border-[var(--glass-border)] bg-[var(--card)] flex flex-col gap-4 shadow-xl"
                >
                  <div className="text-center py-4">
                    <p className="text-sm font-bold text-foreground">Welcome to System Design Notes!</p>
                    <p className="text-xs text-foreground-secondary mt-1">Get started by loading a template or clicking one of the common topics below to instantly scaffold a design document.</p>
                  </div>
                  <p className="text-[9px] font-bold tracking-wider text-foreground-muted uppercase font-heading">Quick Start Topics</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {HLD_TOPICS.map(t => {
                      const Icon = t.icon
                      return (
                        <button key={t.name} onClick={() => quickAdd(t)}
                                className="flex items-center gap-2 p-3 rounded-xl text-xs font-bold text-left transition-all bg-[var(--glass)] border border-[var(--glass-border-subtle)] hover:border-[var(--accent)]/50 hover:bg-[var(--glass-hover)] cursor-pointer text-foreground font-sans">
                          <Icon size={14} style={{color: t.color, flexShrink: 0}} />
                          <span className="truncate">{t.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </Card>
              </div>
            )}

            {/* Main Grid View */}
            <div className="flex-1 overflow-y-auto pr-0.5 pb-8 scrollbar-hide">
              {filtered.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filtered.map(n => {
                    const status = getNoteStatus(n)
                    const activeStatusObj = STATUS_MAP[status] || STATUS_MAP.todo
                    return (
                      <Card 
                        key={n.id} 
                        onClick={() => { setSelected(n); setEditing(false); setMobileView('detail') }}
                        moduleHue={activeStatusObj.color}
                        className="p-5 rounded-2xl cursor-pointer flex flex-col justify-between gap-4 border group transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl bg-[var(--card)] border-[var(--glass-border-subtle)] hover:border-[var(--accent)]"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-2 h-2 rounded-full flex-shrink-0 bg-current ${activeStatusObj.glow}`} style={{ color: activeStatusObj.color }} />
                              <h3 className="text-sm font-bold truncate text-foreground font-heading leading-tight">{n.title}</h3>
                            </div>
                            <Button 
                              variant="ghost"
                              onClick={e => { e.stopPropagation(); deleteNote(n.id) }}
                              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md text-foreground-muted hover:text-rose-400 bg-transparent hover:bg-white/5"
                              title="Delete Note"
                            >
                              <Trash2 size={13} />
                            </Button>
                          </div>

                          {/* Content Snippet */}
                          <p className="text-xs text-foreground-muted leading-relaxed font-sans line-clamp-3">
                            {getContentSnippet(n.content)}
                          </p>
                        </div>
                        
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border)]/30 mt-1">
                          <Badge color="var(--accent)" className="text-[9px] py-0.5 px-2.5 rounded-full font-heading bg-white/5 border-white/5 font-bold">
                            {n.folder}
                          </Badge>
                          <div className="flex flex-wrap gap-1.5">
                            {(n.tags || []).filter(t => !t.startsWith('status:')).slice(0, 3).map(t => (
                              <span key={t} className="text-[9px] font-semibold text-foreground-muted font-mono bg-white/5 border border-white/5 px-1.5 py-0.5 rounded-md">#{t}</span>
                            ))}
                          </div>
                        </div>
                      </Card>
                    )
                  })}
                </div>
              ) : (
                notes.length > 0 && (
                  <div className="text-center py-24 text-xs text-foreground-muted leading-relaxed font-sans select-none">
                    <span>No design notes found matching your filters.</span>
                    <button onClick={() => { setSearch(''); setActiveFolder('All') }} className="text-[var(--accent)] font-bold hover:underline bg-transparent border-none cursor-pointer mt-2 mx-auto block font-heading">
                      Clear Filters & Search
                    </button>
                  </div>
                )
              )}
            </div>
          </>
        ) : (
          /* NOTE DETAILS / CANVAS VIEW */
          <Card
            hoverable={false}
            className="flex-1 flex flex-col overflow-hidden p-0 border border-[var(--border)] bg-[var(--surface)] shadow-2xl rounded-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between p-4 bg-[var(--glass)] border-b border-[var(--border)] gap-4">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Button
                  variant="ghost"
                  onClick={() => { setSelected(null); setEditing(false) }}
                  className="flex items-center justify-center p-1.5 text-foreground-muted hover:text-foreground"
                >
                  <ChevronLeft size={20} />
                </Button>
                <div className="flex-1 min-w-0">
                  {editing ? (
                    <Input className="text-base font-bold w-full max-w-xl bg-[var(--glass)] py-1.5" value={editForm.title}
                           onChange={e => { setEditForm(f => ({...f, title: e.target.value})); triggerAutosave() }} />
                  ) : (
                    <h2 className="text-lg font-bold truncate text-foreground leading-tight font-heading">{selected.title}</h2>
                  )}

                  {/* Folder & Status */}
                  {!editing && (
                    <div className="flex flex-wrap items-center gap-3 mt-2 select-none">
                      <span className="text-[10px] font-bold px-2 py-0.5 border border-[var(--border)] rounded-lg bg-[var(--glass)] text-foreground-muted font-heading">{selected.folder}</span>
                      
                      <div className="flex bg-[var(--bg-2)] p-0.5 rounded-xl border border-[var(--border)] shadow-inner">
                        {Object.entries(STATUS_MAP).map(([s, { label, color, bg, border }]) => {
                          const activeStatus = getNoteStatus(selected)
                          const isActive = activeStatus === s
                          return (
                            <button 
                              key={s} 
                              onClick={() => updateNoteStatus(selected, s)}
                              className="border-none text-[9px] uppercase font-bold px-3 py-1 rounded-lg cursor-pointer transition-colors"
                              style={{
                                background: isActive ? bg : 'transparent',
                                border: isActive ? `1px solid ${border}` : '1px solid transparent',
                                color: isActive ? color : 'var(--text-muted)'
                              }}
                            >
                              {label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 items-center flex-shrink-0 select-none">
                {editing ? (
                  <>
                    {/* Autosave status pill */}
                    <span className={`text-[10px] font-semibold flex items-center gap-1.5 transition-all duration-200 px-2.5 py-1.5 rounded-lg border font-mono
                      ${saveStatus === 'pending' ? 'text-amber-400 border-amber-400/20 bg-amber-400/5' :
                        saveStatus === 'saving'  ? 'text-blue-400 border-blue-400/20 bg-blue-400/5 animate-pulse' :
                        saveStatus === 'saved'   ? 'text-emerald-400 border-emerald-400/20 bg-emerald-400/5' :
                        'text-foreground-muted/40 border-transparent'}`}>
                      {saveStatus === 'pending' && <><span className="w-1.5 h-1.5 rounded-full bg-amber-400" />Unsaved</>}
                      {saveStatus === 'saving'  && <><Loader2 size={10} className="animate-spin" />Saving…</>}
                      {saveStatus === 'saved'   && <><Check size={10} />Saved</>}
                      {saveStatus === 'idle'    && <><Check size={10} />Saved</>}
                    </span>
                    <Button variant="glass" className="text-xs py-1.5 px-3.5 rounded-xl font-semibold" onClick={() => { clearTimeout(autosaveTimer.current); setEditing(false); setSaveStatus('idle') }}>Cancel</Button>
                    <Button variant="primary" className="text-xs py-1.5 px-4 rounded-xl font-bold text-background flex items-center gap-1.5" onClick={saveEdit}>
                      <Save size={13} /> Save
                    </Button>
                  </>
                ) : (
                  <>
                    {tocItems.length > 0 && (
                      <Button
                        variant={showTOC ? 'primary' : 'glass'}
                        className={`text-xs py-1.5 px-3 rounded-xl font-bold flex items-center gap-1.5 ${showTOC ? 'text-background' : 'text-foreground-secondary'}`}
                        onClick={() => setShowTOC(t => !t)}
                        title="Toggle Table of Contents"
                      >
                        <BookMarked size={13} /> TOC
                      </Button>
                    )}
                    <Button variant="glass" className="text-xs py-1.5 px-3.5 rounded-xl font-bold flex items-center gap-1.5 text-foreground-secondary hover:text-white" onClick={startEditing}>
                      <Edit3 size={13} /> Edit Note
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Note Canvas Container */}
            <div className="flex-1 flex overflow-hidden min-h-0 bg-background/5 relative">

              {/* Table of Contents Sidebar */}
              {!editing && showTOC && tocItems.length > 0 && (
                <div className="w-52 shrink-0 border-r border-[var(--border)] overflow-y-auto p-4 bg-[var(--glass)]/40 scrollbar-hide flex flex-col gap-1 select-none">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-foreground-muted mb-2 flex items-center gap-1.5 font-heading">
                    <Hash size={9} /> Contents
                  </p>
                  {tocItems.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                      className="text-left text-xs text-foreground-muted hover:text-[var(--accent)] transition-colors rounded-lg py-1.5 px-2 hover:bg-white/5 truncate border-none bg-transparent font-medium"
                      style={{ paddingLeft: `${(item.level - 1) * 8 + 8}px`, fontSize: item.level === 1 ? '11px' : '10px' }}
                      title={item.text}
                    >
                      {item.level > 1 && <span className="opacity-30 mr-1">{'—'.repeat(item.level - 1)}</span>}
                      {item.text}
                    </button>
                  ))}
                </div>
              )}

              <div className={`flex-1 p-6 min-h-0 select-text ${
                editing ? 'flex flex-col overflow-hidden' : 'overflow-y-auto scrollbar-hide'
              }`}>
                {editing ? (
                  <div className="h-full flex flex-col gap-3 relative min-h-0">
                    
                    {/* Markdown Formatting Toolbar */}
                    <div className="flex items-center gap-1.5 px-3 py-2 bg-[var(--glass)] border border-[var(--border)] rounded-xl overflow-x-auto scrollbar-hide flex-shrink-0 select-none">
                      {SLASH_COMMANDS.map(cmd => {
                        const Icon = cmd.icon
                        return (
                          <button 
                            key={cmd.id}
                            type="button"
                            onMouseDown={(e) => { e.preventDefault(); applyToolbarCommand(cmd) }}
                            className="p-1.5 text-foreground-muted hover:text-[var(--accent)] hover:bg-white/5 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
                            title={cmd.label}
                          >
                            <Icon size={14} />
                          </button>
                        )
                      })}
                      
                      <div className="w-[1px] h-4 bg-[var(--border)]/45 shrink-0" />

                      {/* Image Upload Button */}
                      <button
                        type="button"
                        onClick={triggerImageUpload}
                        disabled={uploadingImage}
                        className="p-1.5 text-foreground-muted hover:text-[var(--accent)] hover:bg-white/5 rounded-lg transition-colors cursor-pointer flex items-center justify-center disabled:opacity-50 border-none bg-transparent"
                        title="Upload & Insert Image"
                      >
                        {uploadingImage ? <Loader2 size={14} className="animate-spin text-[var(--accent)]" /> : <ImageIcon size={14} />}
                      </button>

                      {/* Mermaid Templates Selector Button */}
                      <button
                        type="button"
                        onClick={() => setShowPatternModal(true)}
                        className="p-1.5 text-foreground-muted hover:text-[var(--accent)] hover:bg-white/5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 border-none bg-transparent font-sans"
                        title="Insert Mermaid Pattern Template"
                      >
                        <Network size={14} />
                        <span className="text-[9px] font-bold font-heading">Patterns</span>
                      </button>
                    </div>
                    
                    <div className="flex-1 border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--bg-2)]/40 min-h-0">
                      <Editor
                        height="100%"
                        language="markdown"
                        theme={theme === 'light' ? 'light' : 'vs-dark'}
                        value={editForm.content}
                        onChange={(value) => { setEditForm(f => ({...f, content: value})); triggerAutosave() }}
                        onMount={handleEditorMount}
                        options={{
                          fontFamily: font,
                          fontSize: 14,
                          lineHeight: 24,
                          wordWrap: 'on',
                          minimap: { enabled: false },
                          padding: { top: 16, bottom: 16 },
                          scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
                          renderLineHighlight: 'gutter',
                          scrollBeyondLastLine: false,
                          quickSuggestions: false,           
                          suggestOnTriggerCharacters: true,  
                          acceptSuggestionOnEnter: 'on',
                          tabCompletion: 'off',              
                          wordBasedSuggestions: 'off',
                          tabSize: 2,
                          insertSpaces: true,
                          detectIndentation: false,
                          cursorBlinking: 'smooth',
                          cursorSmoothCaretAnimation: 'on',
                          smoothScrolling: true,
                          bracketPairColorization: { enabled: false },
                          guides: { bracketPairs: false, indentation: false },
                          occurrencesHighlight: 'off',
                          selectionHighlight: false,
                          overviewRulerLanes: 0,
                          hideCursorInOverviewRuler: true,
                          renderLineHighlightOnlyWhenFocus: true,
                        }}
                      />
                    </div>

                    {/* Syntax hint bar */}
                    <div className="flex items-center justify-between gap-3 px-3 py-2 bg-[var(--glass)] border border-white/5 rounded-xl text-[10px] text-foreground-muted flex-shrink-0 select-none">
                      <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide">
                        {[
                          { sym: '#', label: 'H1' },
                          { sym: '##', label: 'H2' },
                          { sym: '###', label: 'H3' },
                          { sym: '-', label: 'list' },
                          { sym: '---', label: 'divider' },
                          { sym: '**text**', label: 'bold' },
                          { sym: '`code`', label: 'inline code' },
                          { sym: '> text', label: 'quote' },
                        ].map(h => (
                          <span key={h.sym} className="flex items-center gap-1.5 shrink-0 font-sans">
                            <code className="font-mono bg-white/5 border border-white/10 px-1.5 py-0.5 rounded text-[9px] text-foreground-secondary">{h.sym}</code>
                            <span className="opacity-50">{h.label}</span>
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 opacity-60 font-sans">
                        <CornerDownLeft size={8} />
                        <span>Ctrl+Enter save</span>
                      </div>
                    </div>

                    {/* ── Slash-command overlay ── */}
                    {slashMenu.active && filteredCmds.length > 0 && (
                      <div
                        className="glass-l2 fixed z-[9999] w-56 shadow-2xl overflow-hidden"
                        style={{
                          top: Math.min(slashMenu.top, window.innerHeight - 320),
                          left: Math.min(slashMenu.left, window.innerWidth - 240),
                        }}
                        onMouseDown={e => e.preventDefault()}  
                      >
                        <div className="px-3 py-1.5 border-b border-white/5">
                          <span className="text-[9px] font-bold tracking-wider uppercase text-foreground-muted font-heading">
                            /commands {slashMenu.filter && `· "${slashMenu.filter}"`}
                          </span>
                        </div>
                        <div className="max-h-[268px] overflow-y-auto">
                          {filteredCmds.map((cmd, i) => {
                            const Icon = cmd.icon
                            const isActive = i === slashMenu.index
                            return (
                              <button
                                key={cmd.id}
                                onMouseDown={() => applySlashCommand(cmd)}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-left border-none bg-transparent transition-colors cursor-pointer"
                                style={{
                                  background: isActive ? 'var(--accent-glow)' : 'transparent',
                                  color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                                onMouseEnter={() => updateSlash({ index: i })}
                              >
                                <span className={`w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 border transition-colors ${
                                  isActive ? 'bg-[var(--accent)] border-[var(--accent)] text-white' : 'bg-white/5 border-white/10 text-foreground-muted'
                                }`}>
                                  <Icon size={12} />
                                </span>
                                <span className={`text-xs ${isActive ? 'font-bold' : 'font-normal'} font-sans`}>{cmd.label}</span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Markdown Preview Mode (Click to edit) */
                  <div 
                    onClick={startEditing}
                    title="Click to edit notes"
                    className="hld-md-preview min-h-full transition-all duration-300"
                  >
                    {selected.content ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        transformUri={uri => uri}
                        components={{
                          h1: ({ children }) => {
                            const text = String(children)
                            return <h1 id={`hd-${slugify(text)}`} className="font-heading">{children}</h1>
                          },
                          h2: ({ children }) => {
                            const text = String(children)
                            return <h2 id={`hd-${slugify(text)}`} className="font-heading">{children}</h2>
                          },
                          h3: ({ children }) => {
                            const text = String(children)
                            return <h3 id={`hd-${slugify(text)}`} className="font-heading">{children}</h3>
                          },
                          h4: ({ children }) => {
                            const text = String(children)
                            return <h4 id={`hd-${slugify(text)}`} className="font-heading">{children}</h4>
                          },
                          a({ node, href, children, ...props }) {
                            return (
                              <a href={href} className="text-[var(--accent)] hover:underline flex items-center gap-0.5 inline-flex" target="_blank" rel="noopener noreferrer" {...props}>
                                {children} <ExternalLink size={10} />
                              </a>
                            )
                          },
                          code({ node, inline, className, children, ...props }) {
                            const match = /language-(\w+)/.exec(className || '')
                            const codeText = String(children).replace(/\n$/, '')

                            if (!inline && match && match[1] === 'mermaid') {
                                return <Mermaid chart={codeText} />
                            }

                            return (
                              <code className={className} {...props}>
                                {children}
                              </code>
                            )
                          }
                        }}
                      >
                        {selected.content}
                      </ReactMarkdown>
                    ) : (
                      <div className="flex flex-col justify-center items-center gap-3 text-foreground-muted opacity-60 min-h-[350px] italic select-none">
                        <Edit3 size={36} className="opacity-45" />
                        <p className="text-sm font-bold font-heading">No contents written yet.</p>
                        <p className="text-xs text-center max-w-xs opacity-75 leading-relaxed font-sans">Click inside this workspace or tap the edit button at the top to draft your design specifications.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Floating Estimation Calculator Drawer */}
      {showCalc && (
        <div className="slide-in fixed right-0 top-0 bottom-0 w-[400px] z-[1200] flex flex-col shadow-2xl p-6 rounded-none border-l border-y-0 border-r-0 glass-l2">
          <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-5 select-none">
            <div className="flex items-center gap-2">
              <Calculator size={18} className="text-[var(--accent)]" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider leading-none font-heading">Capacity Planning Calculator</h3>
            </div>
            <Button variant="icon" onClick={() => setShowCalc(false)} className="text-foreground-muted hover:text-foreground p-1">
              <X size={18} />
            </Button>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-5 pr-1 scrollbar-hide min-h-0 font-sans">
            <div className="space-y-4">
              {/* DAU */}
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">DAU (Millions)</label>
                <Input className="text-xs py-2 bg-[var(--glass)] font-bold font-mono" type="number" value={calcInput.dau} onChange={e => setCalcInput(prev => ({...prev, dau: e.target.value}))} />
                <div className="flex gap-1.5 mt-2 select-none">
                  {['1', '10', '50', '100', '500'].map(val => (
                    <Button key={val} variant="glass" className="text-[10px] py-1 px-2.5 rounded-lg text-foreground-secondary hover:text-white" onClick={() => setCalcInput(prev => ({...prev, dau: val}))}>
                      {val}M
                    </Button>
                  ))}
                </div>
              </div>

              {/* Read / Write Ratios */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Writes/User/Day</label>
                  <Input className="text-xs py-2 bg-[var(--glass)] font-bold font-mono" type="number" value={calcInput.writeRatio} onChange={e => setCalcInput(prev => ({...prev, writeRatio: e.target.value}))} />
                  <div className="flex gap-1 mt-1.5 select-none">
                    {['1', '5', '10', '50'].map(val => (
                      <Button key={val} variant="glass" className="text-[9px] py-0.5 px-2 rounded-lg text-foreground-secondary hover:text-white" onClick={() => setCalcInput(prev => ({...prev, writeRatio: val}))}>
                        {val}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Reads/User/Day</label>
                  <Input className="text-xs py-2 bg-[var(--glass)] font-bold font-mono" type="number" value={calcInput.readRatio} onChange={e => setCalcInput(prev => ({...prev, readRatio: e.target.value}))} />
                  <div className="flex gap-1 mt-1.5 select-none">
                    {['5', '20', '100', '500'].map(val => (
                      <Button key={val} variant="glass" className="text-[9px] py-0.5 px-2 rounded-lg text-foreground-secondary hover:text-white" onClick={() => setCalcInput(prev => ({...prev, readRatio: val}))}>
                        {val}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Payload Size */}
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Payload Size (KB)</label>
                <Input className="text-xs py-2 bg-[var(--glass)] font-bold font-mono" type="number" value={calcInput.payloadSize} onChange={e => setCalcInput(prev => ({...prev, payloadSize: e.target.value}))} />
                <div className="flex gap-1.5 mt-2 select-none">
                  {[
                    { label: '100B', val: '0.1' },
                    { label: '1KB', val: '1' },
                    { label: '5KB', val: '5' },
                    { label: '50KB', val: '50' },
                    { label: '1MB', val: '1024' }
                  ].map(item => (
                    <Button key={item.label} variant="glass" className="text-[10px] py-1 px-2 rounded-lg text-foreground-secondary hover:text-white" onClick={() => setCalcInput(prev => ({...prev, payloadSize: item.val}))}>
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Storage Replication & Retention */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Retention (Years)</label>
                  <Input className="text-xs py-2 bg-[var(--glass)] font-bold font-mono" type="number" value={calcInput.retention} onChange={e => setCalcInput(prev => ({...prev, retention: e.target.value}))} />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Replication Factor</label>
                  <Input className="text-xs py-2 bg-[var(--glass)] font-bold font-mono" type="number" value={calcInput.replication} onChange={e => setCalcInput(prev => ({...prev, replication: e.target.value}))} />
                </div>
              </div>
            </div>

            {/* Calculations Card Panel */}
            <div className="border-t border-[var(--border)] pt-5 space-y-4">
              <h4 className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest font-heading select-none">Calculated Estimates</h4>
              
              <div className="grid grid-cols-2 gap-3 select-none">
                <div className="bg-[var(--bg-2)]/40 p-3 rounded-xl border border-[var(--border)] flex flex-col gap-1">
                  <span className="text-[8px] font-bold text-foreground-muted uppercase tracking-wider font-heading">Write QPS</span>
                  <span className="text-base font-bold text-[var(--accent)] font-mono">{writeQps.toLocaleString()}</span>
                </div>
                <div className="bg-[var(--bg-2)]/40 p-3 rounded-xl border border-[var(--border)] flex flex-col gap-1">
                  <span className="text-[8px] font-bold text-foreground-muted uppercase tracking-wider font-heading">Read QPS</span>
                  <span className="text-base font-bold text-indigo-400 font-mono">{readQps.toLocaleString()}</span>
                </div>
              </div>

              <div className="bg-[var(--bg-2)]/40 p-3.5 rounded-xl border border-[var(--border)] flex justify-between items-center gap-3">
                <span className="text-xs font-semibold text-foreground-secondary">Daily Ingest Rate</span>
                <span className="text-xs font-bold text-foreground font-mono">{dailyIngestStr}</span>
              </div>

              <div className="bg-[var(--bg-2)]/40 p-3.5 rounded-xl border border-[var(--border)] flex justify-between items-center gap-3">
                <span className="text-xs font-semibold text-foreground-secondary">Network Bandwidth</span>
                <span className="text-xs font-bold text-foreground font-mono">{bandwidthStr}</span>
              </div>

              <div className="bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20 flex justify-between items-center gap-3 select-none">
                <span className="text-xs font-bold text-emerald-400">Total Storage Cap</span>
                <span className="text-base font-extrabold text-emerald-400 font-mono leading-none">{totalStorageStr}</span>
              </div>
            </div>

            {/* Export and action options */}
            <div className="flex gap-2 pt-2 border-t border-white/5 select-none">
              <Button 
                onClick={handleCopyCalc}
                variant="glass"
                className="flex-1 text-xs py-2.5 rounded-xl font-bold justify-center flex items-center gap-1.5"
              >
                <Copy size={12} /> Copy Table
              </Button>
              <Button 
                onClick={handleInsertCalc}
                disabled={!editing}
                className="flex-1 text-xs py-2.5 rounded-xl font-bold justify-center flex items-center gap-1.5 text-background"
                title={editing ? "Insert table at cursor in Editor" : "Switch note to Edit Mode to insert table"}
              >
                <Plus size={12} /> Insert Note
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Templates Drawer */}
      {showTemplates && (
        <div className="slide-in fixed right-0 top-0 bottom-0 w-[400px] z-[1200] flex flex-col shadow-2xl p-6 rounded-none border-l border-y-0 border-r-0 glass-l2">
          <div className="flex justify-between items-center border-b border-white/5 pb-4 mb-4 select-none">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-amber-400" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest leading-none font-heading">Template Library</h3>
            </div>
            <Button variant="icon" onClick={() => setShowTemplates(false)} className="text-foreground-muted hover:text-foreground p-1">
              <X size={18} />
            </Button>
          </div>
          <p className="text-xs text-foreground-muted leading-relaxed mb-4 font-sans select-none">Select a system archetype to instantly scaffold a high-level design document prefilled with requirements, equations, and components.</p>
          
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 scrollbar-hide min-h-0 font-sans">
            {Object.entries(HLD_TEMPLATES).map(([key, t]) => (
              <Card 
                key={key} 
                moduleHue="var(--accent)"
                className="bg-[var(--bg-2)]/40 border border-[var(--border)] p-4.5 rounded-xl flex flex-col gap-3 shadow-sm hover:border-[var(--accent)]/50 transition-colors"
              >
                <div className="flex justify-between items-start gap-3 select-none">
                  <h4 className="text-xs font-bold text-foreground leading-snug font-heading">{t.title}</h4>
                  <Badge color="var(--accent)" className="text-[9px] py-0 px-2 rounded-full font-heading bg-white/5 border-white/5 flex-shrink-0">{t.folder}</Badge>
                </div>
                <p className="text-[11px] text-foreground-secondary leading-relaxed">Includes standard parameters for capacity calculations, database schema ideas, and component layout diagrams.</p>
                <Button 
                  onClick={() => loadTemplate(t)}
                  className="text-[11px] py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 text-background self-start select-none shadow-none border-none mt-1"
                >
                  Load Template <ChevronRight size={12} />
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Pattern Template Modal */}
      {showPatternModal && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setShowPatternModal(false)}>
          <div className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4 animate-fade-in" onClick={e => e.stopPropagation()}>
            <Button variant="icon" onClick={() => setShowPatternModal(false)} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
              <X size={16} />
            </Button>
            <div className="flex items-center gap-2 border-b border-white/5 pb-3 select-none">
              <Network size={18} className="text-[var(--accent)]" />
              <h3 className="font-heading font-bold text-base text-foreground">Insert Mermaid Pattern</h3>
            </div>
            
            <div className="flex flex-col gap-2.5 max-h-[300px] overflow-y-auto pr-1">
              {MERMAID_TEMPLATES.map((tpl, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    if (editorRef.current) {
                      const editor = editorRef.current
                      const selection = editor.getSelection()
                      editor.executeEdits("mermaid-tpl", [{
                        range: selection,
                        text: tpl.code,
                        forceMoveMarkers: true
                      }])
                      editor.focus()
                      toast.success(`${tpl.name} template inserted!`)
                    }
                    setShowPatternModal(false)
                  }}
                  className="w-full text-left p-3.5 rounded-xl hover:bg-[var(--glass-hover)] border border-transparent hover:border-white/10 transition-colors flex flex-col gap-1 text-foreground bg-white/5 cursor-pointer font-sans"
                >
                  <span className="text-xs font-semibold">{tpl.name}</span>
                  <span className="text-[10px] text-foreground-muted font-normal">Click to insert this Mermaid code block.</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Diff Table Builder Modal */}
      {showDiffTable && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setShowDiffTable(false)}>
          <div className="glass-l2 w-full max-w-2xl p-6 relative flex flex-col gap-4 max-h-[90vh] overflow-y-auto animate-fade-in" onClick={e => e.stopPropagation()}>
            <Button variant="icon" onClick={() => setShowDiffTable(false)} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
              <X size={16} />
            </Button>
            {/* Header */}
            <div className="flex justify-between items-center border-b border-white/5 pb-3 select-none">
              <div className="flex items-center gap-2">
                <Columns2 size={18} className="text-[var(--accent)]" />
                <h3 className="font-heading font-bold text-base text-foreground">Comparison Table Builder</h3>
              </div>
            </div>

            {/* Option name headers */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Option A Label</label>
                <Input
                  className="text-xs py-2 bg-[var(--glass)] font-bold"
                  placeholder="e.g. SQL"
                  value={diffTable.optionA}
                  onChange={e => setDiffTable(d => ({ ...d, optionA: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5 font-heading">Option B Label</label>
                <Input
                  className="text-xs py-2 bg-[var(--glass)] font-bold"
                  placeholder="e.g. NoSQL"
                  value={diffTable.optionB}
                  onChange={e => setDiffTable(d => ({ ...d, optionB: e.target.value }))}
                />
              </div>
            </div>

            {/* Row builder */}
            <div className="flex flex-col gap-3 font-sans">
              <div className="grid gap-2 select-none" style={{ gridTemplateColumns: '1fr 1fr 1fr auto' }}>
                <span className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider px-1 font-heading">Criteria</span>
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider px-1 font-heading">{diffTable.optionA || 'Option A'}</span>
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider px-1 font-heading">{diffTable.optionB || 'Option B'}</span>
                <span />
              </div>
              <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
                {diffTable.rows.map((row, i) => (
                  <div key={i} className="grid gap-2 items-center" style={{ gridTemplateColumns: '1fr 1fr 1fr auto' }}>
                    <Input
                      className="text-xs py-1.5 bg-[var(--glass)]"
                      placeholder="e.g. Scalability"
                      value={row.criteria}
                      onChange={e => setDiffTable(d => { const rows = [...d.rows]; rows[i] = { ...rows[i], criteria: e.target.value }; return { ...d, rows } })}
                    />
                    <Input
                      className="text-xs py-1.5 bg-[var(--glass)]"
                      placeholder="Value for A"
                      value={row.a}
                      onChange={e => setDiffTable(d => { const rows = [...d.rows]; rows[i] = { ...rows[i], a: e.target.value }; return { ...d, rows } })}
                    />
                    <Input
                      className="text-xs py-1.5 bg-[var(--glass)]"
                      placeholder="Value for B"
                      value={row.b}
                      onChange={e => setDiffTable(d => { const rows = [...d.rows]; rows[i] = { ...rows[i], b: e.target.value }; return { ...d, rows } })}
                    />
                    <Button
                      onClick={() => setDiffTable(d => ({ ...d, rows: d.rows.filter((_, j) => j !== i) }))}
                      variant="ghost"
                      className="p-1.5 text-foreground-muted hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors border-none bg-transparent"
                      title="Remove row"
                    >
                      <X size={13} />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                onClick={() => setDiffTable(d => ({ ...d, rows: [...d.rows, { criteria: '', a: '', b: '' }] }))}
                variant="glass"
                className="text-xs py-2 rounded-xl font-bold flex items-center gap-1.5 justify-center mt-1 text-foreground-secondary hover:text-white"
              >
                <Plus size={13} /> Add Row
              </Button>
            </div>

            {/* Insert */}
            <Button
              onClick={insertDiffTable}
              className="w-full justify-center text-sm py-3 font-bold flex items-center gap-2 mt-2 text-background"
            >
              <Columns2 size={15} /> Insert Table into Note
            </Button>
          </div>
        </div>
      )}

      <style>{`
        /* Transition Drawers slide */
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .slide-in {
          animation: slideIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        /* Markdown Canvas Area (Explicit High Specificity Styles) */
        .hld-md-preview { 
          color: var(--text-secondary) !important; 
          font-size: 0.95rem !important; 
          line-height: 1.8 !important; 
        }
        .hld-md-preview h1 { 
          font-size: 1.9rem !important; 
          font-weight: 800 !important; 
          margin: 1.8em 0 0.6em 0 !important; 
          color: var(--text) !important; 
          border-bottom: 2px solid var(--border-strong) !important; 
          padding-bottom: 0.4em !important;
          letter-spacing: -0.03em !important;
          line-height: 1.25 !important;
        } 
        .hld-md-preview h2 { 
          font-size: 1.45rem !important; 
          font-weight: 700 !important; 
          margin: 1.5em 0 0.5em 0 !important; 
          color: var(--text) !important;
          letter-spacing: -0.02em !important;
          line-height: 1.3 !important;
        } 
        .hld-md-preview h3 { 
          font-size: 1.18rem !important; 
          font-weight: 750 !important; 
          margin: 1.25em 0 0.4em 0 !important; 
          color: var(--text) !important;
        }
        .hld-md-preview h4 { 
          font-size: 1.05rem !important; 
          font-weight: 700 !important; 
          margin: 1.1em 0 0.4em 0 !important; 
          color: var(--text) !important;
        }
        .hld-md-preview p { 
          margin: 0.9em 0 !important; 
          line-height: 1.75 !important;
          color: var(--text-secondary) !important;
        }
        .hld-md-preview ul, .hld-md-preview ol { 
          padding-left: 1.6em !important; 
          margin: 0.8em 0 !important; 
        }
        .hld-md-preview li { 
          margin: 0.45em 0 !important; 
          line-height: 1.6 !important;
          color: var(--text-secondary) !important;
        }
        .hld-md-preview code { 
          background: var(--accent-light) !important; 
          color: var(--accent) !important; 
          padding: 3px 6px !important; 
          border-radius: 6px !important; 
          font-family: 'JetBrains Mono', monospace !important; 
          font-size: 0.88em !important; 
          font-weight: 600 !important;
        }
        .hld-md-preview pre { 
          background: rgba(12, 12, 16, 0.4) !important; 
          border: 1px solid var(--glass-border) !important; 
          border-radius: 12px !important; 
          padding: 16px !important; 
          overflow-x: auto !important; 
          margin: 1.2em 0 !important; 
          box-shadow: inset 0 2px 8px rgba(0,0,0,0.15) !important;
        }
        .hld-md-preview pre code { 
          background: none !important; 
          color: var(--text) !important; 
          padding: 0 !important; 
          font-size: 0.84em !important; 
          font-weight: 400 !important;
        }
        .hld-md-preview blockquote { 
          border-left: 4px solid var(--accent) !important; 
          background: var(--accent-light) !important;
          padding: 12px 16px !important; 
          border-radius: 0 12px 12px 0 !important;
          margin: 1.1em 0 !important; 
          color: var(--text-secondary) !important; 
          font-style: italic !important; 
        }
        .hld-md-preview hr { 
          border: none !important; 
          border-top: 1px solid var(--border) !important; 
          margin: 1.6em 0 !important; 
        }
        .hld-md-preview a { 
          color: var(--accent) !important; 
          text-decoration: none !important; 
          font-weight: 600 !important; 
        } 
        .hld-md-preview a:hover { 
          text-decoration: underline !important; 
        }
        .hld-md-preview strong { 
          font-weight: 700 !important; 
          color: var(--text) !important; 
        }
        .hld-md-preview table { 
          border-collapse: collapse !important; 
          width: 100% !important; 
          margin: 1.5em 0 !important; 
          border-radius: 12px !important;
          overflow: hidden !important;
          border: 1px solid var(--glass-border) !important;
          box-shadow: var(--glass-shadow) !important;
        }
        .hld-md-preview th, .hld-md-preview td { 
          border: 1px solid var(--glass-border-subtle) !important; 
          padding: 10px 14px !important; 
          text-align: left !important; 
        }
        .hld-md-preview th { 
          background: var(--glass-hover) !important; 
          font-weight: 700 !important; 
          color: var(--text) !important;
        }
        .hld-md-preview tr:nth-child(even) {
          background: rgba(255, 255, 255, 0.02) !important;
        }
      `}</style>
    </PageTransition>
  )
}
