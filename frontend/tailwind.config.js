/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        sans: ['Inter', '-apple-system', '"SF Pro Display"', '"Helvetica Neue"', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'xs':   ['0.75rem',  { lineHeight: '1rem' }],      // 12px
        'sm':   ['0.875rem', { lineHeight: '1.25rem' }],    // 14px
        'base': ['1rem',     { lineHeight: '1.5rem' }],     // 16px
        'lg':   ['1.25rem',  { lineHeight: '1.75rem' }],    // 20px
        '2xl':  ['1.75rem',  { lineHeight: '2.25rem' }],    // 28px
        '4xl':  ['2.5rem',   { lineHeight: '1' }],          // 40px
      },
      colors: {
        background: 'var(--bg)',
        surface: 'var(--surface)',
        sidebar: 'var(--sidebar-bg)',
        topbar: 'var(--topbar-bg)',
        border: 'var(--border)',
        'border-strong': 'var(--border-strong)',
        foreground: 'var(--text)',
        'foreground-secondary': 'var(--text-secondary)',
        'foreground-muted': 'var(--text-muted)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        'accent-light': 'var(--accent-light)',
        'bg-2': 'var(--bg-2)',
      },
      spacing: {
        '0.5': '4px',
        '1':   '8px',
        '1.5': '12px',
        '2':   '16px',
        '2.5': '20px',
        '3':   '24px',
        '4':   '32px',
        '5':   '40px',
        '6':   '48px',
        '8':   '64px',
        '10':  '80px',
      },
      maxWidth: {
        'content': '1280px',
      },
      borderRadius: {
        'card': '16px',
        'dock': '20px',
      },
      boxShadow: {
        'card': 'var(--glass-shadow)',
        'card-hover': 'var(--glass-shadow-lg)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'bounce-slow': 'bounce 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.95)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
    }
  },
  plugins: []
}
