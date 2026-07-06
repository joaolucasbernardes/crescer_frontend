import type { Attachment } from '@crescer/api'
import { api } from './api'

// Documentos que o consultório compartilha com a família (receitas, laudos, exames). Somente
// leitura — o responsável visualiza e baixa, nunca envia (RN-16).

export async function fetchAttachments(childId: string): Promise<Attachment[]> {
  const { data } = await api.get<Attachment[]>(`/guardian/children/${childId}/attachments`)
  return data
}

/** Baixa o binário do anexo com o token de auth (um <img src> não manda o header). */
async function fetchBlob(childId: string, attachmentId: string): Promise<Blob> {
  const { data } = await api.get<Blob>(
    `/guardian/children/${childId}/attachments/${attachmentId}/content`,
    { responseType: 'blob' },
  )
  return data
}

/** URL de objeto para prévia de imagem; quem chama revoga com URL.revokeObjectURL. */
export async function fetchAttachmentObjectUrl(
  childId: string,
  attachmentId: string,
): Promise<string> {
  return URL.createObjectURL(await fetchBlob(childId, attachmentId))
}

/** Baixa o documento e dispara o download no navegador, com o nome original. */
export async function downloadAttachment(childId: string, file: Attachment): Promise<void> {
  const url = URL.createObjectURL(await fetchBlob(childId, file.id))
  const link = document.createElement('a')
  link.href = url
  link.download = file.fileName
  link.click()
  URL.revokeObjectURL(url)
}
