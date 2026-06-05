import { useState } from 'react'
import { Sparkles, Clock, ClipboardList, Send, Calendar, Check, Copy, AlertCircle, RefreshCw } from 'lucide-react'

const MODELS = [
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    tag: 'Recommended',
    tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    borderColor: 'border-emerald-500/50 shadow-emerald-500/10',
    activeColor: 'text-emerald-400',
    desc: 'Fast, smart, great at structured planning. Best overall for scheduling.'
  },
  {
    id: 'deepseek/deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'DeepSeek',
    tag: 'Best reasoning',
    tagColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    borderColor: 'border-purple-500/50 shadow-purple-500/10',
    activeColor: 'text-purple-400',
    desc: 'Strong chain-of-thought reasoning. Ideal for complex or packed schedules.'
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    name: 'Llama 3.3 70B',
    provider: 'Meta',
    tag: 'Reliable',
    tagColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    borderColor: 'border-blue-500/50 shadow-blue-500/10',
    activeColor: 'text-blue-400',
    desc: 'Solid all-rounder. Good JSON consistency. Already used in Base Camp.'
  },
  {
    id: 'qwen/qwen3-next-80b-a3b-instruct:free',
    name: 'Qwen 3 Next',
    provider: 'Alibaba',
    tag: 'Powerful (Free)',
    tagColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    borderColor: 'border-amber-500/50 shadow-amber-500/10',
    activeColor: 'text-amber-400',
    desc: 'Massive experimental model. Handles detailed multi-priority schedules well.'
  },
  {
    id: 'mistralai/mistral-7b-instruct',
    name: 'Mistral 7B',
    provider: 'Mistral',
    tag: 'Lightweight',
    tagColor: 'bg-zinc-500/20 text-zinc-300 border-zinc-500/30',
    borderColor: 'border-zinc-500/50 shadow-zinc-500/10',
    activeColor: 'text-zinc-400',
    desc: 'Smallest and fastest. Good for quick schedules when you need speed.'
  }
]

const COLOR_STYLING = {
  green: {
    bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200',
    bullet: 'bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]',
    badge: 'border border-emerald-500/20 bg-emerald-500/20 text-emerald-300',
    label: 'Coding / DSA'
  },
  blue: {
    bg: 'bg-blue-500/10 border-blue-500/20 text-blue-200',
    bullet: 'bg-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.5)]',
    badge: 'border border-blue-500/20 bg-blue-500/20 text-blue-300',
    label: 'Study / System Design'
  },
  amber: {
    bg: 'bg-amber-500/10 border-amber-500/20 text-amber-200',
    bullet: 'bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]',
    badge: 'border border-amber-500/20 bg-amber-500/20 text-amber-300',
    label: 'Job Prep / Applications'
  },
  gray: {
    bg: 'bg-zinc-500/10 border-zinc-500/20 text-zinc-300',
    bullet: 'bg-zinc-400 shadow-[0_0_10px_rgba(161,161,170,0.5)]',
    badge: 'border border-zinc-700 bg-zinc-800 text-zinc-400',
    label: 'Break / Rest'
  },
  pink: {
    bg: 'bg-pink-500/10 border-pink-500/20 text-pink-200',
    bullet: 'bg-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.5)]',
    badge: 'border border-pink-500/20 bg-pink-500/20 text-pink-300',
    label: 'Meeting / Call'
  },
  purple: {
    bg: 'bg-purple-500/10 border-purple-500/20 text-purple-200',
    bullet: 'bg-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.5)]',
    badge: 'border border-purple-500/20 bg-purple-500/20 text-purple-300',
    label: 'General / Other'
  }
}

const getTaskCategoryColor = (taskDesc) => {
  const desc = taskDesc.toLowerCase()
  if (desc.includes('dsa') || desc.includes('leetcode') || desc.includes('coding') || desc.includes('practice') || desc.includes('program') || desc.includes('algorithm') || desc.includes('excalidraw')) {
    return 'green'
  }
  if (desc.includes('hld') || desc.includes('lld') || desc.includes('study') || desc.includes('review') || desc.includes('read') || desc.includes('design') || desc.includes('learn') || desc.includes('course') || desc.includes('notion') || desc.includes('note')) {
    return 'blue'
  }
  if (desc.includes('job') || desc.includes('apply') || desc.includes('application') || desc.includes('resume') || desc.includes('linkedin') || desc.includes('career') || desc.includes('portfolio') || desc.includes('interview prep')) {
    return 'amber'
  }
  if (desc.includes('break') || desc.includes('lunch') || desc.includes('rest') || desc.includes('dinner') || desc.includes('breakfast') || desc.includes('snack') || desc.includes('relax') || desc.includes('sleep') || desc.includes('nap') || desc.includes('coffee') || desc.includes('tea')) {
    return 'gray'
  }
  if (desc.includes('meeting') || desc.includes('standup') || desc.includes('call') || desc.includes('sync') || desc.includes('interview') || desc.includes('discuss') || desc.includes('email') || desc.includes('gmail')) {
    return 'pink'
  }
  return 'purple'
}

