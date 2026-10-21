// Classificação dos anexos para o visualizador e regras de upload que espelham o backend
// (AttachmentService): tipo real conferido lá; aqui só evitamos enviar o que vai ser recusado.

export type AttachmentKind = 'pdf' | 'image' | 'video' | 'audio' | 'other'

export function attachmentKind(contentType: string): AttachmentKind {
  if (contentType === 'application/pdf') return 'pdf'
  if (contentType.startsWith('image/')) return 'image'
  if (contentType.startsWith('video/')) return 'video'
  if (contentType.startsWith('audio/')) return 'audio'
  return 'other'
}

const KIND_LABELS: Record<AttachmentKind, string> = {
  pdf: 'PDF',
  image: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  other: 'Arquivo',
}

export function kindLabel(kind: AttachmentKind): string {
  return KIND_LABELS[kind]
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  // Compara já arredondado: 1 byte abaixo de 1 MB vira "1 MB", não "1024 KB".
  const kb = Math.round(bytes / 1024)
  if (kb < 1024) return `${kb} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

const MB = 1024 * 1024

/** Tipos que o backend aceita (o `accept` do seletor de arquivo). */
export const UPLOAD_ACCEPT =
  'application/pdf,image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm'

/** Teto por tipo: vídeo tem limite próprio, maior que o de documento/imagem. */
export function uploadLimitBytes(contentType: string): number {
  return attachmentKind(contentType) === 'video' ? 100 * MB : 10 * MB
}
