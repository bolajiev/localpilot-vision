import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// LocalPilot Vision Web Studio — small standalone React app.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5174,
    strictPort: true,
    fs: { allow: ['../..'] }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'chrome130'
  }
})
