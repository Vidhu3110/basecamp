import { useMemo, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { Eye, EyeOff, User, Lock, Sparkles, ShieldCheck, Cpu, Radar } from 'lucide-react'

function OrbitGrid() {
  const points = useMemo(() => Array.from({ length: 72 }, (_, i) => ({
    id: i,
    x: (i * 37) % 100,
    y: (i * 61) % 100,
    delay: (i % 9) * 0.35,
  })), [])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="absolute inset-0 opacity-50" style={{
        backgroundImage: 'linear-gradient(rgba(0,213,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(181,108,255,0.11) 1px, transparent 1px)',
        backgroundSize: '54px 54px',
        maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.9), transparent 82%)',
      }} />
      {points.map(p => (
        <span
          key={p.id}
          className="absolute h-1 w-1 rounded-full bg-cyan-200"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            opacity: 0.22,
            animation: `loginPulse 4.2s ease-in-out ${p.delay}s infinite`,
            boxShadow: '0 0 16px rgba(103,232,249,0.8)',
          }}
        />
      ))}
    </div>
  )
}

function Skyline() {
  return (
    <svg className="absolute inset-x-0 bottom-0 h-[34vh] min-h-[210px] w-full pointer-events-none" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="cityGlow" x1="0" x2="1">
          <stop offset="0" stopColor="#00d5ff" stopOpacity="0.18" />
          <stop offset="0.55" stopColor="#b56cff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#2dffbf" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <path d="M0 255H58V164h42v91h54V117h58v138h44V84h54v171h52V142h46v113h66V96h70v159h46V134h54v121h58V66h66v189h48V122h60v133h72V98h56v157h54V151h48v104h56V74h64v181h58V118h46v137h62V161h46v94h62v105H0z" fill="#030711" />
      <path d="M0 253H58V164h42v89h54V117h58v136h44V84h54v169h52V142h46v111h66V96h70v157h46V134h54v119h58V66h66v187h48V122h60v131h72V98h56v155h54V151h48v102h56V74h64v179h58V118h46v135h62V161h46v92h62" fill="none" stroke="url(#cityGlow)" strokeWidth="2" />
      <path d="M0 296C180 275 306 322 500 294C700 265 832 315 1032 286C1190 263 1284 276 1440 250V360H0z" fill="#02040a" />
    </svg>
  )
}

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
    <div className="min-h-screen relative overflow-hidden bg-[#02040a] text-white flex items-center justify-center px-5 py-8">
      <OrbitGrid />
      <Skyline />

      <div className="relative z-10 grid w-full max-w-6xl grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-6 items-stretch">
        <section className="hidden lg:flex min-h-[620px] rounded-2xl border border-cyan-200/15 bg-white/[0.045] backdrop-blur-2xl shadow-[0_32px_120px_rgba(0,0,0,0.55)] overflow-hidden relative p-8 flex-col justify-between">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300 to-transparent" />
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-200/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-cyan-100">
              <Radar size={14} /> 2090 Ops Layer
            </div>
            <h1 className="mt-7 max-w-xl text-5xl font-black leading-[0.95] tracking-tight">
              Base Camp
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-200 via-fuchsia-200 to-emerald-200">
                Command Deck
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-slate-300">
              A high-signal cockpit for prep, code, habits, notes, AI, and the next mission in your queue.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              ['Focus', 'Live task routing', Cpu],
              ['Secure', 'Token session', ShieldCheck],
              ['AI Core', 'Tool-aware assistant', Sparkles],
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/[0.055] p-4 backdrop-blur-xl">
                <Icon size={18} className="text-cyan-200" />
                <div className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{label}</div>
                <div className="mt-1 text-sm font-semibold text-white">{value}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="relative min-h-[620px] rounded-2xl border border-cyan-200/15 bg-white/[0.07] backdrop-blur-2xl shadow-[0_32px_120px_rgba(0,0,0,0.55)] overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-300 to-transparent" />
          <div className="relative p-6 sm:p-8">
            <div className="mb-8 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-300 via-blue-400 to-emerald-300 text-[#00111c] shadow-[0_0_42px_rgba(34,211,238,0.35)]">
                  <Sparkles size={20} />
                </div>
                <div>
                  <div className="text-lg font-black tracking-tight">Base Camp</div>
                  <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Access Node</div>
                </div>
              </div>
              <div className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs font-bold text-emerald-200">
                Online
              </div>
            </div>

            <div className="mb-7">
              <h2 className="text-3xl font-black tracking-tight">{mode === 'login' ? 'Welcome back' : 'Create access'}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                {mode === 'login' ? 'Sign in to resume your dashboard state.' : 'Register a new dashboard profile.'}
              </p>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/25 p-1.5">
              {['login', 'register'].map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setError('') }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-bold capitalize transition-all ${mode === m ? 'bg-gradient-to-r from-cyan-300 to-emerald-300 text-[#00111c] shadow-[0_10px_32px_rgba(34,211,238,0.24)]' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                >
                  {m === 'login' ? 'Sign In' : 'Register'}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Username</span>
                <span className="relative block">
                  <User size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-200/70" />
                  <input
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="Enter username"
                    autoFocus
                    required
                    className="w-full rounded-xl border border-cyan-200/15 bg-black/30 px-11 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-200/60 focus:ring-4 focus:ring-cyan-300/10"
                  />
                </span>
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Password</span>
                <span className="relative block">
                  <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-200/70" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    className="w-full rounded-xl border border-cyan-200/15 bg-black/30 px-11 py-3 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-200/60 focus:ring-4 focus:ring-cyan-300/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(v => !v)}
                    className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                    title={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>

              {mode === 'login' && (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <label className="flex items-center gap-2 text-slate-400">
                    <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="h-4 w-4 accent-cyan-300" />
                    Remember me
                  </label>
                  <button type="button" className="font-semibold text-cyan-200 hover:text-white">Forgot password?</button>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-300/20 bg-red-400/10 px-4 py-3 text-sm text-red-100">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 via-blue-300 to-emerald-300 px-4 py-3.5 text-sm font-black text-[#00111c] shadow-[0_18px_48px_rgba(34,211,238,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && <span className="h-4 w-4 rounded-full border-2 border-[#00111c]/25 border-t-[#00111c] animate-spin" />}
                {loading ? (mode === 'login' ? 'Signing in...' : 'Creating...') : (mode === 'login' ? 'Enter Dashboard' : 'Create Account')}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-400">
              {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
              <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }} className="font-bold text-cyan-200 hover:text-white">
                {mode === 'login' ? 'Register' : 'Sign in'}
              </button>
            </p>
          </div>
        </section>
      </div>

      <style>{`
        @keyframes loginPulse {
          0%, 100% { opacity: 0.12; transform: scale(0.85); }
          50% { opacity: 0.5; transform: scale(1.4); }
        }
      `}</style>
    </div>
  )
}
