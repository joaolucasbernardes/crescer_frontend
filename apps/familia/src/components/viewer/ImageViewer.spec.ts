import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ImageViewer from './ImageViewer.vue'

// ---------------------------------------------------------------------------------------------
// Ambiente: o jsdom não mede layout nem tem ResizeObserver/pointer capture. O observador falso
// guarda o callback para o teste disparar a medição depois de definir o tamanho do palco.
// ---------------------------------------------------------------------------------------------
let resize: () => void = () => {}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  HTMLElement.prototype.setPointerCapture = vi.fn()
})

afterEach(() => vi.unstubAllGlobals())
enableAutoUnmount(afterEach)

const PADDING = 32 // folga interna do palco (STAGE_PADDING no componente)

/** Monta com um palco de tamanho útil `stage` e uma imagem de tamanho natural `natural`. */
async function mountImage(
  stage = { width: 1000, height: 500 },
  natural = { width: 2000, height: 1000 },
) {
  const wrapper = mount(ImageViewer, { props: { src: 'blob:img', alt: 'raio-x.png' } })
  const stageEl = wrapper.find('.touch-none').element as HTMLElement
  Object.defineProperty(stageEl, 'clientWidth', { value: stage.width + PADDING })
  Object.defineProperty(stageEl, 'clientHeight', { value: stage.height + PADDING })
  resize()
  const img = wrapper.find('img').element as HTMLImageElement
  Object.defineProperty(img, 'naturalWidth', { value: natural.width })
  Object.defineProperty(img, 'naturalHeight', { value: natural.height })
  await wrapper.find('img').trigger('load')
  return wrapper
}

/** Lê escala, rotação e deslocamento do transform aplicado à imagem. */
function state(wrapper: Awaited<ReturnType<typeof mountImage>>) {
  const style = wrapper.find('img').attributes('style') ?? ''
  const [, x, y] = style.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/) ?? []
  const [, scale] = style.match(/scale\(([\d.]+)\)/) ?? []
  const [, rotation] = style.match(/rotate\((\d+)deg\)/) ?? []
  const [, width] = style.match(/width: ([\d.]+)px/) ?? []
  const [, height] = style.match(/height: ([\d.]+)px/) ?? []
  return {
    x: Number(x),
    y: Number(y),
    scale: Number(scale),
    rotation: Number(rotation),
    width: Number(width),
    height: Number(height),
  }
}

function tool(wrapper: Awaited<ReturnType<typeof mountImage>>, label: string) {
  return wrapper.find(`[aria-label^="${label}"]`)
}

// =============================================================================================
// Enquadramento "ajustar à tela" (tabela de decisão: orientação × tamanho): a imagem inteira cabe
// no palco; girada de lado troca largura por altura; nunca é ampliada além do tamanho original.
// =============================================================================================
describe('enquadramento', () => {
  it('paisagem maior que o palco é reduzida até caber (2000×1000 em 1000×500 → 1000×500)', async () => {
    const wrapper = await mountImage()
    expect(state(wrapper)).toMatchObject({ width: 1000, height: 500 })
  })

  it('girada 90° troca os eixos no encaixe (cabe 250 de altura útil → 500×250)', async () => {
    const wrapper = await mountImage()
    await tool(wrapper, 'Girar').trigger('click')
    expect(state(wrapper)).toMatchObject({ rotation: 90, width: 500, height: 250 })
  })

  it('imagem menor que o palco não é ampliada (100×50 continua 100×50)', async () => {
    const wrapper = await mountImage(undefined, { width: 100, height: 50 })
    expect(state(wrapper)).toMatchObject({ width: 100, height: 50 })
  })
})

// =============================================================================================
// Valor-limite do zoom: começa em 100% ("ajustado"), sobe em passos de 25% e não passa de 800%
// nem desce abaixo de 100%. O rótulo de porcentagem acompanha.
// =============================================================================================
describe('zoom', () => {
  it('começa em 100% com "diminuir" desabilitado', async () => {
    const wrapper = await mountImage()
    expect(wrapper.text()).toContain('100%')
    expect(tool(wrapper, 'Diminuir zoom').attributes()).toHaveProperty('disabled')
  })

  it('"aumentar" sobe 25% por clique', async () => {
    const wrapper = await mountImage()
    await tool(wrapper, 'Aumentar zoom').trigger('click')
    expect(state(wrapper).scale).toBe(1.25)
    expect(wrapper.text()).toContain('125%')
  })

  it('não passa de 800% (limite superior)', async () => {
    const wrapper = await mountImage()
    for (let i = 0; i < 20; i++) await tool(wrapper, 'Aumentar zoom').trigger('click')
    expect(state(wrapper).scale).toBe(8)
    expect(wrapper.text()).toContain('800%')
  })

  it('voltar a 100% recentraliza a imagem (deslocamento zerado)', async () => {
    const wrapper = await mountImage()
    await wrapper.find('.touch-none').trigger('dblclick', { clientX: 900, clientY: 100 })
    expect(state(wrapper).x).not.toBe(0)

    // Diminui até o botão desabilitar: a parada também faz parte do contrato.
    while (tool(wrapper, 'Diminuir zoom').attributes('disabled') === undefined) {
      await tool(wrapper, 'Diminuir zoom').trigger('click')
    }
    expect(state(wrapper)).toMatchObject({ scale: 1, x: 0, y: 0 })
  })

  it('roda do mouse: para cima amplia; para baixo em 100% fica em 100% (limite inferior)', async () => {
    const wrapper = await mountImage()
    // WheelEvent nativo: o trigger do test-utils não aceita clientX em eventos de roda.
    const wheel = async (deltaY: number) => {
      wrapper
        .find('.touch-none')
        .element.dispatchEvent(
          new WheelEvent('wheel', { deltaY, clientX: 500, clientY: 250, cancelable: true }),
        )
      await wrapper.vm.$nextTick()
    }

    await wheel(200)
    expect(state(wrapper).scale).toBe(1)

    await wheel(-200)
    expect(state(wrapper).scale).toBeGreaterThan(1)
  })

  it('duplo clique alterna entre ajustado e 250%', async () => {
    const wrapper = await mountImage()
    const stage = wrapper.find('.touch-none')

    await stage.trigger('dblclick', { clientX: 500, clientY: 250 })
    expect(state(wrapper).scale).toBe(2.5)

    await stage.trigger('dblclick', { clientX: 500, clientY: 250 })
    expect(state(wrapper).scale).toBe(1)
  })
})

