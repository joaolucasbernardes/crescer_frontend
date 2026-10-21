import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Attachment } from '@crescer/api'

// ---------------------------------------------------------------------------------------------
// Dublês: serviços da API, o diário (fora do escopo deste teste) e o visualizador (testado à
// parte). Interessa a seção "Documentos do consultório" da tela inicial da criança.
// ---------------------------------------------------------------------------------------------
const api = vi.hoisted(() => ({
  fetchAttachments: vi.fn(),
  fetchAttachmentBlob: vi.fn(),
  downloadAttachment: vi.fn(),
  fetchEducationalContent: vi.fn(),
}))
vi.mock('@/services/attachments', () => ({
  fetchAttachments: api.fetchAttachments,
  fetchAttachmentBlob: api.fetchAttachmentBlob,
  downloadAttachment: api.downloadAttachment,
}))
vi.mock('@/services/education', () => ({ fetchEducationalContent: api.fetchEducationalContent }))
vi.mock('@/components/HomeDiary.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/viewer/AttachmentViewer.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'AttachmentViewer',
      props: ['items', 'index', 'load', 'download'],
      emits: ['close', 'update:index'],
      setup: (props) => () => h('div', { 'data-test': 'viewer', 'data-index': props.index }),
    }),
  }
})

import ChildHome from './ChildHome.vue'

const CHILD = 'c-1'

function attachment(id: string, contentType: string, fileName: string): Attachment {
  return {
    id,
    fileName,
    contentType,
    sizeBytes: 3 * 1024 * 1024,
    uploadedById: 'u1',
    createdAt: '2026-07-09T12:59:00Z',
  }
}

// Um documento de cada tipo que o consultório pode compartilhar.
const documents = [
  attachment('d1', 'application/pdf', 'receita.pdf'),
  attachment('d2', 'image/jpeg', 'exame.jpg'),
  attachment('d3', 'video/mp4', 'orientacao.mp4'),
]

async function mountHome() {
  const wrapper = mount(ChildHome, { props: { childId: CHILD, firstName: 'Sofia' } })
  await flushPromises()
  return wrapper
}

function section(wrapper: Awaited<ReturnType<typeof mountHome>>) {
  return wrapper.findAll('section').find((s) => s.text().includes('Documentos do consultório'))!
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  api.fetchEducationalContent.mockResolvedValue([])
  api.fetchAttachments.mockResolvedValue(documents)
})
enableAutoUnmount(afterEach)

// =============================================================================================
// Lista de documentos: um item por documento, com tamanho, e "Ver" + "Baixar" em TODOS os tipos
// (antes só imagem tinha "Ver" — PDF e vídeo baixavam direto).
// =============================================================================================
describe('documentos do consultório', () => {
  it('lista os documentos da criança com o tamanho', async () => {
    const wrapper = await mountHome()
    expect(api.fetchAttachments).toHaveBeenCalledWith(CHILD)
    expect(section(wrapper).findAll('li')).toHaveLength(3)
    expect(section(wrapper).text()).toContain('3 MB')
  })

  it('PDF, imagem e vídeo têm "Ver" e "Baixar"', async () => {
    const wrapper = await mountHome()
    for (const item of section(wrapper).findAll('li')) {
      const labels = item.findAll('button').map((b) => b.text().trim())
      expect(labels).toContain('Ver')
      expect(labels.some((l) => l.includes('Baixar'))).toBe(true)
    }
  })

  it.each([0, 1, 2])('"Ver" do documento %i abre o visualizador nele', async (index) => {
    const wrapper = await mountHome()
    const ver = section(wrapper)
      .findAll('button')
      .filter((b) => b.text().trim() === 'Ver')
    await ver[index]!.trigger('click')
    expect(wrapper.find('[data-test="viewer"]').attributes('data-index')).toBe(String(index))
  })

  it('o visualizador busca o binário pelo serviço da família, com a criança certa', async () => {
    const wrapper = await mountHome()
    await section(wrapper).find('[aria-label="Ver receita.pdf"]').trigger('click')
    const onProgress = vi.fn()

    await wrapper.findComponent({ name: 'AttachmentViewer' }).props('load')(
      documents[0],
      onProgress,
    )

    expect(api.fetchAttachmentBlob).toHaveBeenCalledWith(CHILD, documents[0], onProgress)
  })

  it('"Baixar" mostra o carregamento enquanto baixa e depois volta ao normal', async () => {
    let finish: () => void = () => {}
    api.downloadAttachment.mockImplementation(() => new Promise<void>((r) => (finish = r)))
    const wrapper = await mountHome()
    const baixar = () =>
      section(wrapper)
        .findAll('li')[0]!
        .findAll('button')
        .find((b) => b.text().includes('Baixar'))!

    await baixar().trigger('click')
    expect(baixar().attributes()).toHaveProperty('disabled')
    expect(api.downloadAttachment).toHaveBeenCalledWith(CHILD, documents[0])

    finish()
    await flushPromises()
    expect(baixar().attributes()).not.toHaveProperty('disabled')
  })

  it('sem documentos → estado vazio que explica', async () => {
    api.fetchAttachments.mockResolvedValue([])
    const wrapper = await mountHome()
    expect(section(wrapper).text()).toContain('Ainda não há documentos compartilhados')
  })

  it('falha ao carregar → mensagem e "Tentar de novo", que recarrega', async () => {
    api.fetchAttachments.mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce(documents)
    const wrapper = await mountHome()
    expect(section(wrapper).text()).toContain('Não foi possível carregar os documentos')

    await section(wrapper)
      .findAll('button')
      .find((b) => b.text().includes('Tentar de novo'))!
      .trigger('click')
    await flushPromises()

    expect(section(wrapper).findAll('li')).toHaveLength(3)
  })
})
