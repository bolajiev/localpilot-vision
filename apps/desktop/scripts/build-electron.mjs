import { copyFileSync, mkdirSync } from 'node:fs'
import { build } from 'esbuild'

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  sourcemap: true,
  external: ['electron', '@qvac/sdk'],
  logLevel: 'info',
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production')
  }
}

await build({
  ...shared,
  entryPoints: ['electron/main/index.ts'],
  outfile: 'dist-electron/main.mjs',
  format: 'esm',
  banner: {
    js: "import { createRequire as __auraCreateRequire } from 'node:module'; const require = __auraCreateRequire(import.meta.url);"
  }
})

await build({
  ...shared,
  entryPoints: ['electron/preload/index.ts'],
  outfile: 'dist-electron/preload.cjs',
  format: 'cjs'
})

mkdirSync('dist-electron', { recursive: true })
copyFileSync('electron/qvac-worker.mjs', 'dist-electron/qvac-worker.mjs')
