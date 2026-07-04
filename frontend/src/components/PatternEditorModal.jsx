import { useState, useRef, useEffect, useCallback } from 'react'
import Editor, { useMonaco } from '@monaco-editor/react'
import { useTheme, isDarkTheme } from '../hooks/useTheme'
import { api } from '../utils/api'
import {
  syncLineNoteViewZones, buildLineNoteDecorations,
  getLineNotesVisible, setLineNotesVisible,
} from '../utils/monacoLineNotes'
import { useToast } from './Toast'
import { DifficultyBadge } from './premium/PremiumUI'
import {
  X, Copy, Check, Trash2, ChevronLeft, ChevronRight, BookOpen,
  MessageSquarePlus, PanelRightOpen, PanelRightClose, Highlighter, Eye, EyeOff,
} from 'lucide-react'
import WorkspaceHighlightNotes from './WorkspaceHighlightNotes'

const LANGS = [
  { id: 'python', label: 'Python' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'go', label: 'Go' },
]

const LANG_COLORS = {
  python: '#3b82f6', cpp: '#06b6d4', java: '#f97316',
  javascript: '#eab308', typescript: '#3b82f6', go: '#06b6d4',
}

const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: 'Yellow', swatch: '#facc15' },
  { id: 'green', label: 'Green', swatch: '#4ade80' },
  { id: 'blue', label: 'Blue', swatch: '#60a5fa' },
  { id: 'pink', label: 'Pink', swatch: '#f472b6' },
  { id: 'orange', label: 'Orange', swatch: '#fb923c' },
  { id: 'purple', label: 'Purple', swatch: '#a78bfa' },
]

const DARK_THEME = {
  base: 'vs-dark', inherit: true,
  rules: [
    { token: '', foreground: 'cdd6f4' },
    { token: 'comment', foreground: '6272a4', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'cba6f7', fontStyle: 'bold' },
    { token: 'string', foreground: 'a6e3a1' },
    { token: 'number', foreground: 'fab387' },
    { token: 'function', foreground: '89b4fa' },
  ],
  colors: {
    'editor.background': '#11162a',
    'editor.foreground': '#cdd6f4',
    'editor.lineHighlightBackground': '#1d233c',
    'editorLineNumber.foreground': '#585b70',
    'editorLineNumber.activeForeground': '#7C6CFF',
    'editorCursor.foreground': '#7C6CFF',
    'editorGlyphMargin.background': '#0e1220',
  },
}

function parseLineNotes(raw) {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw
  try { return JSON.parse(raw) } catch { return {} }
}

function parseHighlights(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try { return JSON.parse(raw) } catch { return [] }
}

function posInRange(pos, range) {
  if (!pos || !range) return false
  const { lineNumber: ln, column: col } = pos
  const { startLineNumber: sl, startColumn: sc, endLineNumber: el, endColumn: ec } = range
  if (ln < sl || ln > el) return false
  if (ln === sl && col < sc) return false
  if (ln === el && col > ec) return false
  return true
}

