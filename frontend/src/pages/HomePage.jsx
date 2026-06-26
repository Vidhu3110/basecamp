import { useEffect, useMemo, useState } from 'react'
import { Sparkles, Loader2, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../hooks/AuthContext'
import { getGreeting } from '../constants/dailyMotivation'
import { api } from '../utils/api'

export default function HomePage() {
  const { user } = useAuth()
  const [recap, setRecap] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const { greeting, dateLabel } = useMemo(() => {
    const now = new Date()
    return {
      greeting: getGreeting(now),
      dateLabel: now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }),
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api.getDailyRecap()
      .then(data => { if (!cancelled) setRecap(data) })
      .catch(() => { if (!cancelled) setError(true) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const name = user?.username?.split(/[@._]/)[0] || 'there'

  return (
    <div className="flex-1 flex items-center justify-center min-h-[calc(100vh-var(--topbar-h)-2rem)] px-4 py-10">
      <div className="w-full max-w-2xl text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-foreground-muted mb-3">
          {dateLabel}
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground leading-[1.1]">
          {greeting}, {name}.
        </h1>
        <p className="text-sm text-foreground-muted mt-3 max-w-md mx-auto">
          {recap?.has_activity
            ? 'Here\u2019s what you\u2019ve been building today.'
            : 'Your daily recap appears here as you work.'}
        </p>

        <div className="apple-glass-elevated rounded-[28px] px-6 sm:px-10 py-10 sm:py-12 mt-10 sm:mt-12 relative overflow-hidden">
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-px"
            style={{ background: 'linear-gradient(90deg, transparent, var(--accent), transparent)' }}
          />
          <div className="w-11 h-11 rounded-2xl apple-glass flex items-center justify-center text-accent mx-auto mb-6">
            {loading ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
          </div>

          {loading && (
            <div className="space-y-3 animate-pulse">
              <div className="h-6 bg-foreground/[0.06] rounded-lg max-w-lg mx-auto" />
              <div className="h-6 bg-foreground/[0.06] rounded-lg max-w-md mx-auto" />
              <div className="h-4 bg-foreground/[0.04] rounded-lg max-w-sm mx-auto mt-6" />
            </div>
          )}

          {!loading && recap && (
            <>
              <blockquote className="text-xl sm:text-2xl md:text-[1.65rem] font-medium leading-relaxed text-foreground tracking-tight">
                &ldquo;{recap.quote}&rdquo;
              </blockquote>
              {recap.summary && (
                <p className="mt-6 text-sm sm:text-base leading-relaxed text-foreground-secondary max-w-lg mx-auto">
                  {recap.summary}
                </p>
              )}
              {recap.highlights?.length > 0 && (
                <ul className="mt-8 flex flex-col gap-2 text-left max-w-md mx-auto">
                  {recap.highlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-foreground-secondary">
                      <CheckCircle2 size={15} className="text-accent shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {!loading && error && !recap && (
            <p className="text-sm text-foreground-muted">
              Couldn&apos;t load your recap right now. Check back after you&apos;ve logged some work today.
            </p>
          )}
        </div>

        <p className="text-[10px] text-foreground-muted mt-8 font-medium tracking-wide">
          {recap?.ai_generated ? 'AI recap from today\u2019s activity' : 'Updates as you work'}
          {' · '}
          use the icon dock on the left when you&apos;re ready
        </p>
      </div>
    </div>
  )
}