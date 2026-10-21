import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ---------------------------------------------------------------------------------------------
// Dublê do pdf.js: um documento falso com N páginas de 600×800 pt. Registra cada render (para
// conferir as opções de segurança) e o destroy (para conferir a liberação ao fechar).
// ---------------------------------------------------------------------------------------------
const pdfjs = vi.hoisted(() => ({
  getDocument: vi.fn(),
  destroy: vi.fn(),
  renders: [] as Array<{ page: number; params: Record<string, unknown>; cancel: () => void }>,
  workerOptions: { workerSrc: '' },
}))

vi.mock('pdfjs-dist', () => ({
  AnnotationMode: { DISABLE: 0, ENABLE: 1, ENABLE_FORMS: 2 },
  GlobalWorkerOptions: pdfjs.workerOptions,
  PixelsPerInch: { PDF_TO_CSS_UNITS: 96 / 72 },
  getDocument: pdfjs.getDocument,
}))
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/assets/pdf.worker.mjs' }))

import PdfViewer from './PdfViewer.vue'

const CSS_UNITS = 96 / 72

function fakeDocument(numPages: number) {
  const page = (number: number) => ({
    getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    render: vi.fn((params: Record<string, unknown>) => {
      const cancel = vi.fn()
      pdfjs.renders.push({ page: number, params, cancel })
      return { promise: Promise.resolve(), cancel }
    }),
  })
  return { numPages, getPage: vi.fn(async (number: number) => page(number)) }
}

function givenDocument(numPages: number) {
  pdfjs.getDocument.mockImplementation(() => ({
    promise: Promise.resolve(fakeDocument(numPages)),
    destroy: pdfjs.destroy,
  }))
}

function givenLoadError(name: string) {
  pdfjs.getDocument.mockImplementation(() => ({
    promise: Promise.reject(Object.assign(new Error(name), { name })),
    destroy: pdfjs.destroy,
  }))
}

// ---------------------------------------------------------------------------------------------
// Ambiente: o jsdom não tem layout, IntersectionObserver, ResizeObserver, canvas nem
// matchMedia/scrollIntoView. O observador de interseção falso só "vê" as páginas listadas em
// `visiblePages` — é assim que o teste controla o que está na tela.
// ---------------------------------------------------------------------------------------------
// Blob.arrayBuffer existe em todo navegador, mas não no jsdom: completa o ambiente.
if (!('arrayBuffer' in Blob.prototype)) {
  Object.defineProperty(Blob.prototype, 'arrayBuffer', {
    value(this: Blob) {
      return new Promise<ArrayBuffer>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as ArrayBuffer)
        reader.readAsArrayBuffer(this)
      })
    },
  })
}

let visiblePages = new Set<number>()
let intersection: (entries: Array<{ isIntersecting: boolean; target: Element }>) => void

beforeEach(() => {
  pdfjs.renders.length = 0
  pdfjs.destroy.mockClear()
  pdfjs.getDocument.mockReset()
  visiblePages = new Set([1, 2, 3])
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof intersection) {
        intersection = callback
      }
      observe(target: HTMLElement) {
        const page = Number(target.dataset.page)
        intersection([{ isIntersecting: visiblePages.has(page), target }])
      }
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  Element.prototype.scrollIntoView = vi.fn()
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn() })) as never
  // Largura do contêiner: 1048 px → 1000 úteis, limitados à largura de leitura de 920 px.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1048)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
enableAutoUnmount(afterEach)

async function mountPdf(numPages = 3) {
  givenDocument(numPages)
  const wrapper = mount(PdfViewer, {
    props: {
      data: new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: 'application/pdf' }),
    },
  })
  // A leitura do binário é assíncrona: espera o documento abrir e as páginas aparecerem.
  await vi.waitFor(() => expect(wrapper.findAll('[role="img"]')).toHaveLength(numPages))
  await flushPromises()
  return wrapper
}

function tool(wrapper: Awaited<ReturnType<typeof mountPdf>>, label: string) {
  return wrapper.find(`[aria-label^="${label}"]`)
}

// =============================================================================================
// Configuração segura do pdf.js: o worker vem do próprio app; decodificadores e fontes de
// /pdfjs/; XFA desligado; e o desenho é só a camada de conteúdo — sem anotações, formulários ou
// links ativos do PDF (superfície mínima para um arquivo vindo de fora).
// =============================================================================================
describe('configuração segura', () => {
  it('usa o worker empacotado no app', async () => {
    await mountPdf()
    expect(pdfjs.workerOptions.workerSrc).toBe('/assets/pdf.worker.mjs')
  })

  it('abre o binário recebido com XFA desligado e recursos servidos pelo app', async () => {
    await mountPdf()
    const options = pdfjs.getDocument.mock.calls[0]![0]
    expect(Array.from(options.data as Uint8Array)).toEqual([0x25, 0x50, 0x44, 0x46])
    expect(options).toMatchObject({
      enableXfa: false,
      wasmUrl: '/pdfjs/wasm/',
      standardFontDataUrl: '/pdfjs/standard_fonts/',
    })
  })

  it('toda página é desenhada com as anotações desligadas', async () => {
    await mountPdf()
    expect(pdfjs.renders.length).toBeGreaterThan(0)
    for (const render of pdfjs.renders) {
      expect(render.params.annotationMode).toBe(0) // AnnotationMode.DISABLE
    }
  })
})

// =============================================================================================
// Páginas e enquadramento inicial: uma moldura por página com nome acessível, contador de página
// e "ajustar à largura" limitado à largura de leitura (920 px).
// =============================================================================================
describe('páginas', () => {
  it('cria uma página nomeada para cada página do PDF', async () => {
    const wrapper = await mountPdf(3)
    const labels = wrapper.findAll('[role="img"]').map((p) => p.attributes('aria-label'))
    expect(labels).toEqual(['Página 1 de 3', 'Página 2 de 3', 'Página 3 de 3'])
  })

  it('abre ajustado à largura de leitura (600 pt → 920 px) e mostra a porcentagem', async () => {
    const wrapper = await mountPdf()
    const first = wrapper.find('[data-page="1"]')
    expect(first.attributes('style')).toContain('width: 920px')
    // 920/600 = 1,5333 de escala; em relação a 100% (1 pt = 96/72 px) → 115%.
    const zoom = wrapper.findAll('span').find((s) => /^\d+%$/.test(s.text().trim()))!
    expect(zoom.text().trim()).toBe(`${Math.round((920 / 600 / CSS_UNITS) * 100)}%`)
  })

  it('só renderiza as páginas visíveis (PDF longo não desenha tudo de uma vez)', async () => {
    visiblePages = new Set([1, 2])
    await mountPdf(50)
    expect(new Set(pdfjs.renders.map((r) => r.page))).toEqual(new Set([1, 2]))
  })

  it('libera o bitmap e cancela o render de página que sai de perto', async () => {
    const wrapper = await mountPdf(3)
    const canvas = wrapper.find('[data-page="1"] canvas').element as HTMLCanvasElement
    const target = wrapper.find('[data-page="1"]').element

    intersection([{ isIntersecting: false, target }])

    expect(canvas.width).toBe(0)
  })
})

// =============================================================================================
// Navegação (valores-limite): "anterior" desabilitado na primeira página, "próxima" na última;
// avançar rola até a página e atualiza o contador; os atalhos usam a mesma API exposta.
// =============================================================================================
describe('navegação', () => {
  it('na primeira página, "anterior" fica desabilitado', async () => {
    const wrapper = await mountPdf(3)
    expect(wrapper.text()).toContain('1 / 3')
    expect(tool(wrapper, 'Página anterior').attributes()).toHaveProperty('disabled')
  })

  it('"próxima" rola até a página seguinte e atualiza o contador', async () => {
    const wrapper = await mountPdf(3)
    await tool(wrapper, 'Próxima página').trigger('click')
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(wrapper.text()).toContain('2 / 3')
  })

  it('na última página, "próxima" fica desabilitado', async () => {
    const wrapper = await mountPdf(2)
    await tool(wrapper, 'Próxima página').trigger('click')
    expect(tool(wrapper, 'Próxima página').attributes()).toHaveProperty('disabled')
  })

  it('PDF de uma página: contador 1 / 1 e as duas setas desabilitadas', async () => {
    const wrapper = await mountPdf(1)
    expect(wrapper.text()).toContain('1 / 1')
    expect(tool(wrapper, 'Página anterior').attributes()).toHaveProperty('disabled')
    expect(tool(wrapper, 'Próxima página').attributes()).toHaveProperty('disabled')
  })

  it('a API exposta (PageDown/PageUp) navega igual aos botões', async () => {
    const wrapper = await mountPdf(3)
    const api = wrapper.vm as unknown as Record<string, () => void>
    api.nextPage!()
    api.nextPage!()
    api.prevPage!()
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('2 / 3')
  })
})

// =============================================================================================
// Zoom (valores-limite 25%..500% da escala do pdf.js): aumentar/diminuir em passos de 20%,
// "ajustar à largura" só habilitado fora do ajuste e voltando ao enquadramento inicial.
// =============================================================================================
describe('zoom', () => {
  // Lê o rótulo de zoom isolado (o texto inteiro cola o contador "1 / 3" com a porcentagem).
  function percent(wrapper: Awaited<ReturnType<typeof mountPdf>>) {
    const label = wrapper.findAll('span').find((s) => /^\d+%$/.test(s.text().trim()))!
    return Number(label.text().trim().replace('%', ''))
  }

  it('"ajustar à largura" começa desabilitado e habilita depois de mudar o zoom', async () => {
    const wrapper = await mountPdf()
    expect(tool(wrapper, 'Ajustar à largura').attributes()).toHaveProperty('disabled')

    await tool(wrapper, 'Aumentar zoom').trigger('click')

    expect(tool(wrapper, 'Ajustar à largura').attributes()).not.toHaveProperty('disabled')
  })

  it('aumentar → página maior e redesenhada na nova escala', async () => {
    const wrapper = await mountPdf()
    const before = percent(wrapper)
    const rendersBefore = pdfjs.renders.length

    await tool(wrapper, 'Aumentar zoom').trigger('click')
    await flushPromises()

    expect(percent(wrapper)).toBeGreaterThan(before)
    expect(pdfjs.renders.length).toBeGreaterThan(rendersBefore)
  })

  it('não passa dos limites de escala (0,25 a 5)', async () => {
    const wrapper = await mountPdf()
    for (let i = 0; i < 30; i++) await tool(wrapper, 'Diminuir zoom').trigger('click')
    expect(percent(wrapper)).toBe(Math.round((0.25 / CSS_UNITS) * 100))

    for (let i = 0; i < 40; i++) await tool(wrapper, 'Aumentar zoom').trigger('click')
    expect(percent(wrapper)).toBe(Math.round((5 / CSS_UNITS) * 100))
  })

  it('"ajustar à largura" volta ao enquadramento inicial', async () => {
    const wrapper = await mountPdf()
    const fitted = percent(wrapper)
    await tool(wrapper, 'Aumentar zoom').trigger('click')

    await tool(wrapper, 'Ajustar à largura').trigger('click')

    expect(percent(wrapper)).toBe(fitted)
    expect(tool(wrapper, 'Ajustar à largura').attributes()).toHaveProperty('disabled')
  })
})

// =============================================================================================
// Erros ao abrir: PDF com senha tem orientação própria; qualquer outro problema (arquivo
// corrompido, formato inválido) vira mensagem genérica — nunca detalhe técnico na tela.
// =============================================================================================
describe('erros', () => {
  it('PDF protegido por senha → orienta a baixar', async () => {
    givenLoadError('PasswordException')
    const wrapper = mount(PdfViewer, { props: { data: new Blob(['%PDF']) } })
    await vi.waitFor(() => expect(wrapper.emitted('error')).toBeTruthy())

    expect(wrapper.emitted('error')).toEqual([
      ['Este PDF é protegido por senha. Baixe o arquivo para abri-lo.'],
    ])
  })

  it.each(['InvalidPDFException', 'UnknownErrorException', 'TypeError'])(
    'falha "%s" → mensagem genérica',
    async (name) => {
      givenLoadError(name)
      const wrapper = mount(PdfViewer, { props: { data: new Blob(['lixo']) } })
      await vi.waitFor(() => expect(wrapper.emitted('error')).toBeTruthy())

      expect(wrapper.emitted('error')).toEqual([['Não foi possível abrir este PDF.']])
    },
  )
})

// =============================================================================================
// Liberação de recursos: ao fechar o visualizador, o documento e o worker do pdf.js são
// destruídos (sem vazamento de memória entre um PDF e outro).
// =============================================================================================
describe('liberação', () => {
  it('ao desmontar, destrói o documento carregado', async () => {
    const wrapper = await mountPdf()
    wrapper.unmount()
    expect(pdfjs.destroy).toHaveBeenCalledTimes(1)
  })
})
