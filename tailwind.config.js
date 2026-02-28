/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Bloomberg-inspired dark palette
        bg: {
          primary: '#0a0e1a',
          secondary: '#111827',
          card: '#1a2235',
          hover: '#1e2d42',
          border: '#2a3a52',
        },
        accent: {
          blue: '#1e88e5',
          cyan: '#00bcd4',
          green: '#00e676',
          yellow: '#ffb300',
          orange: '#ff6d00',
          red: '#ef5350',
          purple: '#9c27b0',
        },
        text: {
          primary: '#e8eaf6',
          secondary: '#90a4ae',
          muted: '#546e7a',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
