import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))

// `npm run build`         → dist/ for the Android app (Capacitor)
// `npm run build:preview` → preview/index.html, one self-contained file for quick browser previews
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'preview' ? [viteSingleFile()] : [])],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: mode === 'preview' ? { outDir: 'preview' } : {},
}))
