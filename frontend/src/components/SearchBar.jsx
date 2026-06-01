import { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../utils/api'
import { Search, X, FileText, CheckSquare, BookOpen, PenLine, Code2 } from 'lucide-react'

const TYPE_META = {
  todo:      { label: 'Todo',       icon: CheckSquare, color: 'text-blue-400' },
  note:      { label: 'Note',       icon: FileText,    color: 'text-yellow-400' },
  flashcard: { label: 'Flashcard',  icon: BookOpen,    color: 'text-green-400' },
  journal:   { label: 'Journal',    icon: PenLine,     color: 'text-pink-400' },
  leetcode:  { label: 'LeetCode',   icon: Code2,       color: 'text-orange-400' },
}

export default function SearchBar({ onNavigate }) {
  const [open, setOpen]       = useState(false)
  const [query, setQuery]     = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const inputRef  = useRef()
  const timerRef  = useRef()

  // Cmd+K / Ctrl+K to open
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen(o => !o)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
    else { setQuery(''); setResults([]) }
  }, [open])

  const doSearch = useCallback(async (q) => {
    if (!q || q.length < 2) { setResults([]); return }
    setLoading(true)
    try {
      const data = await api.search(q)
      setResults(data.results || [])
    } catch { setResults([]) }
    setLoading(false)
  }, [])

  const onType = (e) => {
    const q = e.target.value
    setQuery(q)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => doSearch(q), 300)
  }

  const pick = (result) => {
    setOpen(false)
    if (onNavigate) onNavigate(result.type, result.id)
  }

  if (!open) return (
    <button
      onClick={() => setOpen(true)}
      title="Search (⌘K)"
      className="flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-400 hover:text-white px-3 py-1.5 rounded-xl text-sm transition-colors">
      <Search size={14} />
      <span className="hidden sm:inline">Search</span>
      <kbd className="hidden sm:inline text-xs bg-zinc-900 px-1.5 py-0.5 rounded text-zinc-500">⌘K</kbd>
    </button>
  )

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-start justify-center pt-[15vh] p-4"
      onClick={() => setOpen(false)}>
      <div className="bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden"
        onClick={e => e.stopPropagation()}>
        {/* Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800">
          <Search size={18} className="text-zinc-500 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={onType}
            placeholder="Search todos, notes, flashcards, journal…"
            className="flex-1 bg-transparent text-white text-sm placeholder-zinc-500 focus:outline-none"
          />
          {loading && <span className="text-zinc-600 text-xs animate-pulse">Searching…</span>}
          <button onClick={() => setOpen(false)} className="text-zinc-600 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto">
          {results.length === 0 && query.length >= 2 && !loading && (
            <p className="text-zinc-500 text-sm text-center py-8">No results for "{query}"</p>
          )}
          {results.length === 0 && query.length < 2 && (
            <p className="text-zinc-600 text-xs text-center py-8">Type at least 2 characters to search</p>
          )}
          {results.map((r, i) => {
            const meta = TYPE_META[r.type] || { label: r.type, icon: FileText, color: 'text-zinc-400' }
            const Icon = meta.icon
            return (
              <button key={i} onClick={() => pick(r)}
                className="w-full flex items-start gap-3 px-4 py-3 hover:bg-zinc-800 transition-colors text-left border-b border-zinc-800/50 last:border-0">
                <Icon size={16} className={`flex-shrink-0 mt-0.5 ${meta.color}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded bg-zinc-800 ${meta.color}`}>
                      {meta.label}
                    </span>
                    <p className="text-white text-sm font-medium truncate">{r.title}</p>
                  </div>
                  {r.snippet && (
                    <p className="text-zinc-500 text-xs mt-0.5 truncate">{r.snippet}</p>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {results.length > 0 && (
          <div className="px-4 py-2 border-t border-zinc-800 flex items-center gap-4 text-zinc-600 text-xs">
            <span>{results.length} results</span>
            <span>Press <kbd className="bg-zinc-800 px-1 rounded">Esc</kbd> to close</span>
          </div>
        )}
      </div>
    </div>
  )
}
