import { Highlighter, Lightbulb } from 'lucide-react'

export function HighlightColorDot({ color, colorMeta, size = 10 }) {
  const swatch = colorMeta(color).swatch
  return (
    <span
      className="inline-block rounded-full shrink-0 ring-1 ring-black/10"
      style={{ width: size, height: size, backgroundColor: swatch }}
    />
  )
}

export default function WorkspaceHighlightNotes({
  highlights,
  activeHighlight,
  showHlForm,
  newHlColor,
  setNewHlColor,
  newHlDesc,
  setNewHlDesc,
  colorMeta,
  highlightColors,
  onOpenHighlight,
  onRemoveHighlight,
  onUpdateHighlightDesc,
  onSaveNewHighlight,
  onCancelNewHighlight,
  setActiveHighlight,
}) {
  return (
    <>
      {activeHighlight && !showHlForm && (
        <div
          className="p-3 rounded-xl border-2"
          style={{ borderColor: `${colorMeta(activeHighlight.color).swatch}55`, background: `${colorMeta(activeHighlight.color).swatch}12` }}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <HighlightColorDot color={activeHighlight.color} colorMeta={colorMeta} size={12} />
              <span className="ws-label text-[10px] font-bold uppercase tracking-wider">Learning note</span>
            </div>
            <button type="button" onClick={() => onRemoveHighlight(activeHighlight.id)} className="text-red-400 text-[10px] font-bold shrink-0">
              Delete
            </button>
          </div>
          <textarea
            className="ws-textarea w-full min-h-[88px] text-xs resize-none focus:outline-none leading-relaxed rounded-lg p-2"
            value={activeHighlight.description}
            onChange={e => setActiveHighlight(h => ({ ...h, description: e.target.value }))}
            onBlur={e => onUpdateHighlightDesc(activeHighlight.id, e.target.value)}
            placeholder="What does this do? When to use it?"
          />
          <p className="ws-muted text-[9px] mt-1.5">Click the highlight in the editor to jump back to it</p>
        </div>
      )}

      {showHlForm && (
        <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/8">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-500 mb-1 flex items-center gap-1">
            <Lightbulb size={12} /> New thing you learned
          </p>
          <p className="ws-muted text-[9px] mb-3">Selection is highlighted in the editor — write your note below</p>
          <p className="ws-muted text-[9px] mb-2">Pick a highlight color</p>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {highlightColors.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setNewHlColor(c.id)}
                className={`w-7 h-7 rounded-lg border-2 transition ${newHlColor === c.id ? 'border-white scale-110' : 'border-transparent opacity-80 hover:opacity-100'}`}
                style={{ backgroundColor: c.swatch }}
                title={c.label}
              />
            ))}
          </div>
          <textarea
            className="ws-textarea w-full min-h-[80px] text-xs rounded-lg p-2 resize-none focus:outline-none focus:border-amber-500/40"
            value={newHlDesc}
            onChange={e => setNewHlDesc(e.target.value)}
            placeholder="e.g. two pointers — shrink window when constraint breaks"
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            <button type="button" onClick={onSaveNewHighlight} className="text-xs font-bold text-amber-500">Save note</button>
            <button type="button" onClick={onCancelNewHighlight} className="ws-muted text-xs">Cancel</button>
          </div>
        </div>
      )}

      <div>
        <p className="ws-label text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Highlighter size={12} /> Learning notes ({highlights.length})
        </p>
        {highlights.length === 0 ? (
          <p className="ws-muted text-xs leading-relaxed">
            Select code, click <strong>Highlight & learn</strong>, pick a color, and write what it does.
          </p>
        ) : (
          <ul className="space-y-2">
            {highlights.map(hl => (
              <li key={hl.id}>
                <button
                  type="button"
                  onClick={() => onOpenHighlight(hl)}
                  className={`ws-highlight-card w-full text-left p-2.5 rounded-xl border transition flex items-start gap-2.5 ${
                    activeHighlight?.id === hl.id
                      ? 'border-[var(--lc-indigo-light,var(--accent))]/40 bg-[var(--lc-highlight-bg,var(--accent-light))]'
                      : 'hover:bg-[var(--lc-overlay-hover,var(--glass-hover))]'
                  }`}
                >
                  <HighlightColorDot color={hl.color} colorMeta={colorMeta} size={10} />
                  <p className="ws-body text-xs line-clamp-3 flex-1">{hl.description || 'No note yet'}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}