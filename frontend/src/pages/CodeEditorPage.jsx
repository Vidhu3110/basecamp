import { useState, useEffect, useRef, useCallback } from 'react'
import Editor, { useMonaco } from '@monaco-editor/react'
import { useTheme } from '../hooks/useTheme'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Plus, Trash2, Save, FileCode2, Loader2, Check, Pencil,
  X, Play, Copy, WrapText, ChevronDown, ChevronRight,
  Terminal, Minus, Map, Type, Wand2, Sparkles,
  Trophy, Code2, Layers, Database, Layout, Search, Clock
} from 'lucide-react'

const FONT_OPTIONS = [
  { id: "'JetBrains Mono',monospace",   label: 'JetBrains Mono' },
  { id: "'Fira Code',monospace",         label: 'Fira Code'      },
  { id: "'Cascadia Code',monospace",     label: 'Cascadia Code'  },
  { id: "'Comic Mono',monospace",        label: 'Comic Mono 😄'  },
]

const LANGUAGES = [
  { id: 'python',     label: 'Python',     ext: '.py'   },
  { id: 'cpp',        label: 'C++',        ext: '.cpp'  },
  { id: 'c',          label: 'C',          ext: '.c'    },
  { id: 'java',       label: 'Java',       ext: '.java' },
  { id: 'javascript', label: 'JavaScript', ext: '.js'   },
  { id: 'typescript', label: 'TypeScript', ext: '.ts'   },
  { id: 'go',         label: 'Go',         ext: '.go'   },
  { id: 'rust',       label: 'Rust',       ext: '.rs'   },
  { id: 'sql',        label: 'SQL',        ext: '.sql'  },
  { id: 'html',       label: 'HTML',       ext: '.html' },
  { id: 'css',        label: 'CSS',        ext: '.css'  },
  { id: 'markdown',   label: 'Markdown',   ext: '.md'   },
  { id: 'json',       label: 'JSON',       ext: '.json' },
  { id: 'bash',       label: 'Bash',       ext: '.sh'   },
  { id: 'plaintext',  label: 'Plain Text', ext: '.txt'  },
]

const LANG_COLORS = {
  python: '#3b82f6', cpp: '#06b6d4', c: '#0ea5e9',
  java: '#f97316', javascript: '#eab308', typescript: '#3b82f6',
  go: '#06b6d4', rust: '#f97316', sql: '#a855f7',
  html: '#ef4444', css: '#6366f1', markdown: '#10b981',
  json: '#f59e0b', bash: '#84cc16', plaintext: '#6b7280',
}

const RUNNABLE = new Set(['python', 'javascript', 'cpp', 'c', 'java', 'bash'])

