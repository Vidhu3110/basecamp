import { useState, useEffect } from 'react'
import { useToast } from '../components/Toast'
import { ExternalLink, Plus, Trash2, Settings, X, Pencil, Check, Globe } from 'lucide-react'

const WS_KEY    = 'notion_workspace'   // { name, url }
const PAGES_KEY = 'notion_pages'       // [{ id, title, url, emoji }]

const EMOJI_OPTIONS = ['📋','📌','🎯','📚','🔖','🗒️','💡','🏗️','🧩','📊','✅','🚀','⚙️','🔍','📝']
const PAGE_COLORS   = [
  'rgba(0,122,255,0.08)',   'rgba(52,199,89,0.08)',
  'rgba(175,82,222,0.08)', 'rgba(255,149,0,0.08)',
  'rgba(255,59,48,0.08)',  'rgba(0,199,190,0.08)',
]

function uid() { return Math.random().toString(36).slice(2) }

// ─── Workspace setup card ──────────────────────────────────────────────────────
function WorkspaceCard({ workspace, onEdit }) {
  const open = () => workspace?.url && window.open(workspace.url, '_blank')
  return (
    <div style={{
      padding:'20px 22px', borderRadius:14, marginBottom:24,
      background: workspace ? 'rgba(0,0,0,0.18)' : 'var(--glass)',
      border:'1px solid var(--glass-border)',
      display:'flex', alignItems:'center', justifyContent:'space-between', gap:12,
    }}>
      <div style={{display:'flex',alignItems:'center',gap:12}}>
        {/* Notion "N" logo */}
        <div style={{
          width:42, height:42, borderRadius:10, flexShrink:0,
          background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)',
          display:'flex', alignItems:'center', justifyContent:'center',
          fontSize:'1.3rem', fontWeight:900, fontFamily:'serif', color:'var(--text)',
          userSelect:'none',
        }}>N</div>
        <div>
          <p style={{margin:0,fontWeight:700,fontSize:'1rem',color:'var(--text)'}}>
            {workspace?.name || 'Notion Workspace'}
          </p>
          <p style={{margin:'2px 0 0',fontSize:'0.76rem',color:'var(--text-muted)',
            maxWidth:300,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
            {workspace?.url || 'No workspace URL configured'}
          </p>
        </div>
      </div>
      <div style={{display:'flex',gap:8,flexShrink:0}}>
        <button className="btn btn-ghost" style={{fontSize:'0.8rem'}} onClick={onEdit}>
          <Settings size={14}/> Setup
        </button>
        {workspace?.url && (
          <button className="btn btn-primary" style={{fontSize:'0.8rem'}} onClick={open}>
            <ExternalLink size={14}/> Open
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Page card ─────────────────────────────────────────────────────────────────
function PageCard({ page, onDelete, onEdit }) {
  const open = () => window.open(page.url, '_blank')
  return (
    <div style={{
      padding:'16px', borderRadius:12, cursor:'pointer',
      background: PAGE_COLORS[parseInt(page.id,36) % PAGE_COLORS.length],
      border:'1px solid var(--glass-border-subtle)',
      display:'flex', flexDirection:'column', gap:10,
      transition:'transform 0.15s, border-color 0.15s',
      position:'relative',
    }}
      onMouseEnter={e=>e.currentTarget.style.transform='translateY(-2px)'}
      onMouseLeave={e=>e.currentTarget.style.transform='translateY(0)'}
    >
      <div style={{fontSize:'1.8rem', lineHeight:1}}>{page.emoji || '📋'}</div>
      <div style={{flex:1}}>
        <p style={{margin:0,fontWeight:600,fontSize:'0.9rem',color:'var(--text)',lineHeight:1.3}}>
          {page.title}
        </p>
        <p style={{margin:'4px 0 0',fontSize:'0.72rem',color:'var(--text-muted)',
          overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
          {page.url.replace(/^https?:\/\//, '')}
        </p>
      </div>
      <div style={{display:'flex',gap:6}}>
        <button className="btn btn-primary" style={{flex:1,justifyContent:'center',fontSize:'0.78rem',padding:'6px'}} onClick={open}>
          <ExternalLink size={13}/> Open
        </button>
        <button className="btn btn-ghost" style={{padding:'6px 8px'}} onClick={()=>onEdit(page)} title="Edit">
          <Pencil size={13}/>
        </button>
        <button className="btn btn-ghost" style={{padding:'6px 8px', color:'#FF3B30'}} onClick={()=>onDelete(page.id)} title="Delete">
          <Trash2 size={13}/>
        </button>
      </div>
    </div>
  )
}

// ─── Add / Edit modal ──────────────────────────────────────────────────────────
function PageModal({ initial, onSave, onClose }) {
  const [title,    setTitle]    = useState(initial?.title || '')
  const [url,      setUrl]      = useState(initial?.url   || '')
  const [emoji,    setEmoji]    = useState(initial?.emoji || '📋')
  const [showPick, setShowPick] = useState(false)

  const save = () => {
    if (!title.trim() || !url.trim()) return
    const href = url.startsWith('http') ? url : 'https://' + url
    onSave({ title: title.trim(), url: href, emoji })
  }

  return (
    <div style={{position:'fixed',inset:0,zIndex:50,display:'flex',alignItems:'center',justifyContent:'center',
      padding:16,background:'rgba(0,0,0,0.65)'}}>
      <div className="card" style={{width:'100%',maxWidth:440,position:'relative'}}>
        <button onClick={onClose} style={{position:'absolute',top:14,right:14,background:'none',border:'none',
          cursor:'pointer',color:'var(--text-muted)'}}><X size={15}/></button>
        <h3 style={{margin:'0 0 16px',fontFamily:'Syne',fontWeight:700,color:'var(--text)'}}>
          {initial ? 'Edit Page' : 'Add Notion Page'}
        </h3>
        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          {/* Emoji picker */}
          <div>
            <label style={{fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.05em',display:'block',marginBottom:6}}>Icon</label>
            <div style={{position:'relative'}}>
              <button onClick={()=>setShowPick(p=>!p)} style={{
                fontSize:'1.5rem', width:48, height:48, borderRadius:10,
                background:'var(--glass)',border:'1px solid var(--glass-border)',
                cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',
              }}>{emoji}</button>
              {showPick && (
                <div style={{
                  position:'absolute',top:52,left:0,zIndex:10,
                  background:'var(--glass)',backdropFilter:'blur(20px)',
                  border:'1px solid var(--glass-border)',borderRadius:12,
                  padding:10,display:'flex',flexWrap:'wrap',gap:6,width:220,
                }}>
                  {EMOJI_OPTIONS.map(e=>(
                    <button key={e} onClick={()=>{setEmoji(e);setShowPick(false)}}
                      style={{fontSize:'1.3rem',background:'none',border:'none',cursor:'pointer',
                        borderRadius:6,padding:'3px',transition:'background 0.1s',
                        background:emoji===e?'var(--glass-hover)':'transparent'}}>{e}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div>
            <label style={{fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.05em',display:'block',marginBottom:6}}>Title</label>
            <input className="input" placeholder="Interview Prep" value={title} onChange={e=>setTitle(e.target.value)}/>
          </div>
          <div>
            <label style={{fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.05em',display:'block',marginBottom:6}}>Notion URL</label>
            <input className="input" placeholder="https://notion.so/..." value={url} onChange={e=>setUrl(e.target.value)}/>
          </div>
          <div style={{display:'flex',gap:8,marginTop:4}}>
            <button className="btn btn-primary" style={{flex:1,justifyContent:'center'}} onClick={save} disabled={!title.trim()||!url.trim()}>
              <Check size={15}/> {initial ? 'Save changes' : 'Add page'}
            </button>
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Workspace setup modal ─────────────────────────────────────────────────────
function WorkspaceModal({ initial, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '')
  const [url,  setUrl]  = useState(initial?.url  || '')
  const save = () => {
    if (!url.trim()) return
    const href = url.startsWith('http') ? url : 'https://' + url
    onSave({ name: name.trim() || 'My Workspace', url: href })
  }
  return (
    <div style={{position:'fixed',inset:0,zIndex:50,display:'flex',alignItems:'center',justifyContent:'center',
      padding:16,background:'rgba(0,0,0,0.65)'}}>
      <div className="card" style={{width:'100%',maxWidth:440,position:'relative'}}>
        <button onClick={onClose} style={{position:'absolute',top:14,right:14,background:'none',border:'none',
          cursor:'pointer',color:'var(--text-muted)'}}><X size={15}/></button>
        <h3 style={{margin:'0 0 4px',fontFamily:'Syne',fontWeight:700,color:'var(--text)'}}>Workspace Setup</h3>
        <p style={{margin:'0 0 16px',fontSize:'0.83rem',color:'var(--text-muted)'}}>Link your Notion workspace for one-click access</p>
        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          <div>
            <label style={{fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.05em',display:'block',marginBottom:6}}>Workspace Name</label>
            <input className="input" placeholder="My Workspace" value={name} onChange={e=>setName(e.target.value)}/>
          </div>
          <div>
            <label style={{fontSize:'0.72rem',fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.05em',display:'block',marginBottom:6}}>Workspace URL</label>
            <input className="input" placeholder="https://notion.so/your-workspace" value={url} onChange={e=>setUrl(e.target.value)}/>
            <p style={{margin:'4px 0 0',fontSize:'0.72rem',color:'var(--text-muted)'}}>
              Open Notion → click workspace name → Copy link
            </p>
          </div>
          <div style={{display:'flex',gap:8,marginTop:4}}>
            <button className="btn btn-primary" style={{flex:1,justifyContent:'center'}} onClick={save} disabled={!url.trim()}>
              <Check size={15}/> Save workspace
            </button>
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function NotionPage() {
  const { toast } = useToast()
  const [workspace,   setWorkspace]   = useState(() => {
    try { return JSON.parse(localStorage.getItem(WS_KEY)) || null } catch { return null }
  })
  const [pages, setPages] = useState(() => {
    try { return JSON.parse(localStorage.getItem(PAGES_KEY)) || [] } catch { return [] }
  })
  const [showWsModal,   setShowWsModal]   = useState(!workspace)
  const [showPageModal, setShowPageModal] = useState(false)
  const [editPage,      setEditPage]      = useState(null)  // page being edited

  // Persist to localStorage whenever state changes
  useEffect(() => {
    if (workspace) localStorage.setItem(WS_KEY, JSON.stringify(workspace))
    else localStorage.removeItem(WS_KEY)
  }, [workspace])

  useEffect(() => {
    localStorage.setItem(PAGES_KEY, JSON.stringify(pages))
  }, [pages])

  const saveWorkspace = (ws) => {
    setWorkspace(ws)
    setShowWsModal(false)
    toast.success('Workspace saved!')
  }

  const addPage = (data) => {
    setPages(prev => [...prev, { id: uid(), ...data }])
    setShowPageModal(false)
    toast.success('Page added!')
  }

  const updatePage = (data) => {
    setPages(prev => prev.map(p => p.id === editPage.id ? { ...p, ...data } : p))
    setEditPage(null)
    toast.success('Page updated!')
  }

  const deletePage = (id) => {
    setPages(prev => prev.filter(p => p.id !== id))
    toast.info('Page removed')
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:24}}>
        <div>
          <h2 style={{margin:0,fontFamily:'Syne,sans-serif',fontWeight:700,fontSize:'1.2rem',color:'var(--text)',display:'flex',alignItems:'center',gap:10}}>
            <span style={{
              width:30,height:30,borderRadius:7,background:'rgba(255,255,255,0.06)',
              border:'1px solid rgba(255,255,255,0.1)',display:'inline-flex',
              alignItems:'center',justifyContent:'center',
              fontSize:'1rem',fontWeight:900,fontFamily:'serif',
            }}>N</span>
            Notion
          </h2>
          <p style={{margin:'3px 0 0',fontSize:'0.78rem',color:'var(--text-muted)'}}>
            Quick access to your workspace &amp; pages
          </p>
        </div>
        <button className="btn btn-primary" onClick={()=>setShowPageModal(true)}>
          <Plus size={15}/> Add Page
        </button>
      </div>

      {/* Workspace card */}
      <WorkspaceCard workspace={workspace} onEdit={()=>setShowWsModal(true)}/>

      {/* Pages grid */}
      {pages.length === 0 ? (
        <div style={{textAlign:'center',padding:'40px 0',color:'var(--text-muted)'}}>
          <Globe size={36} style={{margin:'0 auto 12px',display:'block',opacity:0.4}}/>
          <p style={{margin:0,fontWeight:500,color:'var(--text)'}}>No quick links yet</p>
          <p style={{margin:'4px 0 16px',fontSize:'0.85rem'}}>Save individual Notion pages for instant access</p>
          <button className="btn btn-primary" onClick={()=>setShowPageModal(true)}>
            <Plus size={14}/> Add your first page
          </button>
        </div>
      ) : (
        <>
          <p style={{margin:'0 0 12px',fontSize:'0.75rem',fontWeight:600,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.06em'}}>
            Quick Links · {pages.length}
          </p>
          <div style={{
            display:'grid',
            gridTemplateColumns:'repeat(auto-fill, minmax(200px, 1fr))',
            gap:12,
          }}>
            {pages.map(p => (
              <PageCard key={p.id} page={p} onDelete={deletePage} onEdit={setEditPage}/>
            ))}
            {/* Add card */}
            <div onClick={()=>setShowPageModal(true)} style={{
              padding:16,borderRadius:12,cursor:'pointer',
              background:'transparent',border:'2px dashed var(--glass-border)',
              display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',
              gap:8,minHeight:140,color:'var(--text-muted)',
              transition:'border-color 0.15s, color 0.15s',
            }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--accent)';e.currentTarget.style.color='var(--accent)'}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--glass-border)';e.currentTarget.style.color='var(--text-muted)'}}
            >
              <Plus size={22}/>
              <span style={{fontSize:'0.82rem',fontWeight:500}}>Add page</span>
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      {showWsModal  && <WorkspaceModal initial={workspace}    onSave={saveWorkspace} onClose={()=>setShowWsModal(false)}/>}
      {showPageModal && <PageModal                             onSave={addPage}       onClose={()=>setShowPageModal(false)}/>}
      {editPage     && <PageModal initial={editPage}          onSave={updatePage}    onClose={()=>setEditPage(null)}/>}
    </div>
  )
}
