import { useEffect, useState } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { Mic, Loader, RefreshCw, Send, History, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

const SCORE_COLORS = { 1: '#ef4444', 2: '#f97316', 3: '#f59e0b', 4: '#10b981', 5: '#10b981' }

function ScoreBadge({ score }) {
  const color = SCORE_COLORS[score] || 'var(--text-muted)'
  return (
    <span 
      className="inline-flex items-center justify-center min-w-[40px] px-2.5 py-1 rounded-full font-bold text-xs border font-mono"
      style={{
        backgroundColor: `${color}15`,
        textColor: color,
        borderColor: `${color}30`,
        color: color
      }}
    >
      {score}/5
    </span>
  )
}

export default function MockInterviewPage() {
  const toast = useToast()
  const [phase, setPhase] = useState('idle')   // idle | answering | evaluating | result
  const [topic, setTopic] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState(null)
  const [sessions, setSessions] = useState([])
  const [fetchingQ, setFetchingQ] = useState(false)

  const loadSessions = () => { api.getInterviewSessions().then(setSessions).catch(() => {}) }
  useEffect(() => { loadSessions() }, [])

  const newQuestion = async () => {
    setFetchingQ(true)
    setResult(null)
    setAnswer('')
    try {
      const res = await api.getInterviewQuestion()
      setTopic(res.topic)
      setQuestion(res.question)
      setPhase('answering')
    } catch (e) {
      toast.error(e.message || 'Could not generate a question')
    } finally {
      setFetchingQ(false)
    }
  }

  const submit = async () => {
    if (!answer.trim()) { toast.warning('Write your answer first'); return }
    setPhase('evaluating')
    try {
      const res = await api.evaluateInterview({ topic, question, answer })
      setResult(res)
      setPhase('result')
      loadSessions()
      if (res.added_to_revision) {
        toast.warning(`Score ${res.score}/5 — “${topic}” added to your revision queue`)
      } else {
        toast.success(`Scored ${res.score}/5`)
      }
    } catch (e) {
      toast.error(e.message || 'Evaluation failed')
      setPhase('answering')
    }
  }

  const ev = result?.evaluation || {}

  return (
    <PageTransition>
      <div className="flex flex-col gap-6 max-w-4xl mx-auto pb-24">
        {/* Header card */}
        <Card hoverable={false} className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 border border-[var(--border)] bg-[var(--surface)]">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-[var(--accent)] text-black shrink-0">
            <Mic size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-heading text-lg font-bold text-[var(--text)]">AI Mock Interviewer</h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Random topics generated from your system design notes or pattern cheatsheet. Scores ≤ 2 automatically queue the topic for revision.
            </p>
          </div>
          <Button onClick={newQuestion} disabled={fetchingQ || phase === 'evaluating'} variant="primary" className="flex items-center gap-2 py-2 text-xs shrink-0 self-start sm:self-center">
            {fetchingQ ? <Loader size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {phase === 'idle' ? 'Start Session' : 'New Question'}
          </Button>
        </Card>

        {/* Question + answer space */}
        {phase !== 'idle' && (
          <Card hoverable={false} className="flex flex-col gap-4 border border-[var(--border)] bg-[var(--surface)] p-6">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[var(--accent-light)] text-[var(--accent)] text-[10px] font-bold tracking-wider uppercase border border-[var(--accent)]/15">
                {topic}
              </span>
              <p className="mt-3 text-base font-bold text-[var(--text)] leading-relaxed">
                {question}
              </p>
            </div>

            <Input
              as="textarea"
              placeholder="Type your explanation as you would present it in a real technical interview…"
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              disabled={phase === 'evaluating' || phase === 'result'}
              className="w-full h-44 text-sm leading-relaxed"
            />

            {phase !== 'result' && (
              <Button onClick={submit} disabled={phase === 'evaluating'} variant="primary" className="flex items-center gap-2 py-2 px-5 text-xs font-bold self-end">
                {phase === 'evaluating' ? <Loader size={14} className="animate-spin" /> : <Send size={14} />}
                {phase === 'evaluating' ? 'Evaluating answer…' : 'Submit Answer'}
              </Button>
            )}

            {/* Evaluation result */}
            {phase === 'result' && result && (
              <div className="border-t border-[var(--border)]/35 pt-5 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <ScoreBadge score={result.score} />
                  {result.added_to_revision && (
                    <span className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                      <AlertTriangle size={14} /> Auto-queued for revision
                    </span>
                  )}
                </div>

                {[['Correctness', ev.correctness], ['Depth', ev.depth]].map(([label, text]) => text && (
                  <div key={label} className="space-y-1">
                    <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">{label}</span>
                    <p className="text-sm leading-relaxed text-[var(--text)]">{text}</p>
                  </div>
                ))}

                {ev.missing_points?.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Missing Points to Cover</span>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-[var(--text)]">
                      {ev.missing_points.map((m, i) => (
                        <li key={i} className="leading-relaxed">{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {ev.feedback && (
                  <div className="p-4 rounded-xl bg-[var(--accent-light)] border border-[var(--accent)]/15">
                    <p className="text-sm leading-relaxed text-[var(--text)] font-medium">{ev.feedback}</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {/* Session history */}
        <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 mb-4 border-b border-[var(--border)]/30 pb-3">
            <History size={16} className="text-[var(--accent)]" />
            <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[var(--text)]">Session History</h2>
          </div>
          {sessions.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] text-center py-6">
              No sessions registered. Start an interview session above.
            </p>
          ) : (
            <div className="space-y-2">
              {sessions.map(s => (
                <div key={s.id} className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[var(--glass)] border border-[var(--border)] hover:bg-[var(--glass-hover)] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    {s.score >= 3
                      ? <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                      : <AlertTriangle size={15} className="text-amber-400 shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text)] truncate">{s.topic}</p>
                      <p className="text-[10px] text-[var(--text-secondary)] font-mono truncate mt-0.5">
                        {new Date(s.created_at + 'Z').toLocaleDateString()} · {s.question}
                      </p>
                    </div>
                  </div>
                  <ScoreBadge score={s.score} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </PageTransition>
  )
}
