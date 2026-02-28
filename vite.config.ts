import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// For GitHub Pages deployment, set BASE_PATH to /<repo-name>/
// During local dev (or when env var not set), use '/'
const base = process.env.BASE_PATH || '/'

export default defineConfig({
  plugins: [react()],
  base,
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'charts': ['recharts'],
          'xlsx': ['xlsx'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
  },
})
