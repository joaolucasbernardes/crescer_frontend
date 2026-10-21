<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Maximize, RotateCw, ZoomIn, ZoomOut } from 'lucide-vue-next'

// Imagem com zoom (botões, roda do mouse, pinça), arrastar quando ampliada e girar. Escala 1 é
// "ajustar à tela": a imagem entra inteira no palco, sem ampliar além do tamanho original.
const props = defineProps<{ src: string; alt: string }>()

const MAX_SCALE = 8
const STEP = 1.25
const STAGE_PADDING = 32

const stage = ref<HTMLElement | null>(null)
const natural = ref({ width: 0, height: 0 })
const box = ref({ width: 0, height: 0 })
const scale = ref(1)
const rotation = ref(0)
const offset = ref({ x: 0, y: 0 })
const dragging = ref(false)

const pointers = new Map<number, { x: number; y: number }>()
let pinchDistance = 0
let lastTap = 0
let resizeObserver: ResizeObserver | null = null

// Tamanho de "ajustar à tela": girada de lado, a imagem troca largura por altura no encaixe.
const fitted = computed(() => {
  const { width: nw, height: nh } = natural.value
  if (!nw || !nh || !box.value.width) return null
  const sideways = rotation.value % 180 !== 0
  const factor = Math.min(
    box.value.width / (sideways ? nh : nw),
    box.value.height / (sideways ? nw : nh),
    1,
  )
  return { width: nw * factor, height: nh * factor }
})

const imageStyle = computed(() => ({
  width: fitted.value ? `${fitted.value.width}px` : undefined,
  height: fitted.value ? `${fitted.value.height}px` : undefined,
  transform: `translate(${offset.value.x}px, ${offset.value.y}px) scale(${scale.value}) rotate(${rotation.value}deg)`,
}))

const percent = computed(() => Math.round(scale.value * 100))
const zoomed = computed(() => scale.value > 1)

function measure() {
  if (!stage.value) return
  box.value = {
    width: Math.max(stage.value.clientWidth - STAGE_PADDING, 0),
    height: Math.max(stage.value.clientHeight - STAGE_PADDING, 0),
  }
}

function onLoad(event: Event) {
  const img = event.target as HTMLImageElement
  natural.value = { width: img.naturalWidth, height: img.naturalHeight }
}

/** Muda a escala mantendo fixo o ponto sob o cursor ou os dedos (coordenadas de tela). */
function zoomTo(next: number, clientX?: number, clientY?: number) {
  const target = Math.min(MAX_SCALE, Math.max(1, next))
  const ratio = target / scale.value
  const rect = stage.value?.getBoundingClientRect()
  const px = rect && clientX !== undefined ? clientX - (rect.left + rect.width / 2) : 0
  const py = rect && clientY !== undefined ? clientY - (rect.top + rect.height / 2) : 0
  offset.value =
    target === 1
      ? { x: 0, y: 0 }
      : { x: px - (px - offset.value.x) * ratio, y: py - (py - offset.value.y) * ratio }
  scale.value = target
}

function zoomIn() {
  zoomTo(scale.value * STEP)
}

function zoomOut() {
  zoomTo(scale.value / STEP)
}

/** Ajustar à tela: desfaz zoom e rotação. */
function reset() {
  rotation.value = 0
  zoomTo(1)
}

function rotate() {
  rotation.value = (rotation.value + 90) % 360
  zoomTo(1)
}

function onWheel(event: WheelEvent) {
  // Exponencial: trackpad (passos pequenos) e roda (passos grandes) com a mesma sensação.
  zoomTo(scale.value * Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY)
}

function toggleZoom(clientX: number, clientY: number) {
  if (zoomed.value) reset()
  else zoomTo(2.5, clientX, clientY)
}

function distance() {
  const [a, b] = [...pointers.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}

function onPointerDown(event: PointerEvent) {
  stage.value?.setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pointers.size === 2) pinchDistance = distance()
  dragging.value = pointers.size === 1 && zoomed.value
}

function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (!previous) return
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pointers.size === 2) {
    const current = distance()
    const [a, b] = [...pointers.values()]
    if (pinchDistance && a && b) {
      zoomTo((scale.value * current) / pinchDistance, (a.x + b.x) / 2, (a.y + b.y) / 2)
    }
    pinchDistance = current
  } else if (zoomed.value) {
    offset.value = {
      x: offset.value.x + event.clientX - previous.x,
      y: offset.value.y + event.clientY - previous.y,
    }
  }
}

function onPointerUp(event: PointerEvent) {
  pointers.delete(event.pointerId)
  dragging.value = false
  if (pointers.size < 2) pinchDistance = 0
  // Toque duplo no celular (no mouse, o dblclick cuida disso).
  if (event.pointerType === 'touch' && event.type === 'pointerup') {
    if (event.timeStamp - lastTap < 300) toggleZoom(event.clientX, event.clientY)
    lastTap = event.timeStamp
  }
}

onMounted(() => {
  measure()
  if (stage.value) {
    resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(stage.value)
  }
})

onBeforeUnmount(() => resizeObserver?.disconnect())

defineExpose({ zoomIn, zoomOut, reset, rotate })
</script>

<template>
  <div class="relative h-full w-full">
    <div
      ref="stage"
      class="flex h-full w-full touch-none select-none items-center justify-center overflow-hidden"
      :class="zoomed ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'"
      @wheel.prevent="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @dblclick="toggleZoom($event.clientX, $event.clientY)"
    >
      <img
        :src="props.src"
        :alt="props.alt"
        draggable="false"
        class="max-w-none rounded-sm shadow-elevated"
        :class="dragging ? '' : 'transition-transform duration-150 ease-out'"
        :style="imageStyle"
        @load="onLoad"
      />
    </div>

    <div
      class="absolute left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/10 bg-black/60 p-1 shadow-elevated backdrop-blur"
      style="bottom: max(1rem, env(safe-area-inset-bottom))"
    >
      <button
        type="button"
        class="viewer-tool"
        aria-label="Diminuir zoom (−)"
        :disabled="!zoomed"
        @click="zoomOut"
      >
        <ZoomOut :size="18" />
      </button>
      <span
        class="nums-tabular w-14 text-center text-xs font-medium text-white/80"
        aria-live="polite"
      >
        {{ percent }}%
      </span>
      <button type="button" class="viewer-tool" aria-label="Aumentar zoom (+)" @click="zoomIn">
        <ZoomIn :size="18" />
      </button>
      <span class="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />
      <button type="button" class="viewer-tool" aria-label="Girar 90° (R)" @click="rotate">
        <RotateCw :size="18" />
      </button>
      <button
        type="button"
        class="viewer-tool"
        aria-label="Ajustar à tela (0)"
        :disabled="!zoomed && rotation === 0"
        @click="reset"
      >
        <Maximize :size="18" />
      </button>
    </div>
  </div>
</template>
