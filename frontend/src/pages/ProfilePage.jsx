import { useState, useEffect } from 'react'
import { api } from '../utils/api'
import { useAuth } from '../hooks/AuthContext'
import { useToast } from '../components/Toast'
import { useTheme } from '../hooks/useTheme'
import {
  User, Briefcase, Github, Linkedin, Globe, Save, Edit3,
  Check, Loader2, Palette, Calendar, Code2,
  BookOpen, FileText, Zap, X,
  CheckSquare, NotebookPen, ArrowUpRight, Database, RefreshCw
} from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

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
    <div className="space-y-2">
      <label className="flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
        <Icon size={11} />
        {label}
      </label>
      {children}
    </div>
  )
}

export default function ProfilePage() {
  const { user } = useAuth()
  const toast = useToast()
  const { theme, setTheme, themes } = useTheme() || { themes: [] }

  const [profile, setProfile] = useState(null)
  const [stats, setStats]     = useState(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [form, setForm]       = useState({
    bio: '', role: '', avatar_color: 'purple', github: '', linkedin: '', website: '',
  })
  
  const [reindexing, setReindexing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [reindexCounts, setReindexCounts] = useState(null)

  const handleReindex = async () => {
    if (reindexing) return
    setReindexing(true)
    setProgress(0)
    setReindexCounts(null)

    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(timer)
          return 90
        }
        return prev + Math.floor(Math.random() * 8) + 4
      })
    }, 80)

    try {
      const res = await api.reindex()
      clearInterval(timer)
      setProgress(100)
      if (res && res.counts) {
        setReindexCounts(res.counts)
      }
      toast.success('Search index rebuilt successfully!')
      setTimeout(() => {
        setReindexing(false)
        setProgress(0)
      }, 3000)
    } catch (err) {
      clearInterval(timer)
      setReindexing(false)
      setProgress(0)
      toast.error('Reindexing failed.')
    }
  }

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
    { label: 'Notes written', value: stats.notes      ?? 0,  icon: FileText,    color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
    { label: 'LC solved',    value: stats.lc_solved  ?? 0,  icon: Code2,       color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
    { label: 'Flashcards',   value: stats.flashcards ?? 0,  icon: BookOpen,    color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
    { label: 'Journal days', value: stats.journal    ?? 0,  icon: NotebookPen, color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
  ] : []

  return (
    <PageTransition>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 pb-24">
        
        {/* Banner Section */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--border)] shadow-[var(--glass-shadow-lg)] bg-[var(--surface)]">
          <div className="absolute inset-0" style={{ background: grad, opacity: 0.8 }} />
          <div className="absolute inset-0 opacity-20" style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }} />
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/5" />
          <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/5" />

          <div className="relative z-10 flex min-h-[260px] flex-col justify-between gap-8 p-6 text-white md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/20 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-widest backdrop-blur-xl">
                <User size={12} />
                My Profile
              </div>
              <div className="flex gap-2">
                {editing && (
                  <Button onClick={() => setEditing(false)} variant="glass" className="border-white/20 text-white hover:bg-black/30 py-1.5 text-xs">
                    <X size={14} /> Cancel
                  </Button>
                )}
                <button
                  onClick={() => editing ? saveProfile() : setEditing(true)}
                  disabled={saving}
                  className="btn bg-white hover:bg-white/90 text-black px-4 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer border-none shadow-sm"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" />
                    : saved ? <Check size={14} />
                    : editing ? <Save size={14} />
                    : <Edit3 size={14} />}
                  {saving ? 'Saving...' : saved ? 'Saved' : editing ? 'Save Changes' : 'Edit Profile'}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-white/30 bg-black/30 text-2xl font-black shadow-lg backdrop-blur-xl">
                  {initials}
                </div>
                <div>
                  <h1 className="text-3xl font-heading font-black leading-none tracking-tight md:text-4xl">{user?.username}</h1>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {(editing ? form.role : profile?.role) && (
                      <span className="rounded-full border border-white/25 bg-white/10 px-3 py-0.5 text-[10px] font-bold backdrop-blur-xl">
                        {editing ? form.role : profile.role}
                      </span>
                    )}
                    {joined && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/10 px-3 py-0.5 text-[10px] font-semibold backdrop-blur-xl">
                        <Calendar size={11} /> Joined {joined}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-black/25 p-1.5 backdrop-blur-xl">
                {statCards.slice(0, 3).map(({ label, value, icon: Icon }) => (
                  <div key={label} className="min-w-[80px] rounded-xl bg-white/10 p-2 text-center">
                    <Icon size={14} className="mx-auto mb-1.5 opacity-80" />
                    <div className="text-base font-bold leading-none font-mono">{value}</div>
                    <div className="mt-1 text-[9px] font-semibold text-white/75">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Profile Content Details */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.2fr]">
          
          {/* About Card */}
          <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col gap-5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] font-heading">Identity</span>
              <h2 className="mt-1 text-lg font-bold text-[var(--text)] font-heading">About Me</h2>
            </div>

            {!editing ? (
              <>
                <p className={`text-sm leading-relaxed ${profile?.bio ? 'text-[var(--text-secondary)]' : 'italic text-[var(--text-muted)]'}`}>
                  {profile?.bio || 'No bio written yet. Add a short bio to customize your dashboard profile.'}
                </p>

                {(profile?.github || profile?.linkedin || profile?.website) ? (
                  <div className="flex flex-col gap-2.5 pt-3 border-t border-[var(--border)]/20">
                    {[
                      { key: 'github', icon: Github, href: profile.github, label: 'GitHub' },
                      { key: 'linkedin', icon: Linkedin, href: profile.linkedin, label: 'LinkedIn' },
                      { key: 'website', icon: Globe, href: profile.website, label: 'Portfolio Website' },
                    ].filter(l => l.href).map(({ key, icon: Icon, href, label }) => (
                      <a
                        key={key}
                        href={href.startsWith('http') ? href : `https://${href}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--glass)] p-3 text-sm font-semibold text-[var(--text)] transition hover:border-[var(--text-secondary)]"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-light)] text-[var(--accent)] shrink-0">
                          <Icon size={16} />
                        </div>
                        <div className="min-w-0 flex-grow">
                          <div className="text-xs font-bold font-heading">{label}</div>
                          <div className="truncate text-xs font-medium text-[var(--text-secondary)] mt-0.5 font-mono">{href.replace(/https?:\/\//, '').replace(/\/$/, '')}</div>
                        </div>
                        <ArrowUpRight size={14} className="text-[var(--text-muted)] shrink-0" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--glass)] p-4 text-xs text-[var(--text-muted)]">
                    No social or professional profile links linked.
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <Field label="Avatar Color" icon={Palette}>
                  <div className="flex gap-2 flex-wrap pt-1">
                    {AVATAR_GRADIENTS.map(g => (
                      <button 
                        key={g.id} 
                        onClick={() => setForm(f => ({ ...f, avatar_color: g.id }))}
                        title={g.label}
                        type="button"
                        className={`w-7 h-7 rounded-full transition-all duration-200 cursor-pointer shadow-md border-2
                          ${form.avatar_color === g.id ? 'border-white scale-110 shadow-lg' : 'border-transparent hover:scale-105'}`}
                        style={{ background: g.value }} 
                      />
                    ))}
                  </div>
                </Field>

                <Field label="My Professional Role" icon={Briefcase}>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ROLES.map(r => (
                      <button 
                        key={r} 
                        onClick={() => setForm(f => ({ ...f, role: r }))}
                        type="button"
                        className={`rounded-full border px-3 py-1.5 text-[10px] font-bold transition-all cursor-pointer
                          ${form.role === r 
                            ? 'text-white border-transparent' 
                            : 'border-[var(--border)] bg-[var(--glass)] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--glass-hover)]'}`}
                        style={form.role === r ? { background: grad } : undefined}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Bio Description" icon={User}>
                  <Input
                    as="textarea"
                    value={form.bio}
                    onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                    placeholder="Describe your goals, experience, or interview targets…"
                    rows={3}
                    className="w-full text-xs leading-relaxed"
                  />
                </Field>

                <Field label="Social & Portfolio Links" icon={Globe}>
                  <div className="space-y-2">
                    {[
                      { key: 'github',   icon: Github,   placeholder: 'github.com/username' },
                      { key: 'linkedin', icon: Linkedin, placeholder: 'linkedin.com/in/username' },
                      { key: 'website',  icon: Globe,    placeholder: 'yoursite.com' },
                    ].map(({ key, icon: Icon, placeholder }) => (
                      <div key={key} className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[var(--bg-2)] border border-[var(--border)]/40 flex items-center justify-center shrink-0">
                          <Icon size={13} className="text-[var(--text-muted)]" />
                        </div>
                        <Input
                          value={form[key]}
                          onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                          placeholder={placeholder}
                          className="flex-grow text-xs font-mono"
                        />
                      </div>
                    ))}
                  </div>
                </Field>
              </div>
            )}
          </Card>

          {/* Activity Snapshot & Account Details */}
          <div className="flex flex-col gap-6">
            
            {stats && statCards.length > 0 && (
              <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] font-heading">Activity</span>
                    <h2 className="mt-1 text-lg font-bold text-[var(--text)] font-heading">Workspace Snapshot</h2>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-light)] text-[var(--accent)] shrink-0">
                    <Zap size={18} />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {statCards.map(({ label, value, icon: Icon, color, bg }) => (
                    <div 
                      key={label} 
                      className="rounded-2xl border border-[var(--border)]/40 bg-[var(--glass)] p-4 flex flex-col justify-between"
                    >
                      <div className="w-9 h-9 rounded-xl mb-3 flex items-center justify-center shrink-0" style={{ backgroundColor: bg }}>
                        <Icon size={16} style={{ color }} />
                      </div>
                      <div>
                        <div className="text-2xl font-black font-heading tracking-tight text-[var(--text)] font-mono leading-none">{value}</div>
                        <div className="mt-1 text-[10px] font-bold text-[var(--text-secondary)]">{label}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-0 overflow-hidden">
              <div className="flex items-center gap-3 border-b border-[var(--border)]/30 bg-[var(--bg-2)] px-5 py-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-light)] text-[var(--accent)] shrink-0">
                  <User size={16} />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--text)] font-heading">Account details</div>
                  <div className="text-xs text-[var(--text-secondary)]">Private workspace identity details</div>
                </div>
              </div>
              <div className="divide-y divide-[var(--border)]/20">
                {[
                  { label: 'Username ID', value: user?.username },
                  { label: 'Assigned Role', value: profile?.role || 'Not Set' },
                  { label: 'Registration Date', value: joined },
                ].filter(r => r.value).map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">{label}</span>
                    <span className="text-sm font-bold text-[var(--text)]">{value}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] font-heading">Performance</span>
                  <h2 className="mt-1 text-base font-bold text-[var(--text)] font-heading">Search Indexing</h2>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-light)] text-[var(--accent)] shrink-0">
                  <Database size={18} />
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                If search results are missing items or feel out of date, rebuild the global search database. This will re-index all notes, tasks, flashcards, journal entries, code files, habits, and goals.
              </p>
              
              {reindexing && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    <span>Rebuilding Index</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full bg-[var(--bg-2)] h-2 rounded-full overflow-hidden border border-[var(--border)]/20">
                    <div 
                      className="h-full bg-gradient-to-r from-[var(--accent)] to-purple-500 transition-all duration-300 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {progress === 100 && reindexCounts && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--glass)] p-3 text-[10px] text-[var(--text-muted)] font-mono leading-relaxed space-y-1">
                  <div className="font-bold text-[var(--text-secondary)] mb-1">Index Rebuild Successful:</div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {Object.entries(reindexCounts).map(([cat, count]) => (
                      <div key={cat} className="flex justify-between">
                        <span className="capitalize">{cat.replace('_', ' ')}:</span>
                        <span className="font-bold text-[var(--text)]">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={handleReindex}
                disabled={reindexing}
                className="w-full btn btn-primary flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-sm mt-1"
              >
                {reindexing ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Indexing Workspace...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={14} />
                    <span>Optimize & Rebuild Index</span>
                  </>
                )}
              </button>
            </Card>

          </div>
        </section>
      </div>
    </PageTransition>
  )
}