function newHighlightId() {
  return `hl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
}

export default function PatternEditorModal({ pattern, folders = [], onClose, onSaved, onDeleted }) {
  const toast = useToast()
  const { theme } = useTheme() || {}
  const monaco = useMonaco()
  const monacoTheme = isDarkTheme(theme) ? 'pattern-mocha' : 'light'

  const [draft, setDraft] = useState(() => ({
    ...pattern,
    line_notes: parseLineNotes(pattern.line_notes),
    highlights: parseHighlights(pattern.highlights),
    language: pattern.language || 'python',
  }))
  const [panelOpen, setPanelOpen] = useState(true)
  const [cursorLine, setCursorLine] = useState(1)
  const [cursorCol, setCursorCol] = useState(1)
  const [copied, setCopied] = useState(false)
  const lineNoteInputRef = useRef('')
  const [editingLine, setEditingLine] = useState(null)
  const [saving, setSaving] = useState(false)
  const [activeHighlight, setActiveHighlight] = useState(null)
  const [newHlColor, setNewHlColor] = useState('yellow')
  const [newHlDesc, setNewHlDesc] = useState('')
  const [pendingSelection, setPendingSelection] = useState(null)
  const [showHlForm, setShowHlForm] = useState(false)
  const [editorReady, setEditorReady] = useState(false)
  const [lineNotesVisible, setLineNotesVisibleState] = useState(getLineNotesVisible)

  const editorRef = useRef(null)
  const lineDecoRef = useRef([])
  const hlDecoRef = useRef([])
  const lineZoneIdsRef = useRef([])
  const saveTimer = useRef(null)
  const lineNotesRef = useRef(draft.line_notes)
  const highlightsRef = useRef(draft.highlights)

  useEffect(() => { lineNotesRef.current = draft.line_notes }, [draft.line_notes])
  useEffect(() => { highlightsRef.current = draft.highlights }, [draft.highlights])

  useEffect(() => {
    if (!monaco) return
    monaco.editor.defineTheme('pattern-mocha', DARK_THEME)
    if (isDarkTheme(theme)) monaco.editor.setTheme('pattern-mocha')
  }, [monaco, theme])

  const applyAllDecorations = useCallback((editor, notes, highlights, notesVisible = true) => {
    if (!editor) return

    lineDecoRef.current = editor.deltaDecorations(
      lineDecoRef.current,
      buildLineNoteDecorations(notes, { notesVisible }),
    )

    const hlDecos = (highlights || []).map(hl => ({
      range: hl.range,
      options: {
        inlineClassName: `pattern-hl-${hl.color || 'yellow'}`,
        hoverMessage: [{ value: hl.description || 'Learning note' }],
        stickiness: 1,
      },
    }))
    hlDecoRef.current = editor.deltaDecorations(hlDecoRef.current, hlDecos)
  }, [])

  useEffect(() => {
    applyAllDecorations(editorRef.current, draft.line_notes, draft.highlights, lineNotesVisible)
  }, [draft.line_notes, draft.highlights, lineNotesVisible, applyAllDecorations])

  useEffect(() => {
    syncLineNoteViewZones(editorRef.current, {
      lineNotes: draft.line_notes,
      editingLine,
      editValue: lineNoteInputRef.current,
      onEditChange: (v) => { lineNoteInputRef.current = v },
      onSave: (lineNum) => {
        setLineNote(lineNum, lineNoteInputRef.current)
        lineNoteInputRef.current = ''
        setEditingLine(null)
        toast.success(`Note saved on line ${lineNum}`)
      },
      onCancel: () => {
        lineNoteInputRef.current = ''
        setEditingLine(null)
      },
      onStartEdit: (lineNum) => {
        lineNoteInputRef.current = draft.line_notes[String(lineNum)] || ''
        setEditingLine(lineNum)
        editorRef.current?.revealLineInCenter(lineNum)
      },
      zoneIdsRef: lineZoneIdsRef,
      visible: lineNotesVisible,
    })
  }, [draft.line_notes, editingLine, editorReady, lineNotesVisible, toast])

  const toggleLineNotesVisible = () => {
    const next = !lineNotesVisible
    setLineNotesVisibleState(next)
    setLineNotesVisible(next)
  }

  const persist = useCallback((patch) => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async () => {
      setSaving(true)
      try {
        const updated = await api.updateCodingPattern(draft.id, patch)
        setDraft(prev => ({
          ...prev,
          ...updated,
          line_notes: parseLineNotes(updated.line_notes),
          highlights: parseHighlights(updated.highlights),
        }))
        onSaved?.(updated)
      } catch {
        toast.error('Failed to save')
      } finally {
        setSaving(false)
      }
    }, 600)
  }, [draft.id, onSaved, toast])

  const updateField = (field, value) => {
    setDraft(prev => ({ ...prev, [field]: value }))
    persist({ [field]: value })
  }

  const setLineNote = (lineNum, text) => {
    const key = String(lineNum)
    const next = { ...draft.line_notes }
    if (text?.trim()) next[key] = text.trim()
    else delete next[key]
    setDraft(prev => ({ ...prev, line_notes: next }))
    persist({ line_notes: next })
  }

  const setHighlights = (next) => {
    setDraft(prev => ({ ...prev, highlights: next }))
    persist({ highlights: next })
  }

  const openHighlight = (hl) => {
    setActiveHighlight(hl)
    setShowHlForm(false)
    setPendingSelection(null)
    setPanelOpen(true)
    if (hl?.range) editorRef.current?.revealRangeInCenter(hl.range)
  }

  const startHighlightFromSelection = () => {
    const editor = editorRef.current
    if (!editor) return
    const sel = editor.getSelection()
    const model = editor.getModel()
    if (!sel || sel.isEmpty() || !model) {
      toast.warning('Select text in the editor first')
      return
    }
    const text = model.getValueInRange(sel)
    if (!text.trim()) {
      toast.warning('Select text in the editor first')
      return
    }
    setPendingSelection({
      text: text.trim(),
      range: {
        startLineNumber: sel.startLineNumber,
        startColumn: sel.startColumn,
        endLineNumber: sel.endLineNumber,
        endColumn: sel.endColumn,
      },
    })
    setNewHlDesc('')
    setNewHlColor('yellow')
    setShowHlForm(true)
    setActiveHighlight(null)
    setPanelOpen(true)
  }

  const saveNewHighlight = () => {
    if (!pendingSelection || !newHlDesc.trim()) {
      toast.warning('Add a short description of what you learned')
      return
    }
    const hl = {
      id: newHighlightId(),
      text: pendingSelection.text,
      color: newHlColor,
      description: newHlDesc.trim(),
      range: pendingSelection.range,
    }
    const next = [...draft.highlights, hl]
    setHighlights(next)
    openHighlight(hl)
    setShowHlForm(false)
    setPendingSelection(null)
    toast.success('Learning note added')
  }

  const updateHighlightDesc = (id, description) => {
    const next = draft.highlights.map(h => h.id === id ? { ...h, description } : h)
    setHighlights(next)
    if (activeHighlight?.id === id) setActiveHighlight(prev => ({ ...prev, description }))
  }

  const removeHighlight = (id) => {
    const next = draft.highlights.filter(h => h.id !== id)
    setHighlights(next)
    if (activeHighlight?.id === id) setActiveHighlight(null)
    setShowHlForm(false)
  }

  const addNoteForCursor = () => {
    lineNoteInputRef.current = draft.line_notes[String(cursorLine)] || ''
    setEditingLine(cursorLine)
    editorRef.current?.revealLineInCenter(cursorLine)
  }

  const langColor = LANG_COLORS[draft.language] || '#6366f1'
  const colorMeta = id => HIGHLIGHT_COLORS.find(c => c.id === id) || HIGHLIGHT_COLORS[0]

  const handleDelete = async () => {
    if (!confirm('Delete this pattern?')) return
    try {
      await api.deleteCodingPattern(draft.id)
      onDeleted?.(draft.id)
      onClose()
      toast.success('Pattern deleted')
    } catch {
      toast.error('Failed to delete')
    }
  }

  const copyCode = () => {
    navigator.clipboard.writeText(draft.code || '')
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="pattern-editor-overlay fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-md" onClick={onClose} />
      <div
        className="pattern-editor-shell relative flex flex-col w-full max-w-[1400px] h-[92vh] rounded-2xl overflow-hidden border border-[var(--glass-border)] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <header className="shrink-0 flex items-center gap-3 px-4 sm:px-5 h-14 border-b border-[var(--glass-border)] bg-[var(--glass)]">
          <div className="flex-1 min-w-0 flex items-center gap-3">
            <input
              className="flex-1 min-w-0 bg-transparent border-none outline-none font-heading text-lg sm:text-xl font-bold text-foreground truncate"
              value={draft.name}
              onChange={e => setDraft(p => ({ ...p, name: e.target.value }))}
              onBlur={e => updateField('name', e.target.value)}
              placeholder="Pattern name"
            />
            {folders.length > 0 ? (
              <select
                value={draft.folder_id || folders[0]?.id || ''}
                onChange={e => updateField('folder_id', Number(e.target.value))}
                className="hidden sm:block text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] shrink-0 bg-[var(--glass)] border border-[var(--border)] rounded-lg px-2 py-1 cursor-pointer focus:outline-none"
                title="Folder"
              >
                {folders.map(f => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            ) : (
              <span className="hidden sm:inline text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] shrink-0">
                {draft.folder_name || draft.category || 'General'}
              </span>
            )}
            <DifficultyBadge difficulty={draft.difficulty} />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={() => setPanelOpen(o => !o)} className="pattern-editor-icon-btn" title="Toggle panel">
              {panelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
            </button>
            <button type="button" onClick={copyCode} className="pattern-editor-icon-btn" title="Copy code">
              {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
            </button>
            <button type="button" onClick={handleDelete} className="pattern-editor-icon-btn hover:text-red-400" title="Delete">
              <Trash2 size={16} />
            </button>
            <button type="button" onClick={onClose} className="pattern-editor-icon-btn" title="Close">
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="shrink-0 flex items-center gap-2 px-4 h-10 border-b border-[var(--glass-border)] bg-[var(--glass)]/60 text-xs flex-wrap">
          <select
            value={draft.language}
            onChange={e => updateField('language', e.target.value)}
            className="rounded-lg px-2 py-1 font-bold border outline-none cursor-pointer"
            style={{ backgroundColor: `${langColor}18`, borderColor: `${langColor}40`, color: langColor }}
          >
            {LANGS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <div className="flex-1" />
          <button
            type="button"
            onClick={startHighlightFromSelection}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-amber-500 hover:bg-amber-500/10 transition"
          >
            <Highlighter size={14} />
            <span className="hidden sm:inline">Highlight & learn</span>
          </button>
          <button
            type="button"
            onClick={addNoteForCursor}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-[var(--accent)] hover:bg-[var(--accent-light)] transition"
          >
            <MessageSquarePlus size={14} />
            <span className="hidden sm:inline">Line note</span>
          </button>
          <button
            type="button"
            onClick={toggleLineNotesVisible}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold transition ${
              lineNotesVisible
                ? 'text-[var(--lc-text-secondary,var(--text-secondary))] hover:bg-[var(--lc-overlay-hover,var(--glass-hover))]'
                : 'text-[var(--lc-indigo-light,var(--accent))] bg-[var(--lc-highlight-bg,var(--accent-light))]'
            }`}
            title={lineNotesVisible ? 'Hide inline line notes' : 'Show inline line notes'}
          >
            {lineNotesVisible ? <EyeOff size={14} /> : <Eye size={14} />}
            <span className="hidden sm:inline">{lineNotesVisible ? 'Hide notes' : 'Show notes'}</span>
          </button>
        </div>

        <div className="flex-1 flex min-h-0 relative">
          <div className="flex-1 min-w-0 min-h-0">
            <Editor
              height="100%"
              language={draft.language}
              value={draft.code || ''}
              theme={monacoTheme}
              onChange={v => {
                setDraft(p => ({ ...p, code: v ?? '' }))
                persist({ code: v ?? '' })
              }}
              onMount={editor => {
                editorRef.current = editor
                setEditorReady(true)
                applyAllDecorations(editor, draft.line_notes, draft.highlights)

                editor.onDidChangeCursorPosition(e => {
                  setCursorLine(e.position.lineNumber)
                  setCursorCol(e.position.column)
                })

                editor.onMouseDown(e => {
                  const line = e.target.position?.lineNumber
                  const pos = e.target.position

                  if (line && (e.target.type === 2 || e.target.type === 3)) {
                    lineNoteInputRef.current = lineNotesRef.current[String(line)] || ''
                    setEditingLine(line)
                    editor.revealLineInCenter(line)
                    return
                  }

                  if (pos && (e.target.type === 6 || e.target.type === 7)) {
                    const hit = highlightsRef.current.find(hl => posInRange(pos, hl.range))
                    if (hit) {
                      e.event.preventDefault()
                      openHighlight(hit)
                    }
                  }
                })
              }}
              options={{
                fontSize: 14,
                fontFamily: "'JetBrains Mono', monospace",
                fontLigatures: true,
                lineHeight: 24,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                padding: { top: 16, bottom: 16 },
                lineNumbers: 'on',
                glyphMargin: true,
                renderLineHighlight: 'line',
                tabSize: 4,
                wordWrap: 'on',
                smoothScrolling: true,
                automaticLayout: true,
                bracketPairColorization: { enabled: true },
                guides: { indentation: true },
                scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
              }}
            />
          </div>

          <aside
            className={`pattern-editor-panel workspace-notes-panel shrink-0 flex flex-col border-l border-[var(--lc-border,var(--glass-border))] transition-all duration-300 ease-out overflow-hidden ${
              panelOpen ? 'w-[300px] sm:w-[360px]' : 'w-0 border-l-0'
            }`}
          >
            {panelOpen && (
              <>
                <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-[var(--lc-border,var(--border))]">
                  <span className="ws-label text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <BookOpen size={13} /> Notes
                  </span>
                  <button type="button" onClick={() => setPanelOpen(false)} className="ws-muted hover:text-[var(--lc-text,var(--text))] p-1">
                    <ChevronRight size={16} />
                  </button>
                </div>
                <div className="workspace-notes-inner flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
                  <WorkspaceHighlightNotes
                    highlights={draft.highlights}
                    activeHighlight={activeHighlight}
                    showHlForm={showHlForm && !!pendingSelection}
                    newHlColor={newHlColor}
                    setNewHlColor={setNewHlColor}
                    newHlDesc={newHlDesc}
                    setNewHlDesc={setNewHlDesc}
                    colorMeta={colorMeta}
                    highlightColors={HIGHLIGHT_COLORS}
                    onOpenHighlight={openHighlight}
                    onRemoveHighlight={removeHighlight}
                    onUpdateHighlightDesc={updateHighlightDesc}
                    onSaveNewHighlight={saveNewHighlight}
                    onCancelNewHighlight={() => { setShowHlForm(false); setPendingSelection(null) }}
                    setActiveHighlight={setActiveHighlight}
                  />

                  <div>
                    <p className="ws-label text-[10px] font-bold uppercase tracking-wider mb-2">Pattern description</p>
                    <textarea
                      className="ws-textarea w-full min-h-[88px] text-sm leading-relaxed resize-none focus:outline-none rounded-xl p-3"
                      value={draft.description || ''}
                      onChange={e => setDraft(p => ({ ...p, description: e.target.value }))}
                      onBlur={e => updateField('description', e.target.value)}
                      placeholder="When to use this pattern…"
                    />
                  </div>
                </div>
              </>
            )}
          </aside>

          {!panelOpen && (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="absolute right-0 top-1/2 -translate-y-1/2 z-10 flex items-center gap-1 px-2 py-3 rounded-l-xl border border-r-0 border-[var(--lc-border,var(--border))] bg-[var(--lc-elevated,var(--surface))] ws-muted hover:text-[var(--lc-text,var(--text))] shadow-lg"
            >
              <ChevronLeft size={14} />
              <BookOpen size={14} />
            </button>
          )}
        </div>

        <footer
          className="shrink-0 flex items-center gap-4 px-4 h-7 text-[10px] font-mono text-white/90 select-none"
          style={{ backgroundColor: langColor }}
        >
          <span className="font-bold uppercase tracking-wider">
            {LANGS.find(l => l.id === draft.language)?.label || draft.language}
          </span>
          <span className="opacity-85">Ln {cursorLine}, Col {cursorCol}</span>
          <span className="opacity-75 hidden sm:inline">
            {draft.highlights.length} highlight{draft.highlights.length !== 1 ? 's' : ''}
          </span>
          <span className="ml-auto opacity-75">{saving ? 'Saving…' : 'Saved'}</span>
        </footer>
      </div>
    </div>
  )
}