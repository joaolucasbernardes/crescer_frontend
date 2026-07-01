import { api } from './api'
import type { Message } from '@/types/api'

export async function listMessages(patientId: string): Promise<Message[]> {
  const { data } = await api.get<Message[]>(`/patients/${patientId}/messages`)
  return data
}

export async function postMessage(patientId: string, content: string): Promise<Message> {
  const { data } = await api.post<Message>(`/patients/${patientId}/messages`, { content })
  return data
}
