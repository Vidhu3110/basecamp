import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../utils/api'
import {
  FolderOpen, Upload, Download, Trash2, FileText,
  FileImage, File, Search, Tag, Info, X, CheckCircle, Eye,
  ZoomIn, ZoomOut, RotateCw, Sparkles, Loader2, Lock, Unlock, ShieldCheck
} from 'lucide-react'
import Card from '../components/shared/Card'
import Button from '../components/shared/Button'
import Input from '../components/shared/Input'
import Badge from '../components/shared/Badge'
import PageTransition from '../components/shared/PageTransition'

const CATEGORIES = ['All', 'Resume', 'Certificate', 'ID', 'Academic', 'Finance', 'Medical', 'Other']

const mime_icon = (type = '') => {
  if (!type) return File
  if (type.startsWith('image/')) return FileImage
  if (type.includes('pdf') || type.includes('word') || type.includes('text')) return FileText
  return File
}

const is_previewable = (type = '') =>
  type.startsWith('image/') ||
  type.includes('pdf') ||
  type.startsWith('text/') ||
  type.includes('javascript') ||
  type.includes('json')

const fmt_size = (bytes) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

export default function DocumentsPage() {
  const [docs, setDocs]           = useState([])
  const [filter, setFilter]       = useState('All')
  const [search, setSearch]       = useState('')
  const [dragging, setDragging]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [modal, setModal]         = useState(null)
  const [viewer, setViewer]       = useState(null)
  const [viewerLoading, setViewerLoading] = useState(false)
  const [imgZoom, setImgZoom]     = useState(1)
  const [imgRotation, setImgRotation] = useState(0)
  const [toast, setToast]         = useState(null)
  const [analyzingId, setAnalyzingId] = useState(null)
  const [organizing, setOrganizing] = useState(false)
  const fileRef = useRef()
  const confirmPinRef = useRef(null)

  // Vault PIN state
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [hasPin, setHasPin]         = useState(false)
  const [pinInput, setPinInput]     = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [errorMsg, setErrorMsg]     = useState('')
  const [checkingPin, setCheckingPin] = useState(true)

  // On mount, check if user has a PIN set
  useEffect(() => {
    api.getVaultStatus().then(res => {
      setHasPin(res.has_pin)
      if (!res.has_pin) setIsUnlocked(true)
      setCheckingPin(false)
    }).catch(() => {
      setIsUnlocked(true)
      setCheckingPin(false)
    })
  }, [])

  const load = useCallback(async () => {
    if (!isUnlocked) return
    try { setDocs(await api.getDocuments()) } catch {}
  }, [isUnlocked])

  useEffect(() => { load() }, [load])

  const showToast = (msg, ok = true) => {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 3000)
  }

  const openPicker = () => {
    setModal({ file: null, category: 'Other', description: '' })
    fileRef.current?.click()
  }

  const onFilePicked = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setModal(m => ({ ...m, file }))
  }

  const onDrop = (e) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) setModal({ file, category: 'Other', description: '' })
  }

  const doUpload = async () => {
    if (!modal?.file) return
    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', modal.file)
      form.append('category', modal.category)
      form.append('description', modal.description)
      const uploaded = await api.uploadDocument(form)
      await load()
      showToast('Uploaded!')
      setModal(null)
      const t = modal.file.type || ''
      if (t.includes('pdf') || t.startsWith('text/') || t.includes('json')) {
        setAnalyzingId(uploaded.id)
        try {
          const res = await api.analyzeDocument(uploaded.id)
          setDocs(d => d.map(x => x.id === uploaded.id ? res.document : x))
          showToast(`✨ AI tagged: ${res.tags?.slice(0, 3).join(', ')}`)
        } catch { /* AI optional */ }
        setAnalyzingId(null)
      }
    } catch { showToast('Upload failed', false) }
    setUploading(false)
  }

  const doDownload = async (doc) => {
    try {
      const blob = await api.downloadDocument(doc.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = doc.original_name; a.click()
      URL.revokeObjectURL(url)
    } catch { showToast('Download failed', false) }
  }

  const doPreview = async (doc) => {
    setViewerLoading(true)
    setImgZoom(1); setImgRotation(0)
    try {
      const blob = await api.downloadDocument(doc.id)
      const blobUrl = URL.createObjectURL(blob)
      const type = doc.file_type || ''
      if (type.startsWith('text/') || type.includes('json') || type.includes('javascript')) {
        const textContent = await blob.text()
        setViewer({ doc, blobUrl, type, textContent })
      } else {
        setViewer({ doc, blobUrl, type, textContent: null })
      }
    } catch { showToast('Could not open file', false) }
    setViewerLoading(false)
  }

  const closeViewer = () => {
    if (viewer?.blobUrl) URL.revokeObjectURL(viewer.blobUrl)
    setViewer(null)
  }

  const doDelete = async (id) => {
    if (!confirm('Delete this document?')) return
    await api.deleteDocument(id)
    setDocs(d => d.filter(x => x.id !== id))
    showToast('Deleted')
  }

  const doAnalyze = async (doc) => {
    setAnalyzingId(doc.id)
    try {
      const res = await api.analyzeDocument(doc.id)
      setDocs(d => d.map(x => x.id === doc.id ? res.document : x))
      showToast(`✨ AI tagged: ${res.tags?.slice(0, 3).join(', ')}`)
    } catch (e) {
      showToast(e?.message || 'AI analysis failed', false)
    }
    setAnalyzingId(null)
  }

  // ── PIN logic ────────────────────────────────────────────────────────────────
  const verifyPin = async (pinValue) => {
    setErrorMsg('')
    if (pinValue.length !== 4 || !/^\d+$/.test(pinValue)) {
      setErrorMsg('PIN must be 4 digits'); return
    }
    try {
      const res = await api.verifyVaultPin({ pin: pinValue })
      if (res.ok) { setIsUnlocked(true); setPinInput('') }
    } catch (err) {
      setErrorMsg(err.message || 'Incorrect PIN')
      setPinInput('')
    }
  }

  const setVaultPin = async (pinValue, confirmValue) => {
    setErrorMsg('')
    if (pinValue.length !== 4 || !/^\d+$/.test(pinValue)) {
      setErrorMsg('PIN must be 4 digits'); return
    }
    if (pinValue !== confirmValue) { setErrorMsg('PINs do not match'); return }
    try {
      const res = await api.setVaultPin({ pin: pinValue })
      if (res.ok) {
        setHasPin(true); setIsUnlocked(true)
        setPinInput(''); setConfirmPin('')
        showToast('Vault PIN set successfully!')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to set PIN')
    }
  }

  const handlePinInputChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 4)
    setPinInput(val)
    if (val.length === 4) {
      if (hasPin) verifyPin(val)
      else setTimeout(() => confirmPinRef.current?.focus(), 10)
    }
  }

  const handleConfirmPinInputChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 4)
    setConfirmPin(val)
    if (val.length === 4) setVaultPin(pinInput, val)
  }

  const handleLockVault = () => {
    setIsUnlocked(false); setPinInput(''); setConfirmPin(''); setErrorMsg(''); setDocs([])
  }

  const handleAutoOrganize = async () => {
    setOrganizing(true)
    try {
      const res = await api.autoOrganizeDocuments()
      setDocs(res.documents)
      showToast(res.message || 'Vault organized by AI!')
    } catch (err) {
      showToast(err.message || 'Failed to organize vault', false)
    } finally { setOrganizing(false) }
  }

  const visible = docs.filter(d =>
    (filter === 'All' || d.category === filter) &&
    (!search || d.original_name.toLowerCase().includes(search.toLowerCase()) ||
      d.description?.toLowerCase().includes(search.toLowerCase()))
  )

  // ── Locked screen ───────────────────────────────────────────────────────────
  if (checkingPin) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={32} className="animate-spin text-[var(--accent)]" />
      </div>
    )
  }

  if (!isUnlocked) {
    return (
      <PageTransition pageKey="documents-locked">
        <div className="flex items-center justify-center min-h-[70vh] p-4">
          <Card
            hoverable={false}
            className="w-full max-w-[380px] p-8 text-center flex flex-col items-center bg-[var(--card)] border-[var(--border)] shadow-2xl"
          >
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[var(--accent)] to-indigo-500 flex items-center justify-center shadow-[0_4px_20px_rgba(124,108,255,0.4)] mb-5 select-none">
              <ShieldCheck size={30} className="text-white" />
            </div>
            <h2 className="font-heading font-bold text-lg text-foreground mb-1.5">
              Document Vault
            </h2>
            <p className="text-xs text-foreground-muted mb-6">
              {hasPin ? 'Enter your 4-digit PIN to unlock' : 'Set a PIN to protect your documents'}
            </p>

            {/* PIN dots display */}
            <div className="flex gap-2.5 justify-center mb-6 select-none">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className={`w-3 h-3 rounded-full transition-all duration-150 ${
                  pinInput.length > i 
                    ? 'bg-[var(--accent)] shadow-[0_0_8px_var(--accent)] scale-110' 
                    : 'bg-white/10'
                }`} />
              ))}
            </div>

            <Input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={handlePinInputChange}
              placeholder={hasPin ? '••••' : 'Create PIN'}
              autoFocus
              className="w-full text-center text-xl py-2.5 tracking-[0.5em] mb-3"
            />

            {!hasPin && (
              <>
                {/* Confirm dots */}
                <div className="flex gap-2.5 justify-center mt-2 mb-4 select-none">
                  {[0, 1, 2, 3].map(i => (
                    <div key={i} className={`w-3 h-3 rounded-full transition-all duration-150 ${
                      confirmPin.length > i 
                        ? 'bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.5)] scale-110' 
                        : 'bg-white/10'
                    }`} />
                  ))}
                </div>
                <Input
                  ref={confirmPinRef}
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={confirmPin}
                  onChange={handleConfirmPinInputChange}
                  placeholder="Confirm PIN"
                  className="w-full text-center text-xl py-2.5 tracking-[0.5em] mb-4"
                />
              </>
            )}

            {errorMsg && (
              <p className="text-xs text-rose-400 mb-4">{errorMsg}</p>
            )}

            <Button
              variant="primary"
              onClick={() => hasPin ? verifyPin(pinInput) : setVaultPin(pinInput, confirmPin)}
              className="w-full py-2.5 text-background font-bold text-sm"
            >
              {hasPin ? 'Unlock Vault' : 'Set PIN & Unlock'}
            </Button>

            {!hasPin && (
              <button
                onClick={() => { setIsUnlocked(true) }}
                className="bg-transparent border-none text-foreground-muted hover:text-foreground text-[11px] underline mt-4 cursor-pointer font-sans"
              >
                Skip (no PIN)
              </button>
            )}
          </Card>
        </div>
      </PageTransition>
    )
  }

  // ── Unlocked vault ──────────────────────────────────────────────────────────
  return (
    <PageTransition pageKey="documents-unlocked">
      <div className="max-w-6xl mx-auto">
        {toast && (
          <div className="fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-background text-xs font-bold shadow-2xl animate-fade-in select-none">
            <CheckCircle size={14} /> <span>{toast.msg}</span>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 select-none">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[var(--accent)] to-indigo-500 flex items-center justify-center shadow-[0_0_12px_rgba(124,108,255,0.3)]">
              <FolderOpen size={22} className="text-white" />
            </div>
            <div>
              <h1 className="font-heading font-bold text-2xl text-foreground">Document Vault</h1>
              <p className="text-xs text-foreground-muted">Securely store your important files</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:ml-auto items-center">
            <Button
              variant="glass"
              onClick={handleAutoOrganize}
              disabled={organizing || docs.length === 0}
              className="flex items-center gap-1.5 text-xs py-1.5 px-3 hover:text-white"
            >
              {organizing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} className="text-violet-400" />}
              <span>AI Organize</span>
            </Button>
            {hasPin && (
              <Button
                variant="ghost"
                onClick={handleLockVault}
                title="Lock vault"
                className="flex items-center gap-1.5 text-xs py-1.5 px-3"
              >
                <Lock size={13} /> Lock
              </Button>
            )}
            <Button
              variant="primary"
              onClick={openPicker}
              className="flex items-center gap-1.5 text-xs py-1.5 px-3 text-background font-semibold"
            >
              <Upload size={15} /> Upload
            </Button>
          </div>
          <input ref={fileRef} type="file" className="hidden" onChange={onFilePicked} />
        </div>

        {/* Category filter */}
        <div className="flex gap-1.5 flex-wrap mb-4">
          {CATEGORIES.map(c => {
            const isActive = filter === c
            return (
              <Button
                key={c}
                variant={isActive ? 'primary' : 'glass'}
                onClick={() => setFilter(c)}
                className={`text-xs py-1 px-3.5 rounded-full ${
                  isActive ? 'text-background font-semibold' : 'text-foreground-secondary hover:text-foreground'
                }`}
              >
                {c}
              </Button>
            )
          })}
        </div>

        {/* Search */}
        <div className="relative mb-5">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted pointer-events-none" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search documents…"
            className="pl-9 text-xs py-2 bg-[var(--glass)] border-[var(--glass-border)] placeholder:text-foreground-muted"
          />
        </div>

        {/* Drop zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={openPicker}
          className={`border-2 border-dashed rounded-2xl p-6 mb-5 text-center cursor-pointer transition-colors ${
            dragging 
              ? 'border-[var(--accent)] bg-[var(--accent-glow)]' 
              : 'border-[var(--glass-border)] bg-transparent hover:border-[var(--accent)]/50'
          }`}
        >
          <Upload size={24} className="mx-auto mb-2 text-foreground-muted" />
          <p className="text-xs text-foreground-muted font-sans">
            Drag & drop a file here, or <span className="text-[var(--accent)] underline hover:text-[var(--accent)]/85">browse</span>
          </p>
          <p className="text-[10px] text-foreground-muted opacity-60 mt-1">All file types supported</p>
        </div>

        {/* Stats */}
        <div className="flex gap-2 mb-4 text-[11px] text-foreground-muted font-mono select-none">
          <span>{docs.length} documents</span>
          <span>·</span>
          <span>{fmt_size(docs.reduce((s, d) => s + (d.file_size || 0), 0))} total</span>
        </div>

        {/* File grid */}
        <div className="relative min-h-[300px]">
          {organizing && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/60 backdrop-blur-md">
              <Loader2 size={36} className="animate-spin text-[var(--accent)]" />
              <span className="text-sm text-foreground font-bold font-heading">AI is organizing your vault…</span>
              <span className="text-[10px] text-foreground-muted">Classifying, generating descriptions & tags</span>
            </div>
          )}

          {visible.length === 0 ? (
            <div className="text-center py-16 text-foreground-muted select-none">
              <FolderOpen size={48} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium text-foreground">No documents yet</p>
              <p className="text-xs text-foreground-muted mt-1">Upload your first file to get started!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {visible.map(doc => {
                const Icon = mime_icon(doc.file_type)
                const docTags = (() => {
                  try { return JSON.parse(doc.tags) || [] } catch { return [] }
                })()
                return (
                  <Card
                    key={doc.id}
                    moduleHue="var(--accent)"
                    className="group flex flex-col p-4 rounded-2xl border border-[var(--glass-border-subtle)] hover:border-[var(--accent)] hover:shadow-2xl transition-all duration-300 hover:-translate-y-1.5 bg-[var(--card)] justify-between"
                  >
                    <div>
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[rgba(var(--accent-rgb),0.1)] flex items-center justify-center flex-shrink-0 border border-[rgba(var(--accent-rgb),0.15)]">
                          <Icon size={18} className="text-[var(--accent)]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="color-foreground text-xs font-semibold truncate font-heading" title={doc.original_name}>
                            {doc.original_name}
                          </p>
                          <p className="text-[10px] text-foreground-muted mt-0.5 font-mono">
                            {fmt_size(doc.file_size || 0)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                        <Badge color="var(--accent)" className="text-[9.5px] py-0.5 px-2 rounded-full font-heading flex items-center gap-1 font-bold font-sans">
                          <Tag size={9} /> {doc.category}
                        </Badge>
                      </div>

                      {doc.description && (
                        <p className="text-xs text-foreground-muted mt-2.5 font-sans line-clamp-2 leading-relaxed" title={doc.description}>
                          {doc.description}
                        </p>
                      )}

                      {docTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-3">
                          {docTags.map(t => (
                            <span key={t} className="text-[9px] font-semibold text-foreground-muted font-mono bg-white/5 border border-[var(--border)]/30 px-1.5 py-0.5 rounded-md transition-all hover:text-teal-400 hover:border-teal-500/20">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1.5 pt-3 border-t border-[var(--border)]/30 mt-4 select-none">
                        <p className="text-[9px] text-foreground-muted font-mono opacity-65">
                          {new Date(doc.uploaded_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </p>
                        <Button
                          onClick={e => { e.stopPropagation(); doDelete(doc.id) }}
                          variant="ghost"
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-md text-foreground-muted hover:text-rose-400 bg-transparent hover:bg-white/5"
                          title="Delete Document"
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>

                      <div className="flex gap-1.5 mt-3 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200 select-none">
                        {is_previewable(doc.file_type) && (
                          <Button
                            onClick={() => doPreview(doc)}
                            variant="primary"
                            className="flex-grow flex items-center justify-center gap-1.5 text-[10px] py-1.5 font-semibold text-background rounded-lg"
                          >
                            <Eye size={12} /> Open
                          </Button>
                        )}
                        <Button
                          onClick={() => doAnalyze(doc)}
                          disabled={analyzingId === doc.id}
                          variant="glass"
                          className="flex-grow flex items-center justify-center gap-1 text-[10px] py-1.5 text-foreground-secondary rounded-lg"
                        >
                          {analyzingId === doc.id ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} className="text-violet-400" />}
                          <span>AI Tag</span>
                        </Button>
                        <Button
                          onClick={() => doDownload(doc)}
                          variant="glass"
                          className="p-1.5 text-foreground-muted rounded-lg flex-shrink-0"
                          title="Download File"
                        >
                          <Download size={12} />
                        </Button>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* ── Document Viewer Modal ─────────────────────────────────────────────── */}
        {(viewer || viewerLoading) && (
          <div 
            className="fixed inset-0 bg-black/95 backdrop-blur-md z-[1200] flex flex-col"
            onClick={closeViewer}
          >
            <div 
              className="flex items-center gap-4 px-5 py-3.5 bg-[var(--surface)] border-b border-[var(--border)] flex-shrink-0"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground truncate font-heading">
                  {viewer?.doc.original_name}
                </p>
                <p className="text-[10px] text-foreground-muted mt-0.5">
                  {viewer?.doc.category} · {fmt_size(viewer?.doc.file_size || 0)}
                </p>
              </div>
              {viewer?.type.startsWith('image/') && (
                <div className="flex items-center gap-2 bg-[var(--glass)] border border-[var(--glass-border)] rounded-lg px-2 py-1 select-none">
                  <Button variant="ghost" className="p-1 text-foreground-muted hover:text-foreground" onClick={() => setImgZoom(z => Math.max(0.25, z - 0.25))}><ZoomOut size={14} /></Button>
                  <span className="text-[10px] text-foreground-muted font-mono min-w-[32px] text-center">{Math.round(imgZoom * 100)}%</span>
                  <Button variant="ghost" className="p-1 text-foreground-muted hover:text-foreground" onClick={() => setImgZoom(z => Math.min(4, z + 0.25))}><ZoomIn size={14} /></Button>
                  <div className="w-[1px] h-3 bg-[var(--border)] mx-1" />
                  <Button variant="ghost" className="p-1 text-foreground-muted hover:text-foreground" onClick={() => setImgRotation(r => (r + 90) % 360)}><RotateCw size={14} /></Button>
                </div>
              )}
              <Button 
                onClick={() => viewer && doDownload(viewer.doc)}
                variant="glass"
                className="flex items-center gap-1.5 text-xs py-1.5 px-3 text-foreground-secondary hover:text-white"
              >
                <Download size={14} /> Download
              </Button>
              <Button 
                onClick={closeViewer} 
                variant="ghost" 
                className="p-1.5 text-foreground-muted hover:text-foreground"
              >
                <X size={18} />
              </Button>
            </div>

            <div 
              className="flex-1 overflow-auto flex items-center justify-center p-4"
              onClick={e => e.stopPropagation()}
            >
              {viewerLoading && (
                <div className="flex flex-col items-center gap-2.5 text-foreground-muted select-none">
                  <Loader2 size={32} className="animate-spin text-[var(--accent)]" />
                  <p className="text-xs">Opening file…</p>
                </div>
              )}
              {!viewerLoading && viewer && (
                <>
                  {viewer.type.includes('pdf') && (
                    <iframe 
                      src={viewer.blobUrl} 
                      className="w-full max-w-5xl h-[calc(100vh-140px)] rounded-xl border border-[var(--border)] shadow-2xl" 
                      title={viewer.doc.original_name} 
                    />
                  )}
                  {viewer.type.startsWith('image/') && (
                    <div className="overflow-auto max-w-full max-h-full p-4 flex items-center justify-center">
                      <img 
                        src={viewer.blobUrl} 
                        alt={viewer.doc.original_name}
                        style={{ transform: `scale(${imgZoom}) rotate(${imgRotation}deg)`, transformOrigin: 'center' }} 
                        className="transition-transform duration-200 ease-out max-w-[85vw] max-h-[calc(100vh-160px)] rounded-lg shadow-2xl" 
                      />
                    </div>
                  )}
                  {viewer.textContent !== null && (
                    <div className="w-full max-w-4xl h-full flex items-center justify-center">
                      <pre className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 text-foreground font-mono text-xs leading-relaxed overflow-auto white-space-pre-wrap word-break-break-words max-h-[calc(100vh-160px)] shadow-2xl">
                        {viewer.textContent}
                      </pre>
                    </div>
                  )}
                  {!viewer.type.includes('pdf') && !viewer.type.startsWith('image/') && viewer.textContent === null && (
                    <div className="text-center text-foreground-muted select-none">
                      <File size={56} className="mx-auto mb-4 opacity-30" />
                      <p className="font-semibold text-foreground text-sm">Preview not available</p>
                      <p className="text-xs text-foreground-muted mt-1 opacity-70">{viewer.type || 'unknown type'}</p>
                      <Button 
                        onClick={() => doDownload(viewer.doc)} 
                        variant="primary"
                        className="mt-5 text-xs py-2 px-5 flex items-center gap-1.5 mx-auto font-semibold text-background"
                      >
                        <Download size={14} /> Download to open
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Upload modal */}
        {modal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[1200] flex items-center justify-center p-4">
            <div className="glass-l2 w-full max-w-[420px] p-6 relative flex flex-col gap-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-foreground font-heading">Upload Document</h2>
                <Button variant="ghost" onClick={() => setModal(null)} className="p-1.5 text-foreground-muted hover:text-foreground">
                  <X size={18} />
                </Button>
              </div>
              {modal.file ? (
                <div className="bg-[var(--glass)] border border-[var(--border)] rounded-xl p-3.5 flex items-center gap-3">
                  <FileText size={18} className="text-[var(--accent)] flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate font-heading">{modal.file.name}</p>
                    <p className="text-[10px] text-foreground-muted mt-0.5 font-mono">{fmt_size(modal.file.size)}</p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-foreground-muted">No file selected</p>
              )}
              
              <div className="flex flex-col gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Category</label>
                  <select 
                    value={modal.category} 
                    onChange={e => setModal(m => ({ ...m, category: e.target.value }))}
                    className="input py-2 px-3 text-xs text-foreground border-[var(--border)] w-full outline-none"
                  >
                    {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">Description (optional)</label>
                  <Input 
                    value={modal.description} 
                    onChange={e => setModal(m => ({ ...m, description: e.target.value }))}
                    placeholder="e.g. Software Engineer Resume 2025"
                    className="text-xs py-2" 
                  />
                </div>
              </div>
              
              <div className="flex gap-2.5 mt-2">
                {!modal.file && (
                  <Button 
                    onClick={() => fileRef.current?.click()} 
                    variant="glass"
                    className="flex-1 py-2 text-xs font-semibold text-foreground-secondary"
                  >
                    Choose File
                  </Button>
                )}
                <Button 
                  onClick={doUpload} 
                  disabled={!modal.file || uploading} 
                  variant="primary"
                  className="flex-1 py-2 text-xs font-bold text-background flex items-center justify-center gap-1.5"
                >
                  {uploading ? (
                    <><Loader2 size={14} className="animate-spin" /> Uploading…</>
                  ) : (
                    <><Upload size={14} /> Upload</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
