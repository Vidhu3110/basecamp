import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AuthProvider } from './hooks/useAuth'
import { ThemeProvider } from './hooks/useTheme'
import { ToastProvider } from './components/Toast'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
)

// Register or unregister service worker for PWA offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    if (import.meta.env.DEV) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then((success) => {
            if (success) console.log('Successfully unregistered service worker in development mode')
          })
        }
      }).catch(err => console.error('Error getting SW registrations:', err))

      // Clear all cache storage to prevent dev-mode assets from being served from cache
      if ('caches' in window) {
        caches.keys().then((keys) => {
          return Promise.all(keys.map(key => caches.delete(key)))
        }).then(() => {
          console.log('Successfully cleared cache storage in development mode')
        }).catch(err => console.error('Error clearing cache storage:', err))
      }
    } else {
      navigator.serviceWorker.register('/sw.js').catch(() => {/* ignore */})
    }
  })
}


