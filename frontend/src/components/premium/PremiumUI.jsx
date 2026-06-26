/** Shared premium dashboard primitives (Linear / Vercel tier) */

export function PremiumPanel({ children, className = '' }) {
  return (
    <div className={`bc-premium ${className}`}>
      {children}
    </div>
  )
}

export function CircularProgressRing({ value, size = 52, stroke = 3, color = 'var(--lc-indigo)', children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c - (Math.min(100, Math.max(0, value)) / 100) * c
  return (
    <div className="lc-stat-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--lc-ring-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.16,1,0.3,1)' }}
        />
      </svg>
      <div className="lc-stat-ring-label">{children}</div>
    </div>
  )
}

export function PremiumButton({ children, className = '', variant = 'primary', ...props }) {
  const cls = variant === 'primary' ? 'lc-btn-primary' : 'lc-btn-ghost'
  return (
    <button type="button" className={`${cls} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function PremiumSearch({ className = '', ...props }) {
  return <input className={`lc-search ${className}`} {...props} />
}

export function PremiumSegment({ children, className = '' }) {
  return <div className={`lc-segment ${className}`}>{children}</div>
}

export function PremiumSegmentBtn({ active, children, className = '', ...props }) {
  return (
    <button type="button" className={`lc-segment-btn ${active ? 'active' : ''} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function PremiumTag({ active, children, className = '', ...props }) {
  return (
    <button type="button" className={`lc-tag ${active ? 'active' : ''} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function PremiumToolbar({ children, className = '' }) {
  return <div className={`page-toolbar bc-toolbar ${className}`}>{children}</div>
}

export function DifficultyBadge({ difficulty }) {
  const cls = {
    Easy: 'lc-diff-easy',
    Medium: 'lc-diff-medium',
    Hard: 'lc-diff-hard',
  }[difficulty] || ''
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${cls}`}>
      {difficulty}
    </span>
  )
}