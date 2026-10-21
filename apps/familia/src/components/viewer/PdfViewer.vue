<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { AnnotationMode, GlobalWorkerOptions, PixelsPerInch, getDocument } from 'pdfjs-dist'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  MoveHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-vue-next'

// PDF renderizado pelo pdf.js (igual em todo navegador, inclusive no Safari do iPhone, que não
// mostra PDF embutido). Só a camada de desenho: sem anotações, formulários nem scripts do PDF.
GlobalWorkerOptions.workerSrc = workerUrl

const props = defineProps<{ data: Blob }>()
const emit = defineEmits<{ error: [message: string] }>()

const BASE = import.meta.env.BASE_URL
const CSS_UNITS = PixelsPerInch.PDF_TO_CSS_UNITS
const MIN_SCALE = 0.25
const MAX_SCALE = 5
const STEP = 1.2
const GUTTER = 48
const MAX_FIT_WIDTH = 920 // largura de leitura confortável no desktop

type PageSlot = { number: number; width: number; height: number }

const scroller = ref<HTMLElement | null>(null)
const pages = ref<PageSlot[]>([])
const loading = ref(true)
const scale = ref(1)
const fitWidth = ref(true)
const current = ref(1)

let loadingTask: PDFDocumentLoadingTask | null = null
let pdf: PDFDocumentProxy | null = null
const pageProxies = new Map<number, PDFPageProxy>()
const wrappers = new Map<number, HTMLElement>()
const canvases = new Map<number, HTMLCanvasElement>()
const renderedAt = new Map<number, number>()
const renderTasks = new Map<number, RenderTask>()
const nearby = new Set<number>()
let intersection: IntersectionObserver | null = null
let resizeObserver: ResizeObserver | null = null
let scrollFrame = 0

const percent = computed(() => Math.round((scale.value / CSS_UNITS) * 100))

function px(value: number) {
  return `${Math.floor(value)}px`
}

function setWrapper(number: number, el: unknown) {
  if (el instanceof HTMLElement) wrappers.set(number, el)
  else wrappers.delete(number)
}

function setCanvas(number: number, el: unknown) {
  if (el instanceof HTMLCanvasElement) canvases.set(number, el)
  else canvases.delete(number)
}

async function load() {
  try {
    loadingTask = getDocument({
      data: new Uint8Array(await props.data.arrayBuffer()),
      // Decodificadores de imagem (JBIG2/JPEG 2000 de PDF escaneado) e fontes padrão, servidos
      // pelo próprio app em /pdfjs/ (ver vite.config.ts).
      wasmUrl: `${BASE}pdfjs/wasm/`,
      standardFontDataUrl: `${BASE}pdfjs/standard_fonts/`,
      enableXfa: false,
    })
    pdf = await loadingTask.promise
    const slots: PageSlot[] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      pageProxies.set(number, page)
      const viewport = page.getViewport({ scale: 1 })
      slots.push({ number, width: viewport.width, height: viewport.height })
    }
    pages.value = slots
    loading.value = false
    await nextTick()
    applyFitWidth()
    observePages()
  } catch (error) {
    emit(
      'error',
      (error as Error)?.name === 'PasswordException'
        ? 'Este PDF é protegido por senha. Baixe o arquivo para abri-lo.'
        : 'Não foi possível abrir este PDF.',
    )
  }
}

function clampScale(value: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value))
}

function applyFitWidth() {
  const el = scroller.value
  if (!el || !pages.value.length) return
  const widest = Math.max(...pages.value.map((p) => p.width))
  const available = Math.min(el.clientWidth - GUTTER, MAX_FIT_WIDTH)
  setScale(available / widest, true)
}

/** Muda o zoom preservando a posição relativa da leitura. */
async function setScale(next: number, fit = false) {
  const el = scroller.value
  const target = clampScale(next)
  fitWidth.value = fit
  if (target === scale.value) return
  const ratio = el && el.scrollHeight ? el.scrollTop / el.scrollHeight : 0
  scale.value = target
  await nextTick()
  if (el) el.scrollTop = ratio * el.scrollHeight
  nearby.forEach((number) => renderPage(number))
}

function zoomIn() {
  setScale(scale.value * STEP)
}

function zoomOut() {
  setScale(scale.value / STEP)
}

function reset() {
  applyFitWidth()
}

async function renderPage(number: number) {
  const page = pageProxies.get(number)
  const canvas = canvases.get(number)
  const target = scale.value
  if (!page || !canvas || renderedAt.get(number) === target) return
  renderTasks.get(number)?.cancel()

  // Desenha fora da tela e troca no fim: o zoom não pisca a página em branco.
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const viewport = page.getViewport({ scale: target * ratio })
  const buffer = document.createElement('canvas')
  buffer.width = Math.floor(viewport.width)
  buffer.height = Math.floor(viewport.height)
  const task = page.render({
    canvas: buffer,
    viewport,
    annotationMode: AnnotationMode.DISABLE,
  })
  renderTasks.set(number, task)
  try {
    await task.promise
    if (scale.value !== target) return
    canvas.width = buffer.width
    canvas.height = buffer.height
    canvas.getContext('2d')?.drawImage(buffer, 0, 0)
    renderedAt.set(number, target)
  } catch {
    // Render cancelado (novo zoom ou página saiu de perto) — o próximo cuida.
  } finally {
    if (renderTasks.get(number) === task) renderTasks.delete(number)
  }
}

