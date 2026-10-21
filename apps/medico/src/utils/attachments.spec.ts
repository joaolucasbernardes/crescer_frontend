import { describe, expect, it } from 'vitest'
import { attachmentKind, formatFileSize, uploadLimitBytes } from './attachments'

describe('attachmentKind', () => {
  it('classifica pelo content-type para escolher o visualizador', () => {
    expect(attachmentKind('application/pdf')).toBe('pdf')
    expect(attachmentKind('image/png')).toBe('image')
    expect(attachmentKind('image/webp')).toBe('image')
    expect(attachmentKind('video/quicktime')).toBe('video')
    expect(attachmentKind('audio/mpeg')).toBe('audio')
    expect(attachmentKind('application/zip')).toBe('other')
  })
})

describe('formatFileSize', () => {
  it('usa a unidade adequada, em pt-BR', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(183_000)).toBe('179 KB')
    expect(formatFileSize(15.5 * 1024 * 1024)).toBe('15,5 MB')
  })
})

describe('uploadLimitBytes', () => {
  it('espelha o teto do backend: 100 MB para vídeo, 10 MB para o resto', () => {
    expect(uploadLimitBytes('video/mp4')).toBe(100 * 1024 * 1024)
    expect(uploadLimitBytes('application/pdf')).toBe(10 * 1024 * 1024)
    expect(uploadLimitBytes('image/jpeg')).toBe(10 * 1024 * 1024)
  })
})
