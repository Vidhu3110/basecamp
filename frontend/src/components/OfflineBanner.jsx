import { useState, useEffect, useRef } from 'react'
import { WifiOff, Wifi } from 'lucide-react'

export default function OfflineBanner() {
  const [isOnline, setIsOnline]   = useState(true)
  const [showBack, setShowBack]   = useState(false)
  const [syncDone, setSyncDone]   = useState(false)
  const wasOffline = useRef(false)

  useEffect(() => {
    // Initial check
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false)
      wasOffline.current = true
    }

    const goOffline = () => {
      wasOffline.current = true
      setIsOnline(false)
      setSyncDone(false)
    }
    const goOnline  = () => {
      setIsOnline(true)
      // Only show "back online" banner if we were actually offline before
      if (wasOffline.current) {
        wasOffline.current = false
        setShowBack(true)
        setTimeout(() => setShowBack(false), 3000)
      }
    }
    const handleSyncDone = () => {
      setSyncDone(true)
      setShowBack(true)
      setTimeout(() => {
        window.location.reload()
      }, 1500)
    }

    window.addEventListener('offline', goOffline)
    window.addEventListener('online',  goOnline)
    window.addEventListener('basecamp-offline', () => { if (!navigator.onLine) goOffline() })
    window.addEventListener('basecamp-online', goOnline)
    window.addEventListener('basecamp-sync-completed', handleSyncDone)

    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online',  goOnline)
      window.removeEventListener('basecamp-offline', () => { if (!navigator.onLine) goOffline() })
      window.removeEventListener('basecamp-online', goOnline)
      window.removeEventListener('basecamp-sync-completed', handleSyncDone)
    }
  }, [])
  if (isOnline && !showBack) return null

  return (
    <div
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[2000] flex items-center gap-2.5 px-4 py-2.5 rounded-2xl shadow-2xl text-sm font-semibold transition-all duration-300
        ${syncDone
          ? 'bg-purple-600/95 text-white border border-purple-500/30 backdrop-blur-xl'
          : isOnline
            ? 'bg-emerald-500/90 text-white backdrop-blur-xl'
            : 'bg-zinc-900/95 text-foreground border border-border backdrop-blur-xl'
        }`}
    >
      {syncDone
        ? <><Wifi size={15} className="text-purple-100 animate-pulse" /> Synced offline changes! Reloading...</>
        : isOnline
          ? <><Wifi size={15} className="text-emerald-100" /> Back online — changes will sync</>
          : <><WifiOff size={15} className="text-yellow-400" /> You're offline — showing cached data</>
      }
    </div>
  )
}
