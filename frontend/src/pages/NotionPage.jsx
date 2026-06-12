import { useState, useEffect } from 'react'
import { useToast } from '../components/Toast'
import { ExternalLink, Plus, Trash2, Settings, X, Pencil, Check, Globe } from 'lucide-react'
import Card from '../components/shared/Card'
import Button from '../components/shared/Button'
import Input from '../components/shared/Input'
import Badge from '../components/shared/Badge'
import PageTransition from '../components/shared/PageTransition'

const WS_KEY    = 'notion_workspace'   // { name, url }
const PAGES_KEY = 'notion_pages'       // [{ id, title, url, emoji }]

const EMOJI_OPTIONS = ['📋','📌','🎯','📚','🔖','🗒️','💡','🏗️','🧩','📊','✅','🚀','⚙️','🔍','📝']
const PAGE_HUES = [
  '#007AFF', // blue
  '#34C759', // green
  '#AF52DE', // purple
  '#FF9500', // orange
  '#FF3B30', // red
  '#00C7BE', // teal
]

function uid() { return Math.random().toString(36).slice(2) }

// ─── Workspace setup card ──────────────────────────────────────────────────────
function WorkspaceCard({ workspace, onEdit }) {
  const open = () => workspace?.url && window.open(workspace.url, '_blank')
  return (
    <Card
      moduleHue="var(--accent)"
      hoverable={false}
      className="p-5 rounded-xl mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-[var(--border)]"
    >
      <div className="flex items-center gap-3.5">
        {/* Notion "N" logo */}
        <div className="w-11 h-11 rounded-lg flex-shrink-0 bg-[var(--glass)] border border-[var(--glass-border)] flex items-center justify-center text-lg font-bold font-serif text-foreground select-none">
          N
        </div>
        <div className="min-w-0">
          <p className="font-heading font-bold text-base text-foreground truncate">
            {workspace?.name || 'Notion Workspace'}
          </p>
          <p className="text-xs text-foreground-muted truncate max-w-[280px] sm:max-w-md font-mono mt-1">
            {workspace?.url || 'No workspace URL configured'}
          </p>
        </div>
      </div>
      <div className="flex gap-2 flex-shrink-0 w-full sm:w-auto">
        <Button variant="ghost" className="text-xs py-1.5 px-3 flex-1 sm:flex-initial justify-center flex items-center gap-1" onClick={onEdit}>
          <Settings size={14}/> Setup
        </Button>
        {workspace?.url && (
          <Button variant="primary" className="text-xs py-1.5 px-3 flex-1 sm:flex-initial justify-center flex items-center gap-1" onClick={open}>
            <ExternalLink size={14}/> Open
          </Button>
        )}
      </div>
    </Card>
  )
}

