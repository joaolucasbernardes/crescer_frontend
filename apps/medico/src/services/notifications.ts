import { api } from './api'
import type { NotificationsResponse } from '@/types/api'

/** Feed do dock: mensagens do responsável não lidas + teleconsultas na janela de entrada. */
export async function getNotifications(): Promise<NotificationsResponse> {
  const { data } = await api.get<NotificationsResponse>('/notifications')
  return data
}
