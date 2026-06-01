import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../components/Toast'
import {
  User, Briefcase, Github, Linkedin, Globe, Save, Edit3,
  Check, Loader2, Palette, Calendar, Code2,
  BookOpen, Target, FileText, Zap, X,
  CheckSquare, NotebookPen, ArrowUpRight,
} from 'lucide-react'

const AVATAR_GRADIENTS = [
  { id: 'purple',  label: 'Purple',  value: 'linear-gradient(135deg,#7c3aed,#a855f7)' },
  { id: 'blue',    label: 'Blue',    value: 'linear-gradient(135deg,#2563eb,#06b6d4)' },
  { id: 'pink',    label: 'Pink',    value: 'linear-gradient(135deg,#ec4899,#f97316)' },
  { id: 'green',   label: 'Green',   value: 'linear-gradient(135deg,#059669,#10b981)' },
  { id: 'orange',  label: 'Sunset',  value: 'linear-gradient(135deg,#f97316,#eab308)' },
  { id: 'indigo',  label: 'Indigo',  value: 'linear-gradient(135deg,#4f46e5,#7c3aed)' },
  { id: 'teal',    label: 'Teal',    value: 'linear-gradient(135deg,#0d9488,#06b6d4)' },
  { id: 'rose',    label: 'Rose',    value: 'linear-gradient(135deg,#e11d48,#ec4899)' },
]

const ROLES = [
  'Software Engineer', 'Frontend Engineer', 'Backend Engineer', 'Full-Stack Engineer',
  'DevOps Engineer', 'Data Engineer', 'ML Engineer', 'Product Manager',
  'SDE Intern', 'Student', 'Researcher', 'Freelancer', 'Other',
]

function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label style={{
        display: 'flex', alignItems: 'center', gap: 6,
        fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8,
      }}>
        <Icon size={11} />{label}
      </label>
      {children}
    </div>
  )
}

export default function ProfilePage() {
  const { user } = useAuth()
  const toast = useToast()

  const [profile, setProfile] = useState(null)
  const [stats, setStats]     = useState(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [form, setForm]       = useState({
    bio: '', role: '', avatar_color: 'purple', github: '', linkedin: '', website: '',
  })

  useEffect(() => {
    api.me().then(data => {
      setProfile(data)
      setForm({
        bio:          data.bio          || '',
        role:         data.role         || '',
        avatar_color: data.avatar_color || 'purple',
        github:       data.github       || '',
        linkedin:     data.linkedin     || '',
        website:      data.website      || '',
      })
    })
    api.stats().then(setStats)
  }, [])

  const grad = editing
    ? (AVATAR_GRADIENTS.find(g => g.id === form.avatar_color)?.value || AVATAR_GRADIENTS[0].value)
    : (AVATAR_GRADIENTS.find(g => g.id === profile?.avatar_color)?.value || AVATAR_GRADIENTS[0].value)

  async function saveProfile() {
    setSaving(true)
    try {
      const updated = await api.updateProfile(form)
      setProfile(updated)
      setEditing(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      toast.success('Profile updated!')
    } catch { toast.error('Failed to save profile') }
    finally { setSaving(false) }
  }

  const initials = (user?.username || 'U').slice(0, 2).toUpperCase()
  const joined = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : null

  const statCards = stats ? [
    { label: 'Tasks done',   value: stats.todos_done ?? 0,  icon: CheckSquare, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
    { label: 'Notes',        value: stats.notes      ?? 0,  icon: FileText,    color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
    { label: 'LC solved',    value: stats.lc_solved  ?? 0,  icon: Code2,       color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    { label: 'Flashcards',   value: stats.flashcards ?? 0,  icon: BookOpen,    color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
    { label: 'Journal days', value: stats.journal    ?? 0,  icon: NotebookPen, color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
    { label: 'Goals active', value: stats.goals      ?? 0,  icon: Target,      color: '#06b6d4', bg: 'rgba(6,182,212,0.1)'  },
  ] : []

  return (
    <div className="page-enter" style={{ maxWidth: 720, margin: '0 auto', padding: '24px 20px 40px' }}>

      {/* ── HERO CARD ── */}
      <div style={{
        borderRadius: 20, overflow: 'hidden', marginBottom: 20,
        border: '1px solid var(--glass-border-subtle)',
        boxShadow: 'var(--glass-shadow-lg)',
      }}>
        {/* Banner */}
        <div style={{ height: 130, background: grad, position: 'relative' }}>
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }} />
          <div style={{
            position: 'absolute', width: 140, height: 140, borderRadius: '50%',
            background: 'rgba(255,255,255,0.07)', top: -40, right: -30,
          }} />
          <div style={{
            position: 'absolute', width: 80, height: 80, borderRadius: '50%',
            background: 'rgba(255,255,255,0.05)', bottom: -20, left: '40%',
          }} />
          {/* Edit / Save button */}
          <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 8 }}>
            {editing && (
              <button onClick={() => setEditing(false)} style={{
                display: 'flex', alignItems: 'center', gap: 5,
                padding: '6px 12px', borderRadius: 8,
                background: 'rgba(0,0,0,0.22)', backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.8)',
                fontSize: '0.78rem', cursor: 'pointer', fontFamily: 'inherit',
              }}>
                <X size={12} /> Cancel
              </button>
            )}
            <button
              onClick={() => editing ? saveProfile() : setEditing(true)}
              disabled={saving}
              style={{
                display: 'flex', alignItems: 'center', gap: 5,
                padding: '6px 14px', borderRadius: 8,
                background: editing ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.28)',
                backdropFilter: 'blur(12px)',
                border: '1px solid rgba(255,255,255,0.3)',
                color: editing ? '#1a0040' : '#fff',
                fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                boxShadow: editing ? '0 2px 12px rgba(0,0,0,0.2)' : 'none',
                transition: 'all 0.15s',
              }}>
              {saving ? <Loader2 size={12} className="animate-spin" />
                : saved ? <Check size={12} />
                : editing ? <Save size={12} />
                : <Edit3 size={12} />}
              {saving ? 'Saving…' : saved ? 'Saved!' : editing ? 'Save changes' : 'Edit profile'}
            </button>
          </div>
        </div>

        {/* Profile body */}
        <div style={{ background: 'var(--surface)', padding: '0 24px 28px' }}>
          {/* Avatar + name row */}
          <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: -44, marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div style={{
              width: 86, height: 86, borderRadius: '50%', background: grad,
              border: '4px solid var(--surface)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.7rem', fontWeight: 800, color: '#fff',
              flexShrink: 0, boxShadow: '0 6px 24px rgba(0,0,0,0.22)',
              letterSpacing: '-0.03em',
            }}>{initials}</div>
            <div style={{ paddingBottom: 6 }}>
              <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', lineHeight: 1.2 }}>
                {user?.username}
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                {profile?.role && (
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: 99,
                    background: 'var(--accent-light)', color: 'var(--accent)',
                    border: '1px solid var(--glass-border-subtle)',
                  }}>{profile.role}</span>
                )}
                {joined && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                    <Calendar size={10} /> Joined {joined}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Social links (view mode) */}
          {!editing && (profile?.github || profile?.linkedin || profile?.website) && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {[
                { key: 'github',   icon: Github,   href: profile.github },
                { key: 'linkedin', icon: Linkedin, href: profile.linkedin },
                { key: 'website',  icon: Globe,    href: profile.website },
              ].filter(l => l.href).map(({ key, icon: Icon, href }) => (
                <a key={key}
                  href={href.startsWith('http') ? href : `https://${href}`}
                  target="_blank" rel="noreferrer"
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    padding: '5px 11px', borderRadius: 99,
                    background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)',
                    color: 'var(--text-muted)', fontSize: '0.78rem', textDecoration: 'none',
                    fontWeight: 500, transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--accent)'; e.currentTarget.style.borderColor = 'var(--accent)' }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.borderColor = 'var(--glass-border-subtle)' }}
                >
                  <Icon size={12} />
                  {href.replace(/https?:\/\//, '').replace(/\/$/, '')}
                  <ArrowUpRight size={10} />
                </a>
              ))}
            </div>
          )}

          {/* Bio (view mode) */}
          {!editing && (
            <p style={{
              fontSize: '0.88rem',
              color: profile?.bio ? 'var(--text-muted)' : 'var(--text-muted-2)',
              lineHeight: 1.7, fontStyle: profile?.bio ? 'normal' : 'italic',
            }}>
              {profile?.bio || 'No bio yet — click Edit profile to add one.'}
            </p>
          )}

          {/* ── EDIT FORM ── */}
          {editing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}>
              <Field label="Avatar colour" icon={Palette}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {AVATAR_GRADIENTS.map(g => (
                    <button key={g.id} onClick={() => setForm(f => ({ ...f, avatar_color: g.id }))}
                      title={g.label}
                      style={{
                        width: 30, height: 30, borderRadius: '50%', background: g.value,
                        border: form.avatar_color === g.id ? '3px solid var(--text)' : '3px solid transparent',
                        cursor: 'pointer', transition: 'transform 0.15s, border-color 0.15s',
                        transform: form.avatar_color === g.id ? 'scale(1.18)' : 'scale(1)',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                      }} />
                  ))}
                </div>
              </Field>

              <Field label="Role" icon={Briefcase}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {ROLES.map(r => (
                    <button key={r} onClick={() => setForm(f => ({ ...f, role: r }))}
                      style={{
                        padding: '5px 12px', borderRadius: 99, fontSize: '0.78rem', cursor: 'pointer',
                        background: form.role === r ? grad : 'var(--glass)',
                        border: form.role === r ? '1.5px solid transparent' : '1.5px solid var(--glass-border-subtle)',
                        color: form.role === r ? '#fff' : 'var(--text-muted)',
                        fontWeight: form.role === r ? 600 : 400, fontFamily: 'inherit',
                        transition: 'all 0.15s',
                      }}>{r}</button>
                  ))}
                </div>
              </Field>

              <Field label="Bio" icon={User}>
                <textarea
                  value={form.bio}
                  onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                  placeholder="A short intro about yourself…"
                  rows={3}
                  style={{
                    width: '100%', resize: 'vertical', padding: '10px 13px', borderRadius: 10,
                    background: 'var(--glass)', border: '1.5px solid var(--glass-border-subtle)',
                    color: 'var(--text)', fontSize: '0.875rem', fontFamily: 'inherit', outline: 'none',
                    lineHeight: 1.65, transition: 'border-color 0.15s',
                  }}
                  onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                  onBlur={e => e.target.style.borderColor = 'var(--glass-border-subtle)'}
                />
              </Field>

              <Field label="Links" icon={Globe}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    { key: 'github',   icon: Github,   placeholder: 'github.com/username' },
                    { key: 'linkedin', icon: Linkedin, placeholder: 'linkedin.com/in/username' },
                    { key: 'website',  icon: Globe,    placeholder: 'yoursite.com' },
                  ].map(({ key, icon: Icon, placeholder }) => (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: 9,
                        background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        <Icon size={14} style={{ color: 'var(--text-muted)' }} />
                      </div>
                      <input
                        value={form[key]}
                        onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="input"
                        style={{ flex: 1 }}
                        onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                        onBlur={e => e.target.style.borderColor = 'var(--glass-border-subtle)'}
                      />
                    </div>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </div>
      </div>

      {/* ── STATS ── */}
      {stats && statCards.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8,
              background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Zap size={14} style={{ color: 'var(--accent)' }} />
            </div>
            <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text)', letterSpacing: '-0.02em' }}>Activity snapshot</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(105px, 1fr))', gap: 10 }}>
            {statCards.map(({ label, value, icon: Icon, color, bg }, i) => (
              <div key={label} className="glass-card"
                style={{
                  padding: '18px 14px 16px', textAlign: 'center',
                  animation: `fadeUp 0.3s cubic-bezier(0.22,1,0.36,1) ${i * 40}ms both`,
                }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12, margin: '0 auto 12px',
                  background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={18} style={{ color }} />
                </div>
                <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.04em', lineHeight: 1 }}>{value}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 5, fontWeight: 500 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ACCOUNT INFO ── */}
      <div style={{
        borderRadius: 16, overflow: 'hidden',
        border: '1px solid var(--glass-border-subtle)',
        boxShadow: 'var(--glass-shadow)',
      }}>
        <div style={{
          padding: '14px 20px', borderBottom: '1px solid var(--glass-border-subtle)',
          background: 'var(--glass)', backdropFilter: 'blur(20px)',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <User size={14} style={{ color: 'var(--accent)' }} />
          <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text)', letterSpacing: '-0.02em' }}>Account details</span>
        </div>
        <div style={{ background: 'var(--surface)' }}>
          {[
            { label: 'Username',     value: user?.username },
            { label: 'Member since', value: joined },
          ].filter(r => r.value).map(({ label, value }, i, arr) => (
            <div key={label} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '13px 20px',
              borderBottom: i < arr.length - 1 ? '1px solid var(--glass-border-subtle)' : 'none',
            }}>
              <span style={{ fontSize: '0.83rem', color: 'var(--text-muted)', fontWeight: 500 }}>{label}</span>
              <span style={{ fontSize: '0.83rem', color: 'var(--text)', fontWeight: 600 }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
