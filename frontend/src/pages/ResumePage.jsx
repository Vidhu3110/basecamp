import { useEffect, useState, useRef, useCallback } from 'react'
import { api, invalidateCache } from '../utils/api'
import { consumeSearchJump } from '../hooks/useSearchJump'
import { useToast } from '../components/Toast'
import { Upload, FileText, Download, Trash2, Loader2, Plus, X, Tag } from 'lucide-react'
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

const SUGGESTED_TAGS = ['SWE', 'ML', 'Backend', 'Frontend', 'Data', 'Intern', 'New Grad', 'PM']

function normalizeTags(tags) {
  if (!tags) return []
  if (Array.isArray(tags)) return tags.filter(Boolean)
  try {
    const parsed = JSON.parse(tags)
    return Array.isArray(parsed) ? parsed.filter(Boolean) : []
  } catch {
    return String(tags).split(',').map(t => t.trim()).filter(Boolean)
  }
}

export default function ResumePage() {
  const toast = useToast()
  const [resumes, setResumes] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [tagInput, setTagInput] = useState('')
  const [tagFilter, setTagFilter] = useState('All')
  const [savingTags, setSavingTags] = useState(false)
  const inputRef = useRef(null)
  const previewBlobRef = useRef(null)

  const selected = resumes.find(r => r.id === selectedId) || null

  const load = useCallback(async () => {
    try {
      invalidateCache('/resumes')
      const data = await api.getResumes()
      const list = (Array.isArray(data) ? data : []).map(r => ({ ...r, tags: normalizeTags(r.tags) }))
      setResumes(list)
      const jump = consumeSearchJump('resume')
      if (jump && list.some(r => r.id === jump.id)) {
        setSelectedId(jump.id)
      } else {
        setSelectedId(prev => {
          if (prev && list.some(r => r.id === prev)) return prev
          return list[0]?.id ?? null
        })
      }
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

  const allTags = [...new Set(resumes.flatMap(r => r.tags || []))].sort()

  const updateTags = async (id, tags) => {
    setSavingTags(true)
    try {
      const updated = await api.updateResume(id, { tags })
      const normalized = { ...updated, tags: normalizeTags(updated.tags) }
      setResumes(prev => prev.map(r => (r.id === id ? normalized : r)))
      toast.success('Tags updated')
    } catch (err) {
      toast.error(err?.message || 'Failed to update tags')
    } finally {
      setSavingTags(false)
    }
  }

  const addTag = async (raw) => {
    if (!selected) return
    const tag = raw.trim()
    if (!tag) return
    const next = [...new Set([...(selected.tags || []), tag])]
    if (next.length === (selected.tags || []).length) return
    await updateTags(selected.id, next)
    setTagInput('')
  }

  const removeTag = async (tag) => {
    if (!selected) return
    await updateTags(selected.id, (selected.tags || []).filter(t => t !== tag))
  }

  const filteredResumes = tagFilter === 'All'
    ? resumes
    : resumes.filter(r => (r.tags || []).includes(tagFilter))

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
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <p className="text-xs text-[var(--lc-text-muted)] shrink-0">
            {resumes.length} resume{resumes.length !== 1 ? 's' : ''}
          </p>
          {allTags.length > 0 && (
            <div className="flex gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setTagFilter('All')}
                className={`lc-tag ${tagFilter === 'All' ? 'active' : ''}`}
              >
                All
              </button>
              {allTags.map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTagFilter(t)}
                  className={`lc-tag ${tagFilter === t ? 'active' : ''}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto shrink-0">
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
          ) : filteredResumes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--lc-border-strong)] py-14 text-center text-[var(--lc-text-muted)] text-sm">
              No resumes with tag &ldquo;{tagFilter}&rdquo;
            </div>
          ) : (
            <div className="flex flex-col gap-2 overflow-y-auto max-h-[520px] pr-1">
              {filteredResumes.map(r => (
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
                    {(r.tags || []).length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {r.tags.slice(0, 4).map(t => (
                          <span key={t} className="lc-row-tag">{t}</span>
                        ))}
                        {r.tags.length > 4 && (
                          <span className="lc-row-tag">+{r.tags.length - 4}</span>
                        )}
                      </div>
                    )}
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
          <div className="px-4 py-3 border-b border-[var(--lc-border)] flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--lc-text-faint)]">Preview</span>
              {selected && (
                <span className="text-[10px] text-[var(--lc-text-muted)] truncate">{selected.original_name}</span>
              )}
            </div>
            {selected && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 flex-wrap min-h-[26px]">
                  <Tag size={12} className="text-[var(--lc-text-faint)] shrink-0" />
                  {(selected.tags || []).map(t => (
                    <span key={t} className="inline-flex items-center gap-1 lc-row-tag">
                      {t}
                      <button
                        type="button"
                        onClick={() => removeTag(t)}
                        disabled={savingTags}
                        className="p-0 border-none bg-transparent cursor-pointer text-[var(--lc-text-muted)] hover:text-[var(--lc-rose)]"
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                  {!(selected.tags || []).length && (
                    <span className="text-[10px] text-[var(--lc-text-faint)]">No tags yet</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    className="lc-search flex-1 !py-2 !text-xs"
                    placeholder="Add tag…"
                    value={tagInput}
                    disabled={savingTags}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addTag(tagInput)
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    disabled={savingTags || !tagInput.trim()}
                    className="lc-btn-ghost !text-xs shrink-0"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {SUGGESTED_TAGS.filter(t => !(selected.tags || []).includes(t)).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addTag(t)}
                      disabled={savingTags}
                      className="lc-tag"
                    >
                      + {t}
                    </button>
                  ))}
                </div>
              </div>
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