const SNIPPETS = {
  python: [
    { label: 'def',    detail: 'Function definition', insert: 'def ${1:name}(${2:args}):\n\t${3:pass}' },
    { label: 'class',  detail: 'Class definition',    insert: 'class ${1:Name}:\n\tdef __init__(self):\n\t\t${2:pass}' },
    { label: 'for',    detail: 'For loop',            insert: 'for ${1:i} in ${2:range(10)}:\n\t${3:pass}' },
    { label: 'while',  detail: 'While loop',          insert: 'while ${1:condition}:\n\t${2:pass}' },
    { label: 'if',     detail: 'If statement',        insert: 'if ${1:condition}:\n\t${2:pass}' },
    { label: 'try',    detail: 'Try/except',          insert: 'try:\n\t${1:pass}\nexcept ${2:Exception} as e:\n\t${3:print(e)}' },
    { label: 'main',   detail: 'Main guard',          insert: 'if __name__ == "__main__":\n\t${1:main()}' },
    { label: 'lc',     detail: 'List comprehension',  insert: '[${1:x} for ${2:x} in ${3:iterable}]' },
    { label: 'dc',     detail: 'Dict comprehension',  insert: '{${1:k}: ${2:v} for ${3:k}, ${4:v} in ${5:items}}' },
    { label: 'print',  detail: 'print()',             insert: 'print(${1})' },
    { label: 'import', detail: 'Import module',       insert: 'import ${1:module}' },
    { label: 'from',   detail: 'From import',         insert: 'from ${1:module} import ${2:name}' },
  ],
  cpp: [
    { label: 'main',     detail: 'Main with bits/stdc++', insert: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n\t${1:// code}\n\treturn 0;\n}' },
    { label: '#include', detail: 'Include header',        insert: '#include <${1:iostream}>' },
    { label: 'cout',     detail: 'Print to stdout',       insert: 'cout << ${1:"Hello"} << endl;' },
    { label: 'cin',      detail: 'Read from stdin',       insert: 'cin >> ${1:var};' },
    { label: 'for',      detail: 'For loop',              insert: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'while',    detail: 'While loop',            insert: 'while (${1:condition}) {\n\t${2}\n}' },
    { label: 'vector',   detail: 'Vector',                insert: 'vector<${1:int}> ${2:v};' },
    { label: 'map',      detail: 'Map',                   insert: 'map<${1:string}, ${2:int}> ${3:m};' },
    { label: 'sort',     detail: 'Sort',                  insert: 'sort(${1:v}.begin(), ${1:v}.end());' },
    { label: 'class',    detail: 'Class',                 insert: 'class ${1:Name} {\npublic:\n\t${2}\n};' },
    { label: 'struct',   detail: 'Struct',                insert: 'struct ${1:Name} {\n\t${2}\n};' },
  ],
  javascript: [
    { label: 'fn',      detail: 'Function',          insert: 'function ${1:name}(${2:args}) {\n\t${3}\n}' },
    { label: 'arrow',   detail: 'Arrow function',    insert: 'const ${1:name} = (${2:args}) => {\n\t${3}\n}' },
    { label: 'async',   detail: 'Async function',    insert: 'async function ${1:name}(${2:args}) {\n\t${3}\n}' },
    { label: 'log',     detail: 'console.log',       insert: 'console.log(${1})' },
    { label: 'class',   detail: 'Class',             insert: 'class ${1:Name} {\n\tconstructor(${2}) {\n\t\t${3}\n\t}\n}' },
    { label: 'for',     detail: 'For loop',          insert: 'for (let ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'forof',   detail: 'For...of',          insert: 'for (const ${1:item} of ${2:items}) {\n\t${3}\n}' },
    { label: 'map',     detail: 'Array.map',         insert: '${1:arr}.map(${2:item} => ${3})' },
    { label: 'filter',  detail: 'Array.filter',      insert: '${1:arr}.filter(${2:item} => ${3})' },
    { label: 'promise', detail: 'New Promise',       insert: 'new Promise((resolve, reject) => {\n\t${1}\n})' },
  ],
  java: [
    { label: 'main',    detail: 'Main method',        insert: 'public static void main(String[] args) {\n\t${1}\n}' },
    { label: 'class',   detail: 'Class',              insert: 'public class ${1:Name} {\n\t${2}\n}' },
    { label: 'sout',    detail: 'System.out.println', insert: 'System.out.println(${1});' },
    { label: 'for',     detail: 'For loop',           insert: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'foreach', detail: 'Enhanced for',       insert: 'for (${1:Type} ${2:item} : ${3:list}) {\n\t${4}\n}' },
    { label: 'list',    detail: 'ArrayList',          insert: 'List<${1:String}> ${2:list} = new ArrayList<>();' },
    { label: 'map',     detail: 'HashMap',            insert: 'Map<${1:String}, ${2:Integer}> ${3:map} = new HashMap<>();' },
  ],
}

const langColor = id => LANG_COLORS[id] || '#6b7280'
const langLabel = id => LANGUAGES.find(l => l.id === id)?.label || id
const langExt   = id => LANGUAGES.find(l => l.id === id)?.ext   || ''

const getCategoryMeta = (categoryName) => {
  const name = (categoryName || 'General').toLowerCase().trim()
  
  if (name.includes('leet') || name.includes('lc') || name.includes('interview') || name.includes('solve')) {
    return { icon: Trophy, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)' }
  }
  if (name.includes('algo') || name.includes('recursion') || name.includes('sort') || name.includes('search') || name.includes('math') || name.includes('tree') || name.includes('graph') || name.includes('scheduler')) {
    return { icon: Code2, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.08)' }
  }
  if (name.includes('struct') || name.includes('list') || name.includes('array') || name.includes('stack') || name.includes('queue') || name.includes('map') || name.includes('set')) {
    return { icon: Layers, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.08)' }
  }
  if (name.includes('back') || name.includes('api') || name.includes('db') || name.includes('sql') || name.includes('server') || name.includes('concurrency') || name.includes('thread')) {
    return { icon: Database, color: '#10b981', bg: 'rgba(16, 185, 129, 0.08)' }
  }
  if (name.includes('front') || name.includes('ui') || name.includes('css') || name.includes('react') || name.includes('web') || name.includes('style') || name.includes('html')) {
    return { icon: Layout, color: '#ec4899', bg: 'rgba(236, 72, 153, 0.08)' }
  }
  
  return { icon: FileCode2, color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.08)' }
}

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
    if (diffMin < 60) return `${diffMin}m`
    if (diffHour < 24) return `${diffHour}h`
    if (diffDay === 1) return 'Yesterday'
    if (diffDay < 7) return `${diffDay}d`
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

// ── New File Modal ────────────────────────────────────────────────────────────
function NewFileModal({ onClose, onCreate }) {
  const [name, setName]         = useState('')
  const [language, setLanguage] = useState('python')

  function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return
    const ext       = langExt(language)
    const finalName = name.trim().endsWith(ext) ? name.trim() : name.trim() + ext
    onCreate(finalName, language)
  }

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
         onClick={onClose}>
      <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl"
           style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
           onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
               style={{ background: 'var(--accent)', boxShadow: '0 2px 14px var(--accent-glow)' }}>
            <FileCode2 size={18} color="#fff" />
          </div>
          <h2 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '1.05rem' }}>New File</h2>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: '7px' }}>
              File Name
            </label>
            <input autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. solution"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: '5px', display: 'block' }}>
              Extension is added automatically
            </span>
          </div>
          <div>
            <label style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: '7px' }}>
              Language
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {LANGUAGES.map(l => (
                <button type="button" key={l.id} onClick={() => setLanguage(l.id)}
                  className="flex flex-col items-center gap-1 px-1 py-2 rounded-xl text-xs font-medium transition-all"
                  style={{
                    background:  language === l.id ? langColor(l.id) + '20' : 'var(--glass)',
                    border:      language === l.id ? `1.5px solid ${langColor(l.id)}` : '1.5px solid var(--glass-border)',
                    color:       language === l.id ? langColor(l.id) : 'var(--text-muted)',
                  }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: langColor(l.id) }} />
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button type="button" onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm transition-opacity hover:opacity-70"
              style={{ background: 'var(--glass)', color: 'var(--text-muted)', border: '1px solid var(--glass-border)' }}>
              Cancel
            </button>
            <button type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: 'var(--accent)', color: '#fff', boxShadow: '0 2px 12px var(--accent-glow)' }}>
              Create File
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Rename Modal ──────────────────────────────────────────────────────────────
function RenameModal({ file, onClose, onRename }) {
  const [name, setName] = useState(file.name)
  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
         onClick={onClose}>
      <div className="rounded-2xl p-6 w-full max-w-xs shadow-2xl"
           style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
           onClick={e => e.stopPropagation()}>
        <h2 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Rename File</h2>
        <form onSubmit={e => { e.preventDefault(); name.trim() && onRename(name.trim()) }} className="flex flex-col gap-4">
          <input autoFocus value={name} onChange={e => setName(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
            style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)' }} />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm"
              style={{ background: 'var(--glass)', color: 'var(--text-muted)' }}>Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl text-sm font-semibold"
              style={{ background: 'var(--accent)', color: '#fff' }}>Rename</button>
          </div>
        </form>
      </div>
    </div>
  )
}

