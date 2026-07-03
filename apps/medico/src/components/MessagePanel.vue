<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { fetchMessageImage, listMessages, postImageMessage, postMessage } from '@/services/messages'
import type { Message } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { ImagePlus, MessageSquare, Send, Video, X } from 'lucide-vue-next'

// `embedded`: usado dentro da sala de teleconsulta — sem moldura/altura próprias, preenche o painel.
const props = defineProps<{ patientId: string; embedded?: boolean }>()
// Abrir a conversa marca as mensagens do responsável como lidas no backend; avisa o pai para o badge.
const emit = defineEmits<{ read: [] }>()

// A conversa se atualiza sozinha enquanto aberta (polling), sem recarregar a página.
const POLL_MS = 5000

const messages = ref<Message[]>([])
const loading = ref(true)
const error = ref('')
const draft = ref('')
const sending = ref(false)

const pane = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

// Imagens já baixadas (messageId → object URL), a imagem escolhida antes de enviar e o lightbox.
const imageUrls = ref<Record<string, string>>({})
const pendingImage = ref<File | null>(null)
const pendingPreview = ref('')
const lightbox = ref('')

let timer: ReturnType<typeof setInterval> | null = null
let refreshing = false

function timeLabel(iso: string): string {
  return formatDateTime(iso)
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

// Rótulo do separador de dia: "Hoje"/"Ontem" ou a data por extenso.
function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (sameDay(d, today)) return 'Hoje'
  if (sameDay(d, yesterday)) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

function isNewDay(index: number): boolean {
  if (index === 0) return true
  return dayLabel(messages.value[index].createdAt) !== dayLabel(messages.value[index - 1].createdAt)
}

// Primeira mensagem de um trecho trocado dentro de uma teleconsulta: abre o divisor da sessão.
function isSessionStart(index: number): boolean {
  const id = messages.value[index].telemedicineSessionId
  if (!id) return false
  return index === 0 || messages.value[index - 1].telemedicineSessionId !== id
}

function sessionLabel(iso: string): string {
  const d = new Date(iso)
  const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `Conversa durante a teleconsulta de ${date} às ${time}`
}

// Baixa as imagens que ainda não estão em cache (o header de auth exige buscar por blob).
function loadImages(list: Message[]) {
  for (const m of list) {
    if (m.hasImage && imageUrls.value[m.id] === undefined) {
      imageUrls.value[m.id] = '' // reserva, evita rebaixar enquanto carrega
      fetchMessageImage(props.patientId, m.id)
        .then((url) => {
          // A imagem cresce o conteúdo ao aparecer: se já estávamos no fim, continua no fim.
          const stick = nearBottom()
          imageUrls.value[m.id] = url
          if (stick) scrollToEnd()
        })
        .catch(() => {
          delete imageUrls.value[m.id]
        })
    }
  }
}

// Só rola até o fim quando o médico já está no fim — não interrompe quem lê o histórico.
function nearBottom(): boolean {
  const el = pane.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight < 80
}

function stickToBottom() {
  const el = pane.value
  if (el) el.scrollTop = el.scrollHeight
}

async function scrollToEnd() {
  await nextTick()
  // Ajustar o scrollTop do próprio painel é mais confiável que scrollIntoView (que mexeria em
  // ancestrais). Uma segunda passada no próximo frame garante o fim exato mesmo quando o layout
  // ainda assenta (animação de entrada das bolhas, fontes, imagens que acabaram de dimensionar).
  stickToBottom()
  requestAnimationFrame(stickToBottom)
}

async function refresh(initial = false) {
  if (refreshing) return
  refreshing = true
  if (initial) {
    loading.value = true
    error.value = ''
  }
  try {
    const stick = initial || nearBottom()
    const prev = messages.value.length
    const data = await listMessages(props.patientId)
    messages.value = data
    // Renderiza o painel antes de rolar: senão o scroll roda com `loading` ainda true (pane fora do
    // DOM) e a conversa abre na primeira mensagem em vez da última.
    if (initial) loading.value = false
    loadImages(data)
    emit('read')
    if (stick && (initial || data.length > prev)) await scrollToEnd()
  } catch {
    if (initial) error.value = 'Não foi possível carregar as mensagens.'
  } finally {
    if (initial) loading.value = false
    refreshing = false
  }
}

function poll() {
  if (!document.hidden) refresh(false)
}

async function submit() {
  if (pendingImage.value) return sendImage()
  const content = draft.value.trim()
  if (!content || sending.value) return
  sending.value = true
  error.value = ''
  try {
    const created = await postMessage(props.patientId, content)
    // Evita duplicar caso um poll concorrente já tenha trazido a mensagem recém-enviada.
    if (!messages.value.some((m) => m.id === created.id)) messages.value.push(created)
    draft.value = ''
    await scrollToEnd()
  } catch {
    error.value = 'Não foi possível enviar a mensagem.'
  } finally {
    sending.value = false
  }
}

async function sendImage() {
  if (!pendingImage.value || sending.value) return
  sending.value = true
  error.value = ''
  try {
    const created = await postImageMessage(
      props.patientId,
      pendingImage.value,
      draft.value.trim() || undefined,
    )
    if (!messages.value.some((m) => m.id === created.id)) messages.value.push(created)
    // Reaproveita o preview local como imagem da bolha, sem rebaixar o que acabou de subir.
    imageUrls.value[created.id] = pendingPreview.value
    pendingImage.value = null
    pendingPreview.value = ''
    draft.value = ''
    await scrollToEnd()
  } catch {
    error.value = 'Não foi possível enviar a imagem.'
  } finally {
    sending.value = false
  }
}

function pickImage() {
  fileInput.value?.click()
}

function onImagePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (pendingPreview.value) URL.revokeObjectURL(pendingPreview.value)
  pendingImage.value = file
  pendingPreview.value = URL.createObjectURL(file)
}

