import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import {
  Search, Loader2, ChevronDown, ChevronUp, Clock, Trash2, Copy, RotateCcw
} from 'lucide-react'
import { Card, Button, Input, Badge } from '../components/shared'
import PageTransition from '../components/shared/PageTransition'

function ScoreBar({ label, score, color = 'emerald' }) {
  const pct = Math.max(0, Math.min(100, Math.round(score || 0)))
  const barColor = color === 'emerald' ? 'bg-emerald-400' : 'bg-amber-400'

  return (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-xs font-bold uppercase tracking-widest text-foreground-muted">{label}</span>
        <span className="font-mono text-lg font-semibold">{pct}<span className="text-xs text-foreground-muted">/100</span></span>
      </div>
      <div className="h-2.5 w-full bg-black/20 rounded-full overflow-hidden border border-border/40">
        <div
          className={`h-full ${barColor} transition-all duration-500 ease-out rounded-full`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

function SkillChip({ skill, tone = 'good' }) {
  const styles = tone === 'good'
    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full border ${styles}`}>
      {skill}
    </span>
  )
}

function HistoryItem({ item, onLoad }) {
  const date = item.created_at ? new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <div
      onClick={() => onLoad(item)}
      className="group rounded-2xl border border-border/40 bg-[var(--card)] p-4 hover:border-accent/40 cursor-pointer transition-colors"
    >
      <div className="flex items-center justify-between text-xs text-foreground-muted mb-2">
        <div className="flex items-center gap-1.5">
          <Clock size={13} />
          <span>{date}</span>
        </div>
        <div className="font-mono text-foreground flex gap-3">
          <span>TF: <strong>{Math.round(item.tfidf_score || 0)}</strong></span>
          <span>LLM: <strong>{Math.round(item.llm_score || 0)}</strong></span>
        </div>
      </div>

      <div className="text-sm text-foreground line-clamp-2 mb-2">
        {item.summary || 'No summary'}
      </div>

      <div className="flex flex-wrap gap-1.5 text-[10px]">
        {(item.matched_skills || []).slice(0, 5).map((s, i) => (
          <span key={i} className="px-1.5 py-px rounded bg-emerald-500/10 text-emerald-400">{s}</span>
        ))}
        {item.missing_skills?.length > 0 && (
          <span className="px-1.5 py-px rounded bg-amber-500/10 text-amber-400">+{item.missing_skills.length} gaps</span>
        )}
      </div>
    </div>
  )
}

export default function MatchScorer() {
  const toast = useToast()

  const [jdText, setJdText] = useState('')
  const [resumeText, setResumeText] = useState('')

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Load history on mount
  useEffect(() => {
    loadHistory()
  }, [])

  async function loadHistory() {
    setLoadingHistory(true)
    try {
      const data = await api.getMatchHistory()
      setHistory(Array.isArray(data) ? data : [])
    } catch (e) {
      // silent — history is non-critical
    }
    setLoadingHistory(false)
  }

  async function handleAnalyze() {
    if (!jdText.trim() || !resumeText.trim()) {
      toast.error('Please paste both a Job Description and your Resume')
      return
    }

    setLoading(true)
    setResult(null)

    try {
      const res = await api.analyzeMatch({
        jd_text: jdText,
        resume_text: resumeText,
      })

      const analysis = {
        tfidf_score: res.tfidf_score ?? 0,
        llm_score: res.llm_score ?? 0,
        matched_skills: res.matched_skills || [],
        missing_skills: res.missing_skills || [],
        summary: res.summary || '',
      }

      setResult(analysis)

      // Auto-save to history (using snippets)
      const snippetLen = 280
      try {
        await api.saveMatchAnalysis({
          jd_snippet: jdText.slice(0, snippetLen) + (jdText.length > snippetLen ? '…' : ''),
          resume_snippet: resumeText.slice(0, snippetLen) + (resumeText.length > snippetLen ? '…' : ''),
          tfidf_score: analysis.tfidf_score,
          llm_score: analysis.llm_score,
          matched_skills: analysis.matched_skills,
          missing_skills: analysis.missing_skills,
          summary: analysis.summary,
        })
        // Refresh history list
        await loadHistory()
      } catch (_) {
        // non-fatal
      }

      toast.success('Analysis complete')
    } catch (err) {
      toast.error(err.message || 'Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  function loadFromHistory(item) {
    // Load snippets back into the inputs
    setJdText(item.jd_text || '')
    setResumeText(item.resume_text || '')

    // Also show the result for that entry
    setResult({
      tfidf_score: item.tfidf_score || 0,
      llm_score: item.llm_score || 0,
      matched_skills: item.matched_skills || [],
      missing_skills: item.missing_skills || [],
      summary: item.summary || '',
    })

    // scroll to top of results
    window.scrollTo({ top: 120, behavior: 'smooth' })
  }

  function clearAll() {
    setJdText('')
    setResumeText('')
    setResult(null)
  }

  function copyResult() {
    if (!result) return
    const text = [
      `TF-IDF Score: ${Math.round(result.tfidf_score)}`,
      `LLM Score: ${Math.round(result.llm_score)}`,
      '',
      'Matched: ' + (result.matched_skills || []).join(', '),
      'Missing: ' + (result.missing_skills || []).join(', '),
      '',
      'Summary: ' + (result.summary || ''),
    ].join('\n')

    navigator.clipboard.writeText(text).then(() => {
      toast.success('Copied analysis to clipboard')
    })
  }

  const hasContent = jdText.trim().length > 0 || resumeText.trim().length > 0

  return (
    <PageTransition>
      <div className="max-w-[1100px] mx-auto px-4 pb-12">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-accent/10 flex items-center justify-center">
                <Search size={20} className="text-accent" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tighter">Resume / JD Match Scorer</h1>
                <p className="text-sm text-foreground-muted">TF-IDF + LLM gap analysis</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasContent && (
              <Button variant="ghost" onClick={clearAll} className="text-xs">
                <RotateCcw size={14} className="mr-1" /> Clear
              </Button>
            )}
            {result && (
              <Button variant="ghost" onClick={copyResult} className="text-xs">
                <Copy size={14} className="mr-1" /> Copy
              </Button>
            )}
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          {/* JD */}
          <Card className="p-0 overflow-hidden flex flex-col" hoverable={false}>
            <div className="px-4 py-2.5 border-b border-border/40 text-xs font-bold uppercase tracking-widest text-foreground-muted bg-black/20">
              Job Description
            </div>
            <textarea
              className="input flex-1 resize-y min-h-[220px] font-mono text-sm p-4 leading-relaxed border-0 rounded-none focus:ring-0"
              placeholder="Paste the full job description here..."
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
            />
          </Card>

          {/* Resume */}
          <Card className="p-0 overflow-hidden flex flex-col" hoverable={false}>
            <div className="px-4 py-2.5 border-b border-border/40 text-xs font-bold uppercase tracking-widest text-foreground-muted bg-black/20">
              Your Resume
            </div>
            <textarea
              className="input flex-1 resize-y min-h-[220px] font-mono text-sm p-4 leading-relaxed border-0 rounded-none focus:ring-0"
              placeholder="Paste your resume text here (plain text works best)..."
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
            />
          </Card>
        </div>

        {/* Analyze button */}
        <div className="flex justify-center mb-8">
          <Button
            onClick={handleAnalyze}
            disabled={loading || !jdText.trim() || !resumeText.trim()}
            className="min-w-[200px] h-11 text-base"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 animate-spin" size={18} /> Analyzing…
              </>
            ) : (
              <>
                <Search size={18} className="mr-2" /> Analyze Match
              </>
            )}
          </Button>
        </div>

        {/* Results */}
        {result && (
          <Card className="mb-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="font-semibold tracking-tight">Results</div>
              <div className="text-[10px] uppercase text-foreground-muted tracking-widest">TF-IDF (algorithmic) + LLM</div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <ScoreBar label="TF-IDF Score" score={result.tfidf_score} color="emerald" />
              <ScoreBar label="LLM Score" score={result.llm_score} color="amber" />
            </div>

            {/* Skills */}
            <div className="space-y-5">
              {/* Matched */}
              <div>
                <div className="uppercase text-xs font-bold tracking-widest text-emerald-400 mb-2 flex items-center gap-2">
                  MATCHED SKILLS / KEYWORDS
                  <span className="text-foreground-muted font-normal">({result.matched_skills?.length || 0})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.matched_skills && result.matched_skills.length > 0 ? (
                    result.matched_skills.map((s, idx) => <SkillChip key={idx} skill={s} tone="good" />)
                  ) : (
                    <span className="text-xs text-foreground-muted">No strong keyword matches detected</span>
                  )}
                </div>
              </div>

              {/* Missing */}
              <div>
                <div className="uppercase text-xs font-bold tracking-widest text-amber-400 mb-2 flex items-center gap-2">
                  MISSING / GAPS
                  <span className="text-foreground-muted font-normal">({result.missing_skills?.length || 0})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.missing_skills && result.missing_skills.length > 0 ? (
                    result.missing_skills.map((s, idx) => <SkillChip key={idx} skill={s} tone="bad" />)
                  ) : (
                    <span className="text-xs text-emerald-400">Looks like a strong match on keywords!</span>
                  )}
                </div>
              </div>

              {/* Summary */}
              <div>
                <div className="uppercase text-xs font-bold tracking-widest text-foreground-muted mb-2">Summary</div>
                <p className="text-[15px] leading-relaxed text-foreground/90">
                  {result.summary}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* History */}
        <div>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="flex w-full items-center justify-between text-left mb-3 group"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground-muted">
              <span>PAST ANALYSES</span>
              <span className="text-[10px] font-mono bg-black/30 px-1.5 py-px rounded text-foreground-muted/70">
                {history.length}
              </span>
            </div>
            <div className="text-foreground-muted group-hover:text-foreground">
              {showHistory ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          </button>

          {showHistory && (
            <div className="space-y-3">
              {loadingHistory && (
                <div className="text-xs text-foreground-muted py-2">Loading history…</div>
              )}

              {!loadingHistory && history.length === 0 && (
                <div className="rounded-2xl border border-dashed border-border/60 p-8 text-center text-sm text-foreground-muted">
                  No past analyses yet. Run your first JD match above.
                </div>
              )}

              {!loadingHistory && history.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {history.map((item, index) => (
                    <HistoryItem key={item.id || index} item={item} onLoad={loadFromHistory} />
                  ))}
                </div>
              )}

              <div className="text-[10px] text-foreground-muted/60 pt-1 pl-1">
                History is stored locally. Click any entry to reload its snippets.
              </div>
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  )
}
