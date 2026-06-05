import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../utils/api'
import {
  FolderOpen, Upload, Download, Trash2, FileText,
  FileImage, File, Search, Tag, Info, X, CheckCircle, Eye,
  ZoomIn, ZoomOut, RotateCw, Sparkles, Loader2, Lock, Unlock
} from 'lucide-react'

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
  const [modal, setModal]         = useState(null)   // upload modal
  const [viewer, setViewer]       = useState(null)   // { doc, blobUrl, type, textContent? }
  const [viewerLoading, setViewerLoading] = useState(false)
  const [imgZoom, setImgZoom]     = useState(1)
  const [imgRotation, setImgRotation] = useState(0)
  const [toast, setToast]         = useState(null)
  const [analyzingId, setAnalyzingId] = useState(null)
  const fileRef = useRef()
  const confirmPinRef = useRef(null)

  // Vault PIN lock/unlock states
  const [isUnlocked, setIsUnlocked] = useState(false)
  const [hasPin, setHasPin]         = useState(false)
  const [pinLoading, setPinLoading] = useState(true)
  const [pinInput, setPinInput]     = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [errorMsg, setErrorMsg]     = useState('')
  const [organizing, setOrganizing] = useState(false)

  useEffect(() => {
    async function checkVault() {
      try {
        const res = await api.getVaultStatus()
        setHasPin(res.has_pin)
      } catch (err) {
        console.error('Failed to get vault status:', err)
      } finally {
        setPinLoading(false)
      }
    }
    checkVault()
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
      // Auto-analyze right after upload if it's a PDF or text file
      const t = modal.file.type || ''
      if (t.includes('pdf') || t.startsWith('text/') || t.includes('json')) {
        setAnalyzingId(uploaded.id)
        try {
          const res = await api.analyzeDocument(uploaded.id)
          setDocs(d => d.map(x => x.id === uploaded.id ? res.document : x))
          showToast(`✨ AI tagged: ${res.tags?.slice(0, 3).join(', ')}`)
        } catch { /* AI optional — don't block */ }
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

      // For text-like files, read as text so we can display in a <pre>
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
      // Update local state with the refreshed document from server
      setDocs(d => d.map(x => x.id === doc.id ? res.document : x))
      showToast(`✨ AI tagged: ${res.tags?.slice(0, 3).join(', ')}`)
    } catch (e) {
      showToast(e?.message || 'AI analysis failed', false)
    }
    setAnalyzingId(null)
  }

  const verifyPin = async (pinValue) => {
    setErrorMsg('')
    if (pinValue.length !== 4 || !/^\d+$/.test(pinValue)) {
      setErrorMsg('PIN must be 4 digits')
      return
    }
    try {
      const res = await api.verifyVaultPin({ pin: pinValue })
      if (res.ok) {
        setIsUnlocked(true)
        setPinInput('')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Incorrect PIN')
      setPinInput('')
    }
  }

  const setPin = async (pinValue, confirmValue) => {
    setErrorMsg('')
    if (pinValue.length !== 4 || !/^\d+$/.test(pinValue)) {
      setErrorMsg('PIN must be 4 digits')
      return
    }
    if (pinValue !== confirmValue) {
      setErrorMsg('PINs do not match')
      return
    }
    try {
      const res = await api.setVaultPin({ pin: pinValue })
      if (res.ok) {
        setHasPin(true)
        setIsUnlocked(true)
        setPinInput('')
        setConfirmPin('')
        showToast('Vault PIN set successfully!')
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to set PIN')
    }
  }

  const handleVerifyPin = async (e) => {
    if (e) e.preventDefault()
    await verifyPin(pinInput)
  }

  const handleSetPin = async (e) => {
    if (e) e.preventDefault()
    await setPin(pinInput, confirmPin)
  }

  const handlePinInputChange = (e) => {
    const val = e.target.value.replace(/\D/g, '')
    setPinInput(val)
    if (val.length === 4) {
      if (hasPin) {
        verifyPin(val)
      } else {
        setTimeout(() => {
          confirmPinRef.current?.focus()
        }, 10)
      }
    }
  }

  const handleConfirmPinInputChange = (e) => {
    const val = e.target.value.replace(/\D/g, '')
    setConfirmPin(val)
    if (val.length === 4) {
      setPin(pinInput, val)
    }
  }

  const handleLockVault = () => {
    setIsUnlocked(false)
    setPinInput('')
    setConfirmPin('')
    setErrorMsg('')
    setDocs([])
  }

  const handleAutoOrganize = async () => {
    setOrganizing(true)
    try {
      const res = await api.autoOrganizeDocuments()
      setDocs(res.documents)
      showToast(res.message || 'Vault successfully organized by AI!')
    } catch (err) {
      showToast(err.message || 'Failed to organize vault', false)
    } finally {
      setOrganizing(false)
    }
  }

  const visible = docs.filter(d =>
    (filter === 'All' || d.category === filter) &&
    (!search || d.original_name.toLowerCase().includes(search.toLowerCase()) ||
      d.description?.toLowerCase().includes(search.toLowerCase()))
  )

  if (pinLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 size={36} className="animate-spin text-purple-500" />
      </div>
    )
  }

  if (!isUnlocked) {
    return (
      <div className="flex flex-col items-center justify-center p-6 min-h-[500px] animate-fade-in">
        <div className="w-full max-w-sm rounded-2xl p-8 shadow-2xl transition-all"
             style={{ 
               background: 'var(--surface)', 
               border: '1px solid var(--glass-border)',
               boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 0 40px rgba(139, 92, 246, 0.05)'
             }}>
          
          <div className="flex flex-col items-center gap-3 mb-6 text-center">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-1"
                 style={{ 
                   background: 'rgba(168, 85, 247, 0.1)', 
                   border: '1.5px solid rgba(168, 85, 247, 0.3)',
                   boxShadow: '0 0 20px rgba(168, 85, 247, 0.15)'
                 }}>
              <Lock className="text-purple-400" size={26} />
            </div>
            <h2 className="text-xl font-bold text-white">
              {hasPin ? 'Unlock Document Vault' : 'Set Up Vault PIN'}
            </h2>
            <p className="text-zinc-400 text-xs px-4">
              {hasPin 
                ? 'Enter your 4-digit PIN to access your secure documents.'
                : 'Configure a secure 4-digit PIN to encrypt and lock your vault.'}
            </p>
          </div>

          <form onSubmit={hasPin ? handleVerifyPin : handleSetPin} className="flex flex-col gap-4">
            <div>
              <label className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider block mb-1.5">
                {hasPin ? 'Enter PIN' : 'Choose PIN'}
              </label>
              <input 
                type="password"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={handlePinInputChange}
                placeholder="••••"
                className="w-full text-center tracking-[1em] py-3 text-lg font-bold bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-purple-500 transition-colors"
              />
            </div>

            {!hasPin && (
              <div>
                <label className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider block mb-1.5">
                  Confirm PIN
                </label>
                <input 
                  type="password"
                  maxLength={4}
                  ref={confirmPinRef}
                  value={confirmPin}
                  onChange={handleConfirmPinInputChange}
                  placeholder="••••"
                  className="w-full text-center tracking-[1em] py-3 text-lg font-bold bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-purple-500 transition-colors"
                />
              </div>
            )}

            {errorMsg && (
              <p className="text-red-500 text-xs text-center font-medium mt-1 animate-pulse">
                ⚠️ {errorMsg}
              </p>
            )}

            <button 
              type="submit"
              disabled={pinInput.length !== 4 || (!hasPin && confirmPin.length !== 4)}
              className="w-full mt-4 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white py-3 rounded-xl text-sm font-semibold transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-lg"
              style={{ boxShadow: '0 4px 16px rgba(168, 85, 247, 0.3)' }}
            >
              <Unlock size={14} />
              {hasPin ? 'Unlock Vault' : 'Activate Vault'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-white text-sm transition-all
          ${toast.ok ? 'bg-green-600' : 'bg-red-600'}`}>
          <CheckCircle size={16} /> {toast.msg}
        </div>
      )}

      <div className="flex items-center gap-3 mb-6">
        <FolderOpen className="text-purple-400" size={28} />
        <div>
          <h1 className="text-2xl font-bold text-white">Document Vault</h1>
          <p className="text-zinc-400 text-sm">Securely store your important files</p>
        </div>
        
        <div className="ml-auto flex items-center gap-2">
          {/* AI Organize Button */}
          <button 
            onClick={handleAutoOrganize} 
            disabled={organizing || docs.length === 0}
            className="flex items-center gap-1.5 text-xs font-bold py-2 px-3.5 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ 
              background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', 
              color: '#fff', 
              boxShadow: '0 2px 10px var(--accent-glow)' 
            }}
            title="Use AI to automatically classify and tag all documents"
          >
            {organizing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            AI Organize
          </button>

          {/* Lock Vault Button */}
          <button 
            onClick={handleLockVault}
            className="flex items-center justify-center p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white rounded-xl border border-zinc-700 transition-colors cursor-pointer"
            title="Lock Vault"
          >
            <Lock size={16} />
          </button>

          <button onClick={openPicker}
            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer">
            <Upload size={16} /> Upload File
          </button>
        </div>
        <input ref={fileRef} type="file" className="hidden" onChange={onFilePicked} />
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap mb-4">
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setFilter(c)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors
              ${filter === c ? 'bg-purple-600 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'}`}>
            {c}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search documents…"
          className="w-full pl-9 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500" />
      </div>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={openPicker}
        className={`border-2 border-dashed rounded-2xl p-8 mb-6 text-center cursor-pointer transition-colors
          ${dragging ? 'border-purple-400 bg-purple-900/20' : 'border-zinc-700 hover:border-zinc-500'}`}>
        <Upload size={32} className="mx-auto mb-2 text-zinc-500" />
        <p className="text-zinc-400 text-sm">Drag & drop a file here, or <span className="text-purple-400 underline">browse</span></p>
        <p className="text-zinc-600 text-xs mt-1">All file types supported</p>
      </div>

      {/* Stats */}
      <div className="flex gap-4 mb-6 text-sm text-zinc-400">
        <span>{docs.length} documents</span>
        <span>•</span>
        <span>{fmt_size(docs.reduce((s, d) => s + (d.file_size || 0), 0))} total</span>
      </div>

      {/* File grid with AI organize loading state */}
      <div style={{ position: 'relative', minHeight: '300px' }}>
        {organizing && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 rounded-2xl"
               style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(10px)', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
            <Loader2 size={36} className="animate-spin" style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>AI is organizing your document vault...</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Classifying files, generating descriptions, and assigning tags</span>
          </div>
        )}

        {visible.length === 0 ? (
          <div className="text-center py-16 text-zinc-500">
            <FolderOpen size={48} className="mx-auto mb-3 opacity-30" />
            <p>No documents yet. Upload your first file!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map(doc => {
            const Icon = mime_icon(doc.file_type)
            return (
              <div key={doc.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 hover:border-purple-700 transition-colors group">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-900/40 flex items-center justify-center flex-shrink-0">
                    <Icon size={20} className="text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate" title={doc.original_name}>
                      {doc.original_name}
                    </p>
                    <p className="text-zinc-500 text-xs">{fmt_size(doc.file_size || 0)}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-xs bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Tag size={10} /> {doc.category}
                  </span>
                  {doc.description && (
                    <span className="text-xs text-zinc-500 truncate flex items-center gap-1" title={doc.description}>
                      <Info size={10} /> {doc.description.slice(0, 24)}{doc.description.length > 24 ? '…' : ''}
                    </span>
                  )}
                </div>
                <p className="text-zinc-600 text-xs mt-2">
                  {new Date(doc.uploaded_at).toLocaleDateString()}
                </p>
                <div className="mt-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  {is_previewable(doc.file_type) && (
                    <button onClick={() => doPreview(doc)}
                      className="flex items-center justify-center gap-1 bg-purple-900/50 hover:bg-purple-700 text-purple-300 hover:text-white text-xs py-1.5 px-2 rounded-lg transition-colors">
                      <Eye size={13} /> Open
                    </button>
                  )}
                  <button onClick={() => doAnalyze(doc)} disabled={analyzingId === doc.id}
                    title="Let AI read and auto-tag this document"
                    className="flex items-center justify-center gap-1 bg-zinc-800 hover:bg-violet-700/60 text-zinc-400 hover:text-violet-300 text-xs py-1.5 px-2 rounded-lg transition-colors disabled:opacity-60">
                    {analyzingId === doc.id
                      ? <Loader2 size={13} className="animate-spin" />
                      : <Sparkles size={13} />}
                    {analyzingId === doc.id ? 'Analysing…' : 'AI Tag'}
                  </button>
                  <button onClick={() => doDownload(doc)}
                    className="flex items-center justify-center gap-1 bg-zinc-800 hover:bg-purple-700 text-zinc-300 hover:text-white text-xs py-1.5 px-2 rounded-lg transition-colors">
                    <Download size={13} />
                  </button>
                  <button onClick={() => doDelete(doc.id)}
                    className="p-1.5 bg-zinc-800 hover:bg-red-700/50 text-zinc-500 hover:text-red-400 rounded-lg transition-colors">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      </div>

      {/* ── Document Viewer Modal ───────────────────────────────────────── */}
      {(viewer || viewerLoading) && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[1100] flex flex-col" onClick={closeViewer}>
          {/* Toolbar */}
          <div className="flex items-center gap-3 px-4 py-3 bg-zinc-900/95 border-b border-zinc-800 flex-shrink-0"
               onClick={e => e.stopPropagation()}>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-medium truncate">{viewer?.doc.original_name}</p>
              <p className="text-zinc-500 text-xs">{viewer?.doc.category} · {fmt_size(viewer?.doc.file_size || 0)}</p>
            </div>
            {/* Image controls */}
            {viewer?.type.startsWith('image/') && (
              <div className="flex items-center gap-1">
                <button onClick={() => setImgZoom(z => Math.max(0.25, z - 0.25))}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors" title="Zoom out">
                  <ZoomOut size={16} />
                </button>
                <span className="text-zinc-400 text-xs w-12 text-center">{Math.round(imgZoom * 100)}%</span>
                <button onClick={() => setImgZoom(z => Math.min(4, z + 0.25))}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors" title="Zoom in">
                  <ZoomIn size={16} />
                </button>
                <button onClick={() => setImgRotation(r => (r + 90) % 360)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors" title="Rotate">
                  <RotateCw size={16} />
                </button>
                <div className="w-px h-5 bg-zinc-700 mx-1" />
              </div>
            )}
            <button onClick={() => viewer && doDownload(viewer.doc)}
              className="flex items-center gap-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 px-3 py-1.5 rounded-lg text-xs transition-colors">
              <Download size={14} /> Download
            </button>
            <button onClick={closeViewer}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors">
              <X size={18} />
            </button>
          </div>

          {/* Content area */}
          <div className="flex-1 overflow-auto flex items-center justify-center p-4"
               onClick={e => e.stopPropagation()}>
            {viewerLoading && (
              <div className="flex flex-col items-center gap-3 text-zinc-500">
                <div className="w-8 h-8 border-2 border-zinc-700 border-t-purple-500 rounded-full animate-spin" />
                <p className="text-sm">Opening file…</p>
              </div>
            )}

            {!viewerLoading && viewer && (
              <>
                {/* PDF */}
                {viewer.type.includes('pdf') && (
                  <iframe
                    src={viewer.blobUrl}
                    className="w-full rounded-xl border border-zinc-700"
                    style={{ height: 'calc(100vh - 120px)' }}
                    title={viewer.doc.original_name}
                  />
                )}

                {/* Image */}
                {viewer.type.startsWith('image/') && (
                  <div className="overflow-auto max-w-full max-h-full">
                    <img
                      src={viewer.blobUrl}
                      alt={viewer.doc.original_name}
                      style={{
                        transform: `scale(${imgZoom}) rotate(${imgRotation}deg)`,
                        transformOrigin: 'center center',
                        transition: 'transform 0.2s ease',
                        maxWidth: '80vw',
                        maxHeight: 'calc(100vh - 140px)',
                        borderRadius: '12px',
                        display: 'block',
                      }}
                    />
                  </div>
                )}

                {/* Text / Code / JSON */}
                {viewer.textContent !== null && (
                  <div className="w-full max-w-5xl h-full">
                    <pre className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 text-zinc-300 text-xs leading-relaxed overflow-auto whitespace-pre-wrap break-words"
                         style={{ maxHeight: 'calc(100vh - 140px)' }}>
                      {viewer.textContent}
                    </pre>
                  </div>
                )}

                {/* Unsupported in viewer */}
                {!viewer.type.includes('pdf') && !viewer.type.startsWith('image/') && viewer.textContent === null && (
                  <div className="text-center text-zinc-500">
                    <File size={56} className="mx-auto mb-4 opacity-30" />
                    <p className="text-sm mb-1">Preview not available for this file type</p>
                    <p className="text-xs text-zinc-600">{viewer.type || 'unknown type'}</p>
                    <button onClick={() => doDownload(viewer.doc)}
                      className="mt-4 flex items-center gap-2 mx-auto bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl text-sm transition-colors">
                      <Download size={15} /> Download to open
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Upload modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[1100] flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-white font-semibold text-lg">Upload Document</h2>
              <button onClick={() => setModal(null)} className="text-zinc-500 hover:text-white">
                <X size={20} />
              </button>
            </div>
            {modal.file ? (
              <div className="bg-zinc-800 rounded-xl p-3 mb-4 flex items-center gap-3">
                <FileText size={20} className="text-purple-400" />
                <div>
                  <p className="text-white text-sm">{modal.file.name}</p>
                  <p className="text-zinc-500 text-xs">{fmt_size(modal.file.size)}</p>
                </div>
              </div>
            ) : (
              <p className="text-zinc-500 text-sm mb-4">No file selected</p>
            )}
            <div className="space-y-3">
              <div>
                <label className="text-zinc-400 text-xs block mb-1">Category</label>
                <select value={modal.category}
                  onChange={e => setModal(m => ({ ...m, category: e.target.value }))}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500">
                  {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-zinc-400 text-xs block mb-1">Description (optional)</label>
                <input value={modal.description}
                  onChange={e => setModal(m => ({ ...m, description: e.target.value }))}
                  placeholder="e.g. Software Engineer Resume 2025"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 placeholder-zinc-600" />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              {!modal.file && (
                <button onClick={() => fileRef.current?.click()}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-2 rounded-xl text-sm transition-colors">
                  Choose File
                </button>
              )}
              <button onClick={doUpload} disabled={!modal.file || uploading}
                className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white py-2 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2">
                {uploading ? <><span className="animate-spin">⟳</span> Uploading…</> : <><Upload size={14} /> Upload</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
