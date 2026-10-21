import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Attachment } from '@/types/api'

// ---------------------------------------------------------------------------------------------
// Dublês: a camada de serviço (API) e o visualizador. O visualizador tem testes próprios; aqui
// importa só que o painel o abre com a lista e a posição certas.
// ---------------------------------------------------------------------------------------------
const api = vi.hoisted(() => ({
  listAttachments: vi.fn(),
  uploadAttachment: vi.fn(),
  deleteAttachment: vi.fn(),
  downloadAttachment: vi.fn(),
  fetchAttachmentBlob: vi.fn(),
}))
vi.mock('@/services/attachments', () => api)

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

import AttachmentPanel from './AttachmentPanel.vue'

const MB = 1024 * 1024
const PATIENT = 'p-1'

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

const files = [
  attachment('a1', 'application/pdf', 'laudo.pdf'),
  attachment('a2', 'image/png', 'raio-x.png'),
  attachment('a3', 'video/mp4', 'crise.mp4'),
]

/** Arquivo com tamanho declarado sem alocar a memória (o File do jsdom aceita redefinir). */
function fileOfSize(name: string, type: string, size: number): File {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

async function mountPanel() {
  const wrapper = mount(AttachmentPanel, { props: { patientId: PATIENT } })
  await flushPromises()
  return wrapper
}

/** Simula a escolha de um arquivo no seletor oculto. */
async function choose(wrapper: Awaited<ReturnType<typeof mountPanel>>, file: File) {
  const input = wrapper.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

function button(wrapper: Awaited<ReturnType<typeof mountPanel>>, text: string) {
  return wrapper.findAll('button').filter((b) => b.text().trim() === text)
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset())
  api.listAttachments.mockResolvedValue(files)
})
enableAutoUnmount(afterEach)

// =============================================================================================
// Estados da lista: carregando → lista | vazio | erro (com texto que orienta).
// =============================================================================================
describe('estados da lista', () => {
  it('lista os anexos do paciente com tamanho', async () => {
    const wrapper = await mountPanel()
    expect(api.listAttachments).toHaveBeenCalledWith(PATIENT)
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(wrapper.text()).toContain('laudo.pdf')
    expect(wrapper.text()).toContain('2 KB')
  })

  it('mostra "Carregando…" enquanto a API não responde', async () => {
    api.listAttachments.mockReturnValue(new Promise(() => {}))
    const wrapper = mount(AttachmentPanel, { props: { patientId: PATIENT } })
    await flushPromises()
    expect(wrapper.text()).toContain('Carregando…')
  })

  it('sem anexos → estado vazio', async () => {
    api.listAttachments.mockResolvedValue([])
    const wrapper = await mountPanel()
    expect(wrapper.text()).toContain('Nenhum anexo enviado.')
  })

  it('falha ao listar → mensagem de erro', async () => {
    api.listAttachments.mockRejectedValue(new Error('rede'))
    const wrapper = await mountPanel()
    expect(wrapper.text()).toContain('Não foi possível carregar os anexos.')
  })
})

// =============================================================================================
// Abrir o visualizador: "Ver" e o nome do arquivo abrem na posição daquele item; "Ver" existe
// em todos os itens, ao lado de "Baixar".
// =============================================================================================
describe('visualizar', () => {
  it('cada item tem "Ver" ao lado de "Baixar"', async () => {
    const wrapper = await mountPanel()
    for (const item of wrapper.findAll('li')) {
      const labels = item.findAll('button').map((b) => b.text().trim())
      expect(labels.indexOf('Ver')).toBeGreaterThanOrEqual(0)
      expect(labels.indexOf('Ver') + 1).toBe(labels.indexOf('Baixar'))
    }
  })

  it.each([0, 1, 2])('"Ver" do item %i abre o visualizador nessa posição', async (index) => {
    const wrapper = await mountPanel()
    await button(wrapper, 'Ver')[index]!.trigger('click')
    expect(wrapper.find('[data-test="viewer"]').attributes('data-index')).toBe(String(index))
  })

  it('clicar no nome do arquivo também abre', async () => {
    const wrapper = await mountPanel()
    await wrapper.find('[aria-label="Ver raio-x.png"]').trigger('click')
    expect(wrapper.find('[data-test="viewer"]').attributes('data-index')).toBe('1')
  })

  it('fechar o visualizador o remove da tela', async () => {
    const wrapper = await mountPanel()
    await button(wrapper, 'Ver')[0]!.trigger('click')
    wrapper.findComponent({ name: 'AttachmentViewer' }).vm.$emit('close')
    await flushPromises()
    expect(wrapper.find('[data-test="viewer"]').exists()).toBe(false)
  })

  it('o visualizador busca o binário pelo serviço, com o paciente certo', async () => {
    const wrapper = await mountPanel()
    await button(wrapper, 'Ver')[0]!.trigger('click')
    const viewer = wrapper.findComponent({ name: 'AttachmentViewer' })
    const onProgress = vi.fn()

    await viewer.props('load')(files[0], onProgress)

    expect(api.fetchAttachmentBlob).toHaveBeenCalledWith(PATIENT, files[0], onProgress)
  })
})

