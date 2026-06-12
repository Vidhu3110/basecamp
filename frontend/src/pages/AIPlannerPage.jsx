import { useState, useEffect } from 'react'
import { useToast } from '../components/Toast'
import { api } from '../utils/api'
import { 
  Sparkles, Clock, ClipboardList, Send, CalendarPlus, Check, Copy, 
  AlertCircle, RefreshCw, Trash2, Edit3, X, CheckCircle2,
  BookOpen, Code2, Dumbbell, Coffee, Briefcase, Music, LayoutGrid, Calendar
} from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

const MODELS = [
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    tag: 'Recommended',
    tagColor: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
    borderColor: 'border-emerald-500/50 shadow-emerald-500/10',
    activeColor: 'text-emerald-600 dark:text-emerald-400',
    desc: 'Fast, smart, great at structured planning. Best overall for scheduling.'
  },
  {
    id: 'deepseek/deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'DeepSeek',
    tag: 'Best reasoning',
    tagColor: 'bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-500/30',
    borderColor: 'border-purple-500/50 shadow-purple-500/10',
    activeColor: 'text-purple-600 dark:text-purple-400',
    desc: 'Strong chain-of-thought reasoning. Ideal for complex or packed schedules.'
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    name: 'Llama 3.3 70B',
    provider: 'Meta',
    tag: 'Reliable',
    tagColor: 'bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-500/30',
    borderColor: 'border-blue-500/50 shadow-blue-500/10',
    activeColor: 'text-blue-600 dark:text-blue-400',
    desc: 'Solid all-rounder. Good JSON consistency. Already used in Base Camp.'
  },
  {
    id: 'qwen/qwen3-next-80b-a3b-instruct:free',
    name: 'Qwen 3 Next',
    provider: 'Alibaba',
    tag: 'Powerful (Free)',
    tagColor: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/30',
    borderColor: 'border-emerald-500/50 shadow-emerald-500/10',
    activeColor: 'text-amber-600 dark:text-amber-400',
    desc: 'Massive experimental model. Handles detailed multi-priority schedules well.'
  },
  {
    id: 'mistralai/mistral-7b-instruct',
    name: 'Mistral 7B',
    provider: 'Mistral',
    tag: 'Lightweight',
    tagColor: 'bg-zinc-500/20 text-zinc-800 dark:text-zinc-300 border-zinc-500/30',
    borderColor: 'border-zinc-500/50 shadow-zinc-500/10',
    activeColor: 'text-zinc-650 dark:text-zinc-400',
    desc: 'Smallest and fastest. Good for quick schedules when you need speed.'
  }
]

