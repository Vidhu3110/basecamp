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
import Card from '../components/shared/Card'
import Button from '../components/shared/Button'
import Input from '../components/shared/Input'
import Badge from '../components/shared/Badge'
import PageTransition from '../components/shared/PageTransition'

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
  'interview-invite': { label:'Interview', color:'#7C6CFF', bg:'rgba(124,108,255,0.12)' },
  'offer-letter':     { label:'Offer',     color:'#10B981', bg:'rgba(16,185,129,0.12)' },
  'rejection':        { label:'Rejection', color:'#EF4444', bg:'rgba(239,68,68,0.12)' },
  'assessment':       { label:'Assessment',color:'#F59E0B', bg:'rgba(245,158,11,0.12)' },
  'follow-up':        { label:'Follow-up', color:'#AF52DE', bg:'rgba(175,82,222,0.12)' },
  'scheduling':       { label:'Scheduling',color:'#00C7BE', bg:'rgba(0,199,190,0.12)' },
  'general':          { label:'General',   color:'var(--text-muted)', bg:'var(--glass)' },
}
const URGENCY_CFG = {
  high:   { color:'#EF4444', label:'Urgent' },
  medium: { color:'#F59E0B', label:'Normal' },
  low:    { color:'#10B981', label:'Low'    },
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
    <Badge color={cfg.color} style={{ backgroundColor: cfg.bg, borderColor: `${cfg.color}30` }}>
      {cfg.label}
    </Badge>
  )
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 items-center py-0.5">
      {[0,1,2].map(i=>(
        <span key={i} className="typing-dot inline-block w-1.5 h-1.5 rounded-full bg-foreground-muted"/>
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

  // ─── GIS OAuth ────────────────────────────────────────────────────────────────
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
    <PageTransition pageKey="gmail">
      <div className="flex flex-col h-[calc(100vh-120px)] overflow-hidden">
        
        {/* ── Top bar ────────────────────────────────────────────────────────── */}
        <div className="flex-shrink-0 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-heading font-bold text-2xl text-foreground flex items-center gap-2">
                Interview Tracker {isCatTheme ? '🐈‍⬛' : '✉️'}
              </h2>
              <p className="text-xs text-foreground-muted flex items-center gap-1.5 mt-1 font-sans">
                <Clock size={12} />
                {lastSyncLabel}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {signedIn ? (
                <Button variant="ghost" onClick={signOut} className="flex items-center gap-1.5 text-xs py-1.5 px-3">
                  <LogOut size={14} /> Sign out
                </Button>
              ) : (
                <Button variant="ghost" onClick={forceSignIn} disabled={!clientId} className="flex items-center gap-1.5 text-xs py-1.5 px-3">
                  <LogIn size={14} /> Sign In
                </Button>
              )}
              <Button variant="ghost" onClick={() => setShowSetup(true)} className="py-1.5 px-3">
                <Settings size={14} />
              </Button>
              <Button variant="primary" onClick={syncGmail} disabled={syncLoading} className="flex items-center gap-1.5 text-xs py-1.5 px-3">
                <RefreshCw size={14} className={syncLoading ? 'animate-spin' : ''} />
                {syncLoading ? 'Syncing…' : 'Sync'}
              </Button>
            </div>
          </div>

          {/* Status banner */}
          {status && (
            <div className={`flex items-center gap-2 p-3.5 rounded-xl mb-4 text-xs font-medium border ${
              status.startsWith('✓') 
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                : status.startsWith('Error') 
                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                  : 'bg-accent/10 text-accent border-accent/20'
            }`}>
              {status.startsWith('✓') ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
              <span className="flex-1">{status}</span>
              <button onClick={() => setStatus('')} className="text-foreground-muted hover:text-foreground transition-colors bg-transparent border-none p-0 cursor-pointer">
                <X size={14} />
              </button>
            </div>
          )}

          {/* Search + tabs */}
          {clientId && (
            <>
              <div className="relative mb-3">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted pointer-events-none" />
                <Input
                  className="pl-9 text-xs py-2 bg-[var(--glass)] border-[var(--glass-border)] placeholder:text-foreground-muted"
                  placeholder="Search company, subject, sender…"
                  value={searchQ}
                  onChange={e => setSearchQ(e.target.value)}
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-2 mb-4 scrollbar-hide">
                {TABS.map(tab => {
                  const isActive = activeTab === tab.id
                  return (
                    <Button
                      key={tab.id}
                      variant={isActive ? 'primary' : 'glass'}
                      onClick={() => setActiveTab(tab.id)}
                      className={`text-xs py-1 px-3 flex items-center gap-1.5 rounded-full ${
                        isActive ? 'text-background' : 'text-foreground-secondary hover:text-foreground'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count > 0 && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-foreground-muted'
                        }`}>
                          {tab.count}
                        </span>
                      )}
                    </Button>
                  )
                })}
              </div>
            </>
          )}
        </div>

        {/* ── No client ID ────────────────────────────────────────────────────── */}
        {!clientId && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3">
            <Mail size={40} className="text-foreground-muted" />
            <p className="font-semibold text-foreground">Gmail not connected</p>
            <p className="text-xs text-foreground-muted text-center max-w-xs leading-relaxed">Add your OAuth 2.0 Client ID to get started</p>
            <Button variant="primary" onClick={() => setShowSetup(true)} className="mt-2 flex items-center gap-1.5 text-xs py-2 px-4">
              <Settings size={15} /> Connect Gmail
            </Button>
          </div>
        )}

        {/* ── Email list / Kanban Board + detail ─────────────────────────────────────────────── */}
        {clientId && (
          <div className="flex-1 flex gap-4 overflow-hidden h-full">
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
                      className="flex-1 min-w-[240px] max-w-[280px] flex flex-col gap-3 rounded-2xl p-3 h-full border border-[var(--border)] bg-[var(--glass)]"
                    >
                      {/* Column Header */}
                      <div className="flex items-center justify-between pb-1 flex-shrink-0 select-none">
                        <div className="font-heading text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                          <StageIcon size={13} style={{ color: colCfg.border }} />
                          <span>{stage}</span>
                        </div>
                        <Badge color={colCfg.border} className="font-mono text-[10px]">
                          {cards.length}
                        </Badge>
                      </div>

                      {/* Cards Feed */}
                      <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 scrollbar-hide">
                        {cards.length === 0 ? (
                          <div className="text-center py-12 text-[10px] text-foreground-muted italic select-none">
                            No jobs here {isCatTheme ? '🐈‍⬛' : ''}
                          </div>
                        ) : (
                          cards.map(card => {
                            const isSelected = selectedCompany === card.company
                            const sentimentColor = card.email.sentiment === 'positive' ? '#34C759' : 
                                                   card.email.sentiment === 'rejection' ? '#FF3B30' : 'var(--text-muted)'
                            return (
                              <Card
                                key={card.company}
                                draggable
                                onDragStart={(e) => handleDragStart(e, card.company)}
                                onClick={() => selectEmail(card.email)}
                                moduleHue={sentimentColor}
                                className={`p-3 rounded-xl cursor-grab transition-all border flex flex-col gap-1.5 ${
                                  isSelected ? 'border-[var(--accent)] bg-[var(--accent-glow)]' : 'border-[var(--glass-border-subtle)]'
                                }`}
                                style={{
                                  boxShadow: isSelected ? 'var(--glass-shadow-lg)' : 'none',
                                }}
                              >
                                {/* Company Header */}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5 select-none font-heading">
                                    {isCatTheme ? '🐾' : '💼'} {card.company}
                                  </span>
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: sentimentColor }} />
                                </div>

                                {/* Latest subject */}
                                <p className="text-[10.5px] leading-relaxed text-foreground-secondary line-clamp-2 font-sans">
                                  {card.email.subject}
                                </p>

                                {/* Card Footer */}
                                <div className="flex items-center justify-between text-[9.5px] text-foreground-muted mt-1 font-mono">
                                  <span className="flex items-center gap-1">
                                    <Clock size={9} />
                                    {relativeTime(card.email.date)}
                                  </span>
                                  <span className="opacity-60">
                                    {card.allEmails.length > 1 ? `${card.allEmails.length} mails` : '1 mail'}
                                  </span>
                                </div>
                              </Card>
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
              <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1 scrollbar-hide">
                {filteredEmails.length === 0 && (
                  <div className="text-center py-16 text-foreground-muted">
                    <span className="text-4xl mb-3 block">{isCatTheme ? '🐈‍⬛' : '📬'}</span>
                    <p className="font-semibold text-foreground">
                      {isCatTheme ? 'Meow! No job emails found.' : (emails.length === 0 ? 'No emails synced yet' : 'No emails match')}
                    </p>
                    {isCatTheme && <p className="text-xs text-foreground-muted mt-1 opacity-70">A black cat crossed your path — expect good news! 🐾</p>}
                    {emails.length === 0 && (
                      <Button variant="primary" className="mt-4 flex items-center gap-1.5 mx-auto text-xs" onClick={signedIn ? syncGmail : forceSignIn}>
                        {signedIn ? <><RefreshCw size={14} /> Sync now</> : <><LogIn size={14} /> Sign In</>}
                      </Button>
                    )}
                  </div>
                )}
                {filteredEmails.map(e => {
                  const isSelected = selected?.id === e.id
                  const sc = { positive: '#34C759', neutral: 'var(--text-muted)', rejection: '#FF3B30' }[e.sentiment] || 'var(--text-muted)'
                  return (
                    <Card
                      key={e.id}
                      onClick={() => selectEmail(e)}
                      hoverable
                      moduleHue={sc}
                      className={`p-3.5 rounded-xl cursor-pointer flex flex-col gap-2 ${
                        isSelected ? 'border-[var(--accent)] bg-[var(--accent-glow)]' : 'border-[var(--glass-border-subtle)]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <SenderAvatar name={senderName(e.sender)} size={34} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {e.is_unread === 1 && (
                              <span className="text-xs shrink-0 select-none mr-0.5">
                                {isCatTheme ? '🐾' : <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] flex-shrink-0 inline-block shadow-[0_0_8px_var(--accent)]" />}
                              </span>
                            )}
                            <p className={`text-xs text-foreground truncate flex-1 ${e.is_unread ? 'font-bold' : 'font-medium'}`}>
                              {e.subject || '(no subject)'}
                            </p>
                            <span className="text-[10px] text-foreground-muted flex-shrink-0 font-mono">{relativeTime(e.date)}</span>
                          </div>
                          <p className="text-[11px] text-foreground-secondary mb-1.5 font-sans">{senderName(e.sender)}</p>
                          <div className="flex items-center gap-3">
                            <p className="text-[11px] text-foreground-muted flex-1 truncate font-sans">{e.snippet}</p>
                            {e.sentiment && e.sentiment !== 'neutral' && (
                              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: sc }} />
                            )}
                          </div>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}

            {/* Email detailed workspace panel */}
            {selected && (
              <Card
                hoverable={false}
                className="w-[380px] shrink-0 overflow-y-auto flex flex-col gap-4 p-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl scrollbar-hide"
              >
                {/* Timeline Header */}
                <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-sm font-bold text-[var(--accent)] uppercase tracking-wider">
                      {selectedCompany} Pipeline
                    </h3>
                    <Button variant="icon" onClick={() => setSelected(null)} className="text-foreground-muted hover:text-foreground p-1">
                      <X size={15} />
                    </Button>
                  </div>
                  
                  {/* Stage selector */}
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider">Stage:</span>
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
                      className="input font-bold py-0.5 px-2 text-[11px] w-auto inline-block h-6 border-[var(--border)]"
                    >
                      {['Applied', 'Assessment', 'Interviewing', 'Offer', 'Rejected'].map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Email Timeline */}
                <div className="border-b border-[var(--border)] pb-4">
                  <div className="font-heading text-[10px] font-extrabold uppercase tracking-widest text-foreground-secondary mb-3">
                    Timeline ({companyEmailsList.length})
                  </div>
                  <div className="flex flex-col gap-3.5 pl-2 relative">
                    <div className="absolute left-1.5 top-2 bottom-2 w-0.5 bg-[var(--border)]" />
                    
                    {companyEmailsList.map((email) => {
                      const isCurrent = email.id === selected.id
                      const dateObj = new Date(email.date)
                      const dateStr = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                      
                      let pointColor = '#64748b' // Applied
                      if (email.sentiment === 'positive' || /interview|schedule/i.test(email.subject)) pointColor = '#3b82f6'
                      if (/offer/i.test(email.subject) || (email.sentiment === 'positive' && /offer/i.test(email.subject))) pointColor = '#10b981'
                      if (email.sentiment === 'rejection' || /rejection|reject|unfortunately/i.test(email.subject)) pointColor = '#ef4444'
                      if (/assessment|coding|test/i.test(email.subject)) pointColor = '#f59e0b'

                      return (
                        <div key={email.id} 
                             onClick={() => selectEmail(email)}
                             className={`flex gap-3 items-start cursor-pointer transition-all ${
                               isCurrent ? 'opacity-100 scale-[1.01]' : 'opacity-60 hover:opacity-90'
                             }`}
                        >
                          <div className={`w-3.5 h-3.5 rounded-full z-10 flex-shrink-0 mt-0.5 flex items-center justify-center border-2 bg-[var(--bg)] ${
                            isCurrent ? 'border-[var(--accent)] shadow-[0_0_8px_var(--accent)] bg-[var(--accent)]' : ''
                          }`}
                          style={{ borderColor: isCurrent ? 'var(--accent)' : pointColor }}
                          >
                            {isCurrent && <span className="w-1 h-1 rounded-full bg-[var(--bg)]" />}
                          </div>
                          <div className="flex-1 min-w-0 font-sans">
                            <p className={`text-[11px] leading-tight truncate ${isCurrent ? 'font-bold text-foreground' : 'font-medium text-foreground-secondary'}`}>
                              {email.subject}
                            </p>
                            <p className="text-[10px] text-foreground-muted mt-0.5 font-mono">
                              {dateStr}
                            </p>
                          </div>
                          {email.is_unread === 1 && (
                            <Badge color="var(--accent)" className="text-[9px] font-bold py-0 px-1 rounded">
                              {isCatTheme ? '🐾' : 'NEW'}
                            </Badge>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Active Email Header */}
                <div className="flex gap-3 items-start border-b border-[var(--border)] pb-3">
                  <SenderAvatar name={senderName(selected.sender)} size={36} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-xs text-foreground leading-normal">
                      {selected.subject || '(no subject)'}
                    </p>
                    <p className="text-[10.5px] text-foreground-muted mt-1">{senderName(selected.sender)}</p>
                    <p className="text-[9.5px] text-foreground-muted mt-0.5 font-mono">{relativeTime(selected.date)}</p>
                  </div>
                </div>

                {/* Analysis badges */}
                {analysis && (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.type && <TypeBadge type={analysis.type} />}
                    {analysis.urgency && (() => {
                      const uc = URGENCY_CFG[analysis.urgency] || URGENCY_CFG.medium
                      return (
                        <Badge color={uc.color} borderColor={`${uc.color}30`} bg={`${uc.color}10`}>
                          {uc.label}
                        </Badge>
                      )
                    })()}
                    {analysis.deadline && analysis.deadline.toLowerCase() !== 'none mentioned' && (
                      <Badge color="#FF9500" bg="rgba(255,149,0,0.1)" borderColor="rgba(255,149,0,0.25)">
                        📅 {analysis.deadline}
                      </Badge>
                    )}
                  </div>
                )}

                {/* AI Section */}
                <div className="bg-[var(--glass)] rounded-xl p-4 border border-[var(--border)]">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5 select-none">
                      <Sparkles size={14} className="text-violet-400" />
                      <span className="text-xs font-semibold text-foreground">
                        {aiMode === 'reply' ? 'AI Draft Reply' : 'AI Summary'}
                      </span>
                      {aiLoading && <TypingDots />}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant={aiMode === 'summary' && !aiLoading ? 'primary' : 'glass'}
                        onClick={() => streamAI('summary', selected, fullBody || selected.snippet)}
                        className={`text-[10px] py-0.5 px-2 rounded-lg ${
                          aiMode === 'summary' && !aiLoading ? 'text-background' : 'text-foreground-secondary'
                        }`}
                      >
                        Summary
                      </Button>
                      <Button
                        variant={aiMode === 'reply' && !aiLoading ? 'primary' : 'glass'}
                        onClick={() => streamAI('reply', selected, fullBody || selected.snippet)}
                        className={`text-[10px] py-0.5 px-2 rounded-lg ${
                          aiMode === 'reply' && !aiLoading ? 'text-background' : 'text-foreground-secondary'
                        }`}
                      >
                        Reply
                      </Button>
                    </div>
                  </div>
                  <div className="text-[11.5px] leading-relaxed text-foreground-secondary min-h-10">
                    {aiText ? (
                      aiMode === 'summary' ? (
                        analysis?.summary ? (
                          <div className="flex flex-col gap-2.5">
                            <p className="margin-0 text-foreground">{analysis.summary}</p>
                            {analysis.action && analysis.action.toLowerCase() !== 'none required' && (
                              <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/20 text-foreground">
                                <span className="text-[10px] font-bold text-amber-500 block mb-0.5">RECOMMENDED ACTION</span>
                                <span className="text-xs">{analysis.action}</span>
                              </div>
                            )}
                          </div>
                        ) : <span className="whitespace-pre-wrap">{aiText}</span>
                      ) : (
                        <div>
                          <div className="whitespace-pre-wrap bg-[var(--glass)] p-3 rounded-lg font-mono text-[11px] mb-2 border border-[var(--border)] overflow-x-auto">
                            {aiText}
                          </div>
                          {!aiLoading && (
                            <Button variant="ghost" className="w-full justify-center text-xs py-1.5 flex items-center gap-1.5" onClick={copyReply}>
                              <Copy size={13} /> Copy reply
                            </Button>
                          )}
                        </div>
                      )
                    ) : aiLoading ? (
                      <span className="text-foreground-muted">Analyzing…</span>
                    ) : (
                      <span className="text-foreground-muted">Click Summary or Reply above</span>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" className="justify-center text-[11px] py-1.5 flex items-center gap-1.5" onClick={addToTasks}>
                    <CheckSquare size={13} /> Add to Tasks
                  </Button>
                  <Button variant="ghost" className="justify-center text-[11px] py-1.5 flex items-center gap-1.5" onClick={saveAsNote}>
                    <FileText size={13} /> Save as Note
                  </Button>
                  <Button variant="ghost" className="justify-center text-[11px] py-1.5 flex items-center gap-1.5" onClick={openReply}>
                    <MessageSquare size={13} /> Reply in Gmail
                  </Button>
                  <a href={`https://mail.google.com/mail/u/0/#inbox/${selected.id}`}
                     target="_blank" rel="noopener noreferrer"
                     className="btn btn-ghost justify-center text-[11px] py-1.5 flex items-center gap-1.5">
                    <ExternalLink size={13} /> Open Gmail
                  </a>
                </div>

                {/* Email body */}
                <div className="flex flex-col gap-2">
                  <div className="font-heading text-[10px] font-extrabold uppercase tracking-widest text-foreground-secondary">
                    Message Body
                  </div>
                  <div className="bg-[var(--glass)] rounded-xl p-3.5 text-xs leading-relaxed text-foreground-secondary border border-[var(--border)] max-h-56 overflow-y-auto font-sans">
                    {bodyLoading ? (
                      <span className="text-foreground-muted">Loading full message…</span>
                    ) : (
                      <span className="whitespace-pre-wrap">{fullBody || selected.snippet}</span>
                    )}
                  </div>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ── Setup Modal ──────────────────────────────────────────────────────── */}
        {showSetup && (
          <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <div className="glass-l2 w-full max-w-[520px] max-h-[90vh] overflow-y-auto p-6 relative flex flex-col gap-4">
              <Button variant="icon" onClick={() => setShowSetup(false)} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
                <X size={16} />
              </Button>
              <div>
                <h3 className="font-heading font-bold text-lg text-foreground">Gmail Setup</h3>
                <p className="text-xs text-foreground-muted mt-0.5">Connect Gmail via Google OAuth 2.0</p>
              </div>

              <div className="p-3.5 rounded-xl text-xs bg-[var(--glass)] border border-[var(--border)] text-foreground-secondary flex flex-col gap-2">
                <p className="font-semibold text-foreground flex items-center gap-1.5 font-heading">
                  <Info size={13} className="text-blue-400" /> Requires OAuth 2.0 Client ID — not an API key
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-foreground-muted leading-relaxed font-sans">
                  <li>Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] hover:underline">Google Cloud → Credentials ↗</a></li>
                  <li>Enable <strong className="text-foreground font-semibold">Gmail API</strong></li>
                  <li>Create <strong className="text-foreground font-semibold">OAuth client ID → Web application</strong></li>
                  <li>Add <code className="bg-white/5 px-1 py-0.5 rounded text-[11px] font-mono">http://localhost:5173</code> to <em>Authorised JavaScript origins</em></li>
                  <li>Google blocks private-IP origins (for example <code className="bg-white/5 px-1 py-0.5 rounded text-[11px] font-mono">http://192.168.x.x:5173</code>) for OAuth web clients</li>
                  <li>Use a LAN alias with a public TLD — convert your IP by replacing dots with dashes and appending <code className="bg-white/5 px-1 py-0.5 rounded text-[11px] font-mono">.nip.io</code><br/>Example: <code className="bg-white/5 px-1 py-0.5 rounded text-[11px] font-mono">192.168.1.50 → http://192-168-1-50.nip.io:5173</code></li>
                  <li>Add that exact URL to <em>Authorised JavaScript origins</em> in Google Cloud</li>
                  <li><strong className="text-foreground font-semibold">Open the dashboard on your phone/tablet using that nip.io URL</strong> — Gmail OAuth will then work</li>
                  <li>Add your Gmail as a <strong className="text-foreground font-semibold">Test user</strong> on the consent screen</li>
                </ol>
              </div>

              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">OAuth 2.0 Client ID</label>
                  <Input
                    className="font-mono text-xs py-2"
                    placeholder="xxxxxxxxxxxx.apps.googleusercontent.com"
                    value={draftId}
                    onChange={e => setDraftId(e.target.value)}
                  />
                  <p className="text-[10px] text-foreground-muted mt-1">Stored in localStorage only</p>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Filter Keywords</label>
                  <Input
                    as="textarea"
                    rows={3}
                    className="text-xs py-2"
                    value={kwDraft}
                    onChange={e => setKwDraft(e.target.value)}
                    placeholder="interview, offer, recruitment, …"
                  />
                  <p className="text-[10px] text-foreground-muted mt-1">Comma-separated. Used to filter which emails are synced.</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="primary" className="flex-1 justify-center py-2" onClick={() => { saveClientId(); saveKeywords() }} disabled={!draftId.trim()}>
                    Save &amp; Close
                  </Button>
                  <Button variant="ghost" className="py-2 px-4" onClick={() => setShowSetup(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
