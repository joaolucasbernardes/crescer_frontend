import { createReadStream, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Recursos que o worker do pdf.js busca sob demanda: decodificadores WASM (JBIG2 e JPEG 2000 de
// PDF escaneado, perfis de cor) e fontes padrão. Servidos em /pdfjs/ — em dev direto do
// node_modules, no build copiados para o dist. O quickjs (scripts de PDF) fica de fora de propósito.
function pdfjsAssets(): Plugin {
  const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  const files = [
    ...['jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm'].map((name) => `wasm/${name}`),
    ...readdirSync(join(root, 'standard_fonts')).map((name) => `standard_fonts/${name}`),
  ]
  return {
    name: 'crescer-pdfjs-assets',
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const path = (req.url ?? '').split('?')[0]!.replace(/^\//, '')
        if (!files.includes(path)) return next()
        res.setHeader(
          'Content-Type',
          path.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
        )
        createReadStream(join(root, path)).pipe(res)
      })
    },
    generateBundle() {
      for (const path of files) {
        this.emitFile({
          type: 'asset',
          fileName: `pdfjs/${path}`,
          source: readFileSync(join(root, path)),
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss(), pdfjsAssets()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Em dev, encaminha /api ao backend local (espelha o proxy do Nginx em produção).
  server: {
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