const CATEGORY_STYLING = {
  Study: {
    bg: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-800 dark:text-indigo-200',
    bullet: 'bg-indigo-400 shadow-[0_0_10px_rgba(139,92,246,0.5)]',
    badge: 'border border-indigo-500/20 bg-indigo-500/20 text-indigo-850 dark:text-indigo-300',
    icon: BookOpen
  },
  Code: {
    bg: 'bg-blue-500/10 border-blue-500/20 text-blue-800 dark:text-blue-200',
    bullet: 'bg-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.5)]',
    badge: 'border border-blue-500/20 bg-blue-500/20 text-blue-850 dark:text-blue-300',
    icon: Code2
  },
  Exercise: {
    bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800 dark:text-emerald-200',
    bullet: 'bg-emerald-400 shadow-[0_0_10px_rgba(34,197,94,0.5)]',
    badge: 'border border-emerald-500/20 bg-emerald-500/20 text-emerald-850 dark:text-emerald-300',
    icon: Dumbbell
  },
  Break: {
    bg: 'bg-amber-500/10 border-amber-500/20 text-amber-800 dark:text-amber-200',
    bullet: 'bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]',
    badge: 'border border-amber-500/20 bg-amber-500/20 text-amber-850 dark:text-amber-300',
    icon: Coffee
  },
  Work: {
    bg: 'bg-rose-500/10 border-rose-500/20 text-rose-800 dark:text-rose-200',
    bullet: 'bg-rose-400 shadow-[0_0_10px_rgba(239,68,68,0.5)]',
    badge: 'border border-rose-500/20 bg-rose-500/20 text-rose-850 dark:text-rose-300',
    icon: Briefcase
  },
  Hobby: {
    bg: 'bg-pink-500/10 border-pink-500/20 text-pink-800 dark:text-pink-200',
    bullet: 'bg-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.5)]',
    badge: 'border border-pink-500/20 bg-pink-500/20 text-pink-850 dark:text-pink-300',
    icon: Music
  }
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const getCategory = (cat) => {
  const c = String(cat || '').trim()
  if (CATEGORY_STYLING[c]) return c
  const keys = Object.keys(CATEGORY_STYLING)
  const matched = keys.find(k => k.toLowerCase() === c.toLowerCase())
  return matched || 'Study'
}

const fmt12 = (h24) => {
  if (!h24) return ''
  const [hStr, mStr] = h24.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (isNaN(h) || isNaN(m)) return h24
  const ampm = h >= 12 ? 'PM' : 'AM'
  const displayHour = h % 12 === 0 ? 12 : h % 12
  return `${displayHour}:${String(m).padStart(2, '0')} ${ampm}`
}

export default function AIPlannerPage() {
  const toast = useToast()
  
  const [selectedModel, setSelectedModel] = useState(MODELS[0].id)
  const [startTime, setStartTime]         = useState('09:00')
  const [endTime, setEndTime]             = useState('17:00')
  const [includeBreaks, setIncludeBreaks] = useState(true)
  const [tasks, setTasks]                 = useState('')
  const [commitments, setCommitments]     = useState('')
  const [schedule, setSchedule]           = useState(null)
  const [loading, setLoading]             = useState(false)
  const [error, setError]                 = useState('')
  const [copied, setCopied]               = useState(false)
  const [generatedModel, setGeneratedModel] = useState('')
  
  const [targetDow, setTargetDow]         = useState(() => {
    const day = new Date().getDay()
    return day === 0 ? 6 : day - 1
  })
  const [exporting, setExporting]         = useState(false)
  const [editingIndex, setEditingIndex]   = useState(null)
  const [editForm, setEditForm]           = useState(null)

  const handleGenerate = async () => {
    if (!tasks.trim()) {
      setError('Please provide at least one task or goal for today.')
      return
    }

    setLoading(true)
    setError('')
    setSchedule(null)
    setGeneratedModel('')

    const key = import.meta.env.VITE_OPENROUTER_KEY || ''
    if (!key) {
      setError('VITE_OPENROUTER_KEY is not defined in your environment variables. Please check your config.')
      setLoading(false)
      return
    }

    const systemPrompt = `You are an AI personal productivity scheduler.
You are tasked with creating an optimized daily schedule based on a time window, a list of tasks/goals, and fixed commitments.

JSON Format:
Return ONLY a valid JSON array of time blocks, with no markdown code blocks, backticks, prefix, suffix, or explanation.
[
  {
    "start": "HH:MM",
    "end": "HH:MM",
    "task": "A concise title for the task (e.g. Study L2 MAC)",
    "category": "Study | Code | Exercise | Break | Work | Hobby",
    "description": "A minimal, practical description (1 short sentence) of what will be done in this block, tailored specifically to the task title"
  }
]

Strict Scheduling Rules:
1. TIME WINDOW: Start time must be exactly "${startTime}" and the final task must end at or before "${endTime}". Do not plan any time blocks outside this range.
2. FIXED COMMITMENTS: You MUST schedule all Fixed Commitments at their exact specified times. Treat these as absolute hard constraints. Plan all other tasks around them. For example, if a fixed commitment is at 10:00 AM, place a block starting at "10:00" and ending at "10:30" or "11:00" (estimate 30-60 mins if unspecified) and ensure no other block overlaps this time.
3. LOGICAL BLOCK ALIGNMENT: Schedule blocks in clean, user-friendly intervals. Block start and end times should ideally be multiples of 5, 15, or 30 minutes (e.g. 09:00, 09:15, 10:30, 14:45) rather than arbitrary times like 09:13 or 10:47.
4. TASKS DISTRIBUTION: Distribute the provided tasks and goals across the available time window. Estimate realistic durations based on the task description. If there are too many tasks, prioritize and schedule the most important ones. If there are few tasks, schedule deep focus blocks for them.
5. NO GENERIC DAILY ROUTINES: Do NOT schedule basic routines (waking up, breakfast, lunch, dinner, sleeping, cleaning, showering) unless the user explicitly listed them in their inputs.
6. SEQUENCING & FOCUS: Sequence tasks logically. Place high-focus tasks (like Code, Study, Work) earlier in the day when cognitive energy is highest.
7. BREAKS: ${includeBreaks ? 'Include brief breaks (10-30 mins) between intense blocks (e.g., after 90-120 minutes of study/work).' : 'Do not insert breaks unless explicitly requested.'}
8. SEQUENTIAL & NO OVERLAPS: Time blocks must be strictly sequential, continuous (no gaps unless scheduled as a Break category block), and must never overlap with each other.
9. CATEGORIES: Every block must be assigned one of these exact categories: "Study", "Code", "Exercise", "Break", "Work", "Hobby". Do not use any other category names.`

    const userPrompt = `Generate a schedule for the time window ${startTime} to ${endTime} today.
Tasks/Goals to schedule: ${tasks}
Fixed Commitments (meetings/calls at specific times): ${commitments || 'None'}`

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'Base Camp Scheduler'
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          max_tokens: 1200,
          temperature: 0.5
        })
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        const errMsg = errData?.error?.message || `API Error (Status ${response.status})`
        if (errMsg.includes('User not found') || errMsg.toLowerCase().includes('unauthorized') || response.status === 401) {
          throw new Error("OpenRouter credentials invalid or revoked. Check VITE_OPENROUTER_KEY in your .env configuration.")
        }
        throw new Error(errMsg)
      }

      const data = await response.json()
      const rawText = data?.choices?.[0]?.message?.content || ''

      if (!rawText.trim()) {
        throw new Error('AI returned an empty response. Please try again.')
      }

      // Robust Parsing Block
      let cleanText = rawText.trim()
      
      // 1. Remove markdown code block wraps
      if (cleanText.includes('```')) {
        const match = cleanText.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
        if (match && match[1]) {
          cleanText = match[1].trim()
        } else {
          cleanText = cleanText.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim()
        }
      }
      
      // 2. Remove comments
      cleanText = cleanText.replace(/\/\*[\s\S]*?\*\/|([^\\:]|^)\/\/.*$/gm, '$1')

      let parsedArray = null
      try {
        parsedArray = JSON.parse(cleanText)
      } catch (directError) {
        console.warn("Direct JSON parse failed, trying regex extraction and cleanups...", directError)
      }

      if (!parsedArray || !Array.isArray(parsedArray)) {
        // 3. Try to extract array using bracket matching
        const arrayMatch = cleanText.match(/\[\s*\{[\s\S]*\}\s*\]/)
        if (arrayMatch) {
          let arrayText = arrayMatch[0].trim()
          // Clean up trailing commas in the array/objects
          arrayText = arrayText.replace(/,\s*([\]}])/g, '$1')
          try {
            parsedArray = JSON.parse(arrayText)
          } catch (regexErr) {
            console.error("Regex JSON extraction parse failed", regexErr)
          }
        }
      }

      if (!parsedArray && typeof cleanText === 'string') {
        // 4. Check if wrapped in an object like { "schedule": [...] }
        try {
          const cleanedTextObj = cleanText.replace(/,\s*([\]}])/g, '$1')
          const parsedObj = JSON.parse(cleanedTextObj)
          if (parsedObj && typeof parsedObj === 'object') {
            for (const key in parsedObj) {
              if (Array.isArray(parsedObj[key])) {
                parsedArray = parsedObj[key]
                break
              }
            }
          }
        } catch (e) {
          console.warn("Object wrapping parse failed", e)
        }
      }

      if (!Array.isArray(parsedArray) || parsedArray.length === 0) {
        throw new Error('Could not parse a valid schedule array from the AI response. Try another model or refine your inputs.')
      }

      // Format elements and initialize checklist state
      const formatted = parsedArray.map(item => ({
        ...item,
        category: getCategory(item.category),
        description: item.description || '',
        completed: false
      }))

      setSchedule(formatted)
      const selectedModelObj = MODELS.find(m => m.id === selectedModel)
      setGeneratedModel(selectedModelObj ? selectedModelObj.name : selectedModel)
      toast.success('Schedule generated successfully!')
    } catch (err) {
      console.error(err)
      setError(err.message || 'An unexpected error occurred while communicating with OpenRouter.')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    if (!schedule) return
    const text = schedule.map(item => `- **${fmt12(item.start)} - ${fmt12(item.end)}** [${item.category}]: ${item.task}`).join('\n')
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success('Schedule copied as markdown!')
  }

  const toggleComplete = (index) => {
    const newSchedule = [...schedule]
    newSchedule[index].completed = !newSchedule[index].completed
    setSchedule(newSchedule)
  }

  const handleDeleteItem = (index) => {
    const newSchedule = schedule.filter((_, i) => i !== index)
    setSchedule(newSchedule.length > 0 ? newSchedule : null)
    toast.info('Item removed from generated plan.')
  }

  const startEdit = (index) => {
    setEditingIndex(index)
    setEditForm({ ...schedule[index] })
  }

  const saveEdit = (index) => {
    if (!editForm.task.trim()) return
    const newSchedule = [...schedule]
    newSchedule[index] = {
      ...editForm,
      category: getCategory(editForm.category)
    }
    // Resort schedule by start time
    newSchedule.sort((a, b) => a.start.localeCompare(b.start))
    setSchedule(newSchedule)
    setEditingIndex(null)
    setEditForm(null)
    toast.success('Block updated inline.')
  }

  const handleExportToTimetable = async () => {
    if (!schedule || schedule.length === 0) return
    setExporting(true)
    try {
      const promises = schedule
        .filter(item => !item.completed) // Export remaining work
        .map(item => {
          const cat = getCategory(item.category)
          const colors = {
            Study: '#8b5cf6',
            Code: '#3b82f6',
            Exercise: '#22c55e',
            Break: '#f59e0b',
            Work: '#ef4444',
            Hobby: '#ec4899'
          }
          const payload = {
            title: item.task,
            category: cat,
            color: colors[cat] || '#8b5cf6',
            day_of_week: Number(targetDow),
            start_time: item.start,
            end_time: item.end,
            notes: item.description || `Scheduled block: ${item.task}`,
            is_recurring: false,
            specific_date: ''
          }
          return api.addTimetableBlock(payload)
        })

      await Promise.all(promises)
      toast.success(`Exported ${promises.length} schedule blocks to ${DAYS[targetDow]}!`)
    } catch (err) {
      console.error(err)
      toast.error('Failed to export blocks to Timetable.')
    } finally {
      setExporting(false)
    }
  }

  const selectedModelInfo = MODELS.find(m => m.id === selectedModel)

  return (
    <PageTransition>
      <div className="space-y-6 max-w-6xl mx-auto pb-24">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <Sparkles size={26} className="text-[var(--accent)]" /> AI Daily Schedule Planner
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">
              Structure your focus, priorities, and meetings into an optimized, continuous timeline ⚡
            </p>
          </div>
        </div>

        {/* Model Selector Card Grid */}
        <div className="card p-5 md:p-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <label className="text-xs font-bold uppercase tracking-widest text-foreground-muted block mb-3.5">
            Select AI Planning Model
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {MODELS.map((model) => {
              const isSelected = selectedModel === model.id
              return (
                <button
                  key={model.id}
                  onClick={() => setSelectedModel(model.id)}
                  className={`flex flex-col items-start p-4 rounded-2xl border text-left transition-all duration-300 cursor-pointer outline-none group
                    ${isSelected 
                      ? `bg-[var(--glass-hover)] ${model.borderColor} ring-2 ring-[var(--accent)]/30` 
                      : 'bg-transparent border-border hover:bg-[var(--glass)] hover:border-border-strong hover:-translate-y-0.5'}`}
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="text-[0.62rem] font-bold text-foreground-muted uppercase tracking-wider">{model.provider}</span>
                    <span className={`px-2 py-0.5 text-[0.6rem] font-bold rounded-full border transition-all ${model.tagColor}`}>
                      {model.tag}
                    </span>
                  </div>
                  <h3 className={`text-sm font-bold mt-2.5 truncate w-full transition-colors ${isSelected ? model.activeColor : 'text-foreground group-hover:text-foreground-strong'}`}>
                    {model.name}
                  </h3>
                  <p className="text-[0.72rem] text-foreground-muted leading-relaxed mt-2 line-clamp-3">
                    {model.desc}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Workspace Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Form Inputs */}
          <div className="lg:col-span-5 space-y-6">
            {/* Config Card */}
            <div className="card p-5 md:p-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-foreground-muted border-b border-border/20 pb-2 flex items-center gap-1.5">
                <Clock size={12} className="text-[var(--accent)]" /> Time Window Configuration
              </h3>
              
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-background/45 border border-border rounded-xl px-3 py-2.5 text-foreground text-xs font-bold focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full bg-background/45 border border-border rounded-xl px-3 py-2.5 text-foreground text-xs font-bold focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all cursor-pointer"
                  />
                </div>
              </div>

              {/* Custom Toggle Switch for Breaks */}
              <div className="pt-2 border-t border-border/20">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className="relative">
                    <input 
                      type="checkbox" 
                      checked={includeBreaks}
                      onChange={e => setIncludeBreaks(e.target.checked)}
                      className="sr-only" 
                    />
                    <div className={`w-9 h-5.5 rounded-full transition-colors ${includeBreaks ? 'bg-[var(--accent)]' : 'bg-zinc-300 dark:bg-zinc-800 border border-border'}`} />
                    <div className={`absolute left-0.5 top-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform ${includeBreaks ? 'translate-x-3.5' : 'translate-x-0'}`} />
                  </div>
                  <span className="text-xs font-semibold text-foreground-muted group-hover:text-foreground transition-colors">
                    Auto-insert brief breaks
                  </span>
                </label>
              </div>
            </div>

            {/* Targets Card */}
            <div className="card p-5 md:p-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-sm space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-foreground-muted border-b border-border/20 pb-2 flex items-center gap-1.5">
                <ClipboardList size={12} className="text-[var(--accent)]" /> Scheduling Targets
              </h3>
              
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1.5">
                  Today's Focus, Topics & Tasks
                </label>
                <textarea
                  placeholder="List what you want to work on (e.g. 2 hours of DSA tree algorithms, finish system design HLD review, research new stack)..."
                  value={tasks}
                  onChange={(e) => setTasks(e.target.value)}
                  rows={4}
                  className="w-full bg-background/45 border border-border rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-foreground-muted/65 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all resize-y"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1.5">
                  Fixed Commitments / Meetings (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 10:00 AM Standup meeting, 3:30 PM Call with interviewer"
                  value={commitments}
                  onChange={(e) => setCommitments(e.target.value)}
                  className="w-full bg-background/45 border border-border rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-foreground-muted/65 focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all"
                />
              </div>
            </div>

            {/* Trigger Button */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleGenerate}
                disabled={loading}
                className="w-full btn btn-primary flex items-center justify-center gap-2.5 px-6 py-3.5 cursor-pointer shadow-lg disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Planning Hours...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Generate Hour Schedule</span>
                  </>
                )}
              </button>
            </div>

            {/* Error Alert Box */}
            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-red-200 text-sm">
                <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-400" />
                <div>
                  <p className="font-bold text-red-400">Scheduling Blocked</p>
                  <p className="mt-1 leading-relaxed">{error}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Output / Placeholder */}
          <div className="lg:col-span-7">
            {loading && (
              <div className="card p-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] text-center shadow-sm space-y-4 animate-pulse flex flex-col items-center justify-center min-h-[350px]">
                <RefreshCw size={36} className="animate-spin text-[var(--accent)] mb-2" />
                <h4 className="text-base font-bold text-foreground">Structuring hours precisely...</h4>
                {selectedModelInfo && (
                  <p className="text-xs text-foreground-muted max-w-xs leading-relaxed">
                    Analyzing constraints and logically formatting timetable blocks using <strong>{selectedModelInfo.name}</strong>
                  </p>
                )}
              </div>
            )}

            {!loading && !schedule && (
              <div className="card p-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] text-center shadow-sm space-y-6 flex flex-col items-center justify-center min-h-[420px] scale-in">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 border border-purple-500/20 text-[var(--accent)] shadow-sm">
                  <Sparkles size={26} className="animate-pulse" />
                </div>
                <div className="space-y-2 max-w-sm">
                  <h3 className="text-lg font-bold text-foreground">Plan Your Day Intelligently</h3>
                  <p className="text-xs text-foreground-muted leading-relaxed">
                    Enter your focus goals, tasks, and fixed commitments on the left, and let our models arrange your timeline with absolute precision.
                  </p>
                </div>
                
                <div className="text-left w-full max-w-xs border-t border-border/20 pt-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="h-4.5 w-4.5 rounded-full bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[10px] font-bold flex items-center justify-center text-[var(--accent)] shrink-0 mt-0.5">1</span>
                    <span className="text-[11px] text-foreground-secondary leading-relaxed">Configure study window start/end times</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="h-4.5 w-4.5 rounded-full bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[10px] font-bold flex items-center justify-center text-[var(--accent)] shrink-0 mt-0.5">2</span>
                    <span className="text-[11px] text-foreground-secondary leading-relaxed">Select DeepSeek, Gemini, or Llama</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="h-4.5 w-4.5 rounded-full bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[10px] font-bold flex items-center justify-center text-[var(--accent)] shrink-0 mt-0.5">3</span>
                    <span className="text-[11px] text-foreground-secondary leading-relaxed">Verify constraints are correct & hit planning!</span>
                  </div>
                </div>
              </div>
            )}

            {!loading && schedule && (
              <div className="scale-in space-y-5">
                {/* Control bar */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[var(--surface)] border border-border/40 p-4 rounded-2xl shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Timeline</span>
                    <span className="px-2.5 py-0.5 text-[0.62rem] font-bold rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                      via {generatedModel}
                    </span>
                  </div>

                  {/* Sync actions */}
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <select
                      value={targetDow}
                      onChange={e => setTargetDow(Number(e.target.value))}
                      className="bg-background/50 border border-border text-foreground text-xs rounded-xl px-3 py-2 cursor-pointer font-semibold focus:outline-none"
                    >
                      {DAYS.map((d, i) => (
                        <option key={d} value={i}>Export to {d}</option>
                      ))}
                    </select>

                    <button
                      onClick={handleExportToTimetable}
                      disabled={exporting}
                      className="flex items-center gap-1.5 bg-[var(--accent)] hover:bg-[var(--accent)]/90 border border-transparent text-black px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                    >
                      {exporting ? (
                        <RefreshCw size={13} className="animate-spin" />
                      ) : (
                        <CalendarPlus size={13} />
                      )}
                      <span>Sync Day</span>
                    </button>

                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1.5 bg-[var(--glass)] hover:bg-[var(--glass-hover)] border border-border text-foreground-muted hover:text-foreground px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ml-auto sm:ml-0"
                      title="Copy schedule as Markdown list"
                    >
                      {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                {/* Timeline display */}
                <div className="relative border-l-2 border-border/40 ml-4 pl-7 space-y-4">
                  {schedule.map((item, index) => {
                    const styling = CATEGORY_STYLING[item.category] || CATEGORY_STYLING.Study
                    const CategoryIcon = styling.icon
                    const isEditing = editingIndex === index

                    return (
                      <div key={index} className={`relative group transition-opacity duration-300 ${item.completed ? 'opacity-45' : 'opacity-100'}`}>
                        {/* Completion indicator */}
                        <button 
                          onClick={() => toggleComplete(index)}
                          className="absolute -left-[38px] top-[14px] z-10 flex h-5 w-5 items-center justify-center rounded-full bg-background border border-border/80 text-foreground hover:border-[var(--accent)] hover:text-[var(--accent)] transition-all cursor-pointer shadow-sm"
                        >
                          {item.completed ? (
                            <CheckCircle2 size={13} className="text-emerald-400 fill-emerald-400/10" />
                          ) : (
                            <div className="h-1.5 w-1.5 rounded-full bg-foreground-muted/60 group-hover:bg-[var(--accent)]" />
                          )}
                        </button>

                        {isEditing ? (
                          /* Inline Edit Mode */
                          <div className="space-y-3 bg-[var(--glass-hover)] p-4 rounded-2xl border border-[var(--accent)]/30 shadow-md">
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">Start Time</label>
                                <input 
                                  type="time" 
                                  value={editForm.start}
                                  onChange={e => setEditForm({ ...editForm, start: e.target.value })}
                                  className="w-full bg-background/50 border border-border rounded-xl px-3 py-1.5 text-foreground text-xs font-semibold focus:outline-none focus:border-[var(--accent)]"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">End Time</label>
                                <input 
                                  type="time" 
                                  value={editForm.end}
                                  onChange={e => setEditForm({ ...editForm, end: e.target.value })}
                                  className="w-full bg-background/50 border border-border rounded-xl px-3 py-1.5 text-foreground text-xs font-semibold focus:outline-none focus:border-[var(--accent)]"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">Task Title</label>
                              <input 
                                type="text" 
                                value={editForm.task}
                                onChange={e => setEditForm({ ...editForm, task: e.target.value })}
                                className="w-full bg-background/50 border border-border rounded-xl px-3 py-2 text-foreground text-xs focus:outline-none focus:border-[var(--accent)]"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1">Description</label>
                              <input 
                                type="text" 
                                value={editForm.description || ''}
                                onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                                className="w-full bg-background/50 border border-border rounded-xl px-3 py-2 text-foreground text-xs focus:outline-none focus:border-[var(--accent)]"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold uppercase tracking-wider text-foreground-muted block mb-1.5">Category</label>
                              <div className="flex flex-wrap gap-1.5">
                                {Object.keys(CATEGORY_STYLING).map(cat => (
                                  <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setEditForm({ ...editForm, category: cat })}
                                    className={`px-3 py-1 rounded-full text-[10px] font-semibold border transition-all cursor-pointer
                                      ${editForm.category === cat 
                                        ? 'bg-[var(--accent)] border-transparent text-black font-bold' 
                                        : 'bg-transparent text-foreground-muted border-border hover:border-border-strong hover:text-foreground'}`}
                                  >
                                    {cat}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-1 border-t border-border/20">
                              <button 
                                type="button" 
                                onClick={() => { setEditingIndex(null); setEditForm(null); }}
                                className="px-3.5 py-1.5 bg-[var(--glass)] text-foreground border border-[var(--border)] hover:bg-[var(--glass-hover)] text-[11px] font-semibold rounded-lg cursor-pointer transition-colors"
                              >
                                Cancel
                              </button>
                              <button 
                                type="button" 
                                onClick={() => saveEdit(index)}
                                className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-400 to-emerald-500 text-black hover:brightness-105 text-[11px] font-bold rounded-lg cursor-pointer transition-all"
                              >
                                Save Changes
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* Normal Render */
                          <div className={`rounded-2xl border ${styling.bg} p-4 transition-all duration-300 hover:translate-x-1 shadow-sm`}>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-center gap-2 text-foreground font-bold">
                                <Clock size={13} className="opacity-75 text-foreground-muted" />
                                <span className="text-sm font-mono tracking-tight">{fmt12(item.start)} – {fmt12(item.end)}</span>
                              </div>

                              {/* Category badge & quick action buttons */}
                              <div className="flex items-center gap-2">
                                <span className={`flex items-center gap-1 px-2.5 py-0.5 text-[0.62rem] font-bold rounded-md uppercase tracking-wider ${styling.badge}`}>
                                  <CategoryIcon size={10} />
                                  {item.category}
                                </span>

                                <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 transition-opacity duration-200 ml-1">
                                  <button
                                    onClick={() => startEdit(index)}
                                    className="p-1 text-foreground-muted hover:text-foreground rounded bg-[var(--glass)] border border-[var(--border)] cursor-pointer"
                                    title="Edit Block"
                                  >
                                    <Edit3 size={11} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(index)}
                                    className="p-1 text-foreground-muted hover:text-red-400 rounded bg-[var(--glass)] border border-[var(--border)] cursor-pointer"
                                    title="Delete Block"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              </div>
                            </div>

                            <p className={`mt-2.5 text-[0.92rem] font-semibold leading-relaxed tracking-tight ${item.completed ? 'line-through text-foreground-muted' : 'text-foreground'}`}>
                              {item.task}
                            </p>
                            {item.description && (
                              <p className="mt-1 text-xs text-foreground-muted leading-relaxed font-sans italic">
                                {item.description}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
