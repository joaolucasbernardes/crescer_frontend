import { describe, expect, it } from 'vitest'
import {
  UPLOAD_ACCEPT,
  attachmentKind,
  formatFileSize,
  kindLabel,
  uploadLimitBytes,
} from './attachments'

const KB = 1024
const MB = 1024 * 1024

// Classificação do anexo, que decide qual visualizador abre. Partição de equivalência por
// família de content-type, incluindo os que o backend aceita e os que caem em "sem prévia".
describe('attachmentKind', () => {
  it.each([
    ['application/pdf', 'pdf'],
    ['image/png', 'image'],
    ['image/jpeg', 'image'],
    ['image/webp', 'image'],
    ['video/mp4', 'video'],
    ['video/quicktime', 'video'],
    ['video/webm', 'video'],
    ['audio/mpeg', 'audio'],
    ['application/zip', 'other'],
    ['text/plain', 'other'],
    ['', 'other'],
  ])('%s → %s', (contentType, expected) => {
    expect(attachmentKind(contentType)).toBe(expected)
  })

  // Casos de erro comum (error guessing): "pdf" só é PDF se o tipo for exatamente esse, e um
  // prefixo parecido não pode ser confundido com imagem/vídeo.
  it.each([
    ['application/pdfx', 'other'],
    ['imagem/png', 'other'],
    ['xvideo/mp4', 'other'],
  ])('não confunde tipos parecidos: %s → %s', (contentType, expected) => {
    expect(attachmentKind(contentType)).toBe(expected)
  })
})

// Rótulo exibido no cabeçalho do visualizador, um por classe.
describe('kindLabel', () => {
  it.each([
    ['pdf', 'PDF'],
    ['image', 'Imagem'],
    ['video', 'Vídeo'],
    ['audio', 'Áudio'],
    ['other', 'Arquivo'],
  ] as const)('%s → %s', (kind, label) => {
    expect(kindLabel(kind)).toBe(label)
  })
})

// Análise de valor-limite nas trocas de unidade (B → KB → MB) e formato pt-BR (vírgula decimal).
describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [1, '1 B'],
    [KB - 1, '1023 B'],
    [KB, '1 KB'],
    [183_000, '179 KB'],
    [MB - 1, '1 MB'],
    [MB, '1 MB'],
    [15.5 * MB, '15,5 MB'],
    [100 * MB, '100 MB'],
  ])('%i bytes → %s', (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected)
  })
})

// O teto do upload espelha o backend: vídeo tem limite próprio. Se divergirem, o médico espera o
// envio de um arquivo que o servidor vai recusar.
describe('uploadLimitBytes', () => {
  it.each([
    ['video/mp4', 100 * MB],
    ['video/quicktime', 100 * MB],
    ['video/webm', 100 * MB],
    ['application/pdf', 10 * MB],
    ['image/png', 10 * MB],
    ['image/jpeg', 10 * MB],
    ['image/webp', 10 * MB],
    ['', 10 * MB],
  ])('%s → %i bytes', (contentType, limit) => {
    expect(uploadLimitBytes(contentType)).toBe(limit)
  })
})

// O seletor de arquivos oferece exatamente os tipos que o backend aceita — nem mais (o usuário
// escolheria algo que será recusado) nem menos.
describe('UPLOAD_ACCEPT', () => {
  it('lista os 7 tipos aceitos pelo backend', () => {
    expect(UPLOAD_ACCEPT.split(',').sort()).toEqual(
      [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
        'video/mp4',
        'video/quicktime',
        'video/webm',
      ].sort(),
    )
  })
})
