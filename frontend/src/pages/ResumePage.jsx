import { useEffect, useState, useRef, useCallback } from 'react'
import { api, invalidateCache } from '../utils/api'
import { useToast } from '../components/Toast'
import { Upload, FileText, Download, Trash2, Loader2, Plus } from 'lucide-react'
import { PremiumPanel, PremiumButton, PremiumToolbar } from '../components/premium/PremiumUI'

function formatSize(bytes) {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return iso
  }
}

function isPdfResume(r) {
  return r?.file_type === 'application/pdf' || r?.original_name?.toLowerCase().endsWith('.pdf')
}

export default function ResumePage() {
  const toast = useToast()
  const [resumes, setResumes] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const inputRef = useRef(null)
  const previewBlobRef = useRef(null)

  const selected = resumes.find(r => r.id === selectedId) || null

  const load = useCallback(async () => {
    try {
      invalidateCache('/resumes')
      const data = await api.getResumes()
      const list = Array.isArray(data) ? data : []
      setResumes(list)
      setSelectedId(prev => {
        if (prev && list.some(r => r.id === prev)) return prev
        return list[0]?.id ?? null
      })
    } catch (err) {
      toast.error(err?.message || 'Failed to load resumes')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    let cancelled = false
    async function loadPreview() {
      if (previewBlobRef.current) {
        URL.revokeObjectURL(previewBlobRef.current)
        previewBlobRef.current = null
      }
      setPreviewUrl(null)
      if (!selected || !isPdfResume(selected)) return
      try {
        const blob = await api.fetchResumeBlob(selected.id)
        if (cancelled) return
        const url = URL.createObjectURL(blob)
        previewBlobRef.current = url
        setPreviewUrl(url)
      } catch { /* preview unavailable */ }
    }
    loadPreview()
    return () => {
      cancelled = true
      if (previewBlobRef.current) URL.revokeObjectURL(previewBlobRef.current)
    }
  }, [selected])

  const uploadFiles = async (fileList) => {
    const files = [...(fileList || [])].filter(f =>
      /\.(pdf|doc|docx)$/i.test(f.name) ||
      ['application/pdf', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(f.type)
    )
    if (!files.length) {
      toast.error('Upload PDF or Word files (.pdf, .doc, .docx)')
      return
    }
    setUploading(true)
    let last = null
    try {
      for (const file of files) {
        last = await api.uploadResume(file)
      }
      await load()
      if (last) setSelectedId(last.id)
      toast.success(files.length === 1 ? 'Resume uploaded' : `${files.length} resumes uploaded`)
    } catch (err) {
      toast.error(err?.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    uploadFiles(e.dataTransfer.files)
  }

  const remove = async (id) => {
    try {
      await api.deleteResume(id)
      const next = resumes.filter(r => r.id !== id)
      setResumes(next)
      if (selectedId === id) setSelectedId(next[0]?.id ?? null)
      toast.success('Resume removed')
    } catch (err) {
      toast.error(err?.message || 'Failed to delete')
    }
  }

  const downloadResume = async (r) => {
    try {
      const blob = await api.fetchResumeBlob(r.id)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = r.original_name || 'resume.pdf'
      a.click()
    } catch (err) {
      toast.error(err?.message || 'Download failed')
    }
  }

  return (
    <PremiumPanel>
      <PremiumToolbar>
        <p className="text-xs text-[var(--lc-text-muted)] hidden sm:block">
          {resumes.length} resume{resumes.length !== 1 ? 's' : ''} stored
        </p>
        <div className="flex items-center gap-2 ml-auto">
          <PremiumButton onClick={() => inputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Add Resume
          </PremiumButton>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.doc,.docx,application/pdf"
            multiple
            className="hidden"
            onChange={e => { uploadFiles(e.target.files); e.target.value = '' }}
          />
        </div>
      </PremiumToolbar>

      <div className="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-2 gap-5 min-h-[480px]">
        {/* Resume list */}
        <div className="flex flex-col gap-3">
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-5 flex items-center justify-center gap-3 transition-all cursor-pointer shrink-0 ${
              dragOver
                ? 'border-[var(--lc-tag-active-border)] bg-[var(--lc-highlight-bg)]'
                : 'border-[var(--lc-border-strong)] hover:border-[var(--lc-accent-ring)] hover:bg-[var(--lc-overlay)]'
            }`}
          >
            <Upload size={18} className="text-[var(--lc-indigo-light)]" />
            <span className="text-xs text-[var(--lc-text-secondary)]">Drop files here or click to add · PDF / Word · max 10 MB each</span>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 size={24} className="animate-spin text-[var(--lc-indigo)]" />
            </div>
          ) : resumes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--lc-border-strong)] py-14 text-center text-[var(--lc-text-muted)] text-sm">
              No resumes yet — upload your first one above
            </div>
          ) : (
            <div className="flex flex-col gap-2 overflow-y-auto max-h-[520px] pr-1">
              {resumes.map(r => (
                <div
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`lc-problem-row group !py-3 !px-4 ${
                    selectedId === r.id ? 'border-[var(--lc-tag-active-border)] bg-[var(--lc-highlight-bg)]' : ''
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--lc-indigo-dim)] border border-[var(--lc-tag-active-border)] flex items-center justify-center text-[var(--lc-indigo-light)] shrink-0">
                    <FileText size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--lc-text)] truncate">{r.original_name}</p>
                    <p className="text-[10px] text-[var(--lc-text-muted)] mt-0.5">
                      {formatSize(r.file_size)} · {formatDate(r.uploaded_at)}
                      {!isPdfResume(r) && <span className="ml-1 text-[var(--lc-text-faint)]">· Word doc</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); downloadResume(r) }}
                      className="p-2 rounded-lg text-[var(--lc-text-muted)] hover:text-[var(--lc-text)] hover:bg-[var(--lc-overlay-hover)] border-none cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Download"
                    >
                      <Download size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); remove(r.id) }}
                      className="p-2 rounded-lg text-[var(--lc-text-muted)] hover:text-[var(--lc-rose)] hover:bg-[var(--lc-danger-hover-bg)] border-none cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Preview pane */}
        <div className="rounded-2xl border border-[var(--lc-border)] bg-[var(--lc-toolbar-bg)] overflow-hidden flex flex-col min-h-[360px]">
          <div className="px-4 py-2.5 border-b border-[var(--lc-border)] flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)]">Preview</span>
            {selected && (
              <span className="text-[10px] text-[var(--lc-text-muted)] truncate">{selected.original_name}</span>
            )}
          </div>
          {previewUrl ? (
            <iframe title="Resume preview" src={previewUrl} className="flex-1 w-full border-none min-h-[400px]" />
          ) : selected && !isPdfResume(selected) ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center text-[var(--lc-text-muted)]">
              <FileText size={32} className="opacity-40" />
              <p className="text-sm">Word document — download to open</p>
              <button type="button" onClick={() => downloadResume(selected)} className="lc-btn-ghost text-xs mt-2">
                <Download size={13} /> Download
              </button>
            </div>
          ) : selected ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center text-[var(--lc-text-faint)]">
              <Loader2 size={20} className="animate-spin text-[var(--lc-indigo)]" />
              <p className="text-xs">Loading preview…</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center text-[var(--lc-text-faint)]">
              <FileText size={28} className="opacity-30" />
              <p className="text-xs">Select a resume to preview</p>
            </div>
          )}
        </div>
      </div>
    </PremiumPanel>
  )
}