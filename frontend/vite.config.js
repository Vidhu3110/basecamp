import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

export default defineConfig({
  plugins: [react(), basicSsl()],
  server: {
    https: true,
    host: '0.0.0.0',
    port: process.env.PORT ? parseInt(process.env.PORT) : 5174,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          // Core React — rarely changes, gets its own long-lived cache chunk
          'react-vendor': ['react', 'react-dom'],
          // Monaco editor is massive (~2MB) — isolate so other chunks aren't invalidated
          'editor':       ['@monaco-editor/react'],
          // Markdown rendering
          'markdown':     ['react-markdown', 'remark-gfm'],
          // Icon library — large but stable
          'icons':        ['lucide-react'],
        },
      },
    },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'lucide-react'],
  },
})