// File explorer sidebar has been removed in favor of the dynamic Code Library catalog page dashboard.

// ── Tab Bar ───────────────────────────────────────────────────────────────────
function TabBar({ openTabs, activeId, files, dirtyFiles, onSwitch, onClose }) {
  return (
    <div className="flex items-end overflow-x-auto"
         style={{ borderBottom: '1px solid var(--glass-border)', background: 'var(--glass)', flexShrink: 0, scrollbarWidth: 'none', minHeight: '36px' }}>
      
      {/* Permanent Library Tab */}
      <div key="library-tab" className="flex items-center gap-1.5 px-3.5 cursor-pointer group transition-all"
        onClick={() => onSwitch(null)}
        style={{
          height: '36px', flexShrink: 0,
          borderRight:  '1px solid var(--glass-border)',
          borderBottom: activeId === null ? '2px solid var(--accent)' : '2px solid transparent',
          background:   activeId === null ? 'var(--surface)' : 'transparent',
          color:        activeId === null ? 'var(--text)' : 'var(--text-muted)',
        }}>
        <Code2 size={13} style={{ color: activeId === null ? 'var(--accent)' : 'var(--text-muted)' }} />
        <span style={{ fontSize: '0.8rem', fontWeight: activeId === null ? 700 : 500, whiteSpace: 'nowrap' }}>Code Library</span>
      </div>

      {openTabs.map(id => {
        const file = files.find(f => f.id === id)
        if (!file) return null
        const isActive = id === activeId
        const isDirty  = dirtyFiles.has(id)
        return (
          <div key={id} className="flex items-center gap-1.5 px-3 cursor-pointer group transition-all"
            onClick={() => onSwitch(id)}
            style={{
              height: '36px', flexShrink: 0,
              borderRight:  '1px solid var(--glass-border)',
              borderBottom: isActive ? `2px solid ${langColor(file.language)}` : '2px solid transparent',
              background:   isActive ? 'var(--surface)' : 'transparent',
              color:        isActive ? 'var(--text)' : 'var(--text-muted)',
            }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: langColor(file.language), flexShrink: 0 }} />
            <span style={{ fontSize: '0.8rem', fontWeight: isActive ? 600 : 400, whiteSpace: 'nowrap' }}>{file.name}</span>
            {isDirty && <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />}
            <button onClick={e => { e.stopPropagation(); onClose(id) }}
              className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity rounded p-0.5 ml-0.5"
              style={{ color: 'var(--text-muted)' }}><X size={11} /></button>
          </div>
        )
      })}
    </div>
  )
}

