import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  // The built page goes to ../dist, where server.py serves it from
  build: { outDir: '../dist', emptyOutDir: true },
  // During development (npm run dev), send /api requests to the Flask server on the Pi
  server: {
    proxy: { '/api': 'http://192.168.100.5:5000' },
  },
})
