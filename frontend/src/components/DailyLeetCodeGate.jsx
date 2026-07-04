import { useEffect, useState } from 'react'
import { ExternalLink, Flame, Loader2, CheckCircle2, Code2 } from 'lucide-react'
import { api } from '../utils/api'
import { DifficultyBadge } from './premium/PremiumUI'

export default function DailyLeetCodeGate({ setActive, children }) {
  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(true)
  const [completing, setCompleting] = useState(false)

  const load = () => {
    setLoading(true)
    api.getDailyLeetcode()
      .then(setChallenge)
      .catch(() => setChallenge({ required: false, completed: true }))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const blocked = challenge?.required && !challenge?.completed

  const handleComplete = async () => {
    if (!challenge?.problem) return
    setCompleting(true)
    try {
      await api.completeDailyLeetcode(challenge.problem.id)
      setChallenge(prev => ({ ...prev, completed: true }))
    } catch {
      /* toast handled by api layer if needed */
    } finally {
      setCompleting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh] gap-3 text-foreground-muted text-sm">
        <Loader2 size={18} className="animate-spin" />
        Checking daily challenge…
      </div>
    )
  }

  return (
    <>
      <div className={blocked ? 'pointer-events-none select-none blur-[2px] opacity-40 transition-all duration-500' : ''}>
        {children}
      </div>

      {blocked && (
        <div className="daily-gate-overlay fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="daily-gate-card w-full max-w-lg rounded-[28px] p-8 sm:p-10 text-center relative overflow-hidden">
            <div className="daily-gate-glow" />
            <div className="relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/25 flex items-center justify-center mx-auto mb-5">
                <Flame size={26} className="text-amber-400" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400/90 mb-2">
                Daily Challenge
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-2">
                Solve before you scroll
              </h2>
              <p className="text-sm text-foreground-muted mb-6 max-w-sm mx-auto">
                {challenge.message || 'Complete today\'s problem from your LeetCode list to unlock the dashboard.'}
              </p>

              {challenge.problem && (
                <div className="text-left rounded-2xl border border-[var(--border)] bg-[var(--glass)]/60 p-5 mb-6">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Code2 size={16} className="text-[var(--accent)] shrink-0" />
                      <span className="font-semibold text-foreground truncate">{challenge.problem.title}</span>
                    </div>
                    <DifficultyBadge difficulty={challenge.problem.difficulty} />
                  </div>
                  {(challenge.problem.tags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {challenge.problem.tags.slice(0, 4).map(t => (
                        <span key={t} className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--accent-light)] text-[var(--accent)] font-semibold">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                  {challenge.problem.url && (
                    <a
                      href={challenge.problem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      Open on LeetCode <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  type="button"
                  onClick={handleComplete}
                  disabled={completing}
                  className="daily-gate-btn-primary flex items-center justify-center gap-2 px-6 py-3 rounded-2xl font-semibold text-sm"
                >
                  {completing ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Mark as Solved
                </button>
                <button
                  type="button"
                  onClick={() => setActive?.('leetcode')}
                  className="daily-gate-btn-ghost px-6 py-3 rounded-2xl font-semibold text-sm"
                >
                  Go to LeetCode
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}