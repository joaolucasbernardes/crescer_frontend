import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Attachment } from '@/types/api'
import AttachmentViewer from './AttachmentViewer.vue'

// ---------------------------------------------------------------------------------------------
// Dublês dos visualizadores filhos. Expõem os mesmos controles do componente real como espiões
// (para checar a delegação do teclado) e renderizam só o necessário para identificar o que abriu.
// O PDF real (pdf.js) tem teste próprio; aqui interessa a casca do visualizador.
// ---------------------------------------------------------------------------------------------
const controls = vi.hoisted(() => ({
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  reset: vi.fn(),
  rotate: vi.fn(),
  nextPage: vi.fn(),
  prevPage: vi.fn(),
}))
const pdfHarness = vi.hoisted(() => ({ emitError: null as null | ((message: string) => void) }))

vi.mock('./ImageViewer.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      props: { src: String, alt: String },
      setup(props, { expose }) {
        expose(controls)
        return () => h('img', { src: props.src, alt: props.alt, 'data-test': 'image-viewer' })
      },
    }),
  }
})

vi.mock('./PdfViewer.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    // __esModule: o defineAsyncComponent só desembrulha o `default` de um módulo ES.
    __esModule: true,
    default: defineComponent({
      props: { data: Blob },
      emits: ['error'],
      setup(props, { expose, emit }) {
        expose(controls)
        pdfHarness.emitError = (message) => emit('error', message)
        return () => h('div', { 'data-test': 'pdf-viewer', 'data-size': props.data?.size })
      },
    }),
  }
})

// ---------------------------------------------------------------------------------------------
// Massa de teste: um arquivo de cada classe, com tamanho e data fixos para o cabeçalho.
// ---------------------------------------------------------------------------------------------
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

const pdf = attachment('a1', 'application/pdf', 'laudo.pdf')
const photo = attachment('a2', 'image/png', 'raio-x.png')
const clip = attachment('a3', 'video/mp4', 'crise.mp4')
const sound = attachment('a4', 'audio/mpeg', 'tosse.mp3')
const archive = attachment('a5', 'application/zip', 'exames.zip')

type Props = InstanceType<typeof AttachmentViewer>['$props']

function blobOf(type: string, size = 3) {
  return new Blob(['x'.repeat(size)], { type })
}

function mountViewer(props: Partial<Props> = {}, attach = false) {
  return mount(AttachmentViewer, {
    props: {
      items: [pdf, photo, clip],
      index: 0,
      load: vi.fn((file: Attachment) => Promise.resolve(blobOf(file.contentType))),
      download: vi.fn().mockResolvedValue(undefined),
      ...props,
    },
    // O Teleport renderiza no próprio wrapper; nos testes de foco o componente precisa estar
    // no documento de verdade.
    global: { stubs: { teleport: true } },
    attachTo: attach ? document.body : undefined,
  })
}

function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, cancelable: true, ...init })
  window.dispatchEvent(event)
  return event
}

function button(wrapper: ReturnType<typeof mountViewer>, text: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(text))
}

// Cada URL de objeto é única, para os testes de cache conseguirem rastrear qual foi revogada.
let urlCounter = 0

enableAutoUnmount(afterEach)

beforeEach(() => {
  urlCounter = 0
  URL.createObjectURL = vi.fn(() => `blob:url-${++urlCounter}`)
  URL.revokeObjectURL = vi.fn()
  Object.values(controls).forEach((spy) => spy.mockClear())
})

afterEach(() => {
  document.body.style.overflow = ''
  document.body.innerHTML = ''
})

// =============================================================================================
// Tabela de decisão: para cada classe de arquivo já carregado, o palco certo aparece.
// =============================================================================================
describe('renderização por tipo', () => {
  it('PDF → visualizador de PDF recebe o binário (não uma URL)', async () => {
    const wrapper = mountViewer({ items: [pdf], index: 0 })
    await flushPromises()
    await flushPromises() // o visualizador de PDF é carregado sob demanda (async component)

    const stage = wrapper.find('[data-test="pdf-viewer"]')
    expect(stage.exists()).toBe(true)
    expect(stage.attributes('data-size')).toBe('3')
  })

  it('imagem → visualizador de imagem com a URL de objeto e o nome como alt', async () => {
    const wrapper = mountViewer({ items: [photo], index: 0 })
    await flushPromises()

    const img = wrapper.find('[data-test="image-viewer"]')
    expect(img.attributes('src')).toBe('blob:url-1')
    expect(img.attributes('alt')).toBe('raio-x.png')
  })

  it('vídeo → player nativo com controles e reprodução inline (iPhone)', async () => {
    const wrapper = mountViewer({ items: [clip], index: 0 })
    await flushPromises()

    const video = wrapper.find('video')
    expect(video.attributes('src')).toBe('blob:url-1')
    expect(video.attributes()).toHaveProperty('controls')
    expect(video.attributes()).toHaveProperty('playsinline')
  })

  it('áudio → player de áudio', async () => {
    const wrapper = mountViewer({ items: [sound], index: 0 })
    await flushPromises()

    expect(wrapper.find('audio').attributes('src')).toBe('blob:url-1')
  })

  it('tipo sem prévia → não baixa o binário e oferece "Baixar arquivo"', async () => {
    const load = vi.fn()
    const wrapper = mountViewer({ items: [archive], index: 0, load })
    await flushPromises()

    expect(load).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Não há pré-visualização para este tipo de arquivo')
    expect(button(wrapper, 'Baixar arquivo')).toBeDefined()
  })

  it('cabeçalho mostra nome, tipo, tamanho e data', async () => {
    const wrapper = mountViewer({ items: [pdf], index: 0 })
    await flushPromises()

    expect(wrapper.text()).toContain('laudo.pdf')
    // Só a data: a hora depende do fuso de quem roda o teste (local x CI em UTC).
    expect(wrapper.text()).toContain('PDF · 2 KB · 9 de jul. de 2026')
  })
})

// =============================================================================================
// Transição de estados: carregando → pronto | erro → (tentar de novo) → pronto.
// =============================================================================================
describe('ciclo de estados', () => {
  it('carregando: mostra o tipo e o progresso quando o tamanho é conhecido', async () => {
    const load = vi.fn((_file: Attachment, onProgress: (ratio: number | null) => void) => {
      onProgress(0.42)
      return new Promise<Blob>(() => {}) // nunca resolve: congela no estado "carregando"
    })
    const wrapper = mountViewer({ items: [photo], index: 0, load })
    await flushPromises()

    expect(wrapper.find('[role="status"]').text()).toContain('Carregando a imagem…')
    expect(wrapper.text()).toContain('42%')
  })

  it('carregando sem tamanho total: não mostra barra de progresso inventada', async () => {
    const load = vi.fn((_file: Attachment, onProgress: (ratio: number | null) => void) => {
      onProgress(null)
      return new Promise<Blob>(() => {})
    })
    const wrapper = mountViewer({ items: [photo], index: 0, load })
    await flushPromises()

    expect(wrapper.text()).not.toMatch(/\d+%/)
  })

  it('falha no download → erro com "Tentar de novo", que busca de novo e abre', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('rede'))
      .mockResolvedValueOnce(blobOf('image/png'))
    const wrapper = mountViewer({ items: [photo], index: 0, load })
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('Não foi possível carregar o arquivo')
    await button(wrapper, 'Tentar de novo')!.trigger('click')
    await flushPromises()

    expect(load).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-test="image-viewer"]').exists()).toBe(true)
  })

  it('o visualizador de PDF reportando erro (ex.: senha) mostra a mensagem dele', async () => {
    const wrapper = mountViewer({ items: [pdf], index: 0 })
    await flushPromises()
    await flushPromises()

    pdfHarness.emitError!('Este PDF é protegido por senha. Baixe o arquivo para abri-lo.')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toContain('protegido por senha')
  })

  it('"Tentar de novo" após erro do PDF reabre do cache, sem baixar outra vez', async () => {
    const load = vi.fn(() => Promise.resolve(blobOf('application/pdf')))
    const wrapper = mountViewer({ items: [pdf], index: 0, load })
    await flushPromises()
    await flushPromises()
    pdfHarness.emitError!('Não foi possível abrir este PDF.')
    await flushPromises()

    await button(wrapper, 'Tentar de novo')!.trigger('click')
    await flushPromises()

    expect(load).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="pdf-viewer"]').exists()).toBe(true)
  })

  it('vídeo que o navegador não reproduz → orienta a baixar', async () => {
    const wrapper = mountViewer({ items: [clip], index: 0 })
    await flushPromises()

    await wrapper.find('video').trigger('error')

    expect(wrapper.find('video').exists()).toBe(false)
    expect(wrapper.text()).toContain('Este navegador não consegue reproduzir o arquivo')
  })
})

