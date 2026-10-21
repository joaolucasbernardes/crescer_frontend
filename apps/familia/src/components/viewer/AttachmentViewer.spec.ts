import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Attachment } from '@crescer/api'
import AttachmentViewer from './AttachmentViewer.vue'

function attachment(id: string, contentType: string, fileName: string): Attachment {
  return {
    id,
    fileName,
    contentType,
    sizeBytes: 2048,
    uploadedById: 'u1',
    createdAt: '2026-07-09T12:59:00Z',
  }
}

const photo = attachment('a1', 'image/png', 'raio-x.png')
const report = attachment('a2', 'application/zip', 'exames.zip')
const clip = attachment('a3', 'video/mp4', 'crise.mp4')

function mountViewer(props: Partial<InstanceType<typeof AttachmentViewer>['$props']> = {}) {
  return mount(AttachmentViewer, {
    props: {
      items: [photo, report, clip],
      index: 0,
      load: vi.fn().mockResolvedValue(new Blob(['x'], { type: 'image/png' })),
      download: vi.fn().mockResolvedValue(undefined),
      ...props,
    },
    global: { stubs: { teleport: true } },
  })
}

enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  URL.createObjectURL = vi.fn(() => 'blob:viewer')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.style.overflow = ''
})

describe('AttachmentViewer', () => {
  it('carrega o arquivo com progresso e abre a imagem', async () => {
    let finish: (blob: Blob) => void = () => {}
    const load = vi.fn((_file: Attachment, onProgress: (ratio: number | null) => void) => {
      onProgress(0.42)
      return new Promise<Blob>((resolve) => (finish = resolve))
    })
    const wrapper = mountViewer({ load })
    await flushPromises()

    expect(load).toHaveBeenCalledWith(photo, expect.any(Function))
    expect(wrapper.text()).toContain('Carregando a imagem…')
    expect(wrapper.text()).toContain('42%')

    finish(new Blob(['x'], { type: 'image/png' }))
    await flushPromises()

    expect(wrapper.find('img').attributes('src')).toBe('blob:viewer')
    expect(wrapper.text()).toContain('raio-x.png')
    expect(wrapper.text()).toContain('1 de 3')
  })

  it('mostra o erro com "Tentar de novo", que busca o arquivo outra vez', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('rede'))
      .mockResolvedValueOnce(new Blob(['x'], { type: 'image/png' }))
    const wrapper = mountViewer({ load })
    await flushPromises()

    expect(wrapper.text()).toContain('Não foi possível carregar o arquivo')
    const retry = wrapper.findAll('button').find((b) => b.text().includes('Tentar de novo'))
    await retry!.trigger('click')
    await flushPromises()

    expect(load).toHaveBeenCalledTimes(2)
    expect(wrapper.find('img').exists()).toBe(true)
  })

  it('não baixa o que não tem pré-visualização e oferece o download', async () => {
    const load = vi.fn()
    const download = vi.fn().mockResolvedValue(undefined)
    const wrapper = mountViewer({ index: 1, load, download })
    await flushPromises()

    expect(load).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Não há pré-visualização para este tipo de arquivo')
    const button = wrapper.findAll('button').find((b) => b.text().includes('Baixar arquivo'))
    await button!.trigger('click')

    expect(download).toHaveBeenCalledWith(report)
  })

  it('navega pelas setas (com volta ao início) e fecha no Esc', async () => {
    const wrapper = mountViewer({ index: 2 })
    await flushPromises()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(wrapper.emitted('update:index')).toEqual([[0], [1]])
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('trava a rolagem da página enquanto aberto e a devolve ao fechar', async () => {
    const wrapper = mountViewer()
    await flushPromises()
    expect(document.body.style.overflow).toBe('hidden')

    wrapper.unmount()

    expect(document.body.style.overflow).toBe('')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:viewer')
  })
})
