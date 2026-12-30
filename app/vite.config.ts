import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' so the built game works from any folder (medhaa.net games-static, a USB stick, D:\ …)
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    // Samskrita-vāk speech server, reached through the SSH connection to the desktop (ssh -L 8000:127.0.0.1:8000 …)
    proxy: {
      '/vak-api': { target: 'http://127.0.0.1:8000', changeOrigin: true, rewrite: p => p.replace(/^\/vak-api/, '') },
    },
  },
})
