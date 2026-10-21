<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useId,
  watch,
} from 'vue'
import type { Attachment } from '@crescer/api'
import { attachmentKind, formatFileSize, kindLabel } from '@/utils/attachments'
import { formatDateTime } from '@/utils/format'
import ImageViewer from './ImageViewer.vue'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  File as FileIcon,
  FileText,
  Film,
  Image as ImageIcon,
  LoaderCircle,
  Music,
  RotateCcw,
  X,
} from 'lucide-vue-next'

// Visualizador de anexos em tela cheia: PDF, imagem, vídeo e áudio, navegando entre os arquivos
// do paciente. Não conhece a API: quem abre fornece `load` (binário autenticado, com progresso) e
// `download` — o mesmo componente serve o painel do médico e o app da família.
const PdfViewer = defineAsyncComponent(() => import('./PdfViewer.vue')) // pdf.js só baixa se abrir PDF

const props = defineProps<{
  items: Attachment[]
  index: number
  load: (file: Attachment, onProgress: (ratio: number | null) => void) => Promise<Blob>
  download: (file: Attachment) => Promise<void>
}>()

const emit = defineEmits<{ close: []; 'update:index': [index: number] }>()

type Loaded = { blob: Blob; url: string }
type ViewerControls = {
  zoomIn?: () => void
  zoomOut?: () => void
  reset?: () => void
  rotate?: () => void
  nextPage?: () => void
  prevPage?: () => void
}

const KIND_ICONS = { pdf: FileText, image: ImageIcon, video: Film, audio: Music, other: FileIcon }
const LOADING_LABELS = {
  pdf: 'o PDF',
  image: 'a imagem',
  video: 'o vídeo',
  audio: 'o áudio',
  other: 'o arquivo',
}
const CACHE_SIZE = 3 // vídeos podem ter 100 MB: guarda só os últimos abertos

const titleId = useId()
const dialog = ref<HTMLElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
const viewer = ref<ViewerControls | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const progress = ref<number | null>(null)
const errorMessage = ref('')
const loaded = shallowRef<Loaded | null>(null)
const mediaFailed = ref(false)
const downloading = ref(false)
const downloadFailed = ref(false)

const cache = new Map<string, Loaded>()
let requestId = 0
let previousFocus: HTMLElement | null = null
let previousOverflow = ''

const file = computed(() => props.items[props.index])
const kind = computed(() => (file.value ? attachmentKind(file.value.contentType) : 'other'))
const kindIcon = computed(() => KIND_ICONS[kind.value])
const hasMany = computed(() => props.items.length > 1)
const percent = computed(() => (progress.value === null ? null : Math.round(progress.value * 100)))
const meta = computed(() =>
  file.value
    ? `${kindLabel(kind.value)} · ${formatFileSize(file.value.sizeBytes)} · ${formatDateTime(file.value.createdAt)}`
    : '',
)

function remember(id: string, entry: Loaded) {
  cache.set(id, entry)
  for (const [oldId, old] of cache) {
    if (cache.size <= CACHE_SIZE) break
    URL.revokeObjectURL(old.url)
    cache.delete(oldId)
  }
}

async function open() {
  const current = file.value
  if (!current) return
  const id = ++requestId
  mediaFailed.value = false
  errorMessage.value = ''
  loaded.value = null
  if (kind.value === 'other') {
    status.value = 'ready'
    return
  }
  const cached = cache.get(current.id)
  if (cached) {
    cache.delete(current.id)
    cache.set(current.id, cached) // mais recente no fim (LRU)
    loaded.value = cached
    status.value = 'ready'
    return
  }
  status.value = 'loading'
  progress.value = null
  try {
    const blob = await props.load(current, (ratio) => {
      if (id === requestId) progress.value = ratio
    })
    if (id !== requestId) return
    const entry = { blob, url: URL.createObjectURL(blob) }
    remember(current.id, entry)
    loaded.value = entry
    status.value = 'ready'
  } catch {
    if (id !== requestId) return
    errorMessage.value = 'Não foi possível carregar o arquivo. Verifique a conexão e tente de novo.'
    status.value = 'error'
  }
}

