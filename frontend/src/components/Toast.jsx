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
      className="glass-l2 scale-in"
      style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '11px 14px',
        minWidth: '260px', maxWidth: '360px',
        pointerEvents: 'all',
      }}
    >
      <Icon size={15} style={{ color, flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: '0.84rem', color: 'var(--text)', letterSpacing: '-0.01em', lineHeight: 1.4 }}>
        {toast.message}
      </span>
      {toast.action && (
        <button
          onClick={() => { toast.action.onClick?.(); onRemove(toast.id) }}
          style={{
            background: 'var(--accent-light)', border: '1px solid var(--glass-border)',
            cursor: 'pointer', color: 'var(--accent)', fontWeight: 700, fontSize: '0.74rem',
            padding: '4px 9px', borderRadius: '8px', flexShrink: 0,
          }}
        >
          {toast.action.label}
        </button>
      )}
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

  const show = useCallback((message, type = 'info', duration = 3200, action = null) => {
    const id = Date.now() + Math.random()
    setToasts(prev => [...prev.slice(-4), { id, message, type, action }])
    timers.current[id] = setTimeout(() => remove(id), duration)
    return id
  }, [remove])

  // attach convenience methods so callers can do: toast.success(...)
  show.success = (msg, d, action) => show(msg, 'success', d, action)
  show.error   = (msg, d, action) => show(msg, 'error',   d, action)
  show.warning = (msg, d, action) => show(msg, 'warning', d, action)
  show.info    = (msg, d, action) => show(msg, 'info',    d, action)

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div style={{
        position: 'fixed', bottom: '24px', right: '110px',
        display: 'flex', flexDirection: 'column', gap: '8px',
        zIndex: 99999, pointerEvents: 'none', alignItems: 'flex-end',
      }}>
        {toasts.map(t => <ToastItem key={t.id} toast={t} onRemove={remove} />)}
      </div>
    </ToastContext.Provider>
  )
}
