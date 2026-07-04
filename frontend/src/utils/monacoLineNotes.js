export const LINE_NOTES_VISIBLE_KEY = 'workspace-line-notes-visible'

export function getLineNotesVisible() {
  try {
    return localStorage.getItem(LINE_NOTES_VISIBLE_KEY) !== 'false'
  } catch {
    return true
  }
}

export function setLineNotesVisible(visible) {
  try {
    localStorage.setItem(LINE_NOTES_VISIBLE_KEY, visible ? 'true' : 'false')
  } catch { /* ignore */ }
}

function measureZoneHeight(domNode, min = 36) {
  domNode.style.visibility = 'hidden'
  domNode.style.position = 'absolute'
  document.body.appendChild(domNode)
  const h = Math.max(min, domNode.getBoundingClientRect().height + 4)
  document.body.removeChild(domNode)
  domNode.style.visibility = ''
  domNode.style.position = ''
  return h
}

function buildZoneDom({
  lineNum,
  text,
  isEditing,
  editValue,
  onEditChange,
  onSave,
  onCancel,
  onStartEdit,
}) {
  const wrap = document.createElement('div')
  wrap.className = 'monaco-line-note-zone'

  const label = document.createElement('div')
  label.className = 'monaco-line-note-label'
  label.textContent = isEditing ? `Note · L${lineNum}` : `L${lineNum}`

  if (isEditing) {
    const ta = document.createElement('textarea')
    ta.className = 'monaco-line-note-input'
    ta.value = editValue ?? ''
    ta.placeholder = 'Explain this line…'
    ta.rows = 3
    ta.addEventListener('input', e => onEditChange(e.target.value))
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onSave()
      }
      if (e.key === 'Escape') onCancel()
    })

    const actions = document.createElement('div')
    actions.className = 'monaco-line-note-actions'

    const saveBtn = document.createElement('button')
    saveBtn.type = 'button'
    saveBtn.className = 'monaco-line-note-save'
    saveBtn.textContent = 'Save'
    saveBtn.addEventListener('click', onSave)

    const cancelBtn = document.createElement('button')
    cancelBtn.type = 'button'
    cancelBtn.className = 'monaco-line-note-cancel'
    cancelBtn.textContent = 'Cancel'
    cancelBtn.addEventListener('click', onCancel)

    actions.append(saveBtn, cancelBtn)
    wrap.append(label, ta, actions)
    requestAnimationFrame(() => ta.focus())
  } else {
    const body = document.createElement('div')
    body.className = 'monaco-line-note-body'
    body.textContent = text
    wrap.append(label, body)
    wrap.addEventListener('click', e => {
      e.stopPropagation()
      onStartEdit()
    })
  }

  return wrap
}

/**
 * Renders line notes as Monaco view zones directly below the corresponding code lines.
 */
export function syncLineNoteViewZones(editor, {
  lineNotes = {},
  editingLine = null,
  editValue = '',
  onEditChange,
  onSave,
  onCancel,
  onStartEdit,
  zoneIdsRef,
  visible = true,
}) {
  if (!editor) return

  const clearZones = (accessor) => {
    ;(zoneIdsRef.current || []).forEach(id => accessor.removeZone(id))
    zoneIdsRef.current = []
  }

  if (!visible && editingLine == null) {
    editor.changeViewZones(clearZones)
    return
  }

  const lines = new Set()
  if (visible) {
    Object.entries(lineNotes)
      .filter(([, t]) => t?.trim())
      .forEach(([ln]) => lines.add(Number(ln)))
  }
  if (editingLine != null) lines.add(editingLine)

  editor.changeViewZones(accessor => {
    clearZones(accessor)

    ;[...lines].sort((a, b) => a - b).forEach(lineNum => {
      const isEditing = editingLine === lineNum
      const text = lineNotes[String(lineNum)] || ''
      if (!isEditing && !text.trim()) return

      const domNode = buildZoneDom({
        lineNum,
        text,
        isEditing,
        editValue,
        onEditChange,
        onSave: () => onSave(lineNum),
        onCancel,
        onStartEdit: () => onStartEdit(lineNum),
      })

      const heightInPx = measureZoneHeight(domNode, isEditing ? 108 : 36)
      const id = accessor.addZone({
        afterLineNumber: lineNum,
        heightInPx,
        domNode,
        suppressMouseDown: false,
      })
      zoneIdsRef.current.push(id)
    })
  })
}

/** Line decorations: subtle marker — glyphs stay visible even when note bodies are hidden. */
export function buildLineNoteDecorations(lineNotes = {}, { showGlyphs = true, notesVisible = true } = {}) {
  if (!showGlyphs) return []
  return Object.entries(lineNotes)
    .filter(([, text]) => text?.trim())
    .map(([ln]) => ({
      range: { startLineNumber: Number(ln), endLineNumber: Number(ln), startColumn: 1, endColumn: 1 },
      options: {
        isWholeLine: false,
        linesDecorationsClassName: visibleLineDecorationClass(notesVisible),
        glyphMarginClassName: 'pattern-line-glyph',
      },
    }))
}

export function visibleLineDecorationClass(visible) {
  return visible ? 'pattern-line-has-note' : 'pattern-line-has-note-hidden'
}