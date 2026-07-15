import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// App da família: PWA instalável no iPhone (Safari) e Android sem loja (claude.md §15.1).
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    VitePWA({
      // SW próprio (src/sw.ts): os lembretes por Web Push exigem listeners de push/clique que o
      // generateSW não cobre; o precache do shell continua com o Workbox (injectManifest).
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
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
