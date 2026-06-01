/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', 'monospace'],
        sans: ['-apple-system', '"SF Pro Display"', '"Helvetica Neue"', 'sans-serif'],
      },
    }
  },
  plugins: []
}
