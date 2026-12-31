import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  root: 'client',
  publicDir: 'public',
  server: { host: '127.0.0.1', fs: { allow: [process.cwd()] }, hmr: false },
  build: {
    outDir: resolve('dist/web'),
    emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048,
    rollupOptions: { output: { manualChunks(id) {
      if (id.includes('node_modules/three/')) return 'three'
      if (id.includes('node_modules/')) return 'network'
    } } },
    chunkSizeWarningLimit: 780
  }
})
