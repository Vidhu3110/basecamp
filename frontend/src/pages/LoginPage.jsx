import { useState } from 'react'
import { useAuth } from '../hooks/AuthContext'
import { Eye, EyeOff, User, Lock, ArrowRight, Loader2 } from 'lucide-react'
import { Card, Button, Input } from '../components/shared'
import ThemeToggle from '../components/ThemeToggle'
import { APP_NAME, APP_SHORT, APP_TAGLINE } from '../constants/branding'

export default function LoginPage() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') await login(username, password)
      else await register(username, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center px-4 py-8 bg-background">
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 lg:grid-cols-2 gap-6 items-stretch my-auto">
        
        {/* Left — Brand Panel */}
        <Card hoverable={false} className="hidden lg:flex min-h-[520px] p-8 flex-col justify-between border border-border bg-surface relative overflow-hidden rounded-[20px] shadow-card">
          <div className="absolute top-0 left-[15%] right-[15%] h-px bg-gradient-to-r from-transparent via-[var(--accent)]/40 to-transparent" />
          
          <div>
            <h1 className="mt-4 font-heading text-4xl font-black leading-tight tracking-tight text-[var(--text)]">
              {APP_NAME}
            </h1>
            <p className="mt-2 text-sm font-medium text-[var(--accent)]">{APP_TAGLINE}</p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
              Notes, system design, LeetCode, bookmarks, and job tracking — your backstage pass to interview prep.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-6 border-t border-[var(--border)]/20">
            {[
              ['Notes', 'Markdown'],
              ['Prep', 'HLD · LLD · LC'],
              ['Jobs', 'Spreadsheet'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl p-3 bg-[var(--glass)] border border-[var(--border)]/20">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1 block">{label}</span>
                <span className="text-xs font-bold text-[var(--text-secondary)]">{value}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Right — Login/Register Form */}
        <Card hoverable={false} className="relative p-6 sm:p-8 border border-border bg-surface flex flex-col justify-between rounded-[20px] shadow-card">
          <div className="absolute top-0 left-[15%] right-[15%] h-px bg-gradient-to-r from-transparent via-[var(--accent)]/40 to-transparent" />

          <div>
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-accent shrink-0 font-bold text-sm font-heading">
                  {APP_SHORT}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text)] font-heading">{APP_NAME}</h3>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{APP_TAGLINE}</span>
                </div>
              </div>
              <span className="rounded-full px-2.5 py-0.5 text-[9px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                Secure
              </span>
            </div>

            <div className="mb-6">
              <h2 className="font-heading text-xl font-bold text-[var(--text)]">{mode === 'login' ? 'Welcome back' : 'Create an account'}</h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                {mode === 'login' ? 'Sign in to your prep space.' : 'Create your backstage account.'}
              </p>
            </div>

            {/* Mode toggle tabs */}
            <div className="mb-6 grid grid-cols-2 gap-1 bg-[var(--glass)] rounded-xl p-1 border border-[var(--border)]/40">
              {['login', 'register'].map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setError('') }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all border-none cursor-pointer
                    ${mode === m
                      ? 'bg-accent/15 text-foreground shadow-sm'
                      : 'bg-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
                >
                  {m === 'login' ? 'Sign In' : 'Register'}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="flex flex-col gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1 block">Username</span>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="Enter your username ID"
                    autoFocus
                    required
                    className="w-full rounded-xl pl-11 pr-4 py-2.5 text-xs outline-none transition bg-[var(--glass)] border border-[var(--border)]/50 focus:border-[var(--accent)] text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1 block">Password</span>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your account password"
                    required
                    className="w-full rounded-xl pl-11 pr-11 py-2.5 text-xs outline-none transition bg-[var(--glass)] border border-[var(--border)]/50 focus:border-[var(--accent)] text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] transition border-none bg-transparent cursor-pointer"
                    title={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {mode === 'login' && (
                <div className="flex items-center gap-2 mt-1">
                  <input type="checkbox" id="remember" checked={remember} onChange={e => setRemember(e.target.checked)} className="h-3.5 w-3.5 rounded bg-[var(--glass)] border border-[var(--border)] text-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]/30 accent-[var(--accent)] cursor-pointer" />
                  <label htmlFor="remember" className="text-xs font-semibold text-[var(--text-muted)] cursor-pointer select-none">
                    Remember session token
                  </label>
                </div>
              )}

              {error && (
                <div className="rounded-xl px-4 py-2.5 text-xs bg-red-500/10 border border-red-500/15 text-red-400 font-semibold font-mono leading-relaxed mt-2">
                  Error: {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                variant="primary"
                className="mt-3 py-3 w-full flex items-center justify-center gap-2 font-bold text-xs"
              >
                {loading && <Loader2 size={13} className="animate-spin" />}
                {loading ? (mode === 'login' ? 'Signing in...' : 'Registering...') : (mode === 'login' ? `Enter ${APP_NAME}` : 'Create Account')}
                {!loading && <ArrowRight size={13} />}
              </Button>
            </form>
          </div>

          <div className="mt-8 text-center text-xs text-[var(--text-secondary)] font-semibold border-t border-[var(--border)]/20 pt-4">
            {mode === 'login' ? "New around here?" : "Already have an account?"}{' '}
            <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }} className="font-extrabold text-[var(--accent)] border-none bg-transparent cursor-pointer hover:underline">
              {mode === 'login' ? 'Create an account' : 'Sign in here'}
            </button>
          </div>
        </Card>

      </div>
    </div>
  )
}
