import { useState, useEffect } from 'react'

// Module-level singleton — no Zustand needed
const _state = {
  activeModule: 'home',
  activeFile: { name: '', language: '', content: '', cursorLine: 1, cursorCol: 1, selectedText: '' },
  activeKanbanCard: null,
  activeLeetCodeProblem: null,
  clipboardText: '',
  recentErrors: [],
}

const _listeners = new Set()

export function getJarvisContext() {
  return { ..._state }
}

export function setJarvisContext(patch) {
  Object.assign(_state, typeof patch === 'function' ? patch(_state) : patch)
  _listeners.forEach(fn => fn({ ..._state }))
}

export function pushJarvisError(error) {
  _state.recentErrors = [error, ..._state.recentErrors].slice(0, 3)
  _listeners.forEach(fn => fn({ ..._state }))
}

export function subscribeJarvisContext(fn) {
  _listeners.add(fn)
  return () => _listeners.delete(fn)
}

// React hook — subscribe to live updates
export function useJarvisContext() {
  const [ctx, setCtx] = useState(() => ({ ..._state }))
  useEffect(() => subscribeJarvisContext(setCtx), [])
  return ctx
}
