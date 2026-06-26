import { useState, useEffect, useRef, useCallback } from 'react'
import { Search, ArrowRight, Loader2, X } from 'lucide-react'
import { api } from '../utils/api'
import { resolveSearchTarget, SEARCH_TYPE_META } from '../constants/searchTypes'

const MIN_QUERY = 2

export default function GlobalSearch({ setActive }) {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(0)
  const inputRef = useRef(null)
  const wrapRef = useRef(null)
  const debounceRef = useRef(null)

  const expand = useCallback(() => {
    setExpanded(true)
    requestAnimationFrame(() => {
      setTimeout(() => inputRef.current?.focus(), 280)
    })
  }, [])

  const collapse = useCallback(() => {
    setExpanded(false)
    setOpen(false)
    setQuery('')
    setResults([])
    setSelected(0)
    inputRef.current?.blur()
  }, [])

  useEffect(() => {
    const key = 'greenroom_search_indexed'
    if (sessionStorage.getItem(key)) return
    api.reindex()
      .then(() => sessionStorage.setItem(key, '1'))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        if (!expanded) expand()
        else inputRef.current?.focus()
        setOpen(true)
      }
      if (e.key === 'Escape' && expanded) {
        e.preventDefault()
        collapse()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded, expand, collapse])

  useEffect(() => {
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) collapse()
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [collapse])

  const runSearch = useCallback(async (q) => {
    const trimmed = q.trim()
    if (trimmed.length < MIN_QUERY) {
      setResults([])
      setSelected(0)
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const { results: apiResults } = await api.search(trimmed)
      setResults((apiResults || []).map(r => ({
        id: r.id,
        type: r.type,
        title: r.title,
        snippet: r.snippet || '',
      })))
      setSelected(0)
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!expanded) return undefined
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => runSearch(query), 180)
    return () => clearTimeout(debounceRef.current)
  }, [query, runSearch, expanded])

  const activate = (result) => {
    const { page, itemId } = resolveSearchTarget(result)
    if (itemId != null) {
      sessionStorage.setItem('search_jump', JSON.stringify({
        type: result.type,
        id: itemId,
        title: result.title,
      }))
    } else {
      sessionStorage.removeItem('search_jump')
    }
    setActive(page)
    collapse()
  }

  const onKeyDown = (e) => {
    setOpen(true)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected(s => Math.min(s + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected(s => Math.max(s - 1, 0))
    } else if (e.key === 'Enter' && results[selected]) {
      e.preventDefault()
      activate(results[selected])
    }
  }

  return (
    <div
      ref={wrapRef}
      className={`relative flex flex-col items-end transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        expanded ? 'w-[min(340px,calc(100vw-11rem))]' : 'w-auto'
      }`}
    >
      {expanded ? (
        <div
          className={`apple-glass flex items-center gap-2 rounded-2xl px-2 py-2 w-full border-none transition-all duration-300 ${
            open && query ? 'ring-1 ring-[rgba(var(--accent-rgb),0.2)]' : ''
          }`}
        >
          <span className="shrink-0 flex items-center justify-center w-7 h-7 rounded-lg bg-accent/15 text-accent">
            <Search size={14} />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => { setQuery(e.target.value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Search everything…"
            className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-foreground-muted"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="hidden sm:inline-flex shrink-0 items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono text-foreground-muted border border-[var(--apple-glass-border-subtle)] bg-foreground/[0.04]">
            ⌘K
          </kbd>
          <button
            type="button"
            onClick={collapse}
            className="shrink-0 flex items-center justify-center w-7 h-7 rounded-lg border-none cursor-pointer text-foreground-muted hover:text-foreground hover:bg-foreground/[0.06] transition-colors"
            title="Close search"
            aria-label="Close search"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={expand}
          className="apple-glass flex items-center gap-2 rounded-2xl px-3 py-2 border-none cursor-pointer transition-all hover:ring-1 hover:ring-[rgba(var(--accent-rgb),0.15)]"
          title="Search (⌘K)"
          aria-label="Search"
          aria-expanded={false}
        >
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-accent/15 text-accent">
            <Search size={14} />
          </span>
        </button>
      )}

      {expanded && open && query.trim().length >= MIN_QUERY && (
        <div className="absolute top-full right-0 mt-2 w-full min-w-[300px] apple-glass-elevated rounded-2xl overflow-hidden shadow-lg max-h-[min(360px,50vh)] overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-foreground-muted">
              <Loader2 size={14} className="animate-spin" /> Searching…
            </div>
          )}
          {!loading && results.length === 0 && (
            <p className="py-8 text-center text-xs text-foreground-muted">No results for &ldquo;{query}&rdquo;</p>
          )}
          {!loading && results.map((r, i) => {
            const typeLabel = SEARCH_TYPE_META[r.type]?.label || r.type
            return (
              <button
                key={`${r.type}-${r.id ?? r.page}-${r.title}`}
                type="button"
                onClick={() => activate(r)}
                onMouseEnter={() => setSelected(i)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left border-none cursor-pointer transition-colors ${
                  i === selected ? 'bg-accent/10' : 'hover:bg-foreground/[0.04]'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{r.title}</p>
                  {r.snippet && (
                    <p className="text-[11px] text-foreground-muted truncate mt-0.5">{r.snippet}</p>
                  )}
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider text-accent/70 shrink-0 px-1.5 py-0.5 rounded-md bg-accent/8">
                  {typeLabel}
                </span>
                <ArrowRight size={13} className="text-foreground-muted shrink-0 opacity-50" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}