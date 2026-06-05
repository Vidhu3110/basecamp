import { useState, useEffect, useRef } from 'react'
import { api } from '../utils/api'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../components/Toast'
import { useTheme } from '../hooks/useTheme'
import {
  User, Briefcase, Github, Linkedin, Globe, Save, Edit3,
  Check, Loader2, Palette, Calendar, Code2,
  BookOpen, FileText, Zap, X,
  CheckSquare, NotebookPen, ArrowUpRight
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
  const { theme, setTheme, themes } = useTheme()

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
  ] : []

  return (
    <div className="page-enter mx-auto flex max-w-[1180px] flex-col gap-5 pb-10">
      <section className="relative overflow-hidden rounded-3xl border border-border shadow-[var(--glass-shadow-lg)]">
        <div className="absolute inset-0" style={{ background: grad }} />
        <div className="absolute inset-0 opacity-45" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.14) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }} />
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10" />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/10" />

        <div className="relative z-10 flex min-h-[280px] flex-col justify-between gap-8 p-6 text-white md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/15 px-3 py-1.5 text-xs font-bold uppercase tracking-widest backdrop-blur-xl">
              <User size={13} />
              My Profile
            </div>
            <div className="flex gap-2">
              {editing && (
                <button onClick={() => setEditing(false)} className="btn border-white/20 bg-black/20 text-white hover:bg-black/30">
                  <X size={14} /> Cancel
                </button>
              )}
              <button
                onClick={() => editing ? saveProfile() : setEditing(true)}
                disabled={saving}
                className="btn bg-white text-[#00111c] hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {saving ? <Loader2 size={14} className="animate-spin" />
                  : saved ? <Check size={14} />
                  : editing ? <Save size={14} />
                  : <Edit3 size={14} />}
                {saving ? 'Saving...' : saved ? 'Saved' : editing ? 'Save changes' : 'Edit profile'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="flex items-end gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border-4 border-white/25 bg-black/20 text-3xl font-black shadow-[0_22px_55px_rgba(0,0,0,0.24)] backdrop-blur-xl">
                {initials}
              </div>
              <div className="pb-1">
                <h1 className="text-4xl font-semibold leading-none tracking-tight md:text-5xl">{user?.username}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(editing ? form.role : profile?.role) && (
                    <span className="rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xl">
                      {editing ? form.role : profile.role}
                    </span>
                  )}
                  {joined && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/15 px-3 py-1 text-xs font-semibold backdrop-blur-xl">
                      <Calendar size={12} /> Joined {joined}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-black/15 p-2 backdrop-blur-xl">
              {statCards.slice(0, 3).map(({ label, value, icon: Icon }) => (
                <div key={label} className="min-w-[88px] rounded-xl bg-white/10 p-3 text-center">
                  <Icon size={16} className="mx-auto mb-2 opacity-80" />
                  <div className="text-xl font-semibold leading-none">{value}</div>
                  <div className="mt-1 text-[0.65rem] font-semibold text-white/70">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="card flex flex-col gap-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Identity</div>
            <h2 className="mt-1 text-xl font-semibold text-foreground">About</h2>
          </div>

          {!editing && (
            <>
              <p className={`text-sm leading-7 ${profile?.bio ? 'text-foreground-muted' : 'italic text-foreground-muted'}`}>
                {profile?.bio || 'No bio yet. Add a short intro so your dashboard feels more personal.'}
              </p>

              {(profile?.github || profile?.linkedin || profile?.website) ? (
                <div className="flex flex-col gap-2">
                  {[
                    { key: 'github', icon: Github, href: profile.github, label: 'GitHub' },
                    { key: 'linkedin', icon: Linkedin, href: profile.linkedin, label: 'LinkedIn' },
                    { key: 'website', icon: Globe, href: profile.website, label: 'Website' },
                  ].filter(l => l.href).map(({ key, icon: Icon, href, label }) => (
                    <a
                      key={key}
                      href={href.startsWith('http') ? href : `https://${href}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded-2xl border border-border bg-[var(--glass)] p-3 text-sm font-semibold text-foreground transition hover:border-border-strong"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-light text-[var(--accent)]">
                        <Icon size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div>{label}</div>
                        <div className="truncate text-xs font-medium text-foreground-muted">{href.replace(/https?:\/\//, '').replace(/\/$/, '')}</div>
                      </div>
                      <ArrowUpRight size={15} className="text-foreground-muted" />
                    </a>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-border bg-[var(--glass)] p-4 text-sm text-foreground-muted">
                  No profile links yet.
                </div>
              )}
            </>
          )}

          {editing && (
            <div className="flex flex-col gap-5">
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
                <div className="flex flex-wrap gap-2">
                  {ROLES.map(r => (
                    <button key={r} onClick={() => setForm(f => ({ ...f, role: r }))}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${form.role === r ? 'border-transparent text-white' : 'border-border bg-[var(--glass)] text-foreground-muted hover:text-foreground'}`}
                      style={form.role === r ? { background: grad } : undefined}
                    >{r}</button>
                  ))}
                </div>
              </Field>

              <Field label="Bio" icon={User}>
                <textarea
                  value={form.bio}
                  onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                  placeholder="A short intro about yourself…"
                  rows={3}
                  className="input min-h-[112px] resize-y leading-7"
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
                      />
                    </div>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-5">
          {stats && statCards.length > 0 && (
            <div className="card">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Activity</div>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">Snapshot</h2>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-light text-[var(--accent)]">
                  <Zap size={18} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {statCards.map(({ label, value, icon: Icon, color, bg }, i) => (
              <div key={label} className="rounded-2xl border border-border bg-[var(--glass)] p-4"
                style={{ animation: `pageEnter 0.3s cubic-bezier(0.22,1,0.36,1) ${i * 35}ms both` }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 14, marginBottom: 14,
                  background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={18} style={{ color }} />
                </div>
                <div className="text-3xl font-semibold leading-none tracking-tight text-foreground">{value}</div>
                <div className="mt-1 text-xs font-semibold text-foreground-muted">{label}</div>
              </div>
            ))}
              </div>
            </div>
          )}

          <div className="card overflow-hidden p-0">
            <div className="flex items-center gap-3 border-b border-border bg-[var(--glass)] px-5 py-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-light text-[var(--accent)]">
                <User size={16} />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">Account details</div>
                <div className="text-xs text-foreground-muted">Private workspace identity</div>
              </div>
            </div>
            <div>
              {[
                { label: 'Username', value: user?.username },
                { label: 'Role', value: profile?.role || 'Not set' },
                { label: 'Member since', value: joined },
              ].filter(r => r.value).map(({ label, value }, i, arr) => (
                <div key={label} className={`flex items-center justify-between gap-4 px-5 py-4 ${i < arr.length - 1 ? 'border-b border-border' : ''}`}>
                  <span className="text-sm font-medium text-foreground-muted">{label}</span>
                  <span className="text-right text-sm font-semibold text-foreground">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Theme selection panel */}
      <section className="mt-2" style={{ animation: 'pageEnter 0.3s cubic-bezier(0.22,1,0.36,1) 150ms both' }}>
        <div className="card">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-foreground-muted">Workspace Appearance</div>
              <h2 className="mt-1 text-xl font-semibold text-foreground">Select Visual Theme</h2>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-light text-[var(--accent)]">
              <Palette size={18} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {themes.map(t => {
              const isActive = theme === t.id;
              
              // Core color styles to preview each theme
              const colorPreviews = {
                auto: 'linear-gradient(135deg, #008080, #00d5ff)',
                light: '#008080',
                dark: '#00d5ff',
                cat: '#f59e0b',
                sage: '#557a6b',
                frost: '#38bdf8',
                lavender: '#7c6a96',
                matcha: '#6b6f50',
                cyberpunk: '#ff007f',
                arcade: '#39ff14',
                bubblegum: '#db2777',
                sunset: '#f97316',
              };

              const previewColor = colorPreviews[t.id] || 'var(--accent)';

              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-300 cursor-pointer w-full focus:outline-none
                    ${isActive 
                      ? 'border-transparent bg-accent-light ring-2 ring-[var(--accent)] shadow-md' 
                      : 'border-border bg-[var(--glass)] hover:border-border-strong hover:bg-[var(--glass-hover)] hover:-translate-y-0.5'}`}
                  style={{ minHeight: 90 }}
                >
                  <div 
                    className="w-5 h-5 rounded-full shrink-0 mt-0.5 border border-white/10" 
                    style={{ 
                      background: previewColor.includes('gradient') ? previewColor : undefined,
                      backgroundColor: previewColor.includes('gradient') ? undefined : previewColor,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.12)' 
                    }} 
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-foreground leading-none">{t.name}</span>
                      {isActive && <Check size={12} className="text-[var(--accent)] shrink-0" />}
                    </div>
                    <p className="mt-2 text-[0.72rem] text-foreground-muted leading-relaxed">
                      {t.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
