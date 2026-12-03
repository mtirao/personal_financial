import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      // Requests to /api are forwarded to the BFF so the session cookie
      // stays same-origin during development.
      proxy: {
        '/api': {
          target: env.BFF_URL || 'http://localhost:4000', // wanaka_bff
          changeOrigin: true,
        },
      },
    },
  }
})
