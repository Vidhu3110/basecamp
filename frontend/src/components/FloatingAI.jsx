import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { X, Send, Square, Loader2 } from 'lucide-react'
import SiriWavesIcon from './SiriWavesIcon'
import { getToken } from '../utils/api'

const SUGGESTIONS = [
  { text: 'What should I study today?', icon: '📚' },
  { text: 'Quiz me on system design', icon: '🏗️' },
  { text: 'Review my LeetCode progress', icon: '💻' },
]

function parseStreamLine(line) {
  if (!line.startsWith('data: ')) return null
  const payload = line.slice(6).trim()
  if (payload === '[DONE]') return { done: true }
  try {
    return JSON.parse(payload)
  } catch {
    return null
  }
}

export default function FloatingAI() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [streaming, setStreaming] = useState(false)
  const bottomRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streaming])

  const send = async (text) => {
    const content = (text || input).trim()
    if (!content || streaming) return
    setInput('')
    const userMsg = { role: 'user', content }
    const next = [...messages, userMsg]
    setMessages(next)
    setStreaming(true)

    const assistantIdx = next.length
    setMessages(m => [...m, { role: 'assistant', content: '' }])

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const token = getToken()
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: next.map(({ role, content: c }) => ({ role, content: c })),
          system: 'You are a concise, friendly interview-prep coach for this personal dashboard. Help with LeetCode, system design, flashcards, and study planning. Keep answers focused and actionable.',
        }),
        signal: controller.signal,
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || 'AI unavailable')
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          const parsed = parseStreamLine(line)
          if (!parsed) continue
          if (parsed.done) break
          if (parsed.error) throw new Error(parsed.error)
          if (parsed.delta) {
            setMessages(m => {
              const copy = [...m]
              copy[assistantIdx] = {
                ...copy[assistantIdx],
                content: (copy[assistantIdx]?.content || '') + parsed.delta,
              }
              return copy
            })
          }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setMessages(m => {
          const copy = [...m]
          copy[assistantIdx] = {
            role: 'assistant',
            content: err.message?.includes('not configured')
              ? 'AI is not configured. Add your API key to backend/.env'
              : 'Sorry, I could not respond right now. Try again.',
          }
          return copy
        })
      }
    } finally {
      setStreaming(false)
      abortRef.current = null
    }
  }

  const stop = () => {
    abortRef.current?.abort()
    setStreaming(false)
  }

  return (
    <>
      <div className={`floating-ai-backdrop ${open ? 'is-open' : ''}`} onClick={() => setOpen(false)} />
      <div className="floating-ai-root">
        <div className={`floating-ai-drawer ${open ? 'is-open' : ''}`}>
          <div className="floating-ai-drawer-glow" />
          <header className="floating-ai-header">
            <div className="floating-ai-avatar">
              <SiriWavesIcon size={20} />
            </div>
            <div className="floating-ai-header-text">
              <div className="floating-ai-title">Assistant</div>
              <div className="floating-ai-subtitle">
                <span className="floating-ai-status-dot" />
                {streaming ? 'Thinking…' : 'Ready'}
              </div>
            </div>
            <div className="floating-ai-header-actions">
              <button type="button" className="floating-ai-icon-btn floating-ai-icon-btn-close" onClick={() => setOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="floating-ai-messages">
            {messages.length === 0 && !streaming && (
              <div className="floating-ai-welcome">
                <div className="floating-ai-welcome-icon">
                  <SiriWavesIcon size={28} />
                </div>
                <p className="floating-ai-welcome-title">How can I help?</p>
                <p className="floating-ai-welcome-sub">Ask about prep, patterns, or your progress</p>
                <div className="floating-ai-suggestions">
                  {SUGGESTIONS.map(s => (
                    <button key={s.text} type="button" className="floating-ai-suggestion" onClick={() => send(s.text)}>
                      <span className="floating-ai-suggestion-icon">{s.icon}</span>
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`floating-ai-message ${m.role}`}>
                <div className="floating-ai-message-inner">
                  <div className={`floating-ai-bubble ${m.role}`}>
                    {m.role === 'assistant' ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                        p: ({ children }) => <p className="floating-ai-md-p">{children}</p>,
                        code: ({ inline, children }) => inline
                          ? <code className="floating-ai-md-code-inline">{children}</code>
                          : <pre className="floating-ai-md-pre"><code>{children}</code></pre>,
                      }}>
                        {m.content || (streaming && i === messages.length - 1 ? '…' : '')}
                      </ReactMarkdown>
                    ) : m.content}
                  </div>
                </div>
              </div>
            ))}
            {streaming && messages[messages.length - 1]?.content === '' && (
              <div className="floating-ai-bubble-typing">
                <div className="floating-ai-typing">
                  <span className="floating-ai-typing-dot" style={{ animationDelay: '0s' }} />
                  <span className="floating-ai-typing-dot" style={{ animationDelay: '0.15s' }} />
                  <span className="floating-ai-typing-dot" style={{ animationDelay: '0.3s' }} />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="floating-ai-input-bar">
            <textarea
              className="floating-ai-input"
              rows={1}
              placeholder="Ask anything…"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
              }}
              disabled={streaming}
            />
            {streaming ? (
              <button type="button" className="floating-ai-send floating-ai-send-stop" onClick={stop} aria-label="Stop">
                <Square size={14} fill="currentColor" />
              </button>
            ) : (
              <button
                type="button"
                className={`floating-ai-send ${input.trim() ? 'is-ready' : ''}`}
                onClick={() => send()}
                disabled={!input.trim()}
                aria-label="Send"
              >
                <Send size={16} />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className={`floating-ai-fab ${open ? 'is-hidden' : ''}`}
          onClick={() => setOpen(true)}
          aria-label="Open AI assistant"
        >
          <span className="floating-ai-fab-ring" />
          <SiriWavesIcon size={24} />
        </button>
      </div>
    </>
  )
}