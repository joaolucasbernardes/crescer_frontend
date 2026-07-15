/// <reference lib="webworker" />
// Service worker do PWA da família. Com push não dá para usar o SW gerado (generateSW): os
// listeners de push/clique precisam de código próprio — o precache continua vindo do Workbox.
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare let self: ServiceWorkerGlobalScope

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// Mantém o comportamento autoUpdate: o SW novo assume as abas abertas (o main.ts recarrega).
self.skipWaiting()
clientsClaim()

interface PushPayload {
  title?: string
  body?: string
}

// Lembrete vindo do backend (consulta de amanhã / vacina em atraso), já decifrado pelo navegador.
self.addEventListener('push', (event) => {
  let payload: PushPayload = {}
  try {
    payload = (event.data?.json() as PushPayload) ?? {}
  } catch {
    // conteúdo inesperado: mostra o aviso genérico mesmo assim (o push é sempre visível)
  }
  event.waitUntil(
    self.registration.showNotification(payload.title ?? 'Crescer', {
      body: payload.body ?? 'Você tem um novo aviso do consultório.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      lang: 'pt-BR',
    }),
  )
})

// Tocar no aviso abre (ou foca) o app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const existing = windows.find((client) => 'focus' in client)
      if (existing) {
        await existing.focus()
        return
      }
      await self.clients.openWindow('/')
    })(),
  )
})
