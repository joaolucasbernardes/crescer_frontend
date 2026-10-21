// Classificação dos anexos para o visualizador (mesma regra do painel do médico).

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