// =============================================================================================
// Upload — valor-limite do teto por tipo, checado ANTES de enviar (o médico não espera um vídeo
// grande subir para ser recusado): no teto envia; um byte acima mostra o motivo e não chama a API.
// =============================================================================================
describe('upload', () => {
  it.each([
    ['vídeo no teto (100 MB)', 'v.mp4', 'video/mp4', 100 * MB],
    ['documento no teto (10 MB)', 'a.pdf', 'application/pdf', 10 * MB],
  ])('%s → envia', async (_case, name, type, size) => {
    api.uploadAttachment.mockResolvedValue(files[0])
    const wrapper = await mountPanel()

    await choose(wrapper, fileOfSize(name, type, size))

    expect(api.uploadAttachment).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['vídeo 1 byte acima (100 MB + 1)', 'v.mp4', 'video/mp4', 100 * MB + 1, '100 MB'],
    ['documento 1 byte acima (10 MB + 1)', 'a.pdf', 'application/pdf', 10 * MB + 1, '10 MB'],
  ])('%s → recusa sem enviar e explica o limite', async (_case, name, type, size, limit) => {
    const wrapper = await mountPanel()

    await choose(wrapper, fileOfSize(name, type, size))

    expect(api.uploadAttachment).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(`o máximo para este tipo é ${limit}`)
  })

  it('o seletor só oferece os tipos aceitos pelo backend', async () => {
    const wrapper = await mountPanel()
    expect(wrapper.find('input[type="file"]').attributes('accept')).toBe(
      'application/pdf,image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm',
    )
  })

  it('mostra o progresso do envio e recarrega a lista no fim', async () => {
    let finish: () => void = () => {}
    api.uploadAttachment.mockImplementation(
      (_patient: string, _file: File, onProgress: (ratio: number | null) => void) => {
        onProgress(0.37)
        return new Promise((resolve) => (finish = () => resolve(files[0])))
      },
    )
    const wrapper = await mountPanel()

    await choose(wrapper, fileOfSize('a.pdf', 'application/pdf', 1024))
    expect(wrapper.text()).toContain('Enviando 37%')

    finish()
    await flushPromises()
    expect(api.listAttachments).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Enviar arquivo')
  })

  it('recusa do servidor → mostra a mensagem dele', async () => {
    api.uploadAttachment.mockRejectedValue({
      response: { data: { message: 'O conteúdo do arquivo não corresponde ao tipo informado.' } },
    })
    const wrapper = await mountPanel()

    await choose(wrapper, fileOfSize('a.pdf', 'application/pdf', 1024))

    expect(wrapper.text()).toContain('O conteúdo do arquivo não corresponde ao tipo informado.')
  })

  it('falha sem mensagem do servidor → texto genérico', async () => {
    api.uploadAttachment.mockRejectedValue(new Error('rede'))
    const wrapper = await mountPanel()

    await choose(wrapper, fileOfSize('a.pdf', 'application/pdf', 1024))

    expect(wrapper.text()).toContain('Não foi possível enviar o arquivo.')
  })
})

// =============================================================================================
// Download e exclusão a partir da lista.
// =============================================================================================
describe('download e exclusão', () => {
  it('"Baixar" baixa aquele arquivo', async () => {
    api.downloadAttachment.mockResolvedValue(undefined)
    const wrapper = await mountPanel()
    await button(wrapper, 'Baixar')[1]!.trigger('click')
    expect(api.downloadAttachment).toHaveBeenCalledWith(PATIENT, files[1])
  })

  it('falha no download → mensagem de erro', async () => {
    api.downloadAttachment.mockRejectedValue(new Error('rede'))
    const wrapper = await mountPanel()
    await button(wrapper, 'Baixar')[0]!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Não foi possível baixar o arquivo.')
  })

  it('excluir chama a API e recarrega a lista', async () => {
    api.deleteAttachment.mockResolvedValue(undefined)
    const wrapper = await mountPanel()
    await wrapper.find('[aria-label="Remover crise.mp4"]').trigger('click')
    await flushPromises()
    expect(api.deleteAttachment).toHaveBeenCalledWith(PATIENT, 'a3')
    expect(api.listAttachments).toHaveBeenCalledTimes(2)
  })
})