export default function SchedulerWidget() {
  const [selectedModel, setSelectedModel] = useState(MODELS[0].id)
  const [wakeTime, setWakeTime]           = useState('08:00')
  const [tasks, setTasks]                 = useState('')
  const [commitments, setCommitments]     = useState('')
  const [schedule, setSchedule]           = useState(null)
  const [loading, setLoading]             = useState(false)
  const [error, setError]                 = useState('')
  const [copied, setCopied]               = useState(false)
  const [generatedModel, setGeneratedModel] = useState('')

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

    const systemPrompt = `You are a personal productivity scheduler. Return ONLY a JSON array, no markdown, no backticks, no explanation.
Format: [{"time": "8:00 AM", "task": "description"}, ...]
Rules: start from wake time, add breaks every 90 min, group similar tasks, be specific, end by 10 PM, slots 30-90 min each.`

    const userPrompt = `Generate a schedule starting at ${wakeTime} for today.
Goals/Tasks: ${tasks}
Fixed commitments (meetings/calls): ${commitments || 'None'}`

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
          temperature: 0.7
        })
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        const errMsg = errData?.error?.message || `API Error (Status ${response.status})`
        if (errMsg.includes('User not found') || errMsg.toLowerCase().includes('unauthorized') || response.status === 401) {
          throw new Error("OpenRouter returned 'User not found' or 'Unauthorized'. This indicates that the VITE_OPENROUTER_KEY in your .env file is invalid, expired, or has been revoked. Please check your key on openrouter.ai, update it in your .env file, and restart your dashboard dev server.")
        }
        throw new Error(errMsg)
      }

      const data = await response.json()
      const rawText = data?.choices?.[0]?.message?.content || ''

      if (!rawText.trim()) {
        throw new Error('AI returned an empty response. Please try again.')
      }

      // Regex-safe extraction of JSON array
      let parsedArray = null
      try {
        parsedArray = JSON.parse(rawText.trim())
      } catch (directError) {
        // Fallback to regex match
        const match = rawText.match(/\[\s*\{[\s\S]*\}\s*\]/)
        if (match) {
          try {
            parsedArray = JSON.parse(match[0])
          } catch (regexError) {
            console.error("Regex match JSON parse error:", regexError)
          }
        }
      }

      if (!Array.isArray(parsedArray) || parsedArray.length === 0) {
        console.warn("Raw content returned:", rawText)
        throw new Error('Could not parse a valid schedule array from the AI response. Try another model or refine your inputs.')
      }

      setSchedule(parsedArray)
      const selectedModelObj = MODELS.find(m => m.id === selectedModel)
      setGeneratedModel(selectedModelObj ? selectedModelObj.name : selectedModel)
    } catch (err) {
      console.error(err)
      setError(err.message || 'An unexpected error occurred while communicating with OpenRouter.')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    if (!schedule) return
    const text = schedule.map(item => `- **${item.time}**: ${item.task}`).join('\n')
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const selectedModelInfo = MODELS.find(m => m.id === selectedModel)

  return (
    <div className="glass-card w-full mt-8 p-6 md:p-8 rounded-3xl border border-border shadow-[var(--glass-shadow-lg)] backdrop-blur-2xl transition-all">
      <div className="flex items-center gap-3 border-b border-border/40 pb-5 mb-6">
        <div className="h-10 w-10 rounded-2xl flex items-center justify-center bg-gradient-to-br from-indigo-500 to-purple-500 text-white shadow-lg shadow-purple-500/20">
          <Sparkles size={20} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">AI Daily Schedule Planner</h2>
          <p className="text-xs font-semibold text-foreground-muted uppercase tracking-wider mt-0.5">Powered by OpenRouter AI</p>
        </div>
      </div>

      {/* Model Selector Section */}
      <div className="mb-6">
        <label className="text-xs font-bold uppercase tracking-widest text-foreground-muted block mb-3">
          Select AI Planning Model
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {MODELS.map((model) => {
            const isSelected = selectedModel === model.id
            return (
              <button
                key={model.id}
                onClick={() => setSelectedModel(model.id)}
                className={`flex flex-col items-start p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer outline-none
                  ${isSelected 
                    ? `bg-[var(--glass-hover)] ${model.borderColor} ring-1 ring-[var(--accent)]/50` 
                    : 'bg-transparent border-border hover:bg-[var(--glass)] hover:border-border-strong'}`}
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <span className={`text-[0.6rem] font-semibold text-foreground-muted`}>{model.provider}</span>
                  <span className={`px-2 py-0.5 text-[0.6rem] font-bold rounded-full border ${model.tagColor}`}>
                    {model.tag}
                  </span>
                </div>
                <h3 className={`text-sm font-bold mt-2 truncate w-full ${isSelected ? model.activeColor : 'text-foreground'}`}>
                  {model.name}
                </h3>
                <p className="text-[0.72rem] text-foreground-muted leading-relaxed mt-2.5 line-clamp-3">
                  {model.desc}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Form Fields Section */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-6">
        <div className="md:col-span-3">
          <label className="text-xs font-bold uppercase tracking-widest text-foreground-muted block mb-2">
            <Clock size={12} className="inline mr-1 -mt-0.5 text-[var(--accent)]" /> Wake Up Time
          </label>
          <input
            type="time"
            value={wakeTime}
            onChange={(e) => setWakeTime(e.target.value)}
            className="w-full bg-[var(--glass)] border border-border rounded-xl px-4 py-3 text-foreground text-sm font-semibold focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all cursor-pointer"
          />
        </div>

        <div className="md:col-span-9">
          <label className="text-xs font-bold uppercase tracking-widest text-foreground-muted block mb-2">
            Meetings & Commitments (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. 10:00 AM Standup, 3:00 PM Mentor Call, 1:00 PM Lunch"
            value={commitments}
            onChange={(e) => setCommitments(e.target.value)}
            className="w-full bg-[var(--glass)] border border-border rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-foreground-muted focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all"
          />
        </div>

        <div className="md:col-span-12">
          <label className="text-xs font-bold uppercase tracking-widest text-foreground-muted block mb-2">
            <ClipboardList size={12} className="inline mr-1 -mt-0.5 text-[var(--accent)]" /> Today's Goals & Tasks
          </label>
          <textarea
            placeholder="What would you like to achieve today? List your goals, study topics, coding tasks, or chores..."
            value={tasks}
            onChange={(e) => setTasks(e.target.value)}
            rows={3}
            className="w-full bg-[var(--glass)] border border-border rounded-xl px-4 py-3 text-foreground text-sm placeholder:text-foreground-muted focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/20 transition-all resize-y"
          />
        </div>
      </div>

      {/* Generate Button / Progress States */}
      <div className="flex flex-col sm:flex-row items-center gap-4 border-b border-border/30 pb-6 mb-6">
        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full sm:w-auto btn btn-primary flex items-center justify-center gap-2.5 px-6 py-3 cursor-pointer shadow-lg disabled:opacity-50"
        >
          {loading ? (
            <>
              <RefreshCw size={16} className="animate-spin" />
              <span>Generating Day Plan...</span>
            </>
          ) : (
            <>
              <Send size={16} />
              <span>Generate Schedule</span>
            </>
          )}
        </button>

        {loading && selectedModelInfo && (
          <div className="flex items-center gap-2.5 text-xs text-foreground-muted animate-pulse">
            <div className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
            <span>AI planner is processing your commitments with <strong>{selectedModelInfo.name}</strong>...</span>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 mb-6 text-red-200 text-sm">
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-400" />
          <div>
            <p className="font-bold text-red-400">Scheduling Failed</p>
            <p className="mt-1 leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {/* Generated Output */}
      {schedule && (
        <div className="scale-in">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Your Generated Schedule</span>
              <span className="px-2 py-0.5 text-[0.65rem] font-bold rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                Created by {generatedModel}
              </span>
            </div>
            <button
              onClick={handleCopy}
              className="flex items-center gap-2 bg-[var(--glass)] hover:bg-[var(--glass-hover)] border border-border text-foreground-muted hover:text-foreground px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={13} className="text-emerald-400" />
                  <span className="text-emerald-400">Copied Markdown!</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  <span>Copy Plan</span>
                </>
              )}
            </button>
          </div>

          <div className="relative border-l border-border/40 ml-3 pl-6 space-y-4">
            {schedule.map((item, index) => {
              const colorKey = getTaskCategoryColor(item.task)
              const style = COLOR_STYLING[colorKey]
              
              return (
                <div key={index} className="relative group">
                  {/* Timeline bullet dot */}
                  <div className={`absolute -left-[30px] top-[14px] w-2 h-2 rounded-full border border-background ${style.bullet}`} />
                  
                  <div className={`rounded-2xl border ${style.bg} p-4 transition-all duration-300 hover:translate-x-1 shadow-sm`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-2 text-foreground font-bold">
                        <Clock size={13} className="opacity-70 text-foreground-muted" />
                        <span className="text-sm font-mono tracking-tight">{item.time}</span>
                      </div>
                      <span className={`px-2 py-0.5 text-[0.65rem] font-bold rounded-md uppercase tracking-wider ${style.badge}`}>
                        {style.label}
                      </span>
                    </div>
                    <p className="mt-2 text-[0.9rem] font-medium leading-relaxed">
                      {item.task}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
