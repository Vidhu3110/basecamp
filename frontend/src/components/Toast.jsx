import { createContext, useContext, useState, useCallback, useRef } from 'react'
import { CheckCircle, XCircle, AlertCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    const fallback = (msg) => console.log('Toast:', msg)
    fallback.success = (msg) => console.log('Toast Success:', msg)
    fallback.error = (msg) => console.error('Toast Error:', msg)
    fallback.warning = (msg) => console.warn('Toast Warning:', msg)
    fallback.info = (msg) => console.info('Toast Info:', msg)
    return fallback
  }
  return context
}


const ICONS = {
  success: CheckCircle,
  error: XCircle,
  warning: AlertCircle,
  info: Info,
}

const COLORS = {
  success: 'var(--accent-3)',
  error: 'var(--accent-danger)',
  warning: 'var(--accent-warn)',
  info: 'var(--accent)',
}

function ToastItem({ toast, onRemove }) {
  const Icon = ICONS[toast.type] || Info
  const color = COLORS[toast.type] || 'var(--accent)'
  return (
    <div
      className="scale-in"
      style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '11px 14px', borderRadius: '12px',
        background: 'var(--glass)', backdropFilter: 'blur(32px) saturate(180%)',
        WebkitBackdropFilter: 'blur(32px) saturate(180%)',
        border: '1px solid var(--glass-border)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.18), 0 1px 0 rgba(255,255,255,0.08) inset',
        minWidth: '260px', maxWidth: '360px',
        pointerEvents: 'all',
      }}
    >
      <Icon size={15} style={{ color, flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: '0.84rem', color: 'var(--text)', letterSpacing: '-0.01em', lineHeight: 1.4 }}>
        {toast.message}
      </span>
      <button
        onClick={() => onRemove(toast.id)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px', flexShrink: 0, display: 'flex', alignItems: 'center' }}
      >
        <X size={12} />
      </button>
    </div>
  )
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const remove = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id))
    if (timers.current[id]) clearTimeout(timers.current[id])
  }, [])

  const show = useCallback((message, type = 'info', duration = 3200) => {
    const id = Date.now() + Math.random()
    setToasts(prev => [...prev.slice(-4), { id, message, type }])
    timers.current[id] = setTimeout(() => remove(id), duration)
    return id
  }, [remove])

  // attach convenience methods so callers can do: toast.success(...)
  show.success = (msg, d) => show(msg, 'success', d)
  show.error   = (msg, d) => show(msg, 'error',   d)
  show.warning = (msg, d) => show(msg, 'warning', d)
  show.info    = (msg, d) => show(msg, 'info',    d)

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div style={{
        position: 'fixed', bottom: '24px', right: '24px',
        display: 'flex', flexDirection: 'column', gap: '8px',
        zIndex: 99999, pointerEvents: 'none', alignItems: 'flex-end',
      }}>
        {toasts.map(t => <ToastItem key={t.id} toast={t} onRemove={remove} />)}
      </div>
    </ToastContext.Provider>
  )
}
