import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  useDashboardDark,
  resolveViewBackgroundColor,
  getExcalidrawCanvasState,
  isStrokeInvisibleForTheme,
} from '../hooks/useDashboardDark'
import {
  Download, Upload, X, ChevronLeft, Plus, Loader2, Sparkles,
  Calendar, Palette, Edit3, Trash2, Check, Folder, FileText, Server, GitFork, Layout
} from 'lucide-react'
import { Excalidraw } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { Card, Button, Input, Badge, PageTransition } from '../components/shared'

// Relative time formatting helper
function formatRelativeTime(dateString) {
  if (!dateString) return ''
  try {
    let utcDateString = dateString
    if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
      utcDateString = dateString.replace(' ', 'T') + 'Z'
    }
    const date = new Date(utcDateString)
    const now = new Date()
    const diffMs = now - date
    const diffSec = Math.floor(diffMs / 1000)
    const diffMin = Math.floor(diffSec / 60)
    const diffHour = Math.floor(diffMin / 60)
    const diffDay = Math.floor(diffHour / 24)

    if (diffSec < 60) return 'Just now'
    if (diffMin < 60) return `${diffMin}m ago`
    if (diffHour < 24) return `${diffHour}h ago`
    if (diffDay === 1) return 'Yesterday'
    if (diffDay < 7) return `${diffDay}d ago`
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

const CATEGORY_STYLES = {
  'Sketches': { color: 'text-pink-400 bg-pink-500/10 border-pink-500/20', icon: Palette, hex: '#f472b6' },
  'System Architecture': { color: 'text-sky-400 bg-sky-500/10 border-sky-500/20', icon: Server, hex: '#38bdf8' },
  'Flowcharts': { color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', icon: GitFork, hex: '#34d399' },
  'UI Wireframes': { color: 'text-amber-400 bg-amber-500/10 border-amber-500/20', icon: Layout, hex: '#fbbf24' },
  'General': { color: 'text-purple-400 bg-purple-500/10 border-purple-500/20', icon: Folder, hex: '#a78bfa' },
}

function getCategoryStyle(cat = 'General') {
  const norm = cat.trim()
  if (CATEGORY_STYLES[norm]) return CATEGORY_STYLES[norm]
  
  // Fuzzy match or default
  const lower = norm.toLowerCase()
  if (lower.includes('sketch') || lower.includes('draw') || lower.includes('art')) return CATEGORY_STYLES['Sketches']
  if (lower.includes('arch') || lower.includes('system') || lower.includes('server')) return CATEGORY_STYLES['System Architecture']
  if (lower.includes('flow') || lower.includes('chart') || lower.includes('diagram')) return CATEGORY_STYLES['Flowcharts']
  if (lower.includes('wireframe') || lower.includes('ui') || lower.includes('ux') || lower.includes('design')) return CATEGORY_STYLES['UI Wireframes']
  
  return {
    color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    icon: FileText,
    hex: '#818cf8'
  }
}

const EXCALIDRAW_UI = {
  canvasActions: {
    toggleTheme: false,
    changeViewBackgroundColor: true,
    clearCanvas: true,
    export: { saveFileToDisk: true },
    loadScene: false,
    saveToActiveFile: false,
    saveAsImage: true,
  },
}

const checkElementsChanged = (prev, curr) => {
  if (!prev) return true
  if (prev.length !== curr.length) return true
  for (let i = 0; i < curr.length; i++) {
    if (prev[i].id !== curr[i].id || prev[i].version !== curr[i].version || prev[i].isDeleted !== curr[i].isDeleted) {
      return true
    }
  }
  return false
}

export default function DrawingPage() {
  const toast = useToast()
  const isDark = useDashboardDark()
  const canvasState = getExcalidrawCanvasState(isDark, { includeToolColors: true })
  const excalidrawTheme = canvasState.theme
  const canvasBg = canvasState.viewBackgroundColor

  const [drawings, setDrawings] = useState([])
  const [loading, setLoading] = useState(true)
  const [organizing, setOrganizing] = useState(false)
  const [runtimeError, setRuntimeError] = useState(null)

  // Listen for runtime errors
  useEffect(() => {
    const handleGlobalError = (event) => {
      setRuntimeError(event.message || String(event.error || 'Unknown error'))
    }
    window.addEventListener('error', handleGlobalError)
    window.addEventListener('unhandledrejection', handleGlobalError)
    return () => {
      window.removeEventListener('error', handleGlobalError)
      window.removeEventListener('unhandledrejection', handleGlobalError)
    }
  }, [])

  // Creation modal
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')

  // Rename modal / inline state
  const [renameId, setRenameId] = useState(null)
  const [renameTitle, setRenameTitle] = useState('')

  // Workspace active drawing state
  const [isWorkspace, setIsWorkspace] = useState(false)
  const [activeDrawing, setActiveDrawing] = useState(null)
  const [workspaceTitle, setWorkspaceTitle] = useState('')
  const [saveStatus, setSaveStatus] = useState('Saved') // 'Saved', 'Saving...', 'Unsaved changes', 'Error'
  const [saving, setSaving] = useState(false)

  // Excalidraw integration refs and API
  const [excalidrawAPI, setExcalidrawAPI] = useState(null)
  const lastSavedElementsRef = useRef(null)
  const prevAppStateRef = useRef(null)
  const currentFilesRef = useRef({})
  const currentElementsRef = useRef([])
  const currentAppStateRef = useRef({})
  const saveTimeoutRef = useRef(null)
  const workspaceTitleRef = useRef(workspaceTitle)
  const isDarkRef = useRef(isDark)
  const themeSyncingRef = useRef(false)

  useEffect(() => {
    workspaceTitleRef.current = workspaceTitle
  }, [workspaceTitle])

  useEffect(() => {
    isDarkRef.current = isDark
  }, [isDark])

  const applyCanvasTheme = useCallback((api, { includeToolColors = false } = {}) => {
    if (!api) return
    const state = getExcalidrawCanvasState(isDarkRef.current, { includeToolColors })
    themeSyncingRef.current = true
    api.updateScene({ appState: state })
    requestAnimationFrame(() => {
      themeSyncingRef.current = false
    })
  }, [])

  // Get list of drawings
  const fetchDrawings = useCallback(async () => {
    setLoading(true)
    try {
      const list = await api.getDrawings()
      setDrawings(list)
    } catch (err) {
      toast.error('Failed to load drawings')
    } finally {
      setLoading(false)
    }
  }, [toast])

  // Open existing drawing workspace
  const openDrawingWorkspace = useCallback(async (doc) => {
    try {
      setLoading(true)
      const full = await api.getDrawing(doc.id)
      setWorkspaceTitle(full.title)
      setSaveStatus('Saved')
      setActiveDrawing(full)
      lastSavedElementsRef.current = null
      prevAppStateRef.current = null
      currentFilesRef.current = {}
      currentElementsRef.current = []
      currentAppStateRef.current = {}
      setIsWorkspace(true)
    } catch (err) {
      toast.error('Could not fetch drawing board contents')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    fetchDrawings()
  }, [fetchDrawings])

  // Auto-open drawings passed in from HLD embeds
  useEffect(() => {
    const pending = localStorage.getItem('dashboard_pending_item_select')
    if (pending) {
      localStorage.removeItem('dashboard_pending_item_select')
      openDrawingWorkspace({ id: pending })
    }
  }, [openDrawingWorkspace])

  // Trigger window resize event after workspace transition / pageEnter animation finishes
  // to ensure Excalidraw measures its layout bounding boxes with 100% correct mouse coordinate alignments
  useEffect(() => {
    if (isWorkspace && activeDrawing) {
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'))
      }, 350)
      return () => clearTimeout(timer)
    }
  }, [isWorkspace, activeDrawing])

  // Lock page scroll while workspace is open
  useEffect(() => {
    if (!isWorkspace) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [isWorkspace])

  // Force correct theme after Excalidraw mounts (it may restore stale localStorage tool colors)
  useEffect(() => {
    if (!excalidrawAPI || !isWorkspace) return
    applyCanvasTheme(excalidrawAPI, { includeToolColors: true })
    const t1 = setTimeout(() => applyCanvasTheme(excalidrawAPI), 50)
    const t2 = setTimeout(() => applyCanvasTheme(excalidrawAPI), 200)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [excalidrawAPI, isWorkspace, applyCanvasTheme])

  // Sync when dashboard theme changes at runtime
  useEffect(() => {
    if (!excalidrawAPI || !isWorkspace) return
    applyCanvasTheme(excalidrawAPI, { includeToolColors: true })
  }, [excalidrawAPI, isWorkspace, excalidrawTheme, isDark, applyCanvasTheme])

  const handleExcalidrawAPI = useCallback((api) => {
    setExcalidrawAPI(api)
    applyCanvasTheme(api, { includeToolColors: true })
  }, [applyCanvasTheme])

  // Group drawings by category
  const groupedDrawings = drawings.reduce((groups, item) => {
    const cat = item.category || 'General'
    if (!groups[cat]) groups[cat] = []
    groups[cat].push(item)
    return groups
  }, {})

  // Debounced auto-save triggers database update
  const triggerAutoSave = useCallback(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    setSaveStatus('Unsaved changes')

    saveTimeoutRef.current = setTimeout(async () => {
      if (!activeDrawing) return
      setSaveStatus('Saving...')
      try {
        const elements = currentElementsRef.current
        const appState = currentAppStateRef.current
        const files = currentFilesRef.current
        const contentObj = {
          elements: elements.filter(el => !el.isDeleted),
          appState: {
            viewBackgroundColor: appState.viewBackgroundColor,
            gridSize: appState.gridSize,
          },
          files: files,
        }

        await api.updateDrawing(activeDrawing.id, {
          title: workspaceTitleRef.current.trim() || 'Untitled Board',
          content: JSON.stringify(contentObj)
        })
        lastSavedElementsRef.current = elements
        setSaveStatus('Saved')
      } catch (err) {
        console.error('Failed to auto-save drawing:', err)
        setSaveStatus('Error saving')
      }
    }, 1500)
  }, [activeDrawing])

  // Canvas change handler
  const handleCanvasChange = (elements, appState, files) => {
    const expected = getExcalidrawCanvasState(isDarkRef.current)
    const themeDrifted = appState.theme !== expected.theme
    const bgDrifted = (appState.viewBackgroundColor || '').toLowerCase() !== expected.viewBackgroundColor
    const strokeInvisible = isStrokeInvisibleForTheme(appState.currentItemStrokeColor, isDarkRef.current)

    if ((themeDrifted || bgDrifted || strokeInvisible) && excalidrawAPI && !themeSyncingRef.current) {
      applyCanvasTheme(excalidrawAPI, { includeToolColors: themeDrifted || strokeInvisible })
      return
    }

    currentElementsRef.current = elements
    currentFilesRef.current = files
    currentAppStateRef.current = appState

    if (lastSavedElementsRef.current === null) {
      // Initial render pass
      lastSavedElementsRef.current = elements
      prevAppStateRef.current = {
        viewBackgroundColor: appState.viewBackgroundColor,
        gridSize: appState.gridSize
      }
      return
    }

    const prevElements = lastSavedElementsRef.current
    const elementsChanged = checkElementsChanged(prevElements, elements)

    const bgChanged = prevAppStateRef.current?.viewBackgroundColor !== appState.viewBackgroundColor
    const gridChanged = prevAppStateRef.current?.gridSize !== appState.gridSize
    
    prevAppStateRef.current = {
      viewBackgroundColor: appState.viewBackgroundColor,
      gridSize: appState.gridSize
    }

    if (elementsChanged || bgChanged || gridChanged) {
      setSaveStatus('Unsaved changes')
      triggerAutoSave()
    }
  }

  // Create new drawing
  const createNewDrawing = async (e) => {
    if (e) e.preventDefault()
    if (!newTitle.trim()) return

    try {
      const doc = await api.createDrawing({
        title: newTitle.trim(),
        category: 'General',
        content: JSON.stringify({
          elements: [],
          appState: getExcalidrawCanvasState(isDark, { includeToolColors: true }),
          files: {},
        })
      })
      toast.success('Drawing created!')
      setShowCreateModal(false)
      setNewTitle('')
      
      // Immediately open workspace
      setWorkspaceTitle(doc.title)
      setSaveStatus('Saved')
      setActiveDrawing(doc)
      lastSavedElementsRef.current = null
      prevAppStateRef.current = null
      currentFilesRef.current = {}
      currentElementsRef.current = []
      currentAppStateRef.current = {}
      setIsWorkspace(true)
    } catch (err) {
      toast.error('Failed to create drawing')
    }
  }



  // Close workspace and save unsaved changes synchronously
  const closeWorkspace = async () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    if (saveStatus !== 'Saved' && activeDrawing) {
      setSaving(true)
      try {
        const elements = currentElementsRef.current
        const appState = currentAppStateRef.current
        const files = currentFilesRef.current
        const contentObj = {
          elements: elements.filter(el => !el.isDeleted),
          appState: {
            viewBackgroundColor: appState.viewBackgroundColor,
            gridSize: appState.gridSize,
          },
          files: files,
        }
        await api.updateDrawing(activeDrawing.id, {
          title: workspaceTitle.trim() || 'Untitled Board',
          content: JSON.stringify(contentObj)
        })
        toast.success('Changes saved successfully!')
      } catch (err) {
        toast.error('Failed to save drawing changes')
      } finally {
        setSaving(false)
      }
    }

    setIsWorkspace(false)
    setActiveDrawing(null)
    setWorkspaceTitle('')
    fetchDrawings()
  }

  // Rename drawing title
  const handleRename = async (e) => {
    e.preventDefault()
    if (!renameTitle.trim() || !renameId) return

    try {
      await api.updateDrawing(renameId, { title: renameTitle.trim() })
      toast.success('Drawing renamed')
      setRenameId(null)
      setRenameTitle('')
      fetchDrawings()
    } catch (err) {
      toast.error('Failed to rename drawing')
    }
  }

  // Delete drawing
  const handleDelete = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return
    try {
      await api.deleteDrawing(id)
      toast.success('Drawing deleted')
      fetchDrawings()
    } catch (err) {
      toast.error('Failed to delete drawing')
    }
  }

  // AI categorization
  const handleAIOrganize = async () => {
    if (drawings.length === 0) return
    setOrganizing(true)
    try {
      const updatedList = await api.autoOrganizeDrawings()
      setDrawings(updatedList)
      toast.success('✨ Catalog organized by AI!')
    } catch (err) {
      toast.error(err.message || 'Failed to auto-organize')
    } finally {
      setOrganizing(false)
    }
  }

  // Export Board back to .excalidraw file
  const handleExportExcalidraw = () => {
    if (!activeDrawing) return
    const elements = currentElementsRef.current
    const files = currentFilesRef.current
    const appState = currentAppStateRef.current

    const exportData = {
      type: "excalidraw",
      version: 2,
      source: window.location.origin,
      files: files,
      elements: elements.filter(el => !el.isDeleted),
      appState: {
        viewBackgroundColor: appState.viewBackgroundColor || canvasBg,
        gridSize: appState.gridSize || null,
      }
    }

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${workspaceTitle.trim() || "drawing"}.excalidraw`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Board exported as .excalidraw!")
  }

  // Import Excalidraw file to create a new board
  const handleImportFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target.result)
        let elements = []
        if (data && Array.isArray(data.elements)) {
          elements = data.elements
        } else if (Array.isArray(data)) {
          elements = data
        } else {
          throw new Error("Invalid Excalidraw format")
        }

        const title = file.name.replace(/\.(excalidraw|json)$/i, "") || "Imported Board"
        const contentObj = {
          elements,
          appState: {
            viewBackgroundColor: resolveViewBackgroundColor(data.appState?.viewBackgroundColor, isDark),
            gridSize: data.appState?.gridSize || null,
          },
          files: data.files || {},
        }

        const doc = await api.createDrawing({
          title,
          category: 'General',
          content: JSON.stringify(contentObj)
        })

        toast.success(`Imported "${title}" successfully!`)
        fetchDrawings()
        openDrawingWorkspace(doc)
      } catch (err) {
        console.error("Failed to parse Excalidraw file:", err)
        toast.error("Invalid Excalidraw file. Make sure it contains elements.")
      }
    }
    reader.readAsText(file)
    e.target.value = null
  }

  // Import file directly into open workspace
  const handleImportIntoWorkspace = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result)
        let elements = []
        if (data && Array.isArray(data.elements)) {
          elements = data.elements
        } else if (Array.isArray(data)) {
          elements = data
        } else {
          throw new Error("Invalid format")
        }

        if (excalidrawAPI) {
          excalidrawAPI.updateScene({
            elements,
            appState: {
              viewBackgroundColor: resolveViewBackgroundColor(data.appState?.viewBackgroundColor, isDark),
              gridSize: data.appState?.gridSize || null,
              ...data.files && { files: data.files },
            }
          })
          setSaveStatus('Unsaved changes')
          triggerAutoSave()
          toast.success("Board contents imported!")
        }
      } catch (err) {
        toast.error("Failed to parse Excalidraw file.")
      }
    }
    reader.readAsText(file)
    e.target.value = null
  }

  // Parse active drawing content
  let initialElements = []
  let initialAppState = {}
  let initialFiles = {}
  if (activeDrawing?.content) {
    try {
      const parsed = JSON.parse(activeDrawing.content)
      if (parsed) {
        if (Array.isArray(parsed.elements)) {
          initialElements = parsed.elements
        } else if (Array.isArray(parsed)) {
          initialElements = parsed
        }
        if (parsed.appState) {
          initialAppState = parsed.appState
        }
        if (parsed.files) {
          initialFiles = parsed.files
        }
      }
    } catch (e) {
      console.error('Failed to parse active drawing content JSON:', e)
    }
  }

  if (loading && !isWorkspace) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-foreground-muted gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <p>Loading drawings vault…</p>
      </div>
    )
  }

  const resolvedCanvasBg = resolveViewBackgroundColor(initialAppState.viewBackgroundColor, isDark)

  if (isWorkspace) {
    return createPortal(
      <div
        className={`drawing-workspace fixed inset-0 z-[1100] flex flex-col w-screen h-[100dvh] ${isDark ? 'dark drawing-workspace--dark' : 'drawing-workspace--light'}`}
      >
        {runtimeError && (
          <div className="drawing-workspace-error">
            <span>Runtime error: {runtimeError}</span>
            <button type="button" onClick={() => setRuntimeError(null)}>Dismiss</button>
          </div>
        )}

        <header className="drawing-workspace-toolbar">
          <Button
            onClick={closeWorkspace}
            disabled={saving}
            variant="secondary"
            className="drawing-toolbar-exit gap-1.5 !text-xs !py-2"
            title="Save and exit"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <ChevronLeft size={14} />}
            <span>Exit</span>
          </Button>

          <div className="drawing-toolbar-title-wrap">
            <Palette size={14} className="text-accent shrink-0" />
            <Input
              type="text"
              value={workspaceTitle}
              onChange={(e) => {
                setWorkspaceTitle(e.target.value)
                setSaveStatus('Unsaved changes')
                triggerAutoSave()
              }}
              className="drawing-toolbar-title"
              placeholder="Untitled board"
            />
          </div>

          <div className="drawing-toolbar-status">
            {saveStatus === 'Saved' && <Badge color="#10b981">Saved</Badge>}
            {saveStatus === 'Saving...' && <Badge color="#38bdf8">Saving…</Badge>}
            {saveStatus === 'Unsaved changes' && <Badge color="#fbbf24">Unsaved</Badge>}
            {saveStatus !== 'Saved' && saveStatus !== 'Saving...' && saveStatus !== 'Unsaved changes' && (
              <Badge color="#ef4444">Error</Badge>
            )}
          </div>

          <div className="drawing-toolbar-actions">
            <label className="drawing-toolbar-icon-btn" title="Import into canvas">
              <Upload size={15} />
              <input type="file" accept=".excalidraw,.json" onChange={handleImportIntoWorkspace} className="hidden" />
            </label>
            <button type="button" className="drawing-toolbar-icon-btn" onClick={handleExportExcalidraw} title="Export .excalidraw">
              <Download size={15} />
            </button>
          </div>
        </header>

        <div className="drawing-canvas-wrap flex-1 min-h-0 w-full">
          <Excalidraw
            key={`${activeDrawing.id}-${excalidrawTheme}`}
            excalidrawAPI={handleExcalidrawAPI}
            initialData={{
              elements: initialElements,
              appState: {
                gridSize: initialAppState.gridSize || null,
                ...canvasState,
                viewBackgroundColor: resolvedCanvasBg,
              },
              files: initialFiles,
            }}
            onChange={handleCanvasChange}
            theme={excalidrawTheme}
            UIOptions={EXCALIDRAW_UI}
          />
        </div>
      </div>,
      document.body
    )
  }

  // ── CATALOG VIEW (AI ORGANIZED CATEGORIES) ──
  return (
    <PageTransition pageKey="drawing">
      <div className="space-y-6">
        {runtimeError && (
          <div className="bg-red-600/90 backdrop-blur-md text-white p-3 text-sm font-bold text-center rounded-xl z-50 flex items-center justify-between px-6">
            <span>⚠️ Runtime Error: {runtimeError}</span>
            <button onClick={() => setRuntimeError(null)} className="hover:opacity-80">Close</button>
          </div>
        )}
        
        {/* Title Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground font-heading">Drawing Board</h1>
            <p className="text-sm text-foreground-muted">Create system mockups, wireframes, charts, or personal whiteboard sketches. Imports `.excalidraw` and `.json` pages.</p>
          </div>
          
          {/* Header Options */}
          <div className="flex items-center gap-3">
            <label className="btn btn-glass text-xs py-2 px-4 flex items-center gap-1.5 cursor-pointer select-none">
              <Upload size={14} className="text-[var(--accent)]" />
              <span>Import Board</span>
              <input
                type="file"
                accept=".excalidraw,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>

            <Button
              variant="glass"
              onClick={handleAIOrganize}
              disabled={organizing || drawings.length === 0}
              className="text-xs py-2 px-4"
            >
              {organizing ? (
                <>
                  <Loader2 size={14} className="animate-spin text-[var(--accent)]" />
                  <span>AI Organizing...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} className="text-[var(--accent)]" />
                  <span>AI Organize</span>
                </>
              )}
            </Button>
            
            <Button
              variant="primary"
              onClick={() => setShowCreateModal(true)}
              className="text-xs py-2 px-4 shadow-[0_0_20px_rgba(var(--accent-rgb),0.25)]"
            >
              <Plus size={14} />
              <span>New Board</span>
            </Button>
          </div>
        </div>

        {/* Grouped Catalog View list */}
        {drawings.length === 0 ? (
          <Card hoverable={false} className="max-w-xl mx-auto py-16 text-center flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--glass-border-subtle)]">
              <Palette size={40} strokeWidth={1.5} />
            </div>
            <h3 className="font-heading text-lg font-semibold mb-2">Sketch canvas is empty</h3>
            <p className="text-sm text-foreground-secondary mb-6 px-8 max-w-md">
              Create system mockups, wireframes, charts, or personal whiteboard sketches. Import files or let the AI automatically group them for you.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="btn btn-glass text-xs py-2.5 px-4 cursor-pointer select-none">
                <Upload size={14} className="text-[var(--accent)]" />
                <span>Import Excalidraw</span>
                <input
                  type="file"
                  accept=".excalidraw,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
              <Button
                variant="primary"
                onClick={() => setShowCreateModal(true)}
                className="text-xs py-2.5 px-5 shadow-[0_0_20px_rgba(var(--accent-rgb),0.3)]"
              >
                <Plus size={14} />
                <span>Create First Drawing</span>
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-8">
            {Object.keys(groupedDrawings).map(category => {
              const items = groupedDrawings[category]
              if (items.length === 0) return null

              const catStyle = getCategoryStyle(category)
              const CatIcon = catStyle.icon

              return (
                <div key={category} className="space-y-4">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-[var(--glass-border-subtle)]">
                    <div className="p-1.5 rounded-lg border flex items-center justify-center shrink-0" style={{ color: catStyle.hex, borderColor: `color-mix(in srgb, ${catStyle.hex} 30%, transparent)`, backgroundColor: `color-mix(in srgb, ${catStyle.hex} 10%, transparent)` }}>
                      <CatIcon size={14} />
                    </div>
                    <h2 className="text-sm font-bold tracking-wide text-foreground uppercase font-heading select-none">
                      {category}
                    </h2>
                    <Badge color="var(--text-secondary)" className="text-[9px] font-bold px-2 py-0.5 rounded-full select-none">
                      {items.length} {items.length === 1 ? 'drawing' : 'drawings'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map(doc => {
                      const itemCatStyle = getCategoryStyle(doc.category)
                      return (
                        <Card 
                          key={doc.id}
                          moduleHue={itemCatStyle.hex || '#7C6CFF'}
                          className="flex flex-col justify-between h-[165px] group relative"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-[var(--glass-border)]" style={{ background: `color-mix(in srgb, ${itemCatStyle.hex} 12%, transparent)`, color: itemCatStyle.hex }}>
                              <Palette size={18} />
                            </div>
                            
                            <div className="flex-1 min-w-0">
                              {renameId === doc.id ? (
                                <form onSubmit={handleRename} className="flex items-center gap-1.5 mt-0.5" onClick={(e) => e.stopPropagation()}>
                                  <Input
                                    type="text"
                                    value={renameTitle}
                                    onChange={(e) => setRenameTitle(e.target.value)}
                                    className="bg-[var(--glass)] text-sm font-semibold border-[var(--accent)] focus:outline-none rounded-lg px-2 py-1 flex-1 w-full"
                                    autoFocus
                                  />
                                  <Button 
                                    type="submit" 
                                    variant="primary"
                                    className="!p-1.5 !rounded-lg text-white hover:bg-purple-500 cursor-pointer"
                                  >
                                    <Check size={12} />
                                  </Button>
                                  <Button 
                                    type="button" 
                                    variant="ghost"
                                    onClick={() => setRenameId(null)}
                                    className="!p-1.5 !rounded-lg text-foreground-muted hover:text-foreground cursor-pointer"
                                  >
                                    <X size={12} />
                                  </Button>
                                </form>
                              ) : (
                                <h3 
                                  onClick={() => openDrawingWorkspace(doc)}
                                  className="text-foreground text-sm font-bold hover:text-[var(--accent)] cursor-pointer truncate mt-0.5 transition-colors"
                                  title={doc.title}
                                >
                                  {doc.title}
                                </h3>
                              )}
                              
                              <p className="text-foreground-muted text-xs mt-1 flex items-center gap-1 select-none">
                                <Calendar size={11} />
                                <span>Updated {formatRelativeTime(doc.updated_at)}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex justify-between items-center border-t border-[var(--glass-border-subtle)] pt-3 mt-3">
                            <Badge color={itemCatStyle.hex || '#7C6CFF'} className="text-[10px] font-bold px-2 py-0.5 rounded-full select-none">
                              {doc.category || 'General'}
                            </Badge>
                            
                            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button
                                variant="ghost"
                                className="!p-1.5 hover:bg-[var(--glass-hover)] text-foreground-muted hover:text-foreground rounded-lg transition-colors cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setRenameId(doc.id)
                                  setRenameTitle(doc.title)
                                }}
                                title="Rename drawing title"
                              >
                                <Edit3 size={12} />
                              </Button>
                              <Button
                                variant="ghost"
                                className="!p-1.5 hover:bg-red-500/10 text-foreground-muted hover:text-red-400 rounded-lg transition-colors cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDelete(doc.id, doc.title)
                                }}
                                title="Delete drawing board"
                              >
                                <Trash2 size={12} />
                              </Button>
                              <Button
                                variant="primary"
                                onClick={() => openDrawingWorkspace(doc)}
                                className="flex items-center gap-1 text-white font-semibold text-xs py-1.5 px-3 rounded-lg shadow-sm ml-1 cursor-pointer"
                              >
                                <span>Open</span>
                              </Button>
                            </div>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* CREATE NEW BOARD MODAL */}
        {showCreateModal && (
          <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-md">
            <div className="w-full max-w-md glass-l2 p-6 scale-in select-none">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base font-bold text-foreground font-heading">Create New Drawing Board</h3>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowCreateModal(false)
                    setNewTitle('')
                  }}
                  className="!p-1 rounded-lg text-foreground-muted hover:text-foreground hover:bg-[var(--glass-hover)] transition-colors cursor-pointer border-none"
                >
                  <X size={16} />
                </Button>
              </div>
              
              <form onSubmit={createNewDrawing} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground-secondary mb-2">Title</label>
                  <Input
                    type="text"
                    required
                    placeholder="e.g. System Flowchart, UI Sketch..."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full bg-[var(--glass)] border-[var(--glass-border)] focus:border-[var(--accent)] transition-colors"
                    autoFocus
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <Button
                    type="button"
                    variant="glass"
                    onClick={() => {
                      setShowCreateModal(false)
                      setNewTitle('')
                    }}
                    className="text-xs"
                  >
                    <span>Cancel</span>
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="text-xs"
                  >
                    <span>Create Board</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
