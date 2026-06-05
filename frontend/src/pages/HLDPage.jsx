import { useEffect, useState, useRef } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import mermaid from 'mermaid'
import { Plus, Trash2, Tag, Search, Edit3, X, Save, BookOpen, Network, Database, Server, Cpu, Globe, Calculator, ChevronRight, Activity, CornerDownLeft, Sparkles } from 'lucide-react'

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
  todo: { label: 'To Do', color: 'var(--text-muted)', bg: 'rgba(100, 116, 139, 0.12)' },
  studying: { label: 'Studying', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
  mastered: { label: 'Mastered', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' }
}

export default function HLDPage() {
  const toast = useToast()
  const [notes, setNotes] = useState([])
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [search, setSearch] = useState('')
  const [activeFolder, setActiveFolder] = useState('All')
  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState({ title: '', content: '', folder: 'HLD', tags: ['hld'] })
  const [tagInput, setTagInput] = useState('')
  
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
      toast.success(`Marked as ${newStatus}`)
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

  const deleteNote = async (id) => {
    if (!confirm('Delete this design note?')) return
    try {
      await api.deleteNote(id)
      setNotes(prev => prev.filter(x => x.id !== id))
      if (selected?.id === id) setSelected(null)
      toast.success('Note deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const quickAdd = async (topic) => {
    const template = `# ${topic.name}\n\n## Key Concepts\n\n\n## How It Works\n\n\n## Use Cases\n\n\n## Trade-offs\n\n\n## Interview Tips\n`
    try {
      const n = await api.createNote({ title: topic.name, content: template, folder: 'HLD', tags: ['hld', 'status:todo', topic.name.toLowerCase()] })
      setNotes(prev => [n, ...prev])
      setSelected(n)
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

  return (
    <>
    <div className="fade-in flex gap-4" style={{height: 'calc(100vh - 100px)'}}>
      
      {/* LEFT PANEL */}
      <div className="flex flex-col gap-3" style={{width: '320px', flexShrink: 0}}>
        
        {/* Search and Compose */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{color: 'var(--text-muted)'}} />
            <input className="input pl-8 text-sm w-100" placeholder="Search topics…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary px-3" onClick={() => setShowNew(true)} title="Add note">
            <Plus size={15} />
          </button>
        </div>

        {/* Sidebar utility controls */}
        <div style={{display:'flex', gap:'6px'}}>
          <button className="btn btn-secondary" style={{flex:1, fontSize:'0.72rem', height:'32px', gap:'4px', justifyContent:'center', borderRadius:'8px'}} onClick={() => setShowTemplates(true)}>
            <Sparkles size={12} /> Templates
          </button>
          <button className="btn btn-secondary" style={{flex:1, fontSize:'0.72rem', height:'32px', gap:'4px', justifyContent:'center', borderRadius:'8px'}} onClick={() => setShowCalc(true)}>
            <Calculator size={12} /> Calculator
          </button>
        </div>

        {/* Folder tab navigation */}
        <div style={{display:'flex', gap:'4px', background:'var(--glass)', padding:'4px', borderRadius:'10px', border:'1px solid var(--glass-border-subtle)'}}>
          {['All', 'HLD', 'LLD', 'System Design'].map(f => {
            const isActive = activeFolder === f
            return (
              <button key={f} onClick={() => setActiveFolder(f)}
                style={{
                  flex: 1, border: 'none', background: isActive ? 'var(--accent-light)' : 'transparent',
                  color: isActive ? 'var(--accent)' : 'var(--text-muted)', fontSize: '0.65rem',
                  fontWeight: 700, padding: '6px 2px', borderRadius: '8px', cursor: 'pointer',
                  transition: 'all 0.15s'
                }}>
                {f === 'System Design' ? 'SD' : f}
              </button>
            )
          })}
        </div>

        {/* Quick topic buttons (only when notes are empty) */}
        {notes.length === 0 && (
          <div className="glass" style={{padding: '12px', borderRadius: '12px', border: '1px solid var(--glass-border-subtle)'}}>
            <p className="text-[10px] font-bold mb-2" style={{color: 'var(--text-muted)', letterSpacing: '0.08em'}}>QUICK START TOPICS</p>
            <div className="grid grid-cols-2 gap-1.5">
              {HLD_TOPICS.map(t => {
                const Icon = t.icon
                return (
                  <button key={t.name} onClick={() => quickAdd(t)}
                          className="flex items-center gap-1.5 p-2 rounded-lg text-xs text-left transition-colors"
                          style={{background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)', cursor: 'pointer', color: 'var(--text)'}}>
                    <Icon size={12} style={{color: t.color, flexShrink: 0}} />
                    <span className="truncate">{t.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Notes list */}
        <div className="flex-1 overflow-y-auto space-y-2 scrollbar-hide">
          {filtered.map(n => {
            const status = getNoteStatus(n)
            const dotColor = status === 'mastered' ? '#10b981' : status === 'studying' ? '#f59e0b' : 'var(--text-muted)'
            const isSelected = selected?.id === n.id
            return (
              <div key={n.id} onClick={() => { setSelected(n); setEditing(false) }}
                   className="p-3.5 rounded-xl cursor-pointer group transition-all hld-note-card"
                   style={{
                     background: isSelected ? 'var(--accent-light)' : 'var(--glass)',
                     border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--glass-border-subtle)'}`,
                   }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: dotColor, display: 'inline-block', flexShrink: 0 }} />
                  <p className="text-sm font-medium truncate flex-1" style={{ color: 'var(--text)', margin: 0 }}>{n.title}</p>
                  <button onClick={e => { e.stopPropagation(); deleteNote(n.id) }}
                          className="delete-btn"
                          style={{
                            background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-danger)', 
                            opacity: 0, transition: 'opacity 0.2s, transform 0.2s', padding: '2px'
                          }}>
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                  <span className="tag-pill" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>{n.folder}</span>
                  {(n.tags || []).filter(t => !t.startsWith('status:')).slice(0, 2).map(t => (
                    <span key={t} className="tag-pill" style={{ fontSize: '0.6rem', padding: '1px 6px', background: 'transparent', border: '1px dashed var(--glass-border-subtle)' }}>#{t}</span>
                  ))}
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && !showNew && (
            <div className="text-center py-16 text-sm" style={{color: 'var(--text-muted)'}}>
              No system design notes found.<br/>
              <button onClick={() => setShowNew(true)} style={{color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', marginTop: 8, fontWeight: 700}}>
                + Create one
              </button>
            </div>
          )}
        </div>

        {/* New note form */}
        {showNew && (
          <div className="glass-sm scale-in" style={{padding: '14px', borderRadius: '12px', border: '1px solid var(--glass-border)', display: 'flex', flexDirection: 'column', gap: '8px'}}>
            <div className="flex justify-between items-center">
              <p className="font-bold text-xs" style={{color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.03em'}}>New Note</p>
              <button onClick={() => setShowNew(false)} style={{background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: 0}}>
                <X size={14} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <input className="input text-sm" placeholder="Topic name (e.g. Rate Limiter)" autoFocus
                     value={newForm.title} onChange={e => setNewForm(f => ({...f, title: e.target.value}))} />
              <select className="input text-sm" value={newForm.folder}
                      onChange={e => setNewForm(f => ({...f, folder: e.target.value}))}>
                <option>HLD</option>
                <option>LLD</option>
                <option>System Design</option>
              </select>
              <input className="input text-sm" placeholder="Tag + Enter" value={tagInput}
                     onChange={e => setTagInput(e.target.value)}
                     onKeyDown={e => {
                       if (e.key === 'Enter' && tagInput.trim()) {
                         setNewForm(f => ({...f, tags: [...f.tags, tagInput.trim()]}))
                         setTagInput('')
                       }
                     }} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {newForm.tags.map(t => (
                  <span key={t} className="tag-pill cursor-pointer text-xs"
                        onClick={() => setNewForm(f => ({...f, tags: f.tags.filter(x => x !== t)}))}>
                    #{t} <X size={8} style={{ marginLeft: '2px' }} />
                  </span>
                ))}
              </div>
              <button className="btn btn-primary w-full justify-center text-sm" style={{ padding: '8px', height: '36px', borderRadius: '10px' }} onClick={createNote}>Create</button>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT PANEL (EDITOR/VIEWER) */}
      <div className="glass flex-1 flex flex-col overflow-hidden" style={{ borderRadius: '16px', border: '1px solid var(--glass-border)' }}>
        {selected ? (
          <>
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b" style={{borderColor: 'var(--glass-border-subtle)'}}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: 0 }}>
                {editing ? (
                  <input className="input text-lg font-bold" value={editForm.title}
                         onChange={e => setEditForm(f => ({...f, title: e.target.value}))}
                         style={{ width: '90%', outline: 'none' }} />
                ) : (
                  <h2 className="text-lg font-bold truncate" style={{ color: 'var(--text)', margin: 0 }}>{selected.title}</h2>
                )}

                {/* Folder & Status */}
                {!editing && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px' }}>
                    <span className="tag-pill">{selected.folder}</span>
                    <div style={{display:'flex', gap:'3px', background:'var(--glass)', padding:'2px', borderRadius:'8px', border:'1px solid var(--glass-border-subtle)', width:'fit-content'}}>
                      {Object.entries(STATUS_MAP).map(([s, { label, color, bg }]) => {
                        const activeStatus = getNoteStatus(selected)
                        const isActive = activeStatus === s
                        return (
                          <button key={s} onClick={() => updateNoteStatus(selected, s)}
                            style={{
                              border: 'none', fontSize: '0.65rem', fontWeight: 700, padding: '3px 8px',
                              borderRadius: '5px', cursor: 'pointer', transition: 'all 0.15s',
                              background: isActive ? bg : 'transparent',
                              color: isActive ? color : 'var(--text-muted)'
                            }}>
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 ml-2 flex-shrink-0">
                {editing ? (
                  <>
                    <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.75rem', height: '32px' }} onClick={() => setEditing(false)}>Cancel</button>
                    <button className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.75rem', height: '32px', gap: '4px' }} onClick={saveEdit}>
                      <Save size={13} /> Save
                    </button>
                  </>
                ) : (
                  <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.75rem', height: '32px', gap: '4px' }} onClick={startEditing}>
                    <Edit3 size={13} /> Edit
                  </button>
                )}
              </div>
            </div>

            {/* Note Canvas */}
            <div className="flex-1 overflow-y-auto p-6 scrollbar-hide">
              {editing ? (
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: '6px', position: 'relative' }}>
                  <textarea className="input w-full font-mono text-sm" value={editForm.content}
                            onChange={e => setEditForm(f => ({...f, content: e.target.value}))}
                            placeholder="Enter system design architecture breakdown, estimations, and components in Markdown..."
                            style={{ resize: 'none', height: '100%', minHeight: '400px', flex: 1, padding: '16px', borderRadius: '12px', fontFamily: 'var(--font-mono)' }}
                            onKeyDown={e => {
                              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                saveEdit()
                              }
                            }} />
                  <div style={{position:'absolute', bottom:'10px', right:'10px', display:'flex', alignItems:'center', gap:'4px', fontSize:'0.65rem', color:'var(--text-muted)', pointerEvents:'none', background:'var(--surface)', padding:'2px 6px', borderRadius:'4px', border:'1px solid var(--glass-border-subtle)'}}>
                    <CornerDownLeft size={8} />
                    <span>Ctrl+Enter to save</span>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={startEditing}
                  title="Click to edit notes"
                  className="hld-md-preview"
                  style={{
                    fontFamily: 'sans-serif', fontSize: '0.85rem', lineHeight: 1.8,
                    color: selected.content ? 'var(--text-secondary)' : 'var(--text-muted)',
                    cursor: 'text', transition: 'all 0.2s',
                  }}
                >
                  {selected.content ? (
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      components={{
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
                    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '8px', color: 'var(--text-muted-2)', fontStyle: 'italic', opacity: 0.7, minHeight: '300px' }}>
                      <Edit3 size={32} style={{ opacity: 0.5 }} />
                      <p style={{ fontSize: '0.82rem', margin: 0 }}>No details written yet.</p>
                      <p style={{ fontSize: '0.72rem', margin: 0, opacity: 0.8 }}>Click here or click Edit to start writing down system architecture notes and estimations.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center gap-3" style={{color: 'var(--text-muted)'}}>
            <Network size={40} style={{ opacity: 0.35, color: 'var(--accent)' }} />
            <p className="font-bold text-sm" style={{ color: 'var(--text-secondary)' }}>Select a system design topic or load a template</p>
            <button className="btn btn-primary" onClick={() => setShowTemplates(true)} style={{ borderRadius: '10px' }}>
              <Plus size={14} style={{ marginRight: '2px' }} /> Load From Templates
            </button>
          </div>
        )}
      </div>

      {/* Floating Estimation Calculator Drawer */}
      {showCalc && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: '380px',
          background: 'var(--surface)', borderLeft: '1px solid var(--glass-border)',
          backdropFilter: 'blur(20px)', zIndex: 100, display: 'flex', flexDirection: 'column',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.5)', padding: '24px'
        }} className="slide-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calculator size={18} style={{ color: 'var(--accent)' }} />
              <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Capacity Calculator</h3>
            </div>
            <button onClick={() => setShowCalc(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <X size={18} />
            </button>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }} className="scrollbar-hide">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">DAU (Millions)</label>
                <input className="input text-sm w-100" type="number" value={calcInput.dau} onChange={e => setCalcInput(prev => ({...prev, dau: e.target.value}))} />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ flex: 1 }}>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Writes/User/Day</label>
                  <input className="input text-sm w-100" type="number" value={calcInput.writeRatio} onChange={e => setCalcInput(prev => ({...prev, writeRatio: e.target.value}))} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Reads/User/Day</label>
                  <input className="input text-sm w-100" type="number" value={calcInput.readRatio} onChange={e => setCalcInput(prev => ({...prev, readRatio: e.target.value}))} />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Payload Size (KB)</label>
                <input className="input text-sm w-100" type="number" value={calcInput.payloadSize} onChange={e => setCalcInput(prev => ({...prev, payloadSize: e.target.value}))} />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ flex: 1 }}>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Retention (Years)</label>
                  <input className="input text-sm w-100" type="number" value={calcInput.retention} onChange={e => setCalcInput(prev => ({...prev, retention: e.target.value}))} />
                </div>
                <div style={{ flex: 1 }}>
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Replication Factor</label>
                  <input className="input text-sm w-100" type="number" value={calcInput.replication} onChange={e => setCalcInput(prev => ({...prev, replication: e.target.value}))} />
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px dashed var(--glass-border)', marginTop: '10px', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h4 style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em', margin: 0 }}>Calculated Capacity</h4>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div style={{ background: 'var(--glass)', padding: '10px', borderRadius: '10px', border: '1px solid var(--glass-border-subtle)' }}>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>Write QPS</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--accent)' }}>{writeQps}</span>
                </div>
                <div style={{ background: 'var(--glass)', padding: '10px', borderRadius: '10px', border: '1px solid var(--glass-border-subtle)' }}>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>Read QPS</span>
                  <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--accent-2)' }}>{readQps}</span>
                </div>
              </div>

              <div style={{ background: 'var(--glass)', padding: '10px', borderRadius: '10px', border: '1px solid var(--glass-border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Daily Ingest Rate</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 750, color: 'var(--text)' }}>{dailyIngestStr}</span>
              </div>

              <div style={{ background: 'var(--glass)', padding: '10px', borderRadius: '10px', border: '1px solid var(--glass-border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Network Bandwidth</span>
                <span style={{ fontSize: '0.82rem', fontWeight: 750, color: 'var(--text)' }}>{bandwidthStr}</span>
              </div>

              <div style={{ background: 'rgba(16, 185, 129, 0.08)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(16, 185, 129, 0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 700 }}>Total Storage Cap</span>
                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#10b981' }}>{totalStorageStr}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Templates Drawer */}
      {showTemplates && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: '400px',
          background: 'var(--surface)', borderLeft: '1px solid var(--glass-border)',
          backdropFilter: 'blur(20px)', zIndex: 100, display: 'flex', flexDirection: 'column',
          boxShadow: '-10px 0 30px rgba(0,0,0,0.5)', padding: '24px'
        }} className="slide-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={18} style={{ color: 'var(--accent)' }} />
              <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Template Library</h3>
            </div>
            <button onClick={() => setShowTemplates(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <X size={18} />
            </button>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.4 }}>Bootstrap your system design workspace with standard templates prefilled with capacity estimations and Mermaid diagrams.</p>
          
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }} className="scrollbar-hide">
            {Object.entries(HLD_TEMPLATES).map(([key, t]) => (
              <div key={key} style={{ padding: '14px', borderRadius: '12px', background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>{t.title}</h4>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.3 }}>Includes functional requirements, capacity estimation guidelines, and component architecture diagrams.</p>
                <button className="btn btn-primary" style={{ fontSize: '0.72rem', padding: '6px 12px', height: '28px', alignSelf: 'flex-start', borderRadius: '6px' }}
                        onClick={() => loadTemplate(t)}>
                  Load Template
                </button>
              </div>
            ))}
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
        animation: slideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      /* Note Card styling */
      .hld-note-card {
        position: relative;
      }
      .hld-note-card:hover {
        transform: translateY(-1px);
        border-color: var(--glass-border) !important;
        background: var(--glass-hover) !important;
      }
      .hld-note-card::after {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: auto;
        z-index: -1;
        transition: transform 0.2s ease;
      }
      .hld-note-card:hover::after {
        transform: translateY(1px);
      }
      .hld-note-card:hover .delete-btn {
        opacity: 0.65 !important;
      }
      .hld-note-card:hover .delete-btn:hover {
        opacity: 1 !important;
        transform: scale(1.1);
      }

      /* Markdown Canvas Area */
      .hld-md-preview { 
        color: var(--text-secondary); 
        font-size: 0.85rem; 
        line-height: 1.8; 
      }
      .hld-md-preview h1, .hld-md-preview h2, .hld-md-preview h3, .hld-md-preview h4 { 
        font-weight: 700; 
        letter-spacing: -0.02em; 
        margin: 1.2em 0 0.4em; 
        color: var(--text); 
      }
      .hld-md-preview h1 { font-size: 1.25rem; border-bottom: 1px solid var(--glass-border-subtle); padding-bottom: 4px; } 
      .hld-md-preview h2 { font-size: 1.1rem; } 
      .hld-md-preview h3 { font-size: 0.95rem; }
      .hld-md-preview p { margin: 0.5em 0; }
      .hld-md-preview ul, .hld-md-preview ol { padding-left: 1.3em; margin: 0.4em 0; }
      .hld-md-preview li { margin: 0.2em 0; }
      .hld-md-preview code { 
        background: var(--accent-light); 
        color: var(--accent); 
        padding: 2px 5px; 
        border-radius: 4px; 
        font-family: 'JetBrains Mono', monospace; 
        font-size: 0.85em; 
      }
      .hld-md-preview pre { 
        background: rgba(12, 12, 16, 0.4); 
        border: 1px solid var(--glass-border-subtle); 
        border-radius: 8px; 
        padding: 12px; 
        overflow-x: auto; 
        margin: 0.8em 0; 
      }
      .hld-md-preview pre code { background: none; color: var(--text); padding: 0; font-size: 0.8em; }
      .hld-md-preview blockquote { 
        border-left: 3px solid var(--accent); 
        padding-left: 10px; 
        margin: 0.6em 0; 
        color: var(--text-muted); 
        font-style: italic; 
      }
      .hld-md-preview hr { border: none; border-top: 1px solid var(--glass-border-subtle); margin: 1.2em 0; }
      .hld-md-preview a { color: var(--accent); text-decoration: none; font-weight: 500; } 
      .hld-md-preview a:hover { text-decoration: underline; }
      .hld-md-preview strong { font-weight: 600; color: var(--text); }
      .hld-md-preview table { border-collapse: collapse; width: 100%; margin: 1em 0; }
      .hld-md-preview th, .hld-md-preview td { border: 1px solid var(--glass-border-subtle); padding: 6px 10px; text-align: left; }
      .hld-md-preview th { background: var(--glass); font-weight: 600; }
      
      .hld-md-preview:hover {
        border-color: var(--glass-border) !important;
        background: rgba(var(--accent-rgb), 0.02) !important;
      }
    `}</style>
    </>
  )
}
