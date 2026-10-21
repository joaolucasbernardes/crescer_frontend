import { createReadStream, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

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

// App da família: PWA instalável no iPhone (Safari) e Android sem loja (claude.md §15.1).
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    pdfjsAssets(),
    VitePWA({
      // SW próprio (src/sw.ts): os lembretes por Web Push exigem listeners de push/clique que o
      // generateSW não cobre; o precache do shell continua com o Workbox (injectManifest).
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: {
        // O visualizador de PDF (pdf.js e decodificadores) só baixa quando a família abre um PDF:
        // fica fora do precache para não pesar a instalação do app.
        globIgnores: ['**/node_modules/**/*', '**/pdfjs/**', '**/PdfViewer-*.js'],
      },
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      // Em dev o SW roda como módulo (sem precache) — permite testar o push sem build.
      devOptions: { enabled: true, type: 'module' },
      manifest: {
        name: 'Crescer — Caderneta da família',
        short_name: 'Crescer',
        description: 'A caderneta viva do seu filho: vacinas, crescimento e desenvolvimento.',
        lang: 'pt-BR',
        theme_color: '#34618e',
        background_color: '#f7f9fc',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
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
