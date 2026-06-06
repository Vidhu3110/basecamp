import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { useTheme } from '../hooks/useTheme'
import {
  Download, Upload, X, ChevronLeft, Plus, Loader2, Sparkles,
  Calendar, Palette, Edit3, Trash2, Check, Folder, FileText, Server, GitFork, Layout
} from 'lucide-react'
import { Excalidraw } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'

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
  'Sketches': { color: 'text-pink-400 bg-pink-500/10 border-pink-500/20', icon: Palette },
  'System Architecture': { color: 'text-sky-400 bg-sky-500/10 border-sky-500/20', icon: Server },
  'Flowcharts': { color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', icon: GitFork },
  'UI Wireframes': { color: 'text-amber-400 bg-amber-500/10 border-amber-500/20', icon: Layout },
  'General': { color: 'text-purple-400 bg-purple-500/10 border-purple-500/20', icon: Folder },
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
    icon: FileText
  }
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
  const { theme } = useTheme() || {}
  const isDark = theme === 'dark' || theme === 'cat'
  const excalidrawTheme = isDark ? 'dark' : 'light'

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

  useEffect(() => {
    workspaceTitleRef.current = workspaceTitle
  }, [workspaceTitle])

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
        content: '{"elements":[],"appState":{},"files":{}}'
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
        viewBackgroundColor: appState.viewBackgroundColor || "#ffffff",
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
            viewBackgroundColor: data.appState?.viewBackgroundColor || "#ffffff",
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
              viewBackgroundColor: data.appState?.viewBackgroundColor || "#ffffff",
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
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-zinc-500 gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
        <p>Loading drawings vault...</p>
      </div>
    )
  }

  // ── WORKSPACE DRAWING VIEW ──
  if (isWorkspace) {
    return createPortal(
      <div className={`fixed inset-0 z-[1100] flex flex-col w-screen h-screen ${isDark ? 'bg-zinc-950 text-white' : 'bg-slate-50 text-slate-900'} select-none`}>
        {runtimeError && (
          <div className="absolute top-0 left-0 right-0 bg-red-600 text-white p-3 text-sm font-bold text-center z-[1000000] flex items-center justify-between px-6">
            <span>⚠️ Runtime Error: {runtimeError}</span>
            <button onClick={() => setRuntimeError(null)} className="hover:opacity-80">Close</button>
          </div>
        )}
        
        {/* Floating Controls Overlay - Shifted to left-[64px] to prevent overlapping Excalidraw's hamburger menu button */}
        <div className="absolute top-3.5 left-[64px] z-[999999] flex items-center gap-3">
          <button
            onClick={closeWorkspace}
            disabled={saving}
            className="flex items-center justify-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 disabled:bg-purple-800 text-white font-semibold text-xs rounded-xl shadow-lg transition-all cursor-pointer border-none"
            title="Save and exit board"
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ChevronLeft size={14} />
            )}
            <span>Exit</span>
          </button>

          {/* Inline Title Editor */}
          <input 
            type="text"
            value={workspaceTitle}
            onChange={(e) => {
              setWorkspaceTitle(e.target.value)
              setSaveStatus('Unsaved changes')
              triggerAutoSave()
            }}
            className={`bg-[var(--surface)] font-semibold text-xs border border-border shadow-md rounded-xl px-3 py-2 max-w-[160px] focus:outline-none focus:border-purple-500 transition-colors ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
            placeholder="Untitled Board"
          />

          {/* Syncing auto-save indicator */}
          <span className={`text-[10px] px-2.5 py-1.5 rounded-xl font-medium shadow-md border ${
            saveStatus === 'Saved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
            saveStatus === 'Saving...' ? 'bg-sky-500/10 text-sky-400 border-sky-500/20' :
            saveStatus === 'Unsaved changes' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse' :
            'bg-red-500/10 text-red-400 border-red-500/20'
          }`}>
            {saveStatus}
          </span>

          {/* Import Excalidraw */}
          <label 
            className={`p-2 bg-[var(--surface)] border border-border shadow-md rounded-xl text-foreground-muted hover:text-foreground cursor-pointer flex items-center justify-center transition-colors`}
            title="Import Excalidraw file into canvas"
          >
            <Upload size={14} />
            <input
              type="file"
              accept=".excalidraw,.json"
              onChange={handleImportIntoWorkspace}
              className="hidden"
            />
          </label>

          {/* Export Excalidraw */}
          <button 
            onClick={handleExportExcalidraw}
            className="p-2 bg-[var(--surface)] border border-border shadow-md rounded-xl text-foreground-muted hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
            title="Export board as .excalidraw"
          >
            <Download size={14} />
          </button>
        </div>

        {/* Board Canvas Workspace */}
        <div className="flex-1 w-full h-full relative">
          <Excalidraw
            key={activeDrawing.id}
            excalidrawAPI={(api) => setExcalidrawAPI(api)}
            initialData={{
              elements: initialElements,
              appState: initialAppState,
              files: initialFiles,
            }}
            onChange={handleCanvasChange}
            theme={excalidrawTheme}
          />
        </div>
      </div>,
      document.body
    )
  }

  // ── CATALOG VIEW (AI ORGANIZED CATEGORIES) ──
  return (
    <div className="space-y-6">
      {runtimeError && (
        <div className="bg-red-600 text-white p-3 text-sm font-bold text-center rounded-xl z-50 flex items-center justify-between px-6">
          <span>⚠️ Runtime Error: {runtimeError}</span>
          <button onClick={() => setRuntimeError(null)} className="hover:opacity-80">Close</button>
        </div>
      )}
      
      {/* Title Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Drawing Board</h1>
          <p className="text-sm text-foreground-muted">Create system mockups, wireframes, charts, or personal whiteboard sketches. Imports `.excalidraw` and `.json` pages.</p>
        </div>
        
        {/* Header Options */}
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--glass-border)] bg-[var(--glass)] hover:bg-accent-light transition-all cursor-pointer select-none">
            <Upload size={14} className="text-[var(--accent)]" />
            Import Board
            <input
              type="file"
              accept=".excalidraw,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          <button
            onClick={handleAIOrganize}
            disabled={organizing || drawings.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--glass-border)] bg-[var(--glass)] hover:bg-accent-light disabled:opacity-40 disabled:hover:bg-[var(--glass)] transition-all cursor-pointer select-none"
          >
            {organizing ? (
              <>
                <Loader2 size={14} className="animate-spin text-[var(--accent)]" />
                AI Organizing...
              </>
            ) : (
              <>
                <Sparkles size={14} className="text-[var(--accent)]" />
                AI Organize
              </>
            )}
          </button>
          
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-[0_0_20px_rgba(139,92,246,0.25)] cursor-pointer select-none"
          >
            <Plus size={14} />
            New Board
          </button>
        </div>
      </div>

      {/* Grouped Catalog View list */}
      {drawings.length === 0 ? (
        <div className="text-center py-20 border border-[var(--glass-border)] bg-[var(--glass)] backdrop-blur-xl rounded-2xl max-w-xl mx-auto shadow-sm">
          <Palette size={56} className="mx-auto mb-4 text-purple-400 opacity-60" />
          <h3 className="font-semibold text-lg text-foreground mb-1">Sketch canvas is empty</h3>
          <p className="text-sm text-foreground-muted mb-6 px-8">Create system mockups, wireframes, charts, or personal whiteboard sketches. Import files or let the AI automatically group them for you.</p>
          <div className="flex items-center justify-center gap-3">
            <label className="flex items-center gap-1.5 px-4 py-2.5 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-white text-xs font-semibold rounded-xl transition-colors shadow-md cursor-pointer select-none">
              <Upload size={14} className="text-[var(--accent)]" />
              Import Excalidraw
              <input
                type="file"
                accept=".excalidraw,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded-xl transition-colors shadow-[0_0_20px_rgba(139,92,246,0.3)] cursor-pointer select-none"
            >
              <Plus size={14} />
              Create First Drawing
            </button>
          </div>
        </div>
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
                  <div className={`p-1.5 rounded-lg border ${catStyle.color} flex items-center justify-center shrink-0`}>
                    <CatIcon size={14} />
                  </div>
                  <h2 className="text-sm font-bold tracking-wide text-foreground uppercase select-none">
                    {category}
                  </h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-foreground/5 text-foreground-muted select-none">
                    {items.length} {items.length === 1 ? 'drawing' : 'drawings'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map(doc => (
                    <div 
                      key={doc.id}
                      className="bg-zinc-900 border border-zinc-800 hover:border-purple-600/60 rounded-2xl p-4 transition-all duration-200 group relative flex flex-col justify-between h-[155px] hover:shadow-[0_8px_30px_rgba(139,92,246,0.12)]"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-900/20 border border-purple-500/15 flex items-center justify-center shrink-0">
                          <Palette size={18} className="text-purple-400" />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          {renameId === doc.id ? (
                            <form onSubmit={handleRename} className="flex items-center gap-1.5 mt-0.5">
                              <input
                                type="text"
                                value={renameTitle}
                                onChange={(e) => setRenameTitle(e.target.value)}
                                className="bg-zinc-800 text-white text-sm font-semibold border border-purple-500 focus:outline-none rounded-lg px-2 py-1 flex-1 w-full"
                                autoFocus
                              />
                              <button 
                                type="submit" 
                                className="p-1.5 bg-purple-600 rounded-lg text-white hover:bg-purple-500 cursor-pointer"
                              >
                                <Check size={12} />
                              </button>
                              <button 
                                type="button" 
                                onClick={() => setRenameId(null)}
                                className="p-1.5 bg-zinc-800 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            </form>
                          ) : (
                            <h3 
                              onClick={() => openDrawingWorkspace(doc)}
                              className="text-white text-sm font-bold hover:text-purple-400 cursor-pointer truncate mt-0.5"
                              title={doc.title}
                            >
                              {doc.title}
                            </h3>
                          )}
                          
                          <p className="text-zinc-500 text-xs mt-1 flex items-center gap-1 select-none">
                            <Calendar size={11} />
                            Updated {formatRelativeTime(doc.updated_at)}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center border-t border-zinc-800/60 pt-3 mt-3">
                        <span className="text-[10px] font-bold text-zinc-400 bg-zinc-800/80 border border-zinc-700/30 px-2 py-0.5 rounded-full uppercase tracking-wider select-none">
                          {doc.category || 'General'}
                        </span>
                        
                        <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setRenameId(doc.id)
                              setRenameTitle(doc.title)
                            }}
                            className="p-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                            title="Rename drawing title"
                          >
                            <Edit3 size={12} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDelete(doc.id, doc.title)
                            }}
                            className="p-1.5 hover:bg-red-500/10 text-zinc-400 hover:text-red-400 rounded-lg transition-colors cursor-pointer"
                            title="Delete drawing board"
                          >
                            <Trash2 size={12} />
                          </button>
                          <button
                            onClick={() => openDrawingWorkspace(doc)}
                            className="flex items-center gap-1 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-semibold text-xs py-1.5 px-3 rounded-lg transition-colors shadow-sm ml-1 cursor-pointer"
                          >
                            Open
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* CREATE NEW BOARD MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl scale-in select-none">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-white">Create New Drawing Board</h3>
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setNewTitle('')
                }}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            
            <form onSubmit={createNewDrawing} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-2">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. System Flowchart, UI Sketch..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors"
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false)
                    setNewTitle('')
                  }}
                  className="px-4 py-2 border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold rounded-xl text-zinc-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-lg cursor-pointer"
                >
                  Create Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
