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

/** Envia uma imagem (PNG/JPEG) com legenda opcional. */
export async function postImageMessage(
  patientId: string,
  file: File,
  caption?: string,
): Promise<Message> {
  const body = new FormData()
  body.append('file', file)
  if (caption && caption.trim()) body.append('caption', caption.trim())
  const { data } = await api.post<Message>(`/patients/${patientId}/messages/image`, body)
  return data
}

/**
 * Baixa a imagem da mensagem como blob e devolve uma object URL. Vai por aqui (e não por `<img src>`
 * direto) porque a requisição precisa do cabeçalho de autenticação. Quem chama revoga a URL depois.
 */
export async function fetchMessageImage(patientId: string, messageId: string): Promise<string> {
  const { data } = await api.get<Blob>(`/patients/${patientId}/messages/${messageId}/image`, {
    responseType: 'blob',
  })
  return URL.createObjectURL(data)
}

/** Quantas mensagens do responsável a equipe ainda não leu — para o badge da aba Mensagens. */
export async function unreadMessageCount(patientId: string): Promise<number> {
  const { data } = await api.get<UnreadCount>(`/patients/${patientId}/messages/unread-count`)
  return data.count
}