// =============================================================================================
// Transição de estados da rotação: 0 → 90 → 180 → 270 → 0. Girar volta o zoom ao ajustado.
// "Ajustar à tela" desfaz zoom e rotação e só fica habilitado quando há o que desfazer.
// =============================================================================================
describe('rotação e ajuste', () => {
  it('quatro giros completam a volta', async () => {
    const wrapper = await mountImage()
    const seen: number[] = []
    for (let i = 0; i < 4; i++) {
      await tool(wrapper, 'Girar').trigger('click')
      seen.push(state(wrapper).rotation)
    }
    expect(seen).toEqual([90, 180, 270, 0])
  })

  it('girar com zoom volta ao enquadramento ajustado', async () => {
    const wrapper = await mountImage()
    await tool(wrapper, 'Aumentar zoom').trigger('click')
    await tool(wrapper, 'Girar').trigger('click')
    expect(state(wrapper).scale).toBe(1)
  })

  it('"Ajustar à tela" desfaz zoom e rotação e depois fica desabilitado', async () => {
    const wrapper = await mountImage()
    expect(tool(wrapper, 'Ajustar à tela').attributes()).toHaveProperty('disabled')

    await tool(wrapper, 'Girar').trigger('click')
    await tool(wrapper, 'Aumentar zoom').trigger('click')
    await tool(wrapper, 'Ajustar à tela').trigger('click')

    expect(state(wrapper)).toMatchObject({ scale: 1, rotation: 0 })
    expect(tool(wrapper, 'Ajustar à tela').attributes()).toHaveProperty('disabled')
  })

  it('expõe zoomIn/zoomOut/reset/rotate para os atalhos de teclado', async () => {
    const wrapper = await mountImage()
    const api = wrapper.vm as unknown as Record<string, () => void>

    api.zoomIn!()
    api.rotate!()
    api.zoomIn!()
    api.reset!()
    await wrapper.vm.$nextTick()

    expect(state(wrapper)).toMatchObject({ scale: 1, rotation: 0 })
  })
})

// =============================================================================================
// Gestos: arrastar move a imagem só quando ampliada (em 100% não há o que mover); pinça com dois
// dedos amplia; o cursor indica o gesto disponível.
// =============================================================================================
describe('gestos', () => {
  async function drag(wrapper: Awaited<ReturnType<typeof mountImage>>, dx: number) {
    const stage = wrapper.find('.touch-none')
    await stage.trigger('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 })
    await stage.trigger('pointermove', { pointerId: 1, clientX: 100 + dx, clientY: 100 })
    await stage.trigger('pointerup', { pointerId: 1, clientX: 100 + dx, clientY: 100 })
  }

  it('em 100%, arrastar não move a imagem', async () => {
    const wrapper = await mountImage()
    await drag(wrapper, 80)
    expect(state(wrapper).x).toBe(0)
  })

  it('ampliada, arrastar move a imagem pela mesma distância', async () => {
    const wrapper = await mountImage()
    await tool(wrapper, 'Aumentar zoom').trigger('click')
    const before = state(wrapper).x

    await drag(wrapper, 80)

    expect(state(wrapper).x).toBe(before + 80)
  })

  it('pinça afastando os dedos amplia', async () => {
    const wrapper = await mountImage()
    const stage = wrapper.find('.touch-none')

    await stage.trigger('pointerdown', { pointerId: 1, clientX: 400, clientY: 250 })
    await stage.trigger('pointerdown', { pointerId: 2, clientX: 600, clientY: 250 })
    await stage.trigger('pointermove', { pointerId: 2, clientX: 800, clientY: 250 })

    expect(state(wrapper).scale).toBeCloseTo(2, 5) // distância 200 → 400 = 2×
  })

  it('cursor: lupa em 100%, "mão" quando ampliada', async () => {
    const wrapper = await mountImage()
    expect(wrapper.find('.touch-none').classes()).toContain('cursor-zoom-in')

    await tool(wrapper, 'Aumentar zoom').trigger('click')

    expect(wrapper.find('.touch-none').classes()).toContain('cursor-grab')
  })
})
