import { api } from './api'
import type { Attachment } from '@/types/api'

export async function listAttachments(patientId: string): Promise<Attachment[]> {
  const { data } = await api.get<Attachment[]>(`/patients/${patientId}/attachments`)
  return data
}

export async function uploadAttachment(patientId: string, file: File): Promise<Attachment> {
  const body = new FormData()
  body.append('file', file)
  const { data } = await api.post<Attachment>(`/patients/${patientId}/attachments`, body)
  return data
}

export async function deleteAttachment(patientId: string, attachmentId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/attachments/${attachmentId}`)
}

/** Baixa o conteúdo do anexo e dispara o download no navegador, com o nome original. */
export async function downloadAttachment(patientId: string, file: Attachment): Promise<void> {
  const { data } = await api.get<Blob>(`/patients/${patientId}/attachments/${file.id}/content`, {
    responseType: 'blob',
  })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = file.fileName
  link.click()
  URL.revokeObjectURL(url)
}
