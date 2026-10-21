import type { Attachment } from '@crescer/api'
import { api } from './api'

// Documentos que o consultório compartilha com a família (receitas, laudos, exames, vídeos).
// Somente leitura — o responsável visualiza e baixa, nunca envia (RN-16).

/** Fração concluída (0–1), ou null quando o tamanho total não é conhecido. */
export type ProgressListener = (ratio: number | null) => void

export async function fetchAttachments(childId: string): Promise<Attachment[]> {
  const { data } = await api.get<Attachment[]>(`/guardian/children/${childId}/attachments`)
  return data
}

/** Binário do anexo com o token de auth (um <img>/<video src> não manda o header). */
export async function fetchAttachmentBlob(
  childId: string,
  file: Attachment,
  onProgress?: ProgressListener,
): Promise<Blob> {
  const { data } = await api.get<Blob>(
    `/guardian/children/${childId}/attachments/${file.id}/content`,
    {
      responseType: 'blob',
      onDownloadProgress: (event) =>
        onProgress?.(event.total ? Math.min(event.loaded / event.total, 1) : null),
    },
  )
  return data
}

/** Baixa o documento e dispara o download no navegador, com o nome original. */
export async function downloadAttachment(childId: string, file: Attachment): Promise<void> {
  const url = URL.createObjectURL(await fetchAttachmentBlob(childId, file))
  const link = document.createElement('a')
  link.href = url
  link.download = file.fileName
  link.click()
  URL.revokeObjectURL(url)
}
