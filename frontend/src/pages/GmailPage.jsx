import { useEffect, useState, useRef, useMemo, useCallback } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { useTheme } from '../hooks/useTheme'
import {
  Mail, RefreshCw, Settings, X, ExternalLink, AlertCircle, CheckCircle,
  LogIn, LogOut, Info, Search, Sparkles, MessageSquare, CheckSquare,
  FileText, Copy, Clock, ChevronDown, Send, Award, Video, XCircle,
  ChevronRight, Briefcase, Trash2
} from 'lucide-react'

// ─── Constants ────────────────────────────────────────────────────────────────
const INTERVIEW_KEYWORDS = ['interview','offer','recruitment','hiring','position','opportunity','assessment','coding','technical','round','shortlist','schedule','HR','recruiter']
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly'
const CLIENT_ID_KEY = 'gmail_client_id'

const AVATAR_COLORS = ['#007AFF','#34C759','#FF9500','#FF3B30','#AF52DE','#5856D6','#FF2D55','#00C7BE']
function avatarColor(name = '') {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

const TYPE_CFG = {
  'interview-invite': { label:'Interview', color:'#007AFF', bg:'rgba(0,122,255,0.12)' },
  'offer-letter':     { label:'Offer',     color:'#34C759', bg:'rgba(52,199,89,0.12)' },
  'rejection':        { label:'Rejection', color:'#FF3B30', bg:'rgba(255,59,48,0.12)' },
  'assessment':       { label:'Assessment',color:'#FF9500', bg:'rgba(255,149,0,0.12)' },
  'follow-up':        { label:'Follow-up', color:'#AF52DE', bg:'rgba(175,82,222,0.12)' },
  'scheduling':       { label:'Scheduling',color:'#00C7BE', bg:'rgba(0,199,190,0.12)' },
  'general':          { label:'General',   color:'var(--text-muted)', bg:'var(--glass)' },
}
const URGENCY_CFG = {
  high:   { color:'#FF3B30', label:'Urgent' },
  medium: { color:'#FF9500', label:'Normal' },
  low:    { color:'#34C759', label:'Low'    },
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────
async function gmailFetch(path, token) {
  const res = await fetch(`https://gmail.googleapis.com${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error?.message || `Gmail ${res.status}`)
  }
  return res.json()
}

function extractBody(payload) {
  if (!payload) return ''
  const decode = (d) => { try { return atob(d.replace(/-/g,'+').replace(/_/g,'/')) } catch { return '' } }
  if (payload.body?.data) return decode(payload.body.data)
  if (payload.parts) {
    for (const p of payload.parts) {
      if (p.mimeType === 'text/plain' && p.body?.data) return decode(p.body.data)
    }
    for (const p of payload.parts) {
      if (p.mimeType === 'text/html' && p.body?.data)
        return decode(p.body.data).replace(/<[^>]+>/g,' ').replace(/\s{2,}/g,' ').trim()
      if (p.parts) { const n = extractBody(p); if (n) return n }
    }
  }
  return ''
}

function relativeTime(dateStr) {
  try {
    const diff = Date.now() - new Date(dateStr).getTime()
    const m = Math.floor(diff / 60000)
    if (m < 1)   return 'just now'
    if (m < 60)  return `${m}m ago`
    const h = Math.floor(m / 60)
    if (h < 24)  return `${h}h ago`
    const d = Math.floor(h / 24)
    if (d === 1) return 'yesterday'
    if (d < 7)   return `${d}d ago`
    return new Date(dateStr).toLocaleDateString('en-IN', { day:'numeric', month:'short' })
  } catch { return dateStr }
}

function quickSentiment(subject='', snippet='') {
  const t = (subject+' '+snippet).toLowerCase()
  if (/congratulations|pleased to offer|offer letter|excited to extend/i.test(t)) return 'positive'
  if (/regret|unfortunately|not moving forward|other candidates|position has been filled|decided not to proceed/i.test(t)) return 'rejection'
  if (/interview|schedule a call|would love to chat|next round/i.test(t)) return 'positive'
  if (/assessment|test|hackerrank|hackerearth|coding challenge/i.test(t)) return 'neutral'
  return 'neutral'
}

function parseAnalysis(text) {
  const get = (k) => { const m = text.match(new RegExp(`${k}:\\s*(.+)`, 'i')); return m ? m[1].trim() : null }
  return {
    summary:  get('SUMMARY'),
    type:     get('TYPE')?.toLowerCase().replace(/\s+/g,'-'),
    urgency:  get('URGENCY')?.toLowerCase(),
    action:   get('ACTION'),
    deadline: get('DEADLINE'),
  }
}

// Extract company name from email sender domain/subject
function extractCompany(email) {
  const from = email.sender || ''
  const subject = email.subject || ''
  
  // 1. Try from domain
  const domainMatch = from.match(/@([a-zA-Z0-9.\-_]+)/)
  if (domainMatch) {
    const domain = domainMatch[1].toLowerCase()
    const parts = domain.split('.')
    const main = parts[parts.length - 2]
    if (main && !['gmail', 'outlook', 'yahoo', 'hotmail', 'protonmail', 'googlemail', 'icloud', 'zoho'].includes(main)) {
      return main.charAt(0).toUpperCase() + main.slice(1)
    }
  }
  
  // 2. Try common company names in Subject/From
  const combined = (from + ' ' + subject).toLowerCase()
  const companies = ['Google', 'Meta', 'Amazon', 'Microsoft', 'Netflix', 'Apple', 'Uber', 'Lyft', 'Airbnb', 'Stripe', 'Coinbase', 'Adobe', 'Salesforce', 'ByteDance', 'TCS', 'Infosys', 'Wipro', 'Cognizant', 'Accenture', 'Atlassian', 'Intel', 'NVIDIA', 'AMD', 'Oracle']
  for (const c of companies) {
    if (combined.includes(c.toLowerCase())) return c
  }
  
  // 3. Fallback: sender name prefix
  const namePart = from.replace(/<.*>/, '').trim()
  if (namePart && namePart !== from) {
    return namePart.split(' ').slice(0, 2).join(' ')
  }
  
  return 'Unknown Co.'
}

function getComputedStage(list) {
  let maxPriority = 0
  list.forEach(e => {
    let p = 1
    const t = e.sentiment || 'neutral'
    if (t === 'rejection' || /rejection|reject|unfortunately/i.test(e.subject)) p = 5
    else if (/offer/i.test(e.subject)) p = 4
    else if (e.is_interview || /interview|schedule/i.test(e.subject)) p = 3
    else if (/assessment|coding|test|hackerrank|hackerearth/i.test(e.subject)) p = 2
    if (p > maxPriority) maxPriority = p
  })
  const stages = { 1: 'Applied', 2: 'Assessment', 3: 'Interviewing', 4: 'Offer', 5: 'Rejected' }
  return stages[maxPriority] || 'Applied'
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function SenderAvatar({ name, size = 34 }) {
  const letter = (name || '?')[0].toUpperCase()
  return (
    <div style={{
      width:size, height:size, borderRadius:'50%', background:avatarColor(name||''),
      color:'#fff', display:'flex', alignItems:'center', justifyContent:'center',
      fontSize:size*0.38, fontWeight:700, flexShrink:0, userSelect:'none'
    }}>{letter}</div>
  )
}

function TypeBadge({ type }) {
  const cfg = TYPE_CFG[type] || TYPE_CFG.general
  return (
    <span style={{
      fontSize:'0.65rem', fontWeight:600, letterSpacing:'0.03em',
      padding:'2px 7px', borderRadius:20, background:cfg.bg, color:cfg.color,
      border:`1px solid ${cfg.color}30`, whiteSpace:'nowrap',
    }}>{cfg.label}</span>
  )
}

function TypingDots() {
  return (
    <span style={{display:'inline-flex',gap:3,alignItems:'center',padding:'2px 0'}}>
      {[0,1,2].map(i=>(
        <span key={i} className="typing-dot" style={{
          display:'inline-block',width:5,height:5,borderRadius:'50%',background:'var(--text-muted)'
        }}/>
      ))}
    </span>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function GmailPage() {
  const { toast } = useToast()
  const { theme } = useTheme() || {}
  const isCatTheme = theme === 'cat'

  const [emails, setEmails]         = useState([])
  const [config, setConfig]         = useState(null)
  const [selected, setSelected]     = useState(null)
  const [showSetup, setShowSetup]   = useState(false)
  const [syncLoading, setSyncLoading] = useState(false)
  const [status, setStatus]         = useState('')
  const [clientId, setClientId]     = useState(() => localStorage.getItem(CLIENT_ID_KEY) || '')
  const [draftId, setDraftId]       = useState(clientId)
  const [signedIn, setSignedIn]     = useState(false)
  const [searchQ, setSearchQ]       = useState('')
  const [activeTab, setActiveTab]   = useState('pipeline') // Pipeline board is default active tab
  const [kwDraft, setKwDraft]       = useState('')    // keyword editor
  
  // Manual overrides for company stages
  const [manualStages, setManualStages] = useState(() => JSON.parse(localStorage.getItem('job_pipeline_overrides') || '{}'))

  // Detail panel AI
  const [fullBody, setFullBody]     = useState(null)
  const [bodyLoading, setBodyLoading] = useState(false)
  const [aiMode, setAiMode]         = useState(null)  // 'summary' | 'reply'
  const [aiText, setAiText]         = useState('')
  const [aiLoading, setAiLoading]   = useState(false)
  const [analysis, setAnalysis]     = useState(null)  // parsed from AI
  const tokenRef   = useRef(null)
  const abortRef   = useRef(null)
  const GMAIL_TOKEN_KEY = 'gmail_access_token'
  const currentOrigin = window.location.origin

  // ── Load cached data ────────────────────────────────────────────────────────
  useEffect(() => {
    api.getGmailConfig().then(cfg => { setConfig(cfg); setKwDraft(cfg?.filter_keywords?.join(', ') || '') })
    api.getEmails().then(setEmails)
  }, [])

  // ── Restore token from sessionStorage on mount ─────────────────────────────
  useEffect(() => {
    const saved = sessionStorage.getItem(GMAIL_TOKEN_KEY)
    if (saved && clientId) {
      tokenRef.current = saved
      setSignedIn(true)
    } else if (clientId) {
      loadGIS().then(() => requestToken(clientId, '')).then(token => {
        sessionStorage.setItem(GMAIL_TOKEN_KEY, token)
      }).catch(() => {})
    }
  }, []) // eslint-disable-line

  // ── Auto-sync if stale (>30 min) after sign-in ──────────────────────────────
  useEffect(() => {
    if (!signedIn || !config) return
    const lastSync = config?.last_sync ? new Date(config.last_sync) : null
    const stale = !lastSync || (Date.now() - lastSync.getTime() > 30 * 60 * 1000)
    if (stale) syncGmail()
  }, [signedIn]) // eslint-disable-line

  // ── Filtered email list ──────────────────────────────────────────────────────
  const filteredEmails = useMemo(() => {
    const q = searchQ.toLowerCase()
    return emails
      .filter(e => {
        if (activeTab === 'unread')     return e.is_unread
        if (activeTab === 'interview')  return e.is_interview
        if (activeTab === 'offer')      return /offer/i.test(e.subject)
        if (activeTab === 'assessment') return /assessment|coding|hackerrank|hackerearth/i.test(e.subject)
        return true
      })
      .filter(e => !q || [e.subject,e.sender,e.snippet].some(f => f?.toLowerCase().includes(q)))
  }, [emails, activeTab, searchQ])

  const unreadCount = useMemo(() => emails.filter(e => e.is_unread).length, [emails])

  // ── Job Hunt Pipeline computation ───────────────────────────────────────────
  const pipelineData = useMemo(() => {
    const groups = {}
    emails.forEach(e => {
      const company = extractCompany(e)
      if (!groups[company]) groups[company] = []
      groups[company].push(e)
    })
    
    const companyCards = Object.entries(groups).map(([company, list]) => {
      const autoStage = getComputedStage(list)
      const finalStage = manualStages[company] || autoStage
      
      let highestEmail = list[list.length - 1]
      let maxPriority = 0
      
      list.forEach(e => {
        let p = 1 // default Applied
        const t = e.sentiment || 'neutral'
        
        if (t === 'rejection' || /rejection|reject|unfortunately/i.test(e.subject)) p = 5
        else if (/offer/i.test(e.subject)) p = 4
        else if (e.is_interview || /interview|schedule/i.test(e.subject)) p = 3
        else if (/assessment|coding|test|hackerrank|hackerearth/i.test(e.subject)) p = 2
        
        if (p > maxPriority) {
          maxPriority = p
          highestEmail = e
        }
      })
      
      return {
        company,
        stage: finalStage,
        email: highestEmail,
        allEmails: list
      }
    })
    
    const columns = {
      Applied: [],
      Assessment: [],
      Interviewing: [],
      Offer: [],
      Rejected: []
    }
    
    companyCards.forEach(card => {
      if (columns[card.stage]) {
        columns[card.stage].push(card)
      }
    })
    
    return columns
  }, [emails, manualStages])

  // Timeline & multi-email handling
  const selectedCompany = useMemo(() => {
    if (!selected) return null
    return extractCompany(selected)
  }, [selected])

  const companyEmailsList = useMemo(() => {
    if (!selectedCompany) return []
    return emails
      .filter(e => extractCompany(e) === selectedCompany)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  }, [emails, selectedCompany])

  // Drag and drop handlers
  const handleDragStart = (e, companyName) => {
    e.dataTransfer.setData('text/plain', companyName)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDrop = (e, targetStage) => {
    e.preventDefault()
    const companyName = e.dataTransfer.getData('text/plain')
    if (!companyName) return
    
    setManualStages(prev => {
      const next = { ...prev, [companyName]: targetStage }
      localStorage.setItem('job_pipeline_overrides', JSON.stringify(next))
      return next
    })
    toast.success(`Moved ${companyName} to ${targetStage}`)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  // ── GIS OAuth ────────────────────────────────────────────────────────────────
  const loadGIS = () => new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = resolve
    s.onerror = () => reject(new Error('Failed to load Google Identity Services'))
    document.head.appendChild(s)
  })

  const requestToken = useCallback((cid, prompt='') => new Promise((resolve, reject) => {
    const tc = window.google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: GMAIL_SCOPE,
      callback: (resp) => {
        if (resp.error) return reject(new Error(resp.error_description || resp.error))
        tokenRef.current = resp.access_token
        sessionStorage.setItem(GMAIL_TOKEN_KEY, resp.access_token)
        setSignedIn(true)
        resolve(resp.access_token)
      },
    })
    tc.requestAccessToken({ prompt })
  }), [])

  const getToken = useCallback(async () => {
    if (tokenRef.current) return tokenRef.current
    await loadGIS()
    return requestToken(clientId, '')
  }, [clientId, requestToken])

  const forceSignIn = async () => {
    if (!clientId) { setShowSetup(true); return }
    setStatus('Waiting for Google sign-in…')
    try {
      await loadGIS()
      await requestToken(clientId, 'consent')
      setStatus('✓ Signed in')
    } catch(e) {
      const msg = e.message || 'Unknown auth error'
      if (/origin|not allowed|mismatch/i.test(msg)) {
        setStatus(`Error: origin mismatch. Add ${currentOrigin} to Authorised JavaScript origins in Google Cloud.`)
      } else {
        setStatus('Error: ' + msg)
      }
    }
  }

  const signOut = () => {
    if (tokenRef.current) window.google?.accounts?.oauth2?.revoke(tokenRef.current, ()=>{})
    tokenRef.current = null
    sessionStorage.removeItem(GMAIL_TOKEN_KEY)
    setSignedIn(false)
    setStatus('Signed out')
  }

  // ── Sync ────────────────────────────────────────────────────────────────────
  const syncGmail = async () => {
    if (!clientId) { setShowSetup(true); return }
    setSyncLoading(true)
    setStatus('Connecting to Gmail…')
    try {
      const token = await getToken()
      setStatus('Fetching emails…')
      const keywords = config?.filter_keywords?.length ? config.filter_keywords : INTERVIEW_KEYWORDS
      const q = encodeURIComponent(keywords.map(k=>`subject:${k}`).join(' OR '))
      const listData = await gmailFetch(`/gmail/v1/users/me/messages?q=${q}&maxResults=50`, token)
      const messages = listData.messages || []
      const parsed = []
      for (const m of messages.slice(0,20)) {
        const detail = await gmailFetch(
          `/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          token
        )
        const h   = detail.payload.headers
        const get = (n) => h.find(x=>x.name===n)?.value || ''
        const subject   = get('Subject')
        const labelIds  = detail.labelIds || []
        const is_unread = labelIds.includes('UNREAD') ? 1 : 0
        const isInterview = keywords.some(k => subject.toLowerCase().includes(k.toLowerCase()))
        const sentiment = quickSentiment(subject, detail.snippet)
        parsed.push({
          id: m.id,
          thread_id:   detail.threadId || m.id,
          subject,
          sender:      get('From'),
          date:        get('Date'),
          snippet:     detail.snippet,
          is_interview: isInterview ? 1 : 0,
          is_unread,
          label_ids:   labelIds,
          sentiment,
        })
      }
      await api.syncEmails(parsed)
      setEmails(parsed)
      setConfig(c => ({ ...c, last_sync: new Date().toISOString() }))
      setStatus(`✓ Synced ${parsed.length} emails`)
    } catch(err) {
      const msg = err.message || 'Unknown error'
      if (msg.includes('401') || msg.includes('invalid_token') || msg.includes('Invalid Credentials')) {
        tokenRef.current = null
        sessionStorage.removeItem(GMAIL_TOKEN_KEY)
        setSignedIn(false)
        setStatus('Session expired — click Sign In and try again')
      } else if (/origin|not allowed|mismatch/i.test(msg)) {
        setStatus(`Error: origin mismatch. Add ${currentOrigin} to Authorised JavaScript origins in Google Cloud.`)
      } else {
        setStatus('Error: ' + msg)
      }
    } finally { setSyncLoading(false) }
  }

  // ── Select email + fetch body + auto-summarize ───────────────────────────────
  const selectEmail = useCallback(async (email) => {
    if (selected?.id === email.id) return
    abortRef.current?.abort()
    setSelected(email)
    setFullBody(null)
    setAiText('')
    setAiMode(null)
    setAnalysis(null)
    if (tokenRef.current) {
      setBodyLoading(true)
      try {
        const detail = await gmailFetch(
          `/gmail/v1/users/me/messages/${email.id}?format=full`, tokenRef.current
        )
        const body = extractBody(detail.payload)
        setFullBody(body)
        streamAI('summary', email, body)
      } catch {
        streamAI('summary', email, email.snippet)
      } finally { setBodyLoading(false) }
    } else {
      streamAI('summary', email, email.snippet)
    }
  }, [selected]) // eslint-disable-line

  // ── AI streaming ─────────────────────────────────────────────────────────────
  const streamAI = useCallback(async (mode, email, body) => {
    setAiMode(mode)
    setAiLoading(true)
    setAiText('')
    setAnalysis(null)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const emailContent = `Subject: ${email.subject}\nFrom: ${email.sender}\nDate: ${email.date}\n\n${(body||email.snippet||'').slice(0,3000)}`
    const systems = {
      summary: `You analyze job/recruitment emails for a software engineer. Reply in EXACTLY this format (no extra text):
SUMMARY: [2-3 sentences about what this email is]
TYPE: [one of: interview-invite, offer-letter, rejection, assessment, follow-up, scheduling, general]
URGENCY: [high | medium | low]
ACTION: [specific next step, or "None required"]
DEADLINE: [specific date/time if mentioned, or "None mentioned"]`,
      reply: `You are drafting a professional reply for a software engineer. Write ONLY the email body (no subject, no "Dear X" header needed if context is clear). Keep it concise, warm, and professional.`,
    }
    try {
      const token = localStorage.getItem('dashboard_token')
      const res = await fetch('/api/ai/chat/stream', {
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization':`Bearer ${token}`},
        body: JSON.stringify({
          messages:[{ role:'user', content: mode==='summary'
            ? `Analyze this email:\n\n${emailContent}`
            : `Draft a reply to this email:\n\n${emailContent}` }],
          system: systems[mode],
        }),
        signal: ctrl.signal,
      })
      const reader = res.body.getReader(), dec = new TextDecoder()
      let buf = '', full = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream:true })
        const lines = buf.split('\n'); buf = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (raw === '[DONE]') { setAiLoading(false); if (mode==='summary') setAnalysis(parseAnalysis(full)); return }
          try { const e = JSON.parse(raw); if (e.delta) { full += e.delta; setAiText(full) } } catch {}
        }
      }
      if (mode === 'summary') setAnalysis(parseAnalysis(full))
    } catch(e) {
      if (e.name !== 'AbortError') setAiText('AI unavailable: ' + e.message)
    } finally { setAiLoading(false) }
  }, [])

  // ── Actions ──────────────────────────────────────────────────────────────────
  const addToTasks = async () => {
    if (!selected) return
    const actionText = analysis?.action?.replace(/^none\s*required\.?$/i,'').trim()
    const title = actionText || `Follow up: ${selected.subject}`
    try {
      await api.createTodo({
        title: title.slice(0,120),
        description: `From: ${selected.sender}\nDate: ${selected.date}\n\n${selected.subject}`,
        priority: analysis?.urgency === 'high' ? 'high' : 'medium',
        status: 'todo',
      })
      toast.success('Task created!')
    } catch(e) { toast.error('Failed: ' + e.message) }
  }

  const saveAsNote = async () => {
    if (!selected) return
    try {
      await api.createNote({
        title: selected.subject,
        content: `**From:** ${selected.sender}\n**Date:** ${selected.date}\n\n---\n\n${fullBody || selected.snippet}`,
        folder: 'Emails',
        tags: ['email','interview'],
      })
      toast.success('Saved as note!')
    } catch(e) { toast.error('Failed: ' + e.message) }
  }

  const copyReply = () => {
    navigator.clipboard.writeText(aiText).then(() => toast.success('Copied to clipboard!'))
  }

  const openReply = () => {
    if (!selected) return
    const to = encodeURIComponent(selected.sender)
    const sub = encodeURIComponent('Re: ' + selected.subject)
    window.open(`https://mail.google.com/mail/u/0/?view=cm&to=${to}&su=${sub}`, '_blank')
  }

  // ── Save keywords ─────────────────────────────────────────────────────────────
  const saveKeywords = async () => {
    const kw = kwDraft.split(',').map(k=>k.trim()).filter(Boolean)
    await api.saveGmailConfig({ filter_keywords: kw })
    setConfig(c=>({...c, filter_keywords:kw}))
    toast.success('Keywords saved')
  }

  const saveClientId = () => {
    const v = draftId.trim()
    localStorage.setItem(CLIENT_ID_KEY, v)
    setClientId(v)
    setShowSetup(false)
    setStatus('Client ID saved — click Sign In to authenticate')
  }

  // ── Formatters ───────────────────────────────────────────────────────────────
  const senderName = (from='') => from.replace(/<.*>/, '').trim() || from
  const lastSyncLabel = config?.last_sync
    ? `Last synced ${relativeTime(config.last_sync)}`
    : 'Never synced'

  const TABS = [
    { id:'pipeline',   label:'Pipeline 💼', count: Object.values(pipelineData).flat().length },
    { id:'all',        label:'All Mails',  count: emails.length },
    { id:'unread',     label:'Unread',     count: unreadCount },
    { id:'interview',  label:'Interview',  count: emails.filter(e=>e.is_interview).length },
    { id:'offer',      label:'Offer',      count: emails.filter(e=>/offer/i.test(e.subject)).length },
    { id:'assessment', label:'Assessment', count: emails.filter(e=>/assessment|coding/i.test(e.subject)).length },
  ]

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className={`fade-in`} style={{display:'flex',flexDirection:'column',height:'calc(100vh - 120px)',overflow:'hidden'}}>

      {/* ── Top bar ────────────────────────────────────────────────────────── */}
      <div style={{flexShrink:0, padding:'0 0 12px'}}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 style={{margin:0,fontFamily:'Syne,sans-serif',fontWeight:700,fontSize:'1.2rem',color:'var(--text)', display:'flex', alignItems:'center', gap:6}}>
              Interview Tracker {isCatTheme ? '🐈‍⬛' : '✉️'}
            </h2>
            <p style={{margin:0,fontSize:'0.75rem',color:'var(--text-muted)',display:'flex',alignItems:'center',gap:6,marginTop:2}}>
              <Clock size={12}/>
              {lastSyncLabel}
            </p>
          </div>
          <div className="flex gap-2">
            {signedIn
              ? <button className="btn btn-ghost" onClick={signOut}><LogOut size={15}/> Sign out</button>
              : <button className="btn btn-ghost" onClick={forceSignIn} disabled={!clientId}><LogIn size={15}/> Sign In</button>
            }
            <button className="btn btn-ghost" onClick={()=>setShowSetup(true)}><Settings size={15}/></button>
            <button className="btn btn-primary" onClick={syncGmail} disabled={syncLoading}>
              <RefreshCw size={15} className={syncLoading?'animate-spin':''}/>
              {syncLoading?'Syncing…':'Sync'}
            </button>
          </div>
        </div>

        {/* Status banner */}
        {status && (
          <div className="flex items-center gap-2 p-3 rounded-xl mb-3 text-sm" style={{
            background: status.startsWith('✓')?'rgba(16,185,129,0.1)':status.startsWith('Error')?'rgba(239,68,68,0.1)':'rgba(14,165,233,0.08)',
            color: status.startsWith('✓')?'#10b981':status.startsWith('Error')?'#ef4444':'var(--accent)',
            border:`1px solid ${status.startsWith('✓')?'rgba(16,185,129,0.2)':status.startsWith('Error')?'rgba(239,68,68,0.2)':'rgba(14,165,233,0.15)'}`,
          }}>
            {status.startsWith('✓')?<CheckCircle size={14}/>:<AlertCircle size={14}/>}
            <span style={{flex:1}}>{status}</span>
            <button onClick={()=>setStatus('')} style={{background:'none',border:'none',cursor:'pointer',color:'inherit',padding:0}}>
              <X size={13}/>
            </button>
          </div>
        )}

        {/* Search + tabs */}
        {clientId && (
          <>
            <div style={{position:'relative',marginBottom:10}}>
              <Search size={14} style={{position:'absolute',left:11,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)',pointerEvents:'none'}}/>
              <input
                className="input"
                style={{paddingLeft:32,fontSize:'0.85rem'}}
                placeholder="Search company, subject, sender…"
                value={searchQ}
                onChange={e=>setSearchQ(e.target.value)}
              />
            </div>
            <div style={{display:'flex',gap:6,overflowX:'auto',paddingBottom:2}} className="scrollbar-hide">
              {TABS.map(tab=>(
                <button key={tab.id} onClick={()=>setActiveTab(tab.id)}
                  style={{
                    padding:'5px 12px', borderRadius:20, fontSize:'0.78rem', fontWeight:500,
                    border:`1px solid ${activeTab===tab.id?'var(--accent)':'var(--glass-border)'}`,
                    background: activeTab===tab.id?'var(--accent)':'var(--glass)',
                    color: activeTab===tab.id?'var(--bg-2)':'var(--text-secondary)',
                    cursor:'pointer', whiteSpace:'nowrap', transition:'all 0.15s',
                    display:'flex', alignItems:'center', gap:5,
                  }}
                  className={activeTab===tab.id?'text-background':''}
                >
                  {tab.label}
                  {tab.count > 0 && (
                    <span style={{
                      fontSize:'0.68rem',padding:'1px 5px',borderRadius:10,
                      background: activeTab===tab.id?'rgba(255,255,255,0.25)':'var(--glass-hover)',
                    }}>{tab.count}</span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── No client ID ────────────────────────────────────────────────────── */}
      {!clientId && (
        <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:12}}>
          <Mail size={40} style={{color:'var(--text-muted)'}}/>
          <p style={{fontWeight:600,color:'var(--text)',margin:0}}>Gmail not connected</p>
          <p style={{fontSize:'0.85rem',color:'var(--text-muted)',margin:0}}>Add your OAuth 2.0 Client ID to get started</p>
          <button className="btn btn-primary" onClick={()=>setShowSetup(true)}><Settings size={15}/> Connect Gmail</button>
        </div>
      )}

      {/* ── Email list / Kanban Board + detail ─────────────────────────────────────────────── */}
      {clientId && (
        <div style={{flex:1,display:'flex',gap:12,overflow:'hidden'}}>

          {/* Pipeline Kanban Board View */}
          {activeTab === 'pipeline' ? (
            <div className="flex-1 flex gap-4 overflow-x-auto pb-4 scrollbar-hide h-full">
              {Object.entries(pipelineData).map(([stage, cards]) => {
                const colors = {
                  Applied: { border: '#64748b', text: 'var(--text-muted)', icon: Send },
                  Assessment: { border: '#f59e0b', text: '#f59e0b', icon: Award },
                  Interviewing: { border: '#3b82f6', text: '#3b82f6', icon: Video },
                  Offer: { border: '#10b981', text: '#10b981', icon: CheckCircle },
                  Rejected: { border: '#ef4444', text: '#ef4444', icon: XCircle }
                }
                const colCfg = colors[stage] || colors.Applied
                const StageIcon = colCfg.icon
                
                return (
                  <div 
                    key={stage}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, stage)}
                    className="flex-1 min-w-[240px] max-w-[280px] flex flex-col gap-3 rounded-2xl p-3 h-full transition-all duration-200"
                    style={{
                      background: 'var(--glass)',
                      border: '1px solid var(--glass-border-subtle)',
                    }}
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between pb-2 flex-shrink-0">
                      <div className="lined-header flex-1 select-none text-[10px] font-bold uppercase tracking-wider text-foreground">
                        <span className="flex items-center gap-1.5 px-1">
                          <StageIcon size={12} style={{ color: colCfg.border }} />
                          {stage}
                        </span>
                      </div>
                      <span className="text-[9px] font-mono opacity-50 px-1.5 py-0.5 rounded bg-glass-hover text-foreground ml-1">
                        {cards.length}
                      </span>
                    </div>

                    {/* Cards Feed */}
                    <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-hide">
                      {cards.length === 0 ? (
                        <div className="text-center py-12 text-[10px] text-muted italic select-none">
                          No jobs here {isCatTheme ? '🐈‍⬛' : ''}
                        </div>
                      ) : (
                        cards.map(card => {
                          const isSelected = selectedCompany === card.company
                          return (
                            <div
                              key={card.company}
                              draggable
                              onDragStart={(e) => handleDragStart(e, card.company)}
                              onClick={() => selectEmail(card.email)}
                              className="p-3.5 rounded-xl cursor-pointer transition-all duration-200 border flex flex-col gap-1.5 hover:scale-[1.01] active:opacity-60 bg-[var(--card)]"
                              style={{
                                background: isSelected ? 'var(--accent-glow)' : 'var(--glass-hover)',
                                borderColor: isSelected ? 'var(--accent)' : 'var(--glass-border-subtle)',
                                boxShadow: isSelected ? 'var(--glass-shadow-lg)' : 'none',
                                cursor: 'grab',
                              }}
                            >
                              {/* Company Header */}
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11.5px] font-bold text-foreground flex items-center gap-1 select-none">
                                  {isCatTheme ? '🐾' : '💼'} {card.company}
                                </span>
                                <span className="w-1.5 h-1.5 rounded-full" style={{ 
                                  backgroundColor: card.email.sentiment === 'positive' ? '#34C759' : 
                                                   card.email.sentiment === 'rejection' ? '#FF3B30' : 'var(--text-muted)' 
                                }} />
                              </div>

                              {/* Latest subject */}
                              <p className="text-[10.5px] leading-relaxed text-muted line-clamp-2">
                                {card.email.subject}
                              </p>

                              {/* Card Footer */}
                              <div className="flex items-center justify-between text-[9.5px] text-muted-2 mt-1 font-mono">
                                <span className="flex items-center gap-1">
                                  <Clock size={9} />
                                  {relativeTime(card.email.date)}
                                </span>
                                <span className="opacity-50">
                                  {card.allEmails.length > 1 ? `${card.allEmails.length} mails` : '1 mail'}
                                </span>
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            /* Email standard list view */
            <div style={{flex:1,overflowY:'auto',display:'flex',flexDirection:'column',gap:6}} className="scrollbar-hide">
              {filteredEmails.length === 0 && (
                <div style={{textAlign:'center',paddingTop:48,color:'var(--text-muted)'}}>
                  <span className="text-4xl mb-3 block">{isCatTheme ? '🐈‍⬛' : '📬'}</span>
                  <p style={{margin:0,fontWeight:500,color:'var(--text)'}}>
                    {isCatTheme ? 'Meow! No job emails found.' : (emails.length===0?'No emails synced yet':'No emails match')}
                  </p>
                  {isCatTheme && <p className="text-[10.5px] text-muted mt-1 opacity-70">A black cat crossed your path — expect good news! 🐾</p>}
                  {emails.length === 0 && (
                    <button className="btn btn-primary" style={{marginTop:12}} onClick={signedIn?syncGmail:forceSignIn}>
                      {signedIn?<><RefreshCw size={14}/> Sync now</>:<><LogIn size={14}/> Sign In</>}
                    </button>
                  )}
                </div>
              )}
              {filteredEmails.map(e => {
                const isSelected = selected?.id === e.id
                const sc = { positive:'#34C759', neutral:'var(--text-muted)', rejection:'#FF3B30' }[e.sentiment] || 'var(--text-muted)'
                return (
                  <div key={e.id} onClick={()=>selectEmail(e)}
                    style={{
                      padding:'10px 12px', borderRadius:12, cursor:'pointer',
                      background: isSelected?'rgba(var(--accent-rgb,0,122,255),0.08)':'var(--glass)',
                      border:`1px solid ${isSelected?'var(--accent)':'var(--glass-border-subtle)'}`,
                      transition:'all 0.15s',
                    }}>
                    <div style={{display:'flex',alignItems:'flex-start',gap:10}}>
                      <SenderAvatar name={senderName(e.sender)} size={34}/>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:2}}>
                          {e.is_unread===1 && (
                            <span className="text-xs shrink-0 select-none mr-0.5">{isCatTheme ? '🐾' : <span style={{width:7,height:7,borderRadius:'50%',background:'var(--accent)',flexShrink:0,display:'inline-block'}}/>}</span>
                          )}
                          <p style={{
                            margin:0,fontSize:'0.83rem',
                            fontWeight: e.is_unread?700:500,
                            color:'var(--text)',
                            overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',flex:1,
                          }}>{e.subject || '(no subject)'}</p>
                          <span style={{fontSize:'0.7rem',color:'var(--text-muted)',flexShrink:0}}>{relativeTime(e.date)}</span>
                        </div>
                        <p style={{margin:0,fontSize:'0.75rem',color:'var(--text-secondary)',marginBottom:3}}>
                          {senderName(e.sender)}
                        </p>
                        <div style={{display:'flex',alignItems:'center',gap:6}}>
                          <p style={{margin:0,fontSize:'0.73rem',color:'var(--text-muted)',flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                            {e.snippet}
                          </p>
                          {e.sentiment && e.sentiment !== 'neutral' && (
                            <span style={{width:7,height:7,borderRadius:'50%',background:sc,flexShrink:0}}/>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Email detailed workspace panel */}
          {selected && (
            <div style={{
              width:380, flexShrink:0, overflowY:'auto',
              background:'var(--glass)', backdropFilter:'blur(20px)',
              borderRadius:16, border:'1px solid var(--glass-border)',
              padding:20, display:'flex', flexDirection:'column', gap:16,
            }} className="scrollbar-hide">
              
              {/* Timeline Header */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderBottom: '1px solid var(--glass-border-subtle)', paddingBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--accent)', fontFamily: 'Syne, sans-serif' }}>
                    {selectedCompany} Pipeline
                  </h3>
                  <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                    <X size={15} />
                  </button>
                </div>
                
                {/* Stage selector */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Stage:</span>
                  <select
                    value={manualStages[selectedCompany] || getComputedStage(companyEmailsList)}
                    onChange={(e) => {
                      const nextStage = e.target.value
                      setManualStages(prev => {
                        const next = { ...prev, [selectedCompany]: nextStage }
                        localStorage.setItem('job_pipeline_overrides', JSON.stringify(next))
                        return next
                      })
                      toast.success(`Updated ${selectedCompany} to ${nextStage}`)
                    }}
                    className="input font-bold"
                    style={{ padding: '2px 8px', fontSize: '0.72rem', width: 'auto', display: 'inline-block', height: '24px' }}
                  >
                    {['Applied', 'Assessment', 'Interviewing', 'Offer', 'Rejected'].map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Email Timeline */}
              <div style={{ borderBottom: '1px solid var(--glass-border-subtle)', paddingBottom: 14 }}>
                <div className="lined-header text-[9px] font-extrabold uppercase tracking-widest text-foreground mb-3">
                  Timeline ({companyEmailsList.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingLeft: 6, position: 'relative' }}>
                  <div style={{
                    position: 'absolute', left: 13, top: 10, bottom: 10, width: 2,
                    background: 'var(--glass-border-subtle)'
                  }} />
                  
                  {companyEmailsList.map((email) => {
                    const isCurrent = email.id === selected.id
                    const dateObj = new Date(email.date)
                    const dateStr = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                    
                    let pointColor = '#64748b' // Applied
                    if (email.sentiment === 'positive' || /interview|schedule/i.test(email.subject)) pointColor = '#3b82f6'
                    if (/offer/i.test(email.subject) || email.sentiment === 'positive' && /offer/i.test(email.subject)) pointColor = '#10b981'
                    if (email.sentiment === 'rejection' || /rejection|reject|unfortunately/i.test(email.subject)) pointColor = '#ef4444'
                    if (/assessment|coding|test/i.test(email.subject)) pointColor = '#f59e0b'

                    return (
                      <div key={email.id} 
                           onClick={() => selectEmail(email)}
                           style={{
                             display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer',
                             opacity: isCurrent ? 1 : 0.6,
                             transform: isCurrent ? 'scale(1.01)' : 'none',
                             transition: 'all 0.15s'
                           }}
                      >
                        <div style={{
                          width: 16, height: 16, borderRadius: '50%', background: isCurrent ? 'var(--accent)' : 'var(--bg)',
                          border: `2.5px solid ${isCurrent ? 'var(--accent)' : pointColor}`,
                          zIndex: 2, flexShrink: 0, marginTop: 2,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          boxShadow: isCurrent ? '0 0 8px var(--accent)' : 'none'
                        }}>
                          {isCurrent && <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--bg-2)' }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{
                            margin: 0, fontSize: '0.76rem', fontWeight: isCurrent ? 700 : 500,
                            color: isCurrent ? 'var(--text)' : 'var(--text-secondary)',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                          }}>
                            {email.subject}
                          </p>
                          <p style={{ margin: '1px 0 0', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                            {dateStr}
                          </p>
                        </div>
                        {email.is_unread === 1 && (
                          <span style={{ fontSize: '9px', padding: '1px 4px', borderRadius: 4, background: 'var(--accent)', color: '#0c0c10', fontWeight: 'bold' }}>
                            {isCatTheme ? '🐾' : 'NEW'}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Active Email Header */}
              <div style={{display:'flex',gap:10,alignItems:'flex-start', borderBottom: '1px solid var(--glass-border-subtle)', paddingBottom: 12}}>
                <SenderAvatar name={senderName(selected.sender)} size={36}/>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{margin:0,fontWeight:700,fontSize:'0.82rem',color:'var(--text)',lineHeight:1.3}}>
                    {selected.subject || '(no subject)'}
                  </p>
                  <p style={{margin:'3px 0 0',fontSize:'0.72rem',color:'var(--text-muted)'}}>{senderName(selected.sender)}</p>
                  <p style={{margin:'2px 0 0',fontSize:'0.68rem',color:'var(--text-muted)'}}>{relativeTime(selected.date)}</p>
                </div>
              </div>

              {/* Analysis badges */}
              {analysis && (
                <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                  {analysis.type && <TypeBadge type={analysis.type}/>}
                  {analysis.urgency && (() => {
                    const uc = URGENCY_CFG[analysis.urgency] || URGENCY_CFG.medium
                    return <span style={{fontSize:'0.65rem',fontWeight:600,padding:'2px 7px',borderRadius:20,background:`${uc.color}18`,color:uc.color,border:`1px solid ${uc.color}30`}}>{uc.label}</span>
                  })()}
                  {analysis.deadline && analysis.deadline.toLowerCase()!=='none mentioned' && (
                    <span style={{fontSize:'0.65rem',fontWeight:600,padding:'2px 7px',borderRadius:20,background:'rgba(255,149,0,0.12)',color:'#FF9500',border:'1px solid rgba(255,149,0,0.25)'}}>
                      📅 {analysis.deadline}
                    </span>
                  )}
                </div>
              )}

              {/* AI Section */}
              <div style={{background:'var(--bg)',borderRadius:12,padding:14,border:'1px solid var(--glass-border-subtle)'}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
                  <div style={{display:'flex',alignItems:'center',gap:6}}>
                    <Sparkles size={14} style={{color:'#AF52DE'}}/>
                    <span style={{fontSize:'0.78rem',fontWeight:600,color:'var(--text)'}}>
                      {aiMode==='reply'?'AI Draft Reply':'AI Summary'}
                    </span>
                    {aiLoading && <TypingDots/>}
                  </div>
                  <div style={{display:'flex',gap:4}}>
                    <button
                      onClick={()=>streamAI('summary', selected, fullBody||selected.snippet)}
                      style={{fontSize:'0.7rem',padding:'3px 8px',borderRadius:8,background:aiMode==='summary'&&!aiLoading?'var(--accent)':'var(--glass)',
                        color:aiMode==='summary'&&!aiLoading?'var(--bg-2)':'var(--text-secondary)',border:'1px solid var(--glass-border)',cursor:'pointer'}}
                      className={aiMode==='summary'&&!aiLoading?'text-background':''}
                    >Summary</button>
                    <button
                      onClick={()=>streamAI('reply', selected, fullBody||selected.snippet)}
                      style={{fontSize:'0.7rem',padding:'3px 8px',borderRadius:8,background:aiMode==='reply'&&!aiLoading?'var(--accent)':'var(--glass)',
                        color:aiMode==='reply'&&!aiLoading?'var(--bg-2)':'var(--text-secondary)',border:'1px solid var(--glass-border)',cursor:'pointer'}}
                      className={aiMode==='reply'&&!aiLoading?'text-background':''}
                    >Reply</button>
                  </div>
                </div>
                <div style={{fontSize:'0.82rem',lineHeight:1.65,color:'var(--text)',minHeight:40}}>
                  {aiText ? (
                    aiMode === 'summary' ? (
                      analysis?.summary ? (
                        <div style={{display:'flex',flexDirection:'column',gap:8}}>
                          <p style={{margin:0,color:'var(--text)'}}>{analysis.summary}</p>
                          {analysis.action && analysis.action.toLowerCase()!=='none required' && (
                            <div style={{padding:'8px 10px',borderRadius:8,background:'rgba(255,149,0,0.08)',border:'1px solid rgba(255,149,0,0.2)'}}>
                              <span style={{fontSize:'0.72rem',fontWeight:600,color:'#FF9500'}}>ACTION: </span>
                              <span style={{fontSize:'0.78rem',color:'var(--text)'}}>{analysis.action}</span>
                            </div>
                          )}
                        </div>
                      ) : <span style={{whiteSpace:'pre-wrap'}}>{aiText}</span>
                    ) : (
                      <div>
                        <div style={{whiteSpace:'pre-wrap',background:'var(--glass)',padding:'10px 12px',borderRadius:8,fontFamily:'inherit',fontSize:'0.82rem',marginBottom:8,border:'1px solid var(--glass-border)'}}>
                          {aiText}
                        </div>
                        {!aiLoading && (
                          <button className="btn btn-ghost" style={{width:'100%',justifyContent:'center',fontSize:'0.78rem',padding:'6px'}} onClick={copyReply}>
                            <Copy size={13}/> Copy reply
                          </button>
                        )}
                      </div>
                    )
                  ) : aiLoading ? (
                    <span style={{color:'var(--text-muted)'}}>Analyzing…</span>
                  ) : (
                    <span style={{color:'var(--text-muted)'}}>Click Summary or Reply above</span>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                <button className="btn btn-ghost" style={{justifyContent:'center',fontSize:'0.78rem'}} onClick={addToTasks}>
                  <CheckSquare size={13}/> Add to Tasks
                </button>
                <button className="btn btn-ghost" style={{justifyContent:'center',fontSize:'0.78rem'}} onClick={saveAsNote}>
                  <FileText size={13}/> Save as Note
                </button>
                <button className="btn btn-ghost" style={{justifyContent:'center',fontSize:'0.78rem'}} onClick={openReply}>
                  <MessageSquare size={13}/> Reply in Gmail
                </button>
                <a href={`https://mail.google.com/mail/u/0/#inbox/${selected.id}`}
                   target="_blank" rel="noopener noreferrer"
                   className="btn btn-ghost" style={{justifyContent:'center',fontSize:'0.78rem',display:'inline-flex',alignItems:'center'}}>
                  <ExternalLink size={13}/> Open Gmail
                </a>
              </div>

              {/* Email body */}
              <div>
                <div className="lined-header text-[9px] font-extrabold uppercase tracking-widest text-foreground mb-3">
                  Message Body
                </div>
                <div style={{
                  background:'var(--bg)',borderRadius:10,padding:14,
                  fontSize:'0.82rem',lineHeight:1.7,color:'var(--text)',
                  border:'1px solid var(--glass-border-subtle)',
                  maxHeight:200,overflowY:'auto',
                }}>
                  {bodyLoading
                    ? <span style={{color:'var(--text-muted)'}}>Loading full message…</span>
                    : <span style={{whiteSpace:'pre-wrap'}}>{fullBody || selected.snippet}</span>
                  }
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Setup Modal ──────────────────────────────────────────────────────── */}
      {showSetup && (
        <div style={{position:'fixed',inset:0,zIndex:1100,display:'flex',alignItems:'center',justifyContent:'center',padding:16,background:'rgba(0,0,0,0.65)'}}>
          <div className="card" style={{width:'100%',maxWidth:520,maxHeight:'90vh',overflowY:'auto',position:'relative'}}>
            <button onClick={()=>setShowSetup(false)} style={{position:'absolute',top:16,right:16,background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)'}}>
              <X size={16}/>
            </button>
            <h3 style={{margin:'0 0 4px',fontFamily:'Syne',fontWeight:700,fontSize:'1.1rem',color:'var(--text)'}}>Gmail Setup</h3>
            <p style={{margin:'0 0 16px',fontSize:'0.83rem',color:'var(--text-muted)'}}>Connect Gmail via Google OAuth 2.0</p>

            <div style={{padding:'12px 14px',borderRadius:10,fontSize:'0.8rem',background:'var(--bg)',border:'1px solid var(--glass-border-subtle)',marginBottom:20}}>
              <p style={{margin:'0 0 8px',fontWeight:600,color:'var(--text)',display:'flex',alignItems:'center',gap:6}}>
                <Info size={13}/> Requires OAuth 2.0 Client ID — not an API key
              </p>
              <ol style={{margin:0,paddingLeft:18,color:'var(--text-muted)',lineHeight:1.8}}>
                <li>Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" style={{color:'var(--accent)'}}>Google Cloud → Credentials ↗</a></li>
                <li>Enable <strong style={{color:'var(--text)'}}>Gmail API</strong></li>
                <li>Create <strong style={{color:'var(--text)'}}>OAuth client ID → Web application</strong></li>
                <li>Add <code style={{background:'var(--glass)',padding:'1px 5px',borderRadius:4}}>http://localhost:5173</code> to <em>Authorised JavaScript origins</em></li>
                <li>Google blocks private-IP origins (for example <code style={{background:'var(--glass)',padding:'1px 5px',borderRadius:4}}>http://192.168.x.x:5173</code>) for OAuth web clients</li>
                <li>Use a LAN alias with a public TLD — convert your IP by replacing dots with dashes and appending <code style={{background:'var(--glass)',padding:'1px 5px',borderRadius:4}}>.nip.io</code><br/>Example: <code style={{background:'var(--glass)',padding:'1px 5px',borderRadius:4}}>192.168.1.50 → http://192-168-1-50.nip.io:5173</code></li>
                <li>Add that exact URL to <em>Authorised JavaScript origins</em> in Google Cloud</li>
                <li><strong style={{color:'var(--text)'}}>Open the dashboard on your phone/tablet using that nip.io URL</strong> — Gmail OAuth will then work</li>
                <li>Add your Gmail as a <strong style={{color:'var(--text)'}}>Test user</strong> on the consent screen</li>
              </ol>
            </div>

            <div style={{display:'flex',flexDirection:'column',gap:14}}>
              <div>
                <label style={{display:'block',fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.05em'}}>OAuth 2.0 Client ID</label>
                <input className="input" style={{fontFamily:'monospace',fontSize:'0.83rem'}}
                       placeholder="xxxxxxxxxxxx.apps.googleusercontent.com"
                       value={draftId} onChange={e=>setDraftId(e.target.value)}/>
                <p style={{margin:'4px 0 0',fontSize:'0.72rem',color:'var(--text-muted)'}}>Stored in localStorage only</p>
              </div>
              <div>
                <label style={{display:'block',fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',marginBottom:6,textTransform:'uppercase',letterSpacing:'0.05em'}}>Filter Keywords</label>
                <textarea className="input" rows={3} style={{resize:'vertical',fontSize:'0.82rem'}}
                          value={kwDraft}
                          onChange={e=>setKwDraft(e.target.value)}
                          placeholder="interview, offer, recruitment, …"/>
                <p style={{margin:'4px 0 0',fontSize:'0.72rem',color:'var(--text-muted)'}}>Comma-separated. Used to filter which emails are synced.</p>
              </div>
              <div style={{display:'flex',gap:8}}>
                <button className="btn btn-primary" style={{flex:1,justifyContent:'center'}}
                        onClick={()=>{saveClientId();saveKeywords()}} disabled={!draftId.trim()}>
                  Save &amp; Close
                </button>
                <button className="btn btn-ghost" onClick={()=>setShowSetup(false)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
