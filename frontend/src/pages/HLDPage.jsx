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
  Image as ImageIcon, ChevronLeft, Copy
} from 'lucide-react'
import Editor from '@monaco-editor/react'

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
      <pre style={{ color: 'var(--accent-danger)', background: 'rgba(239, 68, 68, 0.1)', padding: '10px', borderRadius: '8px', fontSize: '0.75rem', overflowX: 'auto' }}>
        Failed to render diagram
      </pre>
    )
  }

  return (
    <div 
      style={{ display: 'flex', justifyContent: 'center', background: 'rgba(0,0,0,0.15)', padding: '14px', borderRadius: '12px', overflowX: 'auto', border: '1px solid var(--glass-border-subtle)', margin: '1em 0' }}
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

  // Slash command & toolbar states
  const [slashMenu, setSlashMenu] = useState({ active: false, filter: '', index: 0 })
  const [slashIndex, setSlashIndex] = useState(0)

  // Custom states for image uploads
  const [uploadingImage, setUploadingImage] = useState(false)
  const [showPatternModal, setShowPatternModal] = useState(false)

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
    try {
      const n = await api.updateNote(selected.id, editForm)
      setNotes(prev => prev.map(x => x.id === n.id ? n : x))
      setSelected(n)
      setEditing(false)
      toast.success('Note saved!')
    } catch {
      toast.error('Failed to save note')
    }
  }

  useEffect(() => { setSlashIndex(0) }, [slashMenu.filter])
  const filteredCmds = SLASH_COMMANDS.filter(c => c.label.toLowerCase().includes(slashMenu.filter) || c.id.includes(slashMenu.filter))

  const triggerImageUpload = () => {
    if (!editorRef.current) {
      toast.error('Editor is not ready')
      return
    }
    const editor = editorRef.current
    const selection = editor.getSelection() // Capture selection synchronously before file prompt opens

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
          range: selection, // Use preserved selection range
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

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor
  }

  const applyCommand = (cmd) => {
    if (!editorRef.current) return
    const editor = editorRef.current
    const selection = editor.getSelection()
    
    editor.executeEdits("slash-menu", [{
      range: selection,
      text: cmd.text,
      forceMoveMarkers: true
    }])
    setSlashMenu({ active: false, filter: '', index: 0 })
    editor.focus()
  }

  const applyToolbarCommand = (cmd) => {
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
    <>
    <div className="page-enter flex flex-col lg:flex-row gap-0 lg:gap-4 h-[calc(100dvh-100px)] min-h-0">
      
      {/* LEFT PANEL */}
      <div className={`flex flex-col gap-3 w-full lg:w-[320px] lg:shrink-0 ${mobileView === 'detail' ? 'hidden lg:flex' : 'flex'}`}>
        
        {/* Search and Compose */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <input className="input pl-8 text-sm w-full" placeholder="Search HLD/LLD topics…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary px-3 shadow-md" onClick={() => setShowNew(true)} title="Add note">
            <Plus size={15} />
          </button>
        </div>

        {/* Sidebar utility controls */}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-secondary text-xs h-9 gap-1.5 justify-center rounded-xl font-bold shadow-sm" onClick={() => setShowTemplates(true)}>
            <Sparkles size={12} className="text-amber-400" /> Templates
          </button>
          <button className="btn btn-secondary text-xs h-9 gap-1.5 justify-center rounded-xl font-bold shadow-sm" onClick={() => setShowCalc(true)}>
            <Calculator size={12} className="text-[var(--accent)]" /> Calculator
          </button>
        </div>

        {/* Folder tab navigation */}
        <div className="flex bg-[var(--glass)] p-1 rounded-2xl border border-border/40 shadow-inner">
          {['All', 'HLD', 'LLD', 'System Design'].map(f => {
            const isActive = activeFolder === f
            return (
              <button 
                key={f} 
                onClick={() => setActiveFolder(f)}
                className={`flex-1 border-none text-[10px] uppercase font-bold py-2 rounded-xl cursor-pointer transition-all duration-200
                  ${isActive ? 'bg-[var(--glass-hover)] text-[var(--accent)] shadow-sm' : 'bg-transparent text-foreground-muted hover:text-foreground'}`}
              >
                {f === 'System Design' ? 'SD' : f}
              </button>
            )
          })}
        </div>

        {/* Quick topic buttons (only when notes are empty) */}
        {notes.length === 0 && (
          <div className="card p-4 rounded-2xl border border-border/40 shadow-sm bg-[var(--glass)]">
            <p className="text-[9px] font-bold mb-3 tracking-widest text-foreground-muted uppercase">Quick Start Topics</p>
            <div className="grid grid-cols-2 gap-2">
              {HLD_TOPICS.map(t => {
                const Icon = t.icon
                return (
                  <button key={t.name} onClick={() => quickAdd(t)}
                          className="flex items-center gap-2 p-2 rounded-xl text-[11px] font-bold text-left transition-all bg-[var(--glass)] border border-border hover:border-border-strong hover:bg-[var(--glass-hover)] hover:-translate-y-0.5 cursor-pointer text-foreground">
                    <Icon size={12} style={{color: t.color, flexShrink: 0}} />
                    <span className="truncate">{t.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Notes list */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 scrollbar-hide">
          {filtered.map(n => {
            const status = getNoteStatus(n)
            const activeStatusObj = STATUS_MAP[status] || STATUS_MAP.todo
            const isSelected = selected?.id === n.id
            return (
              <div 
                key={n.id} 
                onClick={() => { setSelected(n); setEditing(false); setMobileView('detail') }}
                className={`p-4 rounded-2xl cursor-pointer group transition-all duration-300 relative border flex flex-col gap-2.5 shadow-sm
                   ${isSelected 
                     ? 'bg-[var(--glass-hover)] border-[var(--accent)]/50 ring-1 ring-[var(--accent)]/20' 
                     : 'bg-[var(--glass)] border-border/50 hover:bg-[var(--glass-hover)] hover:border-border-strong hover:-translate-y-0.5'}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 bg-current ${activeStatusObj.glow}`} style={{ color: activeStatusObj.color }} />
                    <p className="text-sm font-bold truncate text-foreground leading-none">{n.title}</p>
                  </div>
                  <button 
                    onClick={e => { e.stopPropagation(); deleteNote(n.id) }}
                    className="opacity-0 group-hover:opacity-100 hover:text-red-400 p-0.5 bg-background/60 hover:bg-red-500/10 rounded-md border border-border/40 text-foreground-muted transition-all duration-200"
                    title="Delete Note"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="tag-pill text-[9px] font-bold px-2 py-0.5 border border-border/50 bg-background/40">{n.folder}</span>
                  {(n.tags || []).filter(t => !t.startsWith('status:')).slice(0, 2).map(t => (
                    <span key={t} className="tag-pill text-[9px] font-bold px-2 py-0.5 border border-dashed border-border/40 text-foreground-muted bg-transparent">#{t}</span>
                  ))}
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && !showNew && (
            <div className="text-center py-16 text-sm text-foreground-muted leading-relaxed">
              No design notes found.<br/>
              <button onClick={() => setShowNew(true)} className="text-[var(--accent)] font-bold hover:underline bg-transparent border-none cursor-pointer mt-2.5 block mx-auto">
                + Create one now
              </button>
            </div>
          )}
        </div>

        {/* New note form */}
        {showNew && (
          <div className="card scale-in p-5 rounded-2xl border border-border shadow-lg flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-border/30 pb-2">
              <p className="font-bold text-xs uppercase tracking-widest text-foreground">Create HLD Note</p>
              <button onClick={() => setShowNew(false)} className="text-foreground-muted hover:text-foreground cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="flex flex-col gap-3">
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">Title</label>
                <input className="input text-sm w-full" placeholder="e.g. Design Rate Limiter" autoFocus
                       value={newForm.title} onChange={e => setNewForm(f => ({...f, title: e.target.value}))} />
              </div>
              
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">Folder</label>
                <select className="input text-sm w-full cursor-pointer font-semibold" value={newForm.folder}
                        onChange={e => setNewForm(f => ({...f, folder: e.target.value}))}>
                  <option>HLD</option>
                  <option>LLD</option>
                  <option>System Design</option>
                </select>
              </div>

              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">Tags</label>
                <input className="input text-sm w-full" placeholder="e.g. rate-limiting (Press Enter)" value={tagInput}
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
                  <span key={t} className="tag-pill cursor-pointer text-[10px] font-semibold flex items-center gap-1 border border-border px-2 py-0.5 hover:bg-red-500/10 hover:text-red-400"
                        onClick={() => setNewForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                    #{t} <X size={8} />
                  </span>
                ))}
              </div>

              <button className="btn btn-primary w-full justify-center text-sm py-2.5 rounded-xl font-bold mt-2" onClick={createNote}>
                Create Design Document
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT PANEL (EDITOR/VIEWER) */}
      <div className={`card flex-1 flex flex-col overflow-hidden p-0 border border-border shadow-[var(--glass-shadow-lg)] rounded-3xl ${mobileView === 'list' ? 'hidden lg:flex' : 'flex'}`}>
        {selected ? (
          <>
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between p-5 border-b border-border/30 bg-[var(--glass)] gap-4">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {/* Mobile back button */}
                <button
                  onClick={() => setMobileView('list')}
                  className="lg:hidden flex items-center justify-center p-2 -ml-2 rounded-xl text-foreground-muted hover:text-foreground hover:bg-[var(--glass-hover)] transition-colors"
                >
                  <ChevronLeft size={20} />
                </button>
                <div className="flex-1 min-w-0">
                  {editing ? (
                    <input className="input text-lg font-bold w-full max-w-xl focus:border-[var(--accent)]" value={editForm.title}
                           onChange={e => setEditForm(f => ({...f, title: e.target.value}))} />
                  ) : (
                    <h2 className="text-xl font-bold truncate text-foreground leading-tight">{selected.title}</h2>
                  )}

                  {/* Folder & Status */}
                  {!editing && (
                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      <span className="tag-pill text-[10px] font-bold px-2.5 py-0.5 border border-border/50 bg-background/40">{selected.folder}</span>
                      
                      <div className="flex bg-background/50 p-0.5 rounded-xl border border-border/40 shadow-inner">
                        {Object.entries(STATUS_MAP).map(([s, { label, color, bg, border }]) => {
                          const activeStatus = getNoteStatus(selected)
                          const isActive = activeStatus === s
                          return (
                            <button 
                              key={s} 
                              onClick={() => updateNoteStatus(selected, s)}
                              className="border-none text-[9px] uppercase font-bold px-3 py-1 rounded-lg cursor-pointer transition-all duration-150"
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
              <div className="flex gap-2.5 flex-shrink-0">
                {editing ? (
                  <>
                    <button className="btn btn-secondary text-xs px-4 py-2 rounded-xl font-semibold shadow-sm" onClick={() => setEditing(false)}>Cancel</button>
                    <button className="btn btn-primary text-xs px-4 py-2 rounded-xl font-bold shadow-md flex items-center gap-1.5" onClick={saveEdit}>
                      <Save size={13} /> Save Note
                    </button>
                  </>
                ) : (
                  <button className="btn btn-secondary text-xs px-4 py-2 rounded-xl font-bold shadow-sm flex items-center gap-1.5" onClick={startEditing}>
                    <Edit3 size={13} /> Edit Note
                  </button>
                )}
              </div>
            </div>

            {/* Note Canvas Container */}
            <div className="flex-1 overflow-y-auto p-6 scrollbar-hide min-h-0 bg-background/25">
              {editing ? (
                <div className="h-full flex flex-col gap-3 relative">
                  
                  {/* Markdown Formatting Toolbar */}
                  <div className="flex items-center gap-1.5 px-3 py-2 bg-[var(--glass)] border border-border/40 rounded-2xl overflow-x-auto scrollbar-hide flex-shrink-0 shadow-sm">
                    {SLASH_COMMANDS.map(cmd => {
                      const Icon = cmd.icon
                      return (
                        <button 
                          key={cmd.id}
                          type="button"
                          onMouseDown={(e) => { e.preventDefault(); applyToolbarCommand(cmd) }}
                          className="p-2 text-foreground-muted hover:text-[var(--accent)] hover:bg-[var(--accent-light)] rounded-xl transition-all cursor-pointer"
                          title={cmd.label}
                        >
                          <Icon size={14} />
                        </button>
                      )
                    })}
                    
                    <div style={{ width: 1, height: 16, background: 'var(--glass-border)', flexShrink: 0 }} />

                    {/* Image Upload Button */}
                    <button
                      type="button"
                      onClick={triggerImageUpload}
                      disabled={uploadingImage}
                      className="p-2 text-foreground-muted hover:text-[var(--accent)] hover:bg-[var(--accent-light)] rounded-xl transition-all cursor-pointer flex items-center justify-center disabled:opacity-50"
                      title="Upload & Insert Image"
                    >
                      {uploadingImage ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
                    </button>

                    {/* Mermaid Templates Selector Button */}
                    <button
                      type="button"
                      onClick={() => setShowPatternModal(true)}
                      className="p-2 text-foreground-muted hover:text-[var(--accent)] hover:bg-[var(--accent-light)] rounded-xl transition-all cursor-pointer flex items-center gap-0.5"
                      title="Insert Mermaid Pattern Template"
                    >
                      <Network size={14} />
                      <span style={{ fontSize: '9px', fontWeight: 'bold' }}>Patterns</span>
                    </button>

                  </div>
                  
                  <div className="flex-1 border border-border/50 rounded-2xl overflow-hidden shadow-inner bg-background/10">
                    <Editor
                      height="100%"
                      language="markdown"
                      theme={theme === 'light' ? 'light' : 'vs-dark'}
                      value={editForm.content}
                      onChange={(value) => setEditForm(f => ({...f, content: value}))}
                      onMount={handleEditorMount}
                      options={{
                        fontFamily: font,
                        fontSize: 14,
                        lineHeight: 24,
                        wordWrap: 'on',
                        minimap: { enabled: false },
                        padding: { top: 16, bottom: 16 },
                        scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
                        renderLineHighlight: 'gutter',
                        scrollBeyondLastLine: false,
                      }}
                    />
                  </div>

                  <div className="absolute bottom-3 right-3 flex items-center gap-1.5 text-[10px] text-foreground-muted pointer-events-none bg-background/80 border border-border/40 px-2.5 py-1.5 rounded-lg shadow-sm">
                    <CornerDownLeft size={8} />
                    <span>Ctrl+Enter to save</span>
                  </div>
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
                    <div className="flex flex-col justify-center items-center gap-3 text-foreground-muted/60 min-h-[350px] italic">
                      <Edit3 size={36} className="opacity-45" />
                      <p className="text-sm font-bold">No contents written yet.</p>
                      <p className="text-xs text-center max-w-xs opacity-75 leading-relaxed">Click inside this workspace or tap the edit button at the top to draft your design specifications.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          /* Empty State */
          <div className="h-full flex flex-col items-center justify-center gap-4 text-foreground-muted p-10">
            <div className="w-16 h-16 rounded-3xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-300 shadow-md">
              <Network size={30} className="animate-pulse" />
            </div>
            <h3 className="font-bold text-base text-foreground mt-2">No HLD/LLD Topic Selected</h3>
            <p className="text-xs text-center max-w-sm leading-relaxed opacity-75">Explore templates or create custom documents to study distributed systems, database scaling, API architecture, and microservices.</p>
            <button className="btn btn-primary px-5 py-3 rounded-xl font-bold shadow-md mt-1 flex items-center gap-2" onClick={() => setShowTemplates(true)}>
              <Sparkles size={14} /> Load Estimation Templates
            </button>
          </div>
        )}
      </div>

      {/* Floating Estimation Calculator Drawer */}
      {showCalc && (
        <div className="slide-in fixed right-0 top-0 bottom-0 w-[400px] bg-[var(--surface)] border-l border-border backdrop-blur-3xl z-[1200] flex flex-col shadow-2xl p-6">
          <div className="flex justify-between items-center border-b border-border/30 pb-4 mb-5">
            <div className="flex items-center gap-2">
              <Calculator size={18} className="text-[var(--accent)]" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest leading-none">Capacity Planning Calculator</h3>
            </div>
            <button onClick={() => setShowCalc(false)} className="text-foreground-muted hover:text-foreground cursor-pointer">
              <X size={18} />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-5 pr-1 scrollbar-hide min-h-0">
            <div className="space-y-4">
              {/* DAU */}
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5">DAU (Millions)</label>
                <input className="input text-sm w-full font-bold focus:border-[var(--accent)]" type="number" value={calcInput.dau} onChange={e => setCalcInput(prev => ({...prev, dau: e.target.value}))} />
                <div className="flex gap-1.5 mt-2">
                  {['1', '10', '50', '100', '500'].map(val => (
                    <button key={val} type="button" onClick={() => setCalcInput(prev => ({...prev, dau: val}))} className="px-2.5 py-1 text-[9px] font-bold border border-border bg-background/50 hover:bg-zinc-800 rounded-lg text-foreground-muted hover:text-foreground cursor-pointer transition-all">
                      {val}M
                    </button>
                  ))}
                </div>
              </div>

              {/* Read / Write Ratios */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5">Writes/User/Day</label>
                  <input className="input text-sm w-full font-semibold focus:border-[var(--accent)]" type="number" value={calcInput.writeRatio} onChange={e => setCalcInput(prev => ({...prev, writeRatio: e.target.value}))} />
                  <div className="flex gap-1 mt-1.5">
                    {['1', '5', '10', '50'].map(val => (
                      <button key={val} type="button" onClick={() => setCalcInput(prev => ({...prev, writeRatio: val}))} className="px-1.5 py-0.5 text-[9px] font-bold border border-border bg-background/50 hover:bg-zinc-800 rounded-lg text-foreground-muted hover:text-foreground cursor-pointer">
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5">Reads/User/Day</label>
                  <input className="input text-sm w-full font-semibold focus:border-[var(--accent)]" type="number" value={calcInput.readRatio} onChange={e => setCalcInput(prev => ({...prev, readRatio: e.target.value}))} />
                  <div className="flex gap-1 mt-1.5">
                    {['5', '20', '100', '500'].map(val => (
                      <button key={val} type="button" onClick={() => setCalcInput(prev => ({...prev, readRatio: val}))} className="px-1.5 py-0.5 text-[9px] font-bold border border-border bg-background/50 hover:bg-zinc-800 rounded-lg text-foreground-muted hover:text-foreground cursor-pointer">
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Payload Size */}
              <div>
                <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5">Payload Size (KB)</label>
                <input className="input text-sm w-full font-bold focus:border-[var(--accent)]" type="number" value={calcInput.payloadSize} onChange={e => setCalcInput(prev => ({...prev, payloadSize: e.target.value}))} />
                <div className="flex gap-1.5 mt-2">
                  {[
                    { label: '100B', val: '0.1' },
                    { label: '1KB', val: '1' },
                    { label: '5KB', val: '5' },
                    { label: '50KB', val: '50' },
                    { label: '1MB', val: '1024' }
                  ].map(item => (
                    <button key={item.label} type="button" onClick={() => setCalcInput(prev => ({...prev, payloadSize: item.val}))} className="px-2 py-1 text-[9px] font-bold border border-border bg-background/50 hover:bg-zinc-800 rounded-lg text-foreground-muted hover:text-foreground cursor-pointer">
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Storage Replication & Retention */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5">Retention (Years)</label>
                  <input className="input text-sm w-full font-semibold focus:border-[var(--accent)]" type="number" value={calcInput.retention} onChange={e => setCalcInput(prev => ({...prev, retention: e.target.value}))} />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider block mb-1.5">Replication Factor</label>
                  <input className="input text-sm w-full font-semibold focus:border-[var(--accent)]" type="number" value={calcInput.replication} onChange={e => setCalcInput(prev => ({...prev, replication: e.target.value}))} />
                </div>
              </div>
            </div>

            {/* Calculations Card Panel */}
            <div className="border-t border-border/30 pt-5 space-y-4">
              <h4 className="text-[10px] font-bold text-foreground-muted uppercase tracking-widest">Calculated Estimates</h4>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[var(--glass)] p-3 rounded-2xl border border-border/50 flex flex-col gap-1.5">
                  <span className="text-[8px] font-bold text-foreground-muted uppercase tracking-wider">Write QPS</span>
                  <span className="text-base font-bold text-[var(--accent)] leading-none">{writeQps.toLocaleString()}</span>
                </div>
                <div className="bg-[var(--glass)] p-3 rounded-2xl border border-border/50 flex flex-col gap-1.5">
                  <span className="text-[8px] font-bold text-foreground-muted uppercase tracking-wider">Read QPS</span>
                  <span className="text-base font-bold text-[var(--accent-2)] leading-none">{readQps.toLocaleString()}</span>
                </div>
              </div>

              <div className="bg-[var(--glass)] p-3.5 rounded-2xl border border-border/50 flex justify-between items-center gap-3">
                <span className="text-xs font-semibold text-foreground-muted">Daily Ingest Rate</span>
                <span className="text-sm font-bold text-foreground leading-none">{dailyIngestStr}</span>
              </div>

              <div className="bg-[var(--glass)] p-3.5 rounded-2xl border border-border/50 flex justify-between items-center gap-3">
                <span className="text-xs font-semibold text-foreground-muted">Network Bandwidth</span>
                <span className="text-sm font-bold text-foreground leading-none">{bandwidthStr}</span>
              </div>

              <div className="bg-emerald-500/10 p-4 rounded-2xl border border-emerald-500/20 flex justify-between items-center gap-3">
                <span className="text-xs font-bold text-emerald-400">Total Storage Cap</span>
                <span className="text-base font-extrabold text-emerald-400 leading-none">{totalStorageStr}</span>
              </div>
            </div>

            {/* Export and action options */}
            <div className="flex gap-2 pt-2 border-t border-border/30">
              <button 
                onClick={handleCopyCalc}
                className="flex-1 btn btn-secondary text-xs py-2.5 rounded-xl font-bold justify-center shadow-sm flex items-center gap-1 cursor-pointer"
              >
                <Copy size={12} /> Copy Table
              </button>
              <button 
                onClick={handleInsertCalc}
                disabled={!editing}
                className="flex-1 btn btn-primary text-xs py-2.5 rounded-xl font-bold justify-center shadow-md flex items-center gap-1 cursor-pointer disabled:opacity-45"
                title={editing ? "Insert table at cursor in Editor" : "Switch note to Edit Mode to insert table"}
              >
                <Plus size={12} /> Insert Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Templates Drawer */}
      {showTemplates && (
        <div className="slide-in fixed right-0 top-0 bottom-0 w-[400px] bg-[var(--surface)] border-l border-border backdrop-blur-3xl z-[1200] flex flex-col shadow-2xl p-6">
          <div className="flex justify-between items-center border-b border-border/30 pb-4 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-amber-400" />
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest leading-none">Template Library</h3>
            </div>
            <button onClick={() => setShowTemplates(false)} className="text-foreground-muted hover:text-foreground cursor-pointer">
              <X size={18} />
            </button>
          </div>
          <p className="text-xs text-foreground-muted leading-relaxed mb-4">Select a system archetype to instantly scaffold a high-level design document prefilled with requirements, equations, and components.</p>
          
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-hide min-h-0">
            {Object.entries(HLD_TEMPLATES).map(([key, t]) => (
              <div key={key} className="bg-[var(--glass)] border border-border/50 p-4.5 rounded-2xl flex flex-col gap-3 shadow-sm hover:border-border-strong hover:bg-[var(--glass-hover)] transition-all">
                <div className="flex justify-between items-start gap-3">
                  <h4 className="text-sm font-bold text-foreground leading-snug">{t.title}</h4>
                  <span className="tag-pill text-[9px] font-bold px-2 py-0.5 border border-border/40 bg-background/50 flex-shrink-0">{t.folder}</span>
                </div>
                <p className="text-xs text-foreground-muted leading-relaxed">Includes standard parameters for capacity calculations, database schema ideas, and component layout diagrams.</p>
                <button 
                  onClick={() => loadTemplate(t)}
                  className="btn btn-primary text-xs py-2 px-4 rounded-xl font-bold flex items-center gap-1.5 self-start shadow-md cursor-pointer mt-1"
                >
                  Load Template <ChevronRight size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pattern Template Modal */}
      {showPatternModal && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center"
             style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
             onClick={() => setShowPatternModal(false)}>
          <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl"
               style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
               onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-border/30 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Network size={18} className="text-[var(--accent)]" />
                <h3 className="text-sm font-bold text-foreground">Insert Mermaid Pattern Template</h3>
              </div>
              <button onClick={() => setShowPatternModal(false)} className="text-foreground-muted hover:text-foreground">
                <X size={16} />
              </button>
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
                  className="w-full text-left p-3.5 rounded-xl hover:bg-glass hover:text-accent font-semibold transition-all border border-transparent hover:border-glass-border flex flex-col gap-1 text-foreground"
                  style={{ background: 'rgba(255,255,255,0.02)' }}
                >
                  <span style={{ fontSize: '12px' }}>{tpl.name}</span>
                  <span className="text-[10px] text-foreground-muted font-normal">Click to insert this Mermaid code block.</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}


    </div>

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
    </>
  )
}
