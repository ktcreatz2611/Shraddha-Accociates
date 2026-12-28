import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/')
          if (
            normalized.includes('/node_modules/three/') ||
            normalized.includes('/node_modules/@react-three/') ||
            normalized.includes('/node_modules/three-stdlib/')
          ) {
            return 'three-vendor'
          }
          if (normalized.includes('/node_modules/@supabase/')) {
            return 'supabase-vendor'
          }
          if (normalized.includes('/node_modules/framer-motion/')) {
            return 'motion-vendor'
          }
          if (normalized.includes('/node_modules/@tanstack/react-query/')) {
            return 'query-vendor'
          }
          if (
            normalized.includes('vite/preload-helper') ||
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/react-router')
          ) {
            return 'react-vendor'
          }
          return undefined
        },
      },
    },
  },
})