// ─── Page card ─────────────────────────────────────────────────────────────────
function PageCard({ page, onDelete, onEdit }) {
  const open = () => window.open(page.url, '_blank')
  const hue = PAGE_HUES[parseInt(page.id, 36) % PAGE_HUES.length]
  return (
    <Card
      moduleHue={hue}
      className="p-4 rounded-xl flex flex-col gap-3 border border-[var(--glass-border-subtle)]"
    >
      <div className="text-2xl leading-none select-none">{page.emoji || '📋'}</div>
      <div className="flex-1 min-w-0">
        <p className="font-heading font-semibold text-sm text-foreground leading-normal truncate">
          {page.title}
        </p>
        <p className="text-[10px] text-foreground-muted mt-1 font-mono truncate">
          {page.url.replace(/^https?:\/\//, '')}
        </p>
      </div>
      <div className="flex gap-1.5 mt-1">
        <Button variant="primary" className="flex-1 justify-center text-xs py-1 px-2.5 flex items-center gap-1" onClick={open}>
          <ExternalLink size={13}/> Open
        </Button>
        <Button variant="ghost" className="p-1 px-2 text-foreground-secondary hover:text-foreground" onClick={()=>onEdit(page)} title="Edit">
          <Pencil size={13}/>
        </Button>
        <Button variant="ghost" className="p-1 px-2 text-rose-500 hover:text-rose-400" onClick={()=>onDelete(page.id)} title="Delete">
          <Trash2 size={13}/>
        </Button>
      </div>
    </Card>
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
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="glass-l2 w-full max-w-[440px] p-6 relative flex flex-col gap-4">
        <Button variant="icon" onClick={onClose} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
          <X size={16} />
        </Button>
        <h3 className="font-heading font-bold text-lg text-foreground">
          {initial ? 'Edit Page' : 'Add Notion Page'}
        </h3>
        
        <div className="flex flex-col gap-3.5">
          {/* Emoji picker */}
          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Icon</label>
            <div className="relative">
              <button
                onClick={() => setShowPick(p => !p)}
                className="text-2xl w-12 h-12 rounded-lg bg-[var(--glass)] border border-[var(--border)] cursor-pointer flex items-center justify-center hover:bg-[var(--glass-hover)] transition-colors"
              >
                {emoji}
              </button>
              {showPick && (
                <div className="glass-l2 absolute top-14 left-0 z-50 border border-[var(--border)] rounded-xl p-2.5 flex flex-wrap gap-1.5 w-[220px]">
                  {EMOJI_OPTIONS.map(e => (
                    <button
                      key={e}
                      onClick={() => { setEmoji(e); setShowPick(false) }}
                      className={`text-xl border-none cursor-pointer rounded-lg p-1.5 transition-colors ${
                        emoji === e ? 'bg-[var(--accent)] text-background' : 'bg-transparent hover:bg-[var(--glass-hover)]'
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Title</label>
            <Input
              className="text-xs py-2"
              placeholder="Interview Prep"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Notion URL</label>
            <Input
              className="text-xs py-2"
              placeholder="https://notion.so/..."
              value={url}
              onChange={e => setUrl(e.target.value)}
            />
          </div>

          <div className="flex gap-2 mt-2">
            <Button variant="primary" className="flex-1 justify-center py-2" onClick={save} disabled={!title.trim() || !url.trim()}>
              <Check size={15} /> {initial ? 'Save changes' : 'Add page'}
            </Button>
            <Button variant="ghost" className="py-2 px-4" onClick={onClose}>
              Cancel
            </Button>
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
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="glass-l2 w-full max-w-[440px] p-6 relative flex flex-col gap-4">
        <Button variant="icon" onClick={onClose} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
          <X size={16} />
        </Button>
        <div>
          <h3 className="font-heading font-bold text-lg text-foreground">Workspace Setup</h3>
          <p className="text-xs text-foreground-muted mt-0.5">Link your Notion workspace for one-click access</p>
        </div>

        <div className="flex flex-col gap-3.5">
          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Workspace Name</label>
            <Input
              className="text-xs py-2"
              placeholder="My Workspace"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Workspace URL</label>
            <Input
              className="text-xs py-2"
              placeholder="https://notion.so/your-workspace"
              value={url}
              onChange={e => setUrl(e.target.value)}
            />
            <p className="text-[10px] text-foreground-muted mt-1 leading-normal">
              Open Notion → click workspace name → Copy link
            </p>
          </div>
          <div className="flex gap-2 mt-2">
            <Button variant="primary" className="flex-1 justify-center py-2" onClick={save} disabled={!url.trim()}>
              <Check size={15} /> Save workspace
            </Button>
            <Button variant="ghost" className="py-2 px-4" onClick={onClose}>
              Cancel
            </Button>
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
    <PageTransition pageKey="notion">
      <div className="flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-heading font-bold text-2xl text-foreground flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[var(--glass)] border border-[var(--glass-border)] inline-flex items-center justify-center text-sm font-bold font-serif text-foreground select-none">
                N
              </span>
              Notion
            </h2>
            <p className="text-xs text-foreground-muted mt-1">
              Quick access to your workspace &amp; pages
            </p>
          </div>
          <Button variant="primary" className="text-xs py-1.5 px-3 flex items-center gap-1.5" onClick={() => setShowPageModal(true)}>
            <Plus size={15}/> Add Page
          </Button>
        </div>

        {/* Workspace card */}
        <WorkspaceCard workspace={workspace} onEdit={()=>setShowWsModal(true)}/>

        {/* Pages grid */}
        {pages.length === 0 ? (
          <div className="text-center py-16 text-foreground-muted">
            <Globe size={36} className="mx-auto mb-3 opacity-40"/>
            <p className="font-semibold text-foreground">No quick links yet</p>
            <p className="text-xs text-foreground-muted mt-1 max-w-xs mx-auto leading-relaxed">Save individual Notion pages for instant access</p>
            <Button variant="primary" className="mt-4 text-xs py-2 px-4 inline-flex items-center gap-1.5" onClick={()=>setShowPageModal(true)}>
              <Plus size={14}/> Add your first page
            </Button>
          </div>
        ) : (
          <>
            <p className="text-[10px] font-bold text-foreground-muted mb-3 uppercase tracking-wider select-none font-heading">
              Quick Links · {pages.length}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {pages.map(p => (
                <PageCard key={p.id} page={p} onDelete={deletePage} onEdit={setEditPage}/>
              ))}
              {/* Add card */}
              <div 
                onClick={()=>setShowPageModal(true)} 
                className="p-4 rounded-xl cursor-pointer bg-transparent border-2 border-dashed border-[var(--glass-border)] flex flex-col items-center justify-center gap-2 min-h-[148px] text-foreground-muted hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors duration-150 select-none"
              >
                <Plus size={22}/>
                <span className="text-xs font-semibold font-heading">Add page</span>
              </div>
            </div>
          </>
        )}

        {/* Modals */}
        {showWsModal  && <WorkspaceModal initial={workspace}    onSave={saveWorkspace} onClose={()=>setShowWsModal(false)}/>}
        {showPageModal && <PageModal                             onSave={addPage}       onClose={()=>setShowPageModal(false)}/>}
        {editPage     && <PageModal initial={editPage}          onSave={updatePage}    onClose={()=>setEditPage(null)}/>}
      </div>
    </PageTransition>
  )
}
