import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The built interface is packed into the Android app and loaded from its assets, so every
// path must be relative and nothing may be fetched from the network at run time.
export default defineConfig({
  base: './',
  plugins: [react()],
  // The coach's words are kept with the Android code.
  server: { fs: { allow: ['..'] } },
  build: {
    outDir: '../app/src/main/assets/web',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
})
