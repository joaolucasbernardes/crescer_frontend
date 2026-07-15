import { onMounted, ref } from 'vue'
import { fetchPushPublicKey, subscribePush, unsubscribePush } from '@/services/push'
import { arrayBufferToBase64Url, base64UrlToUint8Array } from '@/utils/push-codec'

// Estados possíveis dos lembretes por push neste dispositivo.
// - unsupported: o navegador não tem Push API (no iPhone, só depois de instalar na tela de início)
// - unavailable: o servidor está sem chaves VAPID (opção escondida)
// - blocked: a pessoa negou a permissão de notificação no navegador
export type PushStatus =
  'loading' | 'unsupported' | 'unavailable' | 'off' | 'on' | 'blocked' | 'error'

/** Inscrição de Web Push deste dispositivo: estado atual + ativar/desativar. */
export function usePushNotifications() {
  const status = ref<PushStatus>('loading')
  const busy = ref(false)

  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window

  // iPhone/iPad sem o app instalado: a Push API só existe dentro do app da tela de início.
  const isIosBrowser =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !window.matchMedia('(display-mode: standalone)').matches

  async function refresh() {
    if (!supported) {
      status.value = 'unsupported'
      return
    }
    try {
      const publicKey = await fetchPushPublicKey()
      if (!publicKey) {
        status.value = 'unavailable'
        return
      }
      if (Notification.permission === 'denied') {
        status.value = 'blocked'
        return
      }
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      status.value = subscription ? 'on' : 'off'
    } catch {
      status.value = 'error'
    }
  }

  async function enable() {
    if (busy.value) return
    busy.value = true
    try {
      const publicKey = await fetchPushPublicKey()
      if (!publicKey) {
        status.value = 'unavailable'
        return
      }
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        status.value = permission === 'denied' ? 'blocked' : 'off'
        return
      }
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(publicKey).buffer as ArrayBuffer,
      })
      const p256dh = subscription.getKey('p256dh')
      const auth = subscription.getKey('auth')
      if (!p256dh || !auth) throw new Error('Inscrição sem chaves de cifra.')
      await subscribePush({
        endpoint: subscription.endpoint,
        p256dh: arrayBufferToBase64Url(p256dh),
        auth: arrayBufferToBase64Url(auth),
      })
      status.value = 'on'
    } catch {
      status.value = 'error'
    } finally {
      busy.value = false
    }
  }

  async function disable() {
    if (busy.value) return
    busy.value = true
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        // Primeiro o backend (para de enviar), depois o navegador (invalida o endpoint).
        await unsubscribePush(subscription.endpoint)
        await subscription.unsubscribe()
      }
      status.value = 'off'
    } catch {
      status.value = 'error'
    } finally {
      busy.value = false
    }
  }

  onMounted(refresh)

  return { status, busy, isIosBrowser, enable, disable, refresh }
}