/** Libera o bitmap de páginas distantes (PDF longo não acumula memória de canvas). */
function release(number: number) {
  renderTasks.get(number)?.cancel()
  const canvas = canvases.get(number)
  if (canvas) {
    canvas.width = 0
    canvas.height = 0
  }
  renderedAt.delete(number)
}

function observePages() {
  intersection = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const number = Number((entry.target as HTMLElement).dataset.page)
        if (entry.isIntersecting) {
          nearby.add(number)
          renderPage(number)
        } else {
          nearby.delete(number)
          release(number)
        }
      }
    },
    { root: scroller.value, rootMargin: '800px 0px' },
  )
  wrappers.forEach((el) => intersection?.observe(el))
}

function onScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    const el = scroller.value
    if (!el) return
    const line = el.scrollTop + el.clientHeight * 0.3
    let page = 1
    for (const slot of pages.value) {
      const wrapper = wrappers.get(slot.number)
      if (wrapper && wrapper.offsetTop <= line) page = slot.number
    }
    current.value = page
  })
}

function goTo(number: number) {
  const target = Math.min(pages.value.length, Math.max(1, number))
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  wrappers.get(target)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  current.value = target
}

function nextPage() {
  goTo(current.value + 1)
}

function prevPage() {
  goTo(current.value - 1)
}

onMounted(() => {
  load()
  if (scroller.value) {
    resizeObserver = new ResizeObserver(() => {
      if (fitWidth.value && !loading.value) applyFitWidth()
    })
    resizeObserver.observe(scroller.value)
  }
})

onBeforeUnmount(() => {
  intersection?.disconnect()
  resizeObserver?.disconnect()
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
  renderTasks.forEach((task) => task.cancel())
  loadingTask?.destroy()
})

defineExpose({ zoomIn, zoomOut, reset, nextPage, prevPage })
</script>

<template>
  <div class="relative h-full w-full">
    <div
      v-if="loading"
      class="absolute inset-0 flex items-center justify-center"
      role="status"
      aria-label="Abrindo o PDF"
    >
      <LoaderCircle class="h-8 w-8 animate-spin text-white/70" />
    </div>

    <div
      ref="scroller"
      class="h-full overflow-auto px-4 pb-24 pt-6 sm:px-6"
      tabindex="0"
      aria-label="Páginas do PDF"
      @scroll.passive="onScroll"
    >
      <div class="mx-auto flex w-max flex-col items-center gap-4">
        <div
          v-for="page in pages"
          :key="page.number"
          :ref="(el) => setWrapper(page.number, el)"
          :data-page="page.number"
          class="relative overflow-hidden rounded-sm bg-white shadow-elevated"
          role="img"
          :aria-label="`Página ${page.number} de ${pages.length}`"
          :style="{ width: px(page.width * scale), height: px(page.height * scale) }"
        >
          <canvas :ref="(el) => setCanvas(page.number, el)" class="block h-full w-full" />
        </div>
      </div>
    </div>

    <div
      v-if="!loading"
      class="absolute left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/10 bg-black/60 p-1 shadow-elevated backdrop-blur"
      style="bottom: max(1rem, env(safe-area-inset-bottom))"
    >
      <button
        type="button"
        class="viewer-tool"
        aria-label="Página anterior (PageUp)"
        :disabled="current <= 1"
        @click="prevPage"
      >
        <ChevronLeft :size="18" />
      </button>
      <span class="nums-tabular min-w-16 text-center text-xs font-medium text-white/80">
        {{ current }} / {{ pages.length }}
      </span>
      <button
        type="button"
        class="viewer-tool"
        aria-label="Próxima página (PageDown)"
        :disabled="current >= pages.length"
        @click="nextPage"
      >
        <ChevronRight :size="18" />
      </button>
      <span class="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />
      <button type="button" class="viewer-tool" aria-label="Diminuir zoom (−)" @click="zoomOut">
        <ZoomOut :size="18" />
      </button>
      <span class="nums-tabular w-12 text-center text-xs font-medium text-white/80">
        {{ percent }}%
      </span>
      <button type="button" class="viewer-tool" aria-label="Aumentar zoom (+)" @click="zoomIn">
        <ZoomIn :size="18" />
      </button>
      <button
        type="button"
        class="viewer-tool"
        aria-label="Ajustar à largura (0)"
        :disabled="fitWidth"
        @click="reset"
      >
        <MoveHorizontal :size="18" />
      </button>
    </div>
  </div>
</template>
