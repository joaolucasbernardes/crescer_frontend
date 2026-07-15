// Web Push (item 7): o dispositivo se inscreve no serviço de push do navegador e registra a
// inscrição no backend, que passa a mandar os lembretes (consulta de amanhã, vacina atrasada).
import type { CreatePushSubscriptionInput, PushPublicKey } from '@crescer/api'
import { api } from './api'

// null = o servidor está sem chaves VAPID (push desligado) — o app esconde a opção.
export async function fetchPushPublicKey(): Promise<string | null> {
  const response = await api.get<PushPublicKey>('/guardian/push/public-key')
  return response.status === 204 ? null : response.data.publicKey
}

export async function subscribePush(input: CreatePushSubscriptionInput): Promise<void> {
  await api.post('/guardian/push/subscriptions', input)
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  await api.delete('/guardian/push/subscriptions', { data: { endpoint } })
}
