import { getJarvisContext } from '../stores/jarvisContextStore'

function getSettings() {
  try { return JSON.parse(localStorage.getItem('jarvis_settings') || '{}') } catch { return {} }
}

export function buildJarvisContext() {
  const ctx = getJarvisContext()
  const s   = getSettings()

  return {
    activeModule: ctx.activeModule,

    activeFile: (s.ctxCode !== false) && ctx.activeFile?.name ? {
      name:         ctx.activeFile.name,
      language:     ctx.activeFile.language,
      content:      (ctx.activeFile.content || '').slice(0, 4000),
      cursorLine:   ctx.activeFile.cursorLine,
      cursorCol:    ctx.activeFile.cursorCol,
      selectedText: (ctx.activeFile.selectedText || '').slice(0, 1000),
    } : null,

    activeLeetCodeProblem: (s.ctxLeetcode !== false) && ctx.activeLeetCodeProblem ? {
      title:        ctx.activeLeetCodeProblem.title,
      difficulty:   ctx.activeLeetCodeProblem.difficulty,
      language:     ctx.activeLeetCodeProblem.language,
      userSolution: (ctx.activeLeetCodeProblem.userSolution || '').slice(0, 4000),
    } : null,

    activeKanbanCard: (s.ctxKanban !== false) ? ctx.activeKanbanCard : null,

    clipboardText: (s.ctxClipboard !== false)
      ? (ctx.clipboardText || '').slice(0, 200)
      : '',

    recentErrors: (s.ctxErrors !== false) ? ctx.recentErrors : [],
  }
}
