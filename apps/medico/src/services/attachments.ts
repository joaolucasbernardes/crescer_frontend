import { api } from './api'
import type { Attachment } from '@/types/api'

/** Fração concluída (0–1), ou null quando o tamanho total não é conhecido. */
export type ProgressListener = (ratio: number | null) => void

function toRatio(loaded: number, total?: number): number | null {
  return total ? Math.min(loaded / total, 1) : null
}

export async function listAttachments(patientId: string): Promise<Attachment[]> {
  const { data } = await api.get<Attachment[]>(`/patients/${patientId}/attachments`)
  return data
}

export async function uploadAttachment(
  patientId: string,
  file: File,
  onProgress?: ProgressListener,
): Promise<Attachment> {
  const body = new FormData()
  body.append('file', file)
  const { data } = await api.post<Attachment>(`/patients/${patientId}/attachments`, body, {
    onUploadProgress: (event) => onProgress?.(toRatio(event.loaded, event.total)),
  })
  return data
}

export async function deleteAttachment(patientId: string, attachmentId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/attachments/${attachmentId}`)
}

/** Binário do anexo com o token de auth (um <img>/<video src> não manda o header). */
export async function fetchAttachmentBlob(
  patientId: string,
  file: Attachment,
  onProgress?: ProgressListener,
): Promise<Blob> {
  const { data } = await api.get<Blob>(`/patients/${patientId}/attachments/${file.id}/content`, {
    responseType: 'blob',
    onDownloadProgress: (event) => onProgress?.(toRatio(event.loaded, event.total)),
  })
  return data
}

/** Baixa o conteúdo do anexo e dispara o download no navegador, com o nome original. */
export async function downloadAttachment(patientId: string, file: Attachment): Promise<void> {
  const url = URL.createObjectURL(await fetchAttachmentBlob(patientId, file))
  const link = document.createElement('a')
  link.href = url
  link.download = file.fileName
  link.click()
  URL.revokeObjectURL(url)
}
