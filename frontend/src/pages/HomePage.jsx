import { useMemo } from 'react'
import { Sparkles } from 'lucide-react'
import { useAuth } from '../hooks/AuthContext'
import { getDailyMotivation, getGreeting } from '../constants/dailyMotivation'

export default function HomePage() {
  const { user } = useAuth()

  const { greeting, dateLabel, motivation } = useMemo(() => {
    const now = new Date()
    return {
      greeting: getGreeting(now),
      dateLabel: now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }),
      motivation: getDailyMotivation(now),
    }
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
          One thought to carry through today.
        </p>

        <div className="apple-glass-elevated rounded-[28px] px-6 sm:px-10 py-10 sm:py-12 mt-10 sm:mt-12 relative overflow-hidden">
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-px"
            style={{ background: 'linear-gradient(90deg, transparent, var(--accent), transparent)' }}
          />
          <div className="w-11 h-11 rounded-2xl apple-glass flex items-center justify-center text-accent mx-auto mb-6">
            <Sparkles size={20} />
          </div>
          <blockquote className="text-xl sm:text-2xl md:text-[1.65rem] font-medium leading-relaxed text-foreground tracking-tight">
            &ldquo;{motivation.text}&rdquo;
          </blockquote>
          {motivation.author && (
            <p className="mt-6 text-sm font-semibold text-foreground-secondary">
              — {motivation.author}
            </p>
          )}
        </div>

        <p className="text-[10px] text-foreground-muted mt-8 font-medium tracking-wide">
          Changes daily · use the icon dock on the left when you&apos;re ready
        </p>
      </div>
    </div>
  )
}