import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = env.VITE_API_URL || 'http://localhost:3001'

  return {
    plugins: [react()],
    server: {
      port: 5174,
      proxy: {
        '/api': {
          target: apiUrl,
          changeOrigin: true
        }
      },
      // SPA fallback: serve index.html for all non-file routes
      historyApiFallback: true
    },
    build: {
      outDir: 'dist',
      // Ensure relative paths in production build
      assetsDir: 'assets',
      rollupOptions: {
        output: {
          manualChunks: undefined
        }
      }
    },
    // Explicitly set app type for correct MIME types
    appType: 'spa'
  }
})
