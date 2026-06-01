import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', height: '60vh', gap: '14px',
          color: 'var(--text-muted)',
        }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '16px',
            background: 'rgba(255,149,0,0.12)', border: '1px solid rgba(255,149,0,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <AlertTriangle size={26} style={{ color: 'var(--accent-warn)' }} />
          </div>
          <h3 style={{ color: 'var(--text)', fontWeight: 600, fontSize: '1rem', letterSpacing: '-0.02em' }}>
            Something went wrong
          </h3>
          <p style={{ fontSize: '0.8rem', maxWidth: '320px', textAlign: 'center', lineHeight: 1.6 }}>
            {this.state.error?.message || 'An unexpected error occurred on this page.'}
          </p>
          <button
            className="btn btn-glass"
            style={{ fontSize: '0.82rem', padding: '8px 16px' }}
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            <RotateCcw size={13} /> Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