// =============================================================================================
// Condição de corrida: trocar de arquivo enquanto o anterior ainda carrega. A resposta atrasada
// do primeiro não pode sobrescrever o segundo.
// =============================================================================================
describe('concorrência', () => {
  it('resposta atrasada de um arquivo anterior é descartada', async () => {
    const pending = new Map<string, (blob: Blob) => void>()
    const load = vi.fn(
      (file: Attachment) => new Promise<Blob>((resolve) => pending.set(file.id, resolve)),
    )
    const wrapper = mountViewer({ items: [photo, clip], index: 0, load })
    await flushPromises()

    await wrapper.setProps({ index: 1 }) // usuário avançou antes da foto terminar
    pending.get(clip.id)!(blobOf('video/mp4'))
    await flushPromises()
    pending.get(photo.id)!(blobOf('image/png')) // a foto chega depois
    await flushPromises()

    expect(wrapper.find('video').exists()).toBe(true)
    expect(wrapper.find('[data-test="image-viewer"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('crise.mp4')
  })
})

// =============================================================================================
// Cache LRU (até 3 arquivos): voltar a um arquivo recente não baixa de novo; o mais antigo sai
// e tem a URL revogada (vídeos de até 100 MB não podem se acumular na memória).
// =============================================================================================
describe('cache', () => {
  const four = [
    attachment('c1', 'image/png', '1.png'),
    attachment('c2', 'image/png', '2.png'),
    attachment('c3', 'image/png', '3.png'),
    attachment('c4', 'image/png', '4.png'),
  ]

  it('voltar a um arquivo recente usa o cache', async () => {
    const load = vi.fn(() => Promise.resolve(blobOf('image/png')))
    const wrapper = mountViewer({ items: four, index: 0, load })
    await flushPromises()
    await wrapper.setProps({ index: 1 })
    await flushPromises()
    await wrapper.setProps({ index: 0 })
    await flushPromises()

    expect(load).toHaveBeenCalledTimes(2)
  })

  it('o 4º arquivo aberto despeja o menos recente e revoga a URL dele', async () => {
    const wrapper = mountViewer({ items: four, index: 0 })
    for (const index of [0, 1, 2, 3]) {
      await wrapper.setProps({ index })
      await flushPromises()
    }

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url-1')
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith('blob:url-4')
  })
})

// =============================================================================================
// Navegação entre anexos: setas na tela, com volta ao início/fim; um arquivo só não tem setas.
// =============================================================================================
describe('navegação', () => {
  it('mostra a posição "N de total"', async () => {
    const wrapper = mountViewer({ index: 1 })
    await flushPromises()

    expect(wrapper.text()).toContain('2 de 3')
  })

  it('seta "próximo" no último volta ao primeiro; "anterior" no primeiro vai ao último', async () => {
    const last = mountViewer({ index: 2 })
    await last.find('[aria-label="Próximo arquivo (→)"]').trigger('click')
    expect(last.emitted('update:index')).toEqual([[0]])

    const first = mountViewer({ index: 0 })
    await first.find('[aria-label="Arquivo anterior (←)"]').trigger('click')
    expect(first.emitted('update:index')).toEqual([[2]])
  })

  it('com um arquivo só não há setas e o teclado não navega', async () => {
    const wrapper = mountViewer({ items: [photo], index: 0 })
    await flushPromises()

    expect(wrapper.find('[aria-label="Próximo arquivo (→)"]').exists()).toBe(false)
    press('ArrowRight')
    expect(wrapper.emitted('update:index')).toBeUndefined()
  })
})

// =============================================================================================
// Teclado: cada atalho chega ao controle certo do visualizador filho; Esc fecha; as setas não
// são roubadas quando o foco está num player nativo (que as usa para avançar o vídeo).
// =============================================================================================
describe('teclado', () => {
  it.each([
    ['+', 'zoomIn'],
    ['=', 'zoomIn'],
    ['-', 'zoomOut'],
    ['0', 'reset'],
    ['r', 'rotate'],
    ['R', 'rotate'],
    ['PageDown', 'nextPage'],
    ['PageUp', 'prevPage'],
  ] as const)('"%s" aciona %s e consome o evento', async (key, control) => {
    mountViewer({ items: [photo], index: 0 })
    await flushPromises()

    const event = press(key)

    expect(controls[control]).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
  })

  it('setas navegam entre os arquivos (com volta)', async () => {
    const wrapper = mountViewer({ index: 2 })
    await flushPromises()

    press('ArrowRight')
    press('ArrowLeft')

    expect(wrapper.emitted('update:index')).toEqual([[0], [1]])
  })

  it('Esc fecha', async () => {
    const wrapper = mountViewer()
    press('Escape')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('tecla sem atalho não é consumida (não quebra o resto da página)', async () => {
    mountViewer({ items: [photo], index: 0 })
    await flushPromises()

    const event = press('a')

    expect(event.defaultPrevented).toBe(false)
    Object.values(controls).forEach((spy) => expect(spy).not.toHaveBeenCalled())
  })

  it('setas com o foco no player de vídeo ficam para o player', async () => {
    const wrapper = mountViewer({ index: 2 }, true)
    await flushPromises()

    wrapper
      .find('video')
      .element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

    expect(wrapper.emitted('update:index')).toBeUndefined()
  })
})

// =============================================================================================
// Acessibilidade e foco (WCAG): diálogo modal nomeado, foco inicial no "Fechar", Tab preso
// dentro do diálogo e foco devolvido a quem abriu.
// =============================================================================================
describe('acessibilidade e foco', () => {
  it('é um diálogo modal nomeado pelo arquivo aberto', async () => {
    const wrapper = mountViewer({ items: [photo], index: 0 })
    await flushPromises()

    const dialog = wrapper.find('[role="dialog"]')
    expect(dialog.attributes('aria-modal')).toBe('true')
    const title = wrapper.find(`#${dialog.attributes('aria-labelledby')}`)
    expect(title.text()).toBe('raio-x.png')
  })

  it('foco inicial vai para o botão "Fechar"', async () => {
    const wrapper = mountViewer({ items: [photo], index: 0 }, true)
    await flushPromises()

    expect(document.activeElement).toBe(
      wrapper.find('[aria-label="Fechar visualizador (Esc)"]').element,
    )
  })

  it('Tab no último elemento volta ao primeiro; Shift+Tab no primeiro vai ao último', async () => {
    const wrapper = mountViewer({ index: 1 }, true)
    await flushPromises()
    const focusables = wrapper
      .find('[role="dialog"]')
      .findAll('button:not([disabled])')
      .map((b) => b.element as HTMLElement)
    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!

    last.focus()
    press('Tab')
    expect(document.activeElement).toBe(first)

    first.focus()
    press('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('ao fechar, devolve o foco a quem abriu o visualizador', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const wrapper = mountViewer({ items: [photo], index: 0 }, true)
    await flushPromises()

    wrapper.unmount()

    expect(document.activeElement).toBe(opener)
  })

  it('todo botão sem texto tem nome acessível', async () => {
    const wrapper = mountViewer({ index: 1 })
    await flushPromises()

    for (const b of wrapper.findAll('button')) {
      const name = b.attributes('aria-label') ?? b.text()
      expect(name.trim(), b.html()).not.toBe('')
    }
  })
})

// =============================================================================================
// Efeitos colaterais: rolagem da página travada enquanto aberto e devolvida ao valor anterior;
// URLs de objeto revogadas e o atalho de teclado desligado ao fechar (sem vazamento).
// =============================================================================================
describe('efeitos colaterais', () => {
  it('trava a rolagem e devolve o valor que existia antes', async () => {
    document.body.style.overflow = 'scroll'
    const wrapper = mountViewer({ items: [photo], index: 0 })
    await flushPromises()
    expect(document.body.style.overflow).toBe('hidden')

    wrapper.unmount()

    expect(document.body.style.overflow).toBe('scroll')
  })

  it('ao fechar, revoga as URLs de objeto e para de ouvir o teclado', async () => {
    const wrapper = mountViewer({ items: [photo], index: 0 })
    await flushPromises()

    wrapper.unmount()
    press('Escape')

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url-1')
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

// =============================================================================================
// Download pelo cabeçalho: delega a quem abriu; enquanto baixa, o botão fica desabilitado; falha
// vira aviso visível em vez de silêncio.
// =============================================================================================
describe('download', () => {
  it('"Baixar" chama o download do arquivo aberto', async () => {
    const download = vi.fn().mockResolvedValue(undefined)
    const wrapper = mountViewer({ items: [photo], index: 0, download })
    await flushPromises()

    await button(wrapper, 'Baixar')!.trigger('click')

    expect(download).toHaveBeenCalledWith(photo)
  })

  it('o botão fica desabilitado enquanto o download não termina', async () => {
    let finish: () => void = () => {}
    const download = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const wrapper = mountViewer({ items: [photo], index: 0, download })
    await flushPromises()

    await button(wrapper, 'Baixar')!.trigger('click')
    expect(button(wrapper, 'Baixar')!.attributes()).toHaveProperty('disabled')

    finish()
    await flushPromises()
    expect(button(wrapper, 'Baixar')!.attributes()).not.toHaveProperty('disabled')
  })

  it('falha no download mostra aviso', async () => {
    const download = vi.fn().mockRejectedValue(new Error('rede'))
    const wrapper = mountViewer({ items: [photo], index: 0, download })
    await flushPromises()

    await button(wrapper, 'Baixar')!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Não foi possível baixar.')
  })
})