function clearPendingImage() {
  if (pendingPreview.value) URL.revokeObjectURL(pendingPreview.value)
  pendingImage.value = null
  pendingPreview.value = ''
}

function openLightbox(id: string) {
  if (imageUrls.value[id]) lightbox.value = imageUrls.value[id]
}

onMounted(async () => {
  await refresh(true)
  timer = setInterval(poll, POLL_MS)
  document.addEventListener('visibilitychange', poll)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
  document.removeEventListener('visibilitychange', poll)
  Object.values(imageUrls.value).forEach((u) => u && URL.revokeObjectURL(u))
  if (pendingPreview.value) URL.revokeObjectURL(pendingPreview.value)
})
</script>

<template>
  <div
    class="flex flex-col overflow-hidden"
    :class="embedded ? 'h-full bg-surface' : 'surface-card h-[82vh] min-h-[28rem] p-0'"
  >
    <!-- Cabeçalho -->
    <header class="flex items-center gap-2.5 border-b border-line px-5 py-4">
      <div class="flex h-8 w-8 items-center justify-center rounded-control bg-secondary/20">
        <MessageSquare :size="16" class="text-primary-strong" />
      </div>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Mensagens</h2>
        <p class="text-sm text-muted">
          Comunicação segura com o responsável, registrada no prontuário.
        </p>
      </div>
    </header>

    <!-- Carregando -->
    <div v-if="loading" class="flex flex-1 flex-col items-center justify-center gap-3">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <!-- Erro na carga inicial -->
    <div v-else-if="error && !messages.length" class="flex flex-1 items-center justify-center px-5">
      <p class="text-sm text-ink">{{ error }}</p>
    </div>

    <!-- Conversa -->
    <div
      v-else
      ref="pane"
      class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4"
      role="log"
      aria-live="polite"
      aria-label="Conversa com o responsável"
    >
      <div
        v-if="!messages.length"
        class="flex flex-1 flex-col items-center justify-center gap-3 text-center"
      >
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/15">
          <MessageSquare :size="22" class="text-primary-strong" />
        </div>
        <p class="text-sm text-muted">Nenhuma mensagem ainda.</p>
      </div>

      <!-- Empurra a conversa para a base: a última mensagem fica colada no compositor,
           como num mensageiro, mesmo quando o histórico é curto. -->
      <div v-else class="flex-1" aria-hidden="true" />
      <template v-for="(m, i) in messages" :key="m.id">
        <div v-if="isNewDay(i)" class="flex justify-center py-1">
          <span class="rounded-pill bg-surface-muted px-3 py-1 text-xs font-medium text-muted">
            {{ dayLabel(m.createdAt) }}
          </span>
        </div>
        <div v-if="isSessionStart(i)" class="flex justify-center py-1.5">
          <span
            class="tint-blue inline-flex items-center gap-1.5 rounded-pill border border-primary/25 px-3 py-1 text-xs font-medium text-primary-strong"
          >
            <Video :size="13" />
            {{ sessionLabel(m.createdAt) }}
          </span>
        </div>
        <div
          class="flex animate-slide-up"
          :class="m.senderKind === 'CLINIC' ? 'justify-end' : 'justify-start'"
        >
          <div
            class="max-w-[80%] rounded-card px-4 py-2.5 shadow-soft"
            :class="
              m.senderKind === 'CLINIC'
                ? 'gradient-primary text-white'
                : 'border border-line bg-surface text-ink'
            "
          >
            <div class="mb-0.5 flex items-center gap-2">
              <span
                class="text-xs font-semibold"
                :class="m.senderKind === 'CLINIC' ? 'text-white/85' : 'text-primary-strong'"
              >
                {{ m.authorName }}
              </span>
              <span
                v-if="m.senderKind === 'GUARDIAN'"
                class="badge bg-secondary/20 text-primary-strong"
              >
                Responsável
              </span>
            </div>
            <button
              v-if="m.hasImage"
              type="button"
              class="mb-1.5 block overflow-hidden rounded-control"
              @click="openLightbox(m.id)"
            >
              <img
                v-if="imageUrls[m.id]"
                :src="imageUrls[m.id]"
                alt="Imagem enviada na conversa"
                class="max-h-64 cursor-zoom-in rounded-control object-cover"
              />
              <span
                v-else
                class="flex h-32 w-48 items-center justify-center rounded-control bg-black/10 text-xs text-muted"
              >
                carregando imagem…
              </span>
            </button>
            <p v-if="m.content" class="whitespace-pre-wrap text-sm leading-relaxed">
              {{ m.content }}
            </p>
            <p
              class="nums-tabular mt-1 text-[11px]"
              :class="m.senderKind === 'CLINIC' ? 'text-white/70' : 'text-muted'"
            >
              {{ timeLabel(m.createdAt) }}
              <span v-if="m.senderKind === 'CLINIC' && m.readByGuardianAt"> · lida</span>
            </p>
          </div>
        </div>
      </template>
    </div>

    <p v-if="error && messages.length" class="px-5 pt-1 text-xs text-danger">{{ error }}</p>

    <!-- Compositor grudado no rodapé -->
    <footer class="border-t border-line px-4 py-3">
      <div
        v-if="pendingPreview"
        class="mb-2 flex items-center gap-3 rounded-control bg-surface-muted p-2"
      >
        <img
          :src="pendingPreview"
          alt="Prévia da imagem"
          class="h-14 w-14 shrink-0 rounded-control object-cover"
        />
        <span class="flex-1 text-sm text-muted">
          Imagem pronta para enviar. Escreva uma legenda, se quiser.
        </span>
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
          aria-label="Remover imagem"
          @click="clearPendingImage"
        >
          <X :size="15" />
        </button>
      </div>

      <form class="flex items-center gap-2" @submit.prevent="submit">
        <button
          type="button"
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line text-muted transition-smooth hover:border-primary hover:text-primary-strong"
          aria-label="Anexar imagem"
          @click="pickImage"
        >
          <ImagePlus :size="18" />
        </button>
        <input
          ref="fileInput"
          type="file"
          accept="image/png,image/jpeg"
          class="hidden"
          @change="onImagePicked"
        />
        <label for="medico-msg" class="sr-only">Escrever mensagem</label>
        <input
          id="medico-msg"
          v-model="draft"
          maxlength="5000"
          :placeholder="pendingImage ? 'Legenda (opcional)…' : 'Escrever mensagem…'"
          class="flex-1 rounded-control border border-line bg-surface px-4 py-2.5 text-sm transition-smooth focus:border-primary-strong focus:shadow-glow-primary/20 focus:outline-none"
        />
        <button
          class="flex items-center gap-1.5 gradient-primary hover-lift rounded-control px-4 py-2.5 text-sm font-medium text-white shadow-soft disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="sending || (!draft.trim() && !pendingImage)"
        >
          <Send :size="14" />
          Enviar
        </button>
      </form>
    </footer>
  </div>

  <!-- Lightbox (no body, para não ficar preso a transform/overflow de ancestrais) -->
  <Teleport to="body">
    <div
      v-if="lightbox"
      class="fixed inset-0 z-50 flex items-center justify-center bg-shade/80 p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      @click="lightbox = ''"
    >
      <img
        :src="lightbox"
        alt="Imagem da conversa em tamanho cheio"
        class="max-h-full max-w-full rounded-card object-contain shadow-elevated"
      />
    </div>
  </Teleport>
</template>
