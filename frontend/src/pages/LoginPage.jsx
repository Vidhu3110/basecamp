import { useState, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { Eye, EyeOff, User, Lock, Sparkles } from 'lucide-react'

// Animated stars background
function Stars({ count = 120 }) {
  const stars = Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 70,
    size: Math.random() * 2.2 + 0.4,
    opacity: Math.random() * 0.7 + 0.3,
    delay: Math.random() * 4,
    dur: Math.random() * 3 + 2,
  }))
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {stars.map(s => (
        <circle key={s.id} cx={`${s.x}%`} cy={`${s.y}%`} r={s.size} fill="white">
          <animate attributeName="opacity"
            values={`${s.opacity};${Math.min(s.opacity + 0.4, 1)};${s.opacity}`}
            dur={`${s.dur}s`} repeatCount="indefinite" begin={`${s.delay}s`} />
        </circle>
      ))}
    </svg>
  )
}

// Mountain + forest silhouette
function Scenery() {
  return (
    <svg viewBox="0 0 1440 320" preserveAspectRatio="none"
      style={{ position: 'absolute', bottom: 0, left: 0, right: 0, width: '100%', height: '260px' }}>
      {/* Back mountains */}
      <path d="M0,320 L0,180 L120,100 L240,160 L360,80 L480,140 L600,60 L720,130 L840,70 L960,140 L1080,50 L1200,120 L1320,90 L1440,150 L1440,320 Z"
        fill="#2d1b69" opacity="0.8"/>
      {/* Mid mountains */}
      <path d="M0,320 L0,240 L80,180 L160,220 L280,150 L400,200 L520,130 L640,190 L760,120 L880,180 L1000,110 L1120,170 L1240,140 L1360,200 L1440,160 L1440,320 Z"
        fill="#1a0e45" opacity="0.9"/>
      {/* Forest layer */}
      <path d="M0,320 L0,280 L30,260 L60,275 L90,250 L120,268 L150,245 L180,262 L210,240 L240,258 L270,238 L300,255 L330,235 L360,252 L390,232 L420,250 L450,228 L480,248 L510,230 L540,248 L570,225 L600,245 L630,220 L660,242 L690,218 L720,238 L750,215 L780,235 L810,212 L840,232 L870,210 L900,228 L930,208 L960,226 L990,205 L1020,225 L1050,202 L1080,220 L1110,200 L1140,218 L1170,198 L1200,218 L1230,195 L1260,215 L1290,198 L1320,218 L1350,200 L1380,220 L1410,205 L1440,222 L1440,320 Z"
        fill="#0d0730"/>
      {/* Dark foreground */}
      <path d="M0,320 L0,305 L40,290 L80,300 L120,285 L160,298 L200,282 L240,295 L280,278 L320,292 L360,275 L400,290 L440,272 L480,288 L520,270 L560,285 L600,268 L640,284 L680,265 L720,282 L760,264 L800,280 L840,262 L880,278 L920,260 L960,276 L1000,258 L1040,275 L1080,256 L1120,272 L1160,255 L1200,272 L1240,254 L1280,270 L1320,254 L1360,272 L1400,258 L1440,275 L1440,320 Z"
        fill="#07041a"/>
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
  const [sparkles, setSparkles] = useState([])

  useEffect(() => {
    const interval = setInterval(() => {
      setSparkles(prev => [
        ...prev.slice(-8),
        { id: Date.now(), x: Math.random() * 100, y: Math.random() * 100, size: Math.random() * 6 + 4 }
      ])
    }, 600)
    return () => clearInterval(interval)
  }, [])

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
    <div style={{
      minHeight: '100vh',
      position: 'relative',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      background: 'linear-gradient(170deg, #0f0730 0%, #1a0945 25%, #2d1369 50%, #1a0945 75%, #0a0520 100%)',
    }}>
      {/* Stars */}
      <Stars count={140} />

      {/* Floating sparkle orbs */}
      {sparkles.map(s => (
        <div key={s.id} style={{
          position: 'absolute', left: `${s.x}%`, top: `${s.y}%`,
          width: s.size, height: s.size, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(167,139,250,0.9), rgba(196,181,253,0.4))',
          animation: 'sparkFade 1.8s ease-out forwards',
          pointerEvents: 'none', zIndex: 1,
        }} />
      ))}

      {/* Glowing orbs */}
      <div style={{
        position: 'absolute', top: '10%', left: '15%',
        width: 300, height: 300, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(124,58,237,0.25) 0%, transparent 70%)',
        filter: 'blur(20px)', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', bottom: '25%', right: '10%',
        width: 250, height: 250, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(168,85,247,0.2) 0%, transparent 70%)',
        filter: 'blur(20px)', pointerEvents: 'none',
      }} />

      {/* Scenery */}
      <Scenery />

      {/* Login Card */}
      <div style={{
        position: 'relative', zIndex: 10,
        width: '100%', maxWidth: '400px',
        animation: 'fadeUp 0.5s cubic-bezier(0.4,0,0.2,1) forwards',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '60px', height: '60px', borderRadius: '20px', marginBottom: '14px',
            background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
            boxShadow: '0 8px 32px rgba(124,58,237,0.5), 0 0 60px rgba(124,58,237,0.2)',
          }}>
            <Sparkles size={28} color="#fff" />
          </div>
          <h1 style={{ fontWeight: 800, fontSize: '2rem', letterSpacing: '-0.04em', color: '#f0eeff', lineHeight: 1 }}>
            Base Camp
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'rgba(196,181,253,0.7)', marginTop: '6px' }}>
            Your personal ops dashboard
          </p>
        </div>

        {/* Glass Card */}
        <div style={{
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(32px) saturate(180%)',
          WebkitBackdropFilter: 'blur(32px) saturate(180%)',
          border: '1px solid rgba(139,92,246,0.3)',
          borderRadius: '24px',
          padding: '32px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05) inset',
        }}>
          {/* Mode tabs */}
          <div style={{
            display: 'flex', gap: '4px', padding: '4px',
            background: 'rgba(0,0,0,0.25)', borderRadius: '12px',
            marginBottom: '24px', border: '1px solid rgba(139,92,246,0.15)',
          }}>
            {['login','register'].map(m => (
              <button key={m} onClick={() => setMode(m)} style={{
                flex: 1, padding: '10px', borderRadius: '9px', fontSize: '0.875rem',
                fontWeight: 600, cursor: 'pointer', border: 'none', transition: 'all 0.2s',
                background: mode === m ? 'linear-gradient(135deg, #7c3aed, #a855f7)' : 'transparent',
                color: mode === m ? '#fff' : 'rgba(196,181,253,0.6)',
                boxShadow: mode === m ? '0 4px 16px rgba(124,58,237,0.4)' : 'none',
                textTransform: 'capitalize', letterSpacing: '-0.01em',
              }}>{m === 'login' ? 'Sign In' : 'Register'}</button>
            ))}
          </div>

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Username */}
            <div>
              <label style={{ fontSize: '0.72rem', fontWeight: 600, color: 'rgba(196,181,253,0.7)', letterSpacing: '0.06em', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Username
              </label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(139,92,246,0.6)' }} />
                <input
                  value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="Enter username" autoFocus required
                  style={{
                    width: '100%', padding: '12px 14px 12px 42px',
                    borderRadius: '12px', border: '1px solid rgba(139,92,246,0.25)',
                    background: 'rgba(139,92,246,0.08)', color: '#f0eeff',
                    fontSize: '0.9rem', outline: 'none', transition: 'all 0.2s',
                    fontFamily: 'inherit',
                  }}
                  onFocus={e => { e.target.style.borderColor = 'rgba(139,92,246,0.6)'; e.target.style.boxShadow = '0 0 0 3px rgba(139,92,246,0.15)' }}
                  onBlur={e => { e.target.style.borderColor = 'rgba(139,92,246,0.25)'; e.target.style.boxShadow = 'none' }}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label style={{ fontSize: '0.72rem', fontWeight: 600, color: 'rgba(196,181,253,0.7)', letterSpacing: '0.06em', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'rgba(139,92,246,0.6)' }} />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="Enter password" required
                  style={{
                    width: '100%', padding: '12px 44px 12px 42px',
                    borderRadius: '12px', border: '1px solid rgba(139,92,246,0.25)',
                    background: 'rgba(139,92,246,0.08)', color: '#f0eeff',
                    fontSize: '0.9rem', outline: 'none', transition: 'all 0.2s',
                    fontFamily: 'inherit',
                  }}
                  onFocus={e => { e.target.style.borderColor = 'rgba(139,92,246,0.6)'; e.target.style.boxShadow = '0 0 0 3px rgba(139,92,246,0.15)' }}
                  onBlur={e => { e.target.style.borderColor = 'rgba(139,92,246,0.25)'; e.target.style.boxShadow = 'none' }}
                />
                <button type="button" onClick={() => setShowPw(!showPw)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(196,181,253,0.5)', padding: 4,
                }}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Remember / Forgot */}
            {mode === 'login' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', color: 'rgba(196,181,253,0.7)' }}>
                  <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                    style={{ accentColor: '#8b5cf6', width: 14, height: 14 }} />
                  Remember me
                </label>
                <button type="button" style={{ background: 'none', border: 'none', fontSize: '0.82rem', color: 'rgba(139,92,246,0.8)', cursor: 'pointer', fontWeight: 500 }}>
                  Forgot password?
                </button>
              </div>
            )}

            {/* Error */}
            {error && (
              <div style={{
                padding: '10px 14px', borderRadius: '10px',
                background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)',
                color: '#f87171', fontSize: '0.82rem',
              }}>⚠ {error}</div>
            )}

            {/* Submit */}
            <button type="submit" disabled={loading} style={{
              width: '100%', padding: '14px',
              borderRadius: '12px', border: 'none', cursor: loading ? 'not-allowed' : 'pointer',
              background: loading ? 'rgba(139,92,246,0.4)' : 'linear-gradient(135deg, #7c3aed 0%, #a855f7 50%, #7c3aed 100%)',
              backgroundSize: '200% 100%',
              color: '#fff', fontSize: '1rem', fontWeight: 700,
              letterSpacing: '-0.01em',
              boxShadow: loading ? 'none' : '0 8px 32px rgba(124,58,237,0.45)',
              transition: 'all 0.2s',
              fontFamily: 'inherit',
            }}>
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
                  {mode === 'login' ? 'Signing in...' : 'Creating...'}
                </span>
              ) : (mode === 'login' ? 'Sign In' : 'Create Account')}
            </button>
          </form>

          {/* Switch mode */}
          <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.85rem', color: 'rgba(196,181,253,0.6)' }}>
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')} style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: '#a78bfa', fontWeight: 700, fontSize: '0.85rem',
            }}>
              {mode === 'login' ? 'Register' : 'Sign In'}
            </button>
          </p>
        </div>
      </div>

      <style>{`
        @keyframes sparkFade { 0% { opacity:1; transform:scale(0) } 50% { opacity:0.8; transform:scale(1) } 100% { opacity:0; transform:scale(1.5) translateY(-20px) } }
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(20px) } to { opacity:1; transform:translateY(0) } }
      `}</style>
    </div>
  )
}
