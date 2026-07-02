import { api } from './api'
import type { Message, UnreadCount } from '@/types/api'

export async function listMessages(patientId: string): Promise<Message[]> {
  const { data } = await api.get<Message[]>(`/patients/${patientId}/messages`)
  return data
}

export async function postMessage(patientId: string, content: string): Promise<Message> {
  const { data } = await api.post<Message>(`/patients/${patientId}/messages`, { content })
  return data
}

/** Quantas mensagens do responsável a equipe ainda não leu — para o badge da aba Mensagens. */
export async function unreadMessageCount(patientId: string): Promise<number> {
  const { data } = await api.get<UnreadCount>(`/patients/${patientId}/messages/unread-count`)
  return data.count
}
