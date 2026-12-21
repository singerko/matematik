import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }

function offlineApp(): Plugin {
  const publicDir = new URL('./public/', import.meta.url)
  const worker = readFileSync(new URL('./src/offline-worker.js', import.meta.url), 'utf8')
  return {
    name: 'matematik-offline',
    apply: 'build',
    // Vite removes JavaScript placeholders for CSS-only chunks during generateBundle.
    // Wait for that pass so cache.addAll receives only emitted files.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const publicFiles = readdirSync(publicDir, { recursive: true, withFileTypes: true })
          .filter(file => file.isFile())
          .map(file => relative(fileURLToPath(publicDir), resolve(file.parentPath, file.name)).split(sep).join('/'))
        const assets = [...new Set(['index.html', ...Object.keys(bundle), ...publicFiles])].sort()
        const hash = createHash('sha256').update(worker).update(JSON.stringify(assets))
        for (const file of publicFiles.sort()) hash.update(readFileSync(new URL(file, publicDir)))
        this.emitFile({
          type: 'asset',
          fileName: 'offline-worker.js',
          source: `const offlineAssets = ${JSON.stringify(assets)};\nconst buildVersion = '${hash.digest('hex')}';\n${worker}`,
        })
      },
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), offlineApp()],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  optimizeDeps: { entries: ['index.html'], include: ['framer-motion', '@capacitor-community/text-to-speech'] },
  server: {
    host: true, // Listen on all addresses for mobile/container access
    watch: {
      usePolling: true // Often needed for file updates to trigger in containers
    }
  }
})