// ── Output Panel ──────────────────────────────────────────────────────────────
function OutputPanel({ output, running, onClose }) {
  const scrollRef = useRef(null)
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, [output])
  return (
    <div style={{ height: '210px', flexShrink: 0, borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', background: '#0d1117' }}>
      <div className="flex items-center justify-between px-4"
           style={{ height: '30px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
        <div className="flex items-center gap-2">
          <Terminal size={12} style={{ color: '#58a6ff' }} />
          <span style={{ color: '#8b949e', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Output</span>
          {running && <Loader2 size={11} className="animate-spin" style={{ color: '#58a6ff' }} />}
        </div>
        <button onClick={onClose} className="transition-opacity opacity-40 hover:opacity-80" style={{ color: '#8b949e' }}>
          <X size={13} />
        </button>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3"
           style={{ fontFamily: "'JetBrains Mono','Fira Code',Menlo,monospace", fontSize: '0.8rem', lineHeight: 1.65, scrollbarWidth: 'thin', scrollbarColor: '#30363d #0d1117' }}>
        {running && !output?.lines?.length && <span style={{ color: '#58a6ff' }}>Running...</span>}
        {output?.lines?.map((line, i) => (
          <div key={i} style={{ color: line.type === 'stderr' ? '#f85149' : line.type === 'success' ? '#3fb950' : '#e6edf3', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {line.text || '\u00A0'}
          </div>
        ))}
        {output?.returncode !== undefined && !running && (
          <div style={{ color: output.returncode === 0 ? '#3fb950' : '#f85149', marginTop: '10px', fontSize: '0.68rem', opacity: 0.6 }}>
            Process exited with code {output.returncode}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
const DARK_THEME = {
  base: 'vs-dark', inherit: true,
  rules: [
    { token: '',             foreground: 'cdd6f4' },
    { token: 'comment',      foreground: '6272a4', fontStyle: 'italic' },
    { token: 'keyword',      foreground: 'cba6f7', fontStyle: 'bold' },
    { token: 'string',       foreground: 'a6e3a1' },
    { token: 'number',       foreground: 'fab387' },
    { token: 'type',         foreground: '89dceb' },
    { token: 'variable',     foreground: 'cdd6f4' },
    { token: 'function',     foreground: '89b4fa' },
    { token: 'operator',     foreground: '89dceb' },
    { token: 'class',        foreground: 'f38ba8' },
    { token: 'delimiter',    foreground: '94e2d5' },
    { token: 'tag',          foreground: 'f38ba8' },
    { token: 'attribute.name', foreground: 'fab387' },
    { token: 'attribute.value', foreground: 'a6e3a1' },
  ],
  colors: {
    'editor.background':            '#1e1e2e',
    'editor.foreground':            '#cdd6f4',
    'editor.lineHighlightBackground': '#2a2a3d',
    'editor.selectionBackground':   '#45475a',
    'editor.inactiveSelectionBackground': '#313244',
    'editorLineNumber.foreground':  '#585b70',
    'editorLineNumber.activeForeground': '#cba6f7',
    'editorCursor.foreground':      '#cba6f7',
    'editorIndentGuide.background': '#313244',
    'editorIndentGuide.activeBackground': '#585b70',
    'editorWidget.background':      '#181825',
    'editorWidget.border':          '#313244',
    'editorSuggestWidget.background': '#181825',
    'editorSuggestWidget.border':   '#313244',
    'editorSuggestWidget.selectedBackground': '#313244',
    'scrollbarSlider.background':   '#45475a55',
    'scrollbarSlider.hoverBackground': '#585b70',
    'scrollbar.shadow':             '#00000000',
  },
}

export default function CodeEditorPage() {
  const toast       = useToast()
  const { theme }   = useTheme()
  const monaco      = useMonaco()
  const monacoTheme = theme === 'light' ? 'light' : 'catppuccin-mocha'

  const [files,        setFiles]        = useState([])
  const [openTabs,     setOpenTabs]     = useState([])
  const [activeId,     setActiveId]     = useState(null)
  const [fileContents, setFileContents] = useState({})
  const [dirtyFiles,   setDirtyFiles]   = useState(new Set())
  const [loading,      setLoading]      = useState(true)
  const [saving,       setSaving]       = useState(false)
  const [saved,        setSaved]        = useState(false)
  const [showNewModal, setShowNewModal] = useState(false)
  const [renameFile,   setRenameFile]   = useState(null)
  const [fontSize,     setFontSize]     = useState(14)
  const [fontFamily,   setFontFamily]   = useState(FONT_OPTIONS[0].id)
  const [wordWrap,     setWordWrap]     = useState(false)
  const [minimap,      setMinimap]      = useState(false)
  const [running,      setRunning]      = useState(false)
  const [output,       setOutput]       = useState(null)
  const [showOutput,   setShowOutput]   = useState(false)
  const [copied,       setCopied]       = useState(false)
  const [cursorPos,    setCursorPos]    = useState({ line: 1, col: 1 })
  const [showFontPicker, setShowFontPicker] = useState(false)
  const [aiCompleting,   setAiCompleting]   = useState(false)
  const [aiPromptOpen,   setAiPromptOpen]   = useState(false)  // show prompt input
  const [aiPromptText,   setAiPromptText]   = useState('')
  const [aiPlan,         setAiPlan]         = useState(null)   // { plan, code }
  const [catalogSearch,  setCatalogSearch]  = useState('')
  const [organizing,     setOrganizing]     = useState(false)

  async function aiOrganizeLibrary() {
    if (files.length === 0) return
    setOrganizing(true)
    try {
      const r = await api.post('/code/auto-organize')
      if (r.ok) {
        const data = await r.json()
        setFiles(data)
        toast.success('Library successfully organized by AI!')
      } else {
        const err = await r.json()
        toast.error(err.detail || 'AI failed to organize library')
      }
    } catch (err) {
      toast.error('AI failed to organize library')
    } finally {
      setOrganizing(false)
    }
  }

  const saveTimerRef  = useRef({})
  const editorRef     = useRef(null)
  const activeFile    = files.find(f => f.id === activeId)
  const activeContent = fileContents[activeId] ?? ''

  // Register custom theme
  useEffect(() => {
    if (!monaco) return
    monaco.editor.defineTheme('catppuccin-mocha', DARK_THEME)
    if (theme !== 'light') monaco.editor.setTheme('catppuccin-mocha')
  }, [monaco, theme])

  // Register snippets
  useEffect(() => {
    if (!monaco) return
    const disposables = []
    Object.entries(SNIPPETS).forEach(([lang, snippets]) => {
      const d = monaco.languages.registerCompletionItemProvider(lang, {
        provideCompletionItems: (model, position) => {
          const word  = model.getWordUntilPosition(position)
          const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn }
          return { suggestions: snippets.map(s => ({ label: s.label, kind: monaco.languages.CompletionItemKind.Snippet, detail: s.detail, insertText: s.insert, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, range })) }
        }
      })
      disposables.push(d)
    })
    return () => disposables.forEach(d => d.dispose())
  }, [monaco])

  // Load files
  useEffect(() => {
    api.get('/code/files')
      .then(r => r.json())
      .then(data => { setFiles(Array.isArray(data) ? data : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  function openFile(id) {
    if (fileContents[id] !== undefined) {
      setOpenTabs(prev => prev.includes(id) ? prev : [...prev, id])
      setActiveId(id)
      return
    }
    api.get(`/code/files/${id}`)
      .then(r => r.json())
      .then(data => {
        setFileContents(prev => ({ ...prev, [id]: data.content || '' }))
        setOpenTabs(prev => prev.includes(id) ? prev : [...prev, id])
        setActiveId(id)
      })
  }

  function closeTab(id) {
    setOpenTabs(prev => {
      const next = prev.filter(t => t !== id)
      if (activeId === id) {
        const idx = prev.indexOf(id)
        setActiveId(next[Math.min(idx, next.length - 1)] ?? null)
      }
      return next
    })
    setDirtyFiles(prev => { const n = new Set(prev); n.delete(id); return n })
  }

  function handleEditorChange(value) {
    setFileContents(prev => ({ ...prev, [activeId]: value }))
    setDirtyFiles(prev => new Set([...prev, activeId]))
    setSaved(false)
    clearTimeout(saveTimerRef.current[activeId])
    saveTimerRef.current[activeId] = setTimeout(() => saveFile(activeId, value), 2000)
  }

  const saveFile = useCallback(async (id, val) => {
    if (!id) return
    setSaving(true)
    try {
      const r = await api.put(`/code/files/${id}`, { content: val })
      if (r.ok) { setSaved(true); setDirtyFiles(prev => { const n = new Set(prev); n.delete(id); return n }); setTimeout(() => setSaved(false), 2000) }
    } finally { setSaving(false) }
  }, [])

  useEffect(() => {
    const handler = e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        if (!activeId) return
        clearTimeout(saveTimerRef.current[activeId])
        saveFile(activeId, fileContents[activeId] ?? '')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [activeId, fileContents, saveFile])

  async function createFile(name, language) {
    setShowNewModal(false)
    const r = await api.post('/code/files', { name, language, content: '' })
    const file = await r.json()
    if (!file.id) return
    setFiles(prev => [file, ...prev])
    setFileContents(prev => ({ ...prev, [file.id]: '' }))
    setOpenTabs(prev => [...prev, file.id])
    setActiveId(file.id)
  }

  async function deleteFile(id) {
    if (!confirm('Delete this file? This cannot be undone.')) return
    await api.delete(`/code/files/${id}`)
    setFiles(prev => prev.filter(f => f.id !== id))
    closeTab(id)
    setFileContents(prev => { const n = { ...prev }; delete n[id]; return n })
  }

  async function renameFileFn(newName) {
    const id = renameFile.id; setRenameFile(null)
    const r = await api.put(`/code/files/${id}`, { name: newName })
    const u = await r.json()
    setFiles(prev => prev.map(f => f.id === id ? { ...f, name: u.name } : f))
  }

  async function changeLanguage(lang) {
    if (!activeId) return
    const r = await api.put(`/code/files/${activeId}`, { language: lang })
    const u = await r.json()
    setFiles(prev => prev.map(f => f.id === activeId ? { ...f, language: u.language } : f))
  }

  async function runCode() {
    if (!activeFile || !RUNNABLE.has(activeFile.language)) return
    setRunning(true); setShowOutput(true); setOutput({ lines: [] })
    try {
      const r    = await api.post('/code/run', { language: activeFile.language, content: activeContent })
      const data = await r.json()
      const lines = []
      if (data.stdout) data.stdout.split('\n').forEach(t => lines.push({ type: 'stdout', text: t }))
      if (data.stderr) data.stderr.split('\n').filter(Boolean).forEach(t => lines.push({ type: 'stderr', text: t }))
      if (!lines.length) lines.push({ type: 'success', text: '(no output)' })
      setOutput({ lines, returncode: data.returncode ?? 0 })
    } catch (err) {
      setOutput({ lines: [{ type: 'stderr', text: String(err) }], returncode: 1 })
    } finally { setRunning(false) }
  }

  function copyAll() {
    navigator.clipboard.writeText(activeContent).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  // Step 1: open prompt dialog
  function completeWithAI() {
    if (!activeFile) return
    setAiPromptText('')
    setAiPromptOpen(true)
  }

  // Step 2: user submitted a prompt — call AI
  async function submitAiPrompt(e) {
    e.preventDefault()
    const instruction = aiPromptText.trim()
    if (!instruction) return
    setAiPromptOpen(false)
    setAiCompleting(true)
    try {
      const userMsg = activeContent.trim()
        ? `Here is my current code:\n\`\`\`${activeFile.language}\n${activeContent}\n\`\`\`\n\nInstruction: ${instruction}`
        : `Instruction: ${instruction}\n\nLanguage: ${langLabel(activeFile.language)}`
      const r = await api.post('/ai/chat', {
        system: `You are a code assistant for ${langLabel(activeFile.language)}. The user will give you their existing code and an instruction.\nRules:\n- Keep ALL existing code exactly as-is unless the instruction explicitly says to change or remove it.\n- Only add, fix, or extend what the instruction asks for.\n- Do NOT rewrite or restructure code that was not mentioned.\n- Respond with ONLY valid JSON in this shape:\n{"plan": "<one sentence describing what you added/changed>", "code": "<full file with your changes merged in>"}\nNo markdown fences. No extra keys. Just that JSON.`,
        messages: [{ role: 'user', content: userMsg }],
        max_tokens: 4096
      })
      const data = await r.json()
      let raw = (data.content || '').trim()
      raw = raw.replace(/^```[\w]*\r?\n?/m, '').replace(/```\s*$/m, '').trim()
      let plan = instruction
      let code = activeContent
      try {
        const parsed = JSON.parse(raw)
        plan = parsed.plan || plan
        code = parsed.code || code
      } catch {
        code = raw
      }
      setAiPlan({ plan, code })
    } catch (err) {
      console.error('AI complete failed:', err)
      alert(`AI error: ${err.message}`)
    } finally {
      setAiCompleting(false)
    }
  }

  // Step 3: user confirmed — apply the code
  function applyAiCompletion() {
    if (!aiPlan) return
    const { code } = aiPlan
    setFileContents(prev => ({ ...prev, [activeId]: code }))
    setDirtyFiles(prev => new Set([...prev, activeId]))
    clearTimeout(saveTimerRef.current[activeId])
    saveTimerRef.current[activeId] = setTimeout(() => saveFile(activeId, code), 500)
    setAiPlan(null)
  }

  const isRunnable = activeFile && RUNNABLE.has(activeFile.language)

  return (
    <div className="flex" style={{ height: 'calc(100vh - 44px)', minHeight: 0, overflow: 'hidden' }}>

      {/* File Explorer removed */}

      {/* Editor Column */}
      <div className="flex flex-col flex-1 min-w-0">

        {/* Tabs */}
        <TabBar openTabs={openTabs} activeId={activeId} files={files} dirtyFiles={dirtyFiles} onSwitch={setActiveId} onClose={closeTab} />

        {/* Toolbar */}
        {activeFile && (
          <div className="flex items-center gap-2 px-3"
               style={{ height: '42px', flexShrink: 0, background: 'var(--glass)', borderBottom: '1px solid var(--glass-border)' }}>

            {/* Language selector */}
            <select value={activeFile.language} onChange={e => changeLanguage(e.target.value)}
              className="rounded-lg px-2 py-1 text-xs outline-none font-bold"
              style={{ background: langColor(activeFile.language) + '18', border: `1px solid ${langColor(activeFile.language)}55`, color: langColor(activeFile.language) }}>
              {LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Category / Topic input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Topic:</span>
              <input 
                type="text" 
                defaultValue={activeFile.category || 'General'} 
                key={activeFile.id + '-' + (activeFile.category || 'General')}
                onBlur={async (e) => {
                  const newCategory = e.target.value.trim() || 'General'
                  if (newCategory === activeFile.category) return
                  setFiles(prev => prev.map(f => f.id === activeId ? { ...f, category: newCategory } : f))
                  await api.put(`/code/files/${activeId}`, { category: newCategory })
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur()
                  }
                }}
                className="px-2 py-1 rounded-lg text-xs outline-none border transition-all focus:border-accent"
                style={{ 
                  background: 'var(--glass)', 
                  border: '1px solid var(--glass-border)', 
                  color: 'var(--text)',
                  width: '130px',
                  fontWeight: 600
                }}
                placeholder="e.g. General"
              />
            </div>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Run */}
            {isRunnable && (
              <button onClick={runCode} disabled={running}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all hover:opacity-90 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg,#238636,#2ea043)', color: '#fff', boxShadow: '0 2px 10px rgba(35,134,54,0.4)', flexShrink: 0 }}>
                {running ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                {running ? 'Running…' : 'Run'}
              </button>
            )}

            {/* AI Complete */}
            <button onClick={completeWithAI} disabled={aiCompleting}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all hover:opacity-90 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', color: '#fff', boxShadow: '0 2px 10px var(--accent-glow)', flexShrink: 0 }}
              title="Ask AI to edit or complete your code">
              {aiCompleting ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
              {aiCompleting ? 'Completing…' : 'AI Complete'}
            </button>

            {/* Copy */}
            <button onClick={copyAll}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all hover:opacity-80"
              style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: copied ? '#10b981' : 'var(--text-muted)', flexShrink: 0 }}>
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>

            <div style={{ flex: 1 }} />

            {/* Font family picker */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <button onClick={() => setShowFontPicker(p => !p)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all hover:opacity-80"
                style={{ background: showFontPicker ? 'var(--accent)' : 'var(--glass)', border: '1px solid var(--glass-border)', color: showFontPicker ? '#fff' : 'var(--text-muted)' }}
                title="Font family">
                <Type size={12} />
                <span style={{ maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {FONT_OPTIONS.find(f => f.id === fontFamily)?.label.replace(' 😄','') || 'Font'}
                </span>
              </button>
              {showFontPicker && (
                <div style={{ position: 'absolute', top: '110%', right: 0, zIndex: 99, background: 'var(--surface)', border: '1px solid var(--glass-border)', borderRadius: 12, padding: '6px', minWidth: 180, boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
                  {FONT_OPTIONS.map(f => (
                    <button key={f.id} onClick={() => { setFontFamily(f.id); setShowFontPicker(false) }}
                      className="flex items-center justify-between w-full px-3 py-2 rounded-lg text-xs transition-all hover:opacity-80"
                      style={{ fontFamily: f.id, background: fontFamily === f.id ? 'var(--accent)22' : 'transparent', color: fontFamily === f.id ? 'var(--accent)' : 'var(--text)', fontWeight: fontFamily === f.id ? 700 : 400, border: fontFamily === f.id ? '1px solid var(--accent)44' : '1px solid transparent' }}>
                      {f.label}
                      {fontFamily === f.id && <Check size={10} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Font size */}
            <div className="flex items-center rounded-lg overflow-hidden" style={{ border: '1px solid var(--glass-border)', flexShrink: 0 }}>
              <button onClick={() => setFontSize(s => Math.max(10, s - 1))} className="px-2 py-1 transition-opacity hover:opacity-70"
                style={{ background: 'var(--glass)', color: 'var(--text-muted)' }}><Minus size={10} /></button>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', padding: '0 6px', minWidth: '26px', textAlign: 'center' }}>{fontSize}</span>
              <button onClick={() => setFontSize(s => Math.min(28, s + 1))} className="px-2 py-1 transition-opacity hover:opacity-70"
                style={{ background: 'var(--glass)', color: 'var(--text-muted)' }}><Plus size={10} /></button>
            </div>

            {/* Wrap */}
            <button onClick={() => setWordWrap(w => !w)} title="Word Wrap" className="p-1.5 rounded-lg transition-all hover:opacity-80"
              style={{ background: wordWrap ? 'var(--accent)' : 'var(--glass)', border: '1px solid var(--glass-border)', color: wordWrap ? '#fff' : 'var(--text-muted)' }}>
              <WrapText size={13} />
            </button>

            {/* Minimap */}
            <button onClick={() => setMinimap(m => !m)} title="Minimap" className="p-1.5 rounded-lg transition-all hover:opacity-80"
              style={{ background: minimap ? 'var(--accent)' : 'var(--glass)', border: '1px solid var(--glass-border)', color: minimap ? '#fff' : 'var(--text-muted)' }}>
              <Map size={13} />
            </button>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Save state */}
            {saving ? (
              <span className="flex items-center gap-1" style={{ color: 'var(--text-muted)', fontSize: '0.7rem', flexShrink: 0 }}>
                <Loader2 size={11} className="animate-spin" /> Saving…
              </span>
            ) : saved ? (
              <span className="flex items-center gap-1" style={{ color: '#10b981', fontSize: '0.7rem', flexShrink: 0 }}>
                <Check size={11} /> Saved
              </span>
            ) : dirtyFiles.has(activeId) ? (
              <span style={{ color: 'var(--accent)', fontSize: '0.7rem', flexShrink: 0 }}>unsaved</span>
            ) : null}

            {/* Save button */}
            <button onClick={() => { clearTimeout(saveTimerRef.current[activeId]); saveFile(activeId, activeContent) }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-opacity hover:opacity-80"
              style={{ background: 'var(--accent)', color: '#fff', flexShrink: 0 }}>
              <Save size={12} /> Save
            </button>
          </div>
        )}

        {/* Monaco Editor */}
        <div className="flex-1 min-h-0">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-muted)' }} />
            </div>
          ) : !activeFile ? (
            files.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-5" style={{ background: 'var(--surface)' }}>
                <FileCode2 size={60} strokeWidth={0.7} style={{ color: 'var(--text-muted)', opacity: 0.15 }} />
                <div className="text-center">
                  <p style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text)', marginBottom: '6px' }}>No files yet</p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', opacity: 0.6 }}>Create your first script or template to get started</p>
                </div>
                <button onClick={() => setShowNewModal(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-opacity hover:opacity-90"
                  style={{ background: 'var(--accent)', color: '#fff', boxShadow: '0 2px 16px var(--accent-glow)' }}>
                  <Plus size={16} /> New File
                </button>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-10 py-8 flex flex-col gap-5 scrollbar-hide animate-fade-in" style={{ background: 'var(--surface)', height: '100%', width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', position: 'relative' }}>
                  <div>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                      <Code2 size={20} style={{ color: 'var(--accent)' }} />
                      My Code Library
                    </h2>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', margin: 0 }}>Organized topic catalog of your scripts and templates.</p>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div className="relative w-48 sm:w-56" style={{ position: 'relative' }}>
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)', position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                      <input 
                        className="input pl-8 py-1.5 w-full text-[11px] rounded-lg" 
                        placeholder="Search library..." 
                        value={catalogSearch} 
                        onChange={e => setCatalogSearch(e.target.value)} 
                        style={{ paddingLeft: '32px' }}
                      />
                      {catalogSearch && (
                        <button 
                          onClick={() => setCatalogSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 bg-transparent border-0 cursor-pointer flex items-center"
                          style={{ color: 'var(--text-muted)', position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0 }}
                        >
                          <X size={11} />
                        </button>
                      )}
                    </div>
                    
                    {/* AI Organize button */}
                    <button 
                      onClick={aiOrganizeLibrary}
                      disabled={organizing || files.length === 0}
                      className="btn text-xs py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 transition-all"
                      style={{ 
                        background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', 
                        color: '#fff', 
                        boxShadow: '0 2px 10px var(--accent-glow)',
                        opacity: files.length === 0 ? 0.5 : 1
                      }}
                    >
                      {organizing ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      AI Organize
                    </button>
                    
                    <button 
                      onClick={() => setShowNewModal(true)}
                      className="btn btn-primary text-xs py-1.5 px-3 rounded-lg font-semibold flex items-center gap-1"
                    >
                      <Plus size={12} /> New File
                    </button>
                  </div>
                </div>

                {/* Dashboard Grid */}
                <div style={{ position: 'relative', flex: 1, minHeight: '300px' }}>
                  {organizing && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl"
                         style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                      <Loader2 size={36} className="animate-spin" style={{ color: 'var(--accent)' }} />
                      <span style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>AI is organizing your library...</span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Grouping files into relevant topics</span>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', paddingBottom: '32px' }}>
                    {Object.entries(
                      files.reduce((groups, file) => {
                        const cat = file.category || 'General'
                        if (!groups[cat]) groups[cat] = []
                        groups[cat].push(file)
                        return groups
                      }, {})
                    ).map(([categoryName, catFiles]) => {
                      const filteredFiles = catFiles.filter(f => 
                        f.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                        categoryName.toLowerCase().includes(catalogSearch.toLowerCase())
                      )
                      if (filteredFiles.length === 0) return null
                      
                      const meta = getCategoryMeta(categoryName)
                      const CatIcon = meta.icon
                      
                      return (
                        <div 
                          key={categoryName} 
                          style={{ background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}
                          className="group/cat hover:border-glass-border transition-all duration-300 hover:shadow-lg"
                        >
                          {/* Category Header */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border-subtle)', paddingBottom: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div 
                                style={{ background: meta.bg, color: meta.color, width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <CatIcon size={16} />
                              </div>
                              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>{categoryName}</span>
                            </div>
                            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', background: 'var(--glass)', padding: '2px 8px', borderRadius: '99px', border: '1px solid var(--glass-border-subtle)', fontFamily: 'monospace' }}>
                              {filteredFiles.length}
                            </span>
                          </div>

                          {/* Files List */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', maxHeight: '200px', scrollbarWidth: 'thin' }}>
                            {filteredFiles.map(file => {
                              const noteDate = formatRelativeTime(file.updated_at)
                              return (
                                <div 
                                  key={file.id}
                                  onClick={() => openFile(file.id)}
                                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.2s' }}
                                  className="hover:bg-glass-hover group/file border border-transparent hover:border-glass-border"
                                >
                                  <span style={{ fontSize: '0.78rem', color: 'var(--text)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '50%' }} className="group-hover/file:text-accent">
                                    {file.name}
                                  </span>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                    {/* Hover Action buttons */}
                                    <div className="hidden group-hover/file:flex items-center gap-1.5" onClick={e => e.stopPropagation()} style={{ marginRight: '4px' }}>
                                      <button onClick={() => setRenameFile(file)} title="Rename"
                                        className="p-1 rounded transition-opacity opacity-60 hover:opacity-100 hover:bg-glass"
                                        style={{ color: 'var(--text-muted)', background: 'transparent', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Pencil size={11} />
                                      </button>
                                      <button onClick={() => deleteFile(file.id)} title="Delete"
                                        className="p-1 rounded transition-opacity opacity-60 hover:opacity-100 hover:bg-glass"
                                        style={{ color: '#ef4444', background: 'transparent', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                    <span 
                                      style={{
                                        background: `${langColor(file.language)}15`,
                                        color: langColor(file.language),
                                        border: `1px solid ${langColor(file.language)}30`,
                                        fontSize: '7.5px', fontWeight: 700, padding: '2px 6px', borderRadius: '5px', textTransform: 'uppercase', letterSpacing: '0.05em'
                                      }}
                                    >
                                      {langLabel(file.language)}
                                    </span>
                                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                      {noteDate}
                                    </span>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                    
                    {files.filter(f => f.name.toLowerCase().includes(catalogSearch.toLowerCase())).length === 0 && (
                      <div style={{ textAlign: 'center', padding: '48px 0', fontSize: '0.8rem', color: 'var(--text-muted)', gridColumn: '1/-1' }}>
                        No files match your search filter.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          ) : (
            <Editor height="100%" language={activeFile.language} value={activeContent}
              onChange={handleEditorChange} theme={monacoTheme}
              onMount={editor => {
                editorRef.current = editor
                editor.onDidChangeCursorPosition(e => {
                  setCursorPos({ line: e.position.lineNumber, col: e.position.column })
                })
              }}
              options={{
                fontSize,
                fontFamily,
                fontLigatures: true,
                lineHeight: fontSize * 1.75,
                letterSpacing: 0.3,
                minimap: { enabled: minimap },
                scrollBeyondLastLine: false,
                padding: { top: 20, bottom: 20 },
                lineNumbers: 'on',
                renderLineHighlight: 'line',
                tabSize: 4,
                insertSpaces: true,
                wordWrap: wordWrap ? 'on' : 'off',
                smoothScrolling: true,
                cursorBlinking: 'expand',
                cursorSmoothCaretAnimation: 'on',
                cursorWidth: 2,
                bracketPairColorization: { enabled: true },
                guides: { bracketPairs: true, indentation: true },
                formatOnPaste: true,
                automaticLayout: true,
                suggest: { showSnippets: true },
                quickSuggestions: true,
                snippetSuggestions: 'top',
                acceptSuggestionOnCommitCharacter: true,
                renderWhitespace: 'selection',
                scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
              }}
            />
          )}
        </div>

        {/* Output panel */}
        {showOutput && <OutputPanel output={output} running={running} onClose={() => setShowOutput(false)} />}

        {/* Status bar */}
        {activeFile && (
          <div className="flex items-center gap-4 px-4"
               style={{ height: '22px', flexShrink: 0, fontSize: '0.68rem', background: langColor(activeFile.language), color: 'rgba(255,255,255,0.9)' }}>
            <span style={{ fontWeight: 700 }}>{langLabel(activeFile.language)}</span>
            <span style={{ opacity: 0.7 }}>Ln {cursorPos.line}, Col {cursorPos.col}</span>
            <span style={{ opacity: 0.7 }}>UTF-8</span>
            <span style={{ opacity: 0.7 }}>Spaces: 4</span>
            {wordWrap && <span style={{ opacity: 0.7 }}>Wrap</span>}
            <span style={{ marginLeft: 'auto', opacity: 0.65 }}>
              {FONT_OPTIONS.find(f => f.id === fontFamily)?.label.replace(' 😄','') || ''} · {fontSize}px · ⌘S to save
            </span>
          </div>
        )}
      </div>

      {showNewModal && <NewFileModal onClose={() => setShowNewModal(false)} onCreate={createFile} />}
      {renameFile   && <RenameModal  file={renameFile} onClose={() => setRenameFile(null)} onRename={renameFileFn} />}

      {/* AI Prompt input dialog */}
      {aiPromptOpen && (
        <div className="fixed inset-0 z-[1100] flex items-end justify-center pb-10 lg:items-center"
             style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
             onClick={() => setAiPromptOpen(false)}>
          <div className="rounded-2xl p-5 w-full max-w-lg shadow-2xl"
               style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
               onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                   style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
                <Wand2 size={15} color="#fff" />
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text)' }}>Ask AI to edit your code</p>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 1 }}>
                  {activeFile?.name} &middot; {langLabel(activeFile?.language)}
                </p>
              </div>
            </div>
            <form onSubmit={submitAiPrompt} className="flex flex-col gap-3">
              <textarea
                autoFocus
                value={aiPromptText}
                onChange={e => setAiPromptText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitAiPrompt(e) } }}
                placeholder="e.g. write the main function and make this program run"
                rows={3}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)', lineHeight: 1.55 }}
              />
              <div className="flex items-center justify-between gap-2">
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Enter to send &middot; Shift+Enter for newline</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAiPromptOpen(false)}
                    className="px-4 py-1.5 rounded-xl text-xs transition-opacity hover:opacity-70"
                    style={{ background: 'var(--glass)', color: 'var(--text-muted)', border: '1px solid var(--glass-border)' }}>
                    Cancel
                  </button>
                  <button type="submit" disabled={!aiPromptText.trim()}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
                    style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', color: '#fff' }}>
                    <Wand2 size={11} /> Send
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {aiPlan && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center"
             style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
             onClick={() => setAiPlan(null)}>
          <div className="rounded-2xl p-6 w-full max-w-sm shadow-2xl"
               style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
               onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                   style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', boxShadow: '0 2px 14px var(--accent-glow)' }}>
                <Wand2 size={17} color="#fff" />
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>AI wants to:</p>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>Confirm to apply changes</p>
              </div>
            </div>
            <div className="rounded-xl px-4 py-3 mb-5"
                 style={{ background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)' }}>
              <p style={{ fontSize: '0.88rem', color: 'var(--text)', lineHeight: 1.55 }}>{aiPlan.plan}</p>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setAiPlan(null)}
                className="px-4 py-2 rounded-xl text-sm transition-opacity hover:opacity-70"
                style={{ background: 'var(--glass)', color: 'var(--text-muted)', border: '1px solid var(--glass-border)' }}>
                Cancel
              </button>
              <button onClick={applyAiCompletion}
                className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', color: '#fff', boxShadow: '0 2px 12px var(--accent-glow)' }}>
                <Wand2 size={13} /> Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