function onViewerError(message: string) {
  errorMessage.value = message
  status.value = 'error'
}

function go(delta: number) {
  if (!hasMany.value) return
  emit('update:index', (props.index + delta + props.items.length) % props.items.length)
}

async function save() {
  if (!file.value || downloading.value) return
  downloading.value = true
  downloadFailed.value = false
  try {
    await props.download(file.value)
  } catch {
    downloadFailed.value = true
  } finally {
    downloading.value = false
  }
}

function trapFocus(event: KeyboardEvent) {
  const focusable = Array.from(
    dialog.value?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], video, audio, [tabindex]:not([tabindex="-1"])',
    ) ?? [],
  )
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (!first || !last) return
  const active = document.activeElement
  if (event.shiftKey && (active === first || !dialog.value?.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !dialog.value?.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key === 'Tab') {
    trapFocus(event)
    return
  }
  // Os controles nativos de vídeo/áudio usam as setas; não roubar o teclado deles.
  if (event.target instanceof Element && event.target.closest('video, audio')) return
  const controls = viewer.value
  const actions: Record<string, (() => void) | undefined> = {
    ArrowLeft: () => go(-1),
    ArrowRight: () => go(1),
    '+': controls?.zoomIn,
    '=': controls?.zoomIn,
    '-': controls?.zoomOut,
    '0': controls?.reset,
    r: controls?.rotate,
    R: controls?.rotate,
    PageDown: controls?.nextPage,
    PageUp: controls?.prevPage,
  }
  const action = actions[event.key]
  if (!action) return
  event.preventDefault()
  action()
}

watch(() => file.value?.id, open, { immediate: true })

onMounted(() => {
  previousFocus = document.activeElement as HTMLElement | null
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeydown)
  nextTick(() => closeButton.value?.focus())
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = previousOverflow
  requestId++
  cache.forEach((entry) => URL.revokeObjectURL(entry.url))
  cache.clear()
  previousFocus?.focus()
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="dialog"
      class="fixed inset-0 z-[70] flex flex-col bg-shade/95 text-white backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
    >
      <!-- Barra superior: o que é o arquivo e as ações -->
      <header
        class="flex items-center gap-3 border-b border-white/10 px-3 pb-2.5 sm:px-5"
        style="padding-top: max(0.625rem, env(safe-area-inset-top))"
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-white/10"
          aria-hidden="true"
        >
          <component :is="kindIcon" :size="18" class="text-white/85" />
        </span>
        <div class="min-w-0 flex-1">
          <p :id="titleId" class="truncate text-sm font-semibold">{{ file?.fileName }}</p>
          <p class="nums-tabular truncate text-xs text-white/60">{{ meta }}</p>
        </div>
        <span v-if="hasMany" class="nums-tabular hidden text-xs text-white/60 sm:block">
          {{ index + 1 }} de {{ items.length }}
        </span>
        <span v-if="downloadFailed" class="hidden text-xs text-danger sm:block" role="alert">
          Não foi possível baixar.
        </span>
        <button
          type="button"
          class="flex h-9 shrink-0 items-center gap-1.5 rounded-control bg-white/10 px-3 text-sm font-medium transition-smooth hover:bg-white/20 disabled:opacity-60"
          :disabled="downloading"
          @click="save"
        >
          <LoaderCircle v-if="downloading" :size="16" class="animate-spin" />
          <Download v-else :size="16" />
          <span class="hidden sm:inline">Baixar</span>
          <span class="sr-only sm:hidden">Baixar arquivo</span>
        </button>
        <button
          ref="closeButton"
          type="button"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 transition-smooth hover:bg-white/20"
          aria-label="Fechar visualizador (Esc)"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </header>

      <!-- Palco -->
      <main class="relative min-h-0 flex-1">
        <div
          v-if="status === 'loading'"
          class="flex h-full flex-col items-center justify-center gap-4"
          role="status"
        >
          <LoaderCircle class="h-8 w-8 animate-spin text-white/70" />
          <p class="text-sm text-white/70">Carregando {{ LOADING_LABELS[kind] }}…</p>
          <div v-if="percent !== null" class="flex w-56 items-center gap-3">
            <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                class="h-full rounded-full bg-primary transition-[width] duration-200"
                :style="{ width: `${percent}%` }"
              />
            </div>
            <span class="nums-tabular w-9 text-right text-xs text-white/60">{{ percent }}%</span>
          </div>
        </div>

        <div
          v-else-if="status === 'error'"
          class="flex h-full items-center justify-center p-6"
          role="alert"
        >
          <div class="flex max-w-sm flex-col items-center gap-4 text-center">
            <span class="flex h-12 w-12 items-center justify-center rounded-full bg-danger/20">
              <AlertTriangle :size="22" class="text-danger" />
            </span>
            <p class="text-sm text-white/85">{{ errorMessage }}</p>
            <div class="flex gap-2">
              <button
                type="button"
                class="flex items-center gap-1.5 rounded-control bg-white/10 px-3 py-2 text-sm font-medium transition-smooth hover:bg-white/20"
                @click="open"
              >
                <RotateCcw :size="15" />
                Tentar de novo
              </button>
              <button
                type="button"
                class="flex items-center gap-1.5 rounded-control bg-primary px-3 py-2 text-sm font-medium text-shade transition-smooth hover:bg-primary/90"
                @click="save"
              >
                <Download :size="15" />
                Baixar
              </button>
            </div>
          </div>
        </div>

        <template v-else-if="file">
          <PdfViewer
            v-if="kind === 'pdf' && loaded"
            :key="file.id"
            ref="viewer"
            :data="loaded.blob"
            @error="onViewerError"
          />
          <ImageViewer
            v-else-if="kind === 'image' && loaded"
            :key="file.id"
            ref="viewer"
            :src="loaded.url"
            :alt="file.fileName"
          />
          <div
            v-else-if="kind === 'video' && loaded && !mediaFailed"
            class="flex h-full items-center justify-center p-4 sm:p-8"
          >
            <video
              :key="file.id"
              :src="loaded.url"
              controls
              playsinline
              preload="metadata"
              class="max-h-full max-w-full rounded-card bg-black shadow-elevated"
              @error="mediaFailed = true"
            />
          </div>
          <div
            v-else-if="kind === 'audio' && loaded && !mediaFailed"
            class="flex h-full items-center justify-center p-6"
          >
            <div
              class="flex w-full max-w-md flex-col items-center gap-5 rounded-card border border-white/10 bg-white/5 p-8"
            >
              <span class="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
                <Music :size="26" class="text-white/85" />
              </span>
              <audio
                :key="file.id"
                :src="loaded.url"
                controls
                class="w-full"
                @error="mediaFailed = true"
              />
            </div>
          </div>
          <div v-else class="flex h-full items-center justify-center p-6">
            <div class="flex max-w-sm flex-col items-center gap-4 text-center">
              <span class="flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                <component :is="kindIcon" :size="22" class="text-white/85" />
              </span>
              <p class="text-sm text-white/85">
                {{
                  mediaFailed
                    ? 'Este navegador não consegue reproduzir o arquivo. Baixe-o para abrir no seu aparelho.'
                    : 'Não há pré-visualização para este tipo de arquivo. Baixe-o para abrir.'
                }}
              </p>
              <button
                type="button"
                class="flex items-center gap-1.5 rounded-control bg-primary px-3 py-2 text-sm font-medium text-shade transition-smooth hover:bg-primary/90"
                @click="save"
              >
                <Download :size="15" />
                Baixar arquivo
              </button>
            </div>
          </div>
        </template>

        <template v-if="hasMany">
          <button
            type="button"
            class="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/50 backdrop-blur transition-smooth hover:bg-black/70 sm:left-4"
            aria-label="Arquivo anterior (←)"
            @click="go(-1)"
          >
            <ChevronLeft :size="22" />
          </button>
          <button
            type="button"
            class="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/50 backdrop-blur transition-smooth hover:bg-black/70 sm:right-4"
            aria-label="Próximo arquivo (→)"
            @click="go(1)"
          >
            <ChevronRight :size="22" />
          </button>
        </template>
      </main>
    </div>
  </Teleport>
</template>
