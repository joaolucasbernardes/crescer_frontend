// Mensagens seguras com o consultório (endpoints do responsável, escopados por vínculo no backend).
import type { Message, UnreadCount } from '@crescer/api'
import { api } from './api'

export async function fetchMessages(childId: string): Promise<Message[]> {
  const { data } = await api.get<Message[]>(`/guardian/children/${childId}/messages`)
  return data
}

export async function sendMessage(childId: string, content: string): Promise<Message> {
  const { data } = await api.post<Message>(`/guardian/children/${childId}/messages`, { content })
  return data
}

/** Quantas mensagens da equipe o responsável ainda não leu — para o indicador na caderneta. */
export async function fetchUnreadMessages(childId: string): Promise<number> {
  const { data } = await api.get<UnreadCount>(`/guardian/children/${childId}/messages/unread-count`)
  return data.count
}

/**
 * Baixa a imagem de uma mensagem como blob e devolve uma object URL (a requisição precisa do
 * cabeçalho de autenticação, então não dá para usar `<img src>` direto). Quem chama revoga depois.
 */
export async function fetchMessageImage(childId: string, messageId: string): Promise<string> {
  const { data } = await api.get<Blob>(
    `/guardian/children/${childId}/messages/${messageId}/image`,
    { responseType: 'blob' },
  )
  return URL.createObjectURL(data)
}
