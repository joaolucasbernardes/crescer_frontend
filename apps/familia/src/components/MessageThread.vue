<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { AxiosError } from 'axios'
import type { Message } from '@crescer/api'
import { fetchMessageImage, fetchMessages, sendMessage } from '@/services/messages'
import { formatDateTime } from '@/utils/format'
import { LoaderCircle, Send, ShieldAlert, Video } from 'lucide-vue-next'

// `embedded`: usado dentro da sala de teleconsulta — esconde o banner de canal assíncrono.
const props = defineProps<{ childId: string; embedded?: boolean }>()
// Abrir a conversa marca as mensagens da equipe como lidas no backend; avisa o pai para zerar o badge.
const emit = defineEmits<{ read: [] }>()

// A conversa se atualiza sozinha: enquanto aberta, rebusca a thread em intervalo curto (polling).
// Simples e stateless, sem abrir nova porta de segurança — adequado a um canal de baixa frequência.
const POLL_MS = 5000

const messages = ref<Message[]>([])
const loading = ref(true)
const error = ref('')
const sendError = ref('')
const draft = ref('')
const sending = ref(false)

const pane = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)

// Imagens já baixadas (messageId → object URL) e a imagem aberta em tela cheia.
const imageUrls = ref<Record<string, string>>({})
const lightbox = ref('')

let timer: ReturnType<typeof setInterval> | null = null
let refreshing = false

// Baixa as imagens que ainda não estão em cache (o header de auth exige buscar por blob).
function loadImages(list: Message[]) {
  for (const m of list) {
    if (m.hasImage && imageUrls.value[m.id] === undefined) {
      imageUrls.value[m.id] = '' // reserva, evita rebaixar enquanto carrega
      fetchMessageImage(props.childId, m.id)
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

function openLightbox(id: string) {
  if (imageUrls.value[id]) lightbox.value = imageUrls.value[id]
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

function messageFrom(e: unknown): string {
  const err = e as AxiosError
  if (err.response?.status === 404) return 'Conversa não encontrada.'
  if (err.response?.status === 401) return 'Sua sessão expirou. Entre novamente.'
  return 'Não foi possível carregar os recados. Verifique a conexão e tente de novo.'
}

// Só rola até o fim quando o usuário já está no fim — não interrompe quem lê o histórico.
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
  // ancestrais). A segunda passada no próximo frame garante o fim exato mesmo se o layout assentar
  // depois (fontes, imagens que acabaram de dimensionar).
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
    const data = await fetchMessages(props.childId)
    messages.value = data
    // Renderiza a conversa antes de rolar: senão o scroll roda com `loading` ainda true (pane fora
    // do DOM) e a conversa abre na primeira mensagem em vez da última.
    if (initial) loading.value = false
    loadImages(data)
    emit('read')
    if (stick && (initial || data.length > prev)) await scrollToEnd()
  } catch (e) {
    if (initial) error.value = messageFrom(e) // durante o polling, falha em silêncio
  } finally {
    if (initial) loading.value = false
    refreshing = false
  }
}

function poll() {
  if (!document.hidden) refresh(false)
}

async function send() {
  const content = draft.value.trim()
  if (!content || sending.value) return
  sending.value = true
  sendError.value = ''
  try {
    const created = await sendMessage(props.childId, content)
    // Evita duplicar caso um poll concorrente já tenha trazido a mensagem recém-enviada.
    if (!messages.value.some((m) => m.id === created.id)) messages.value.push(created)
    draft.value = ''
    await scrollToEnd()
    input.value?.focus()
  } catch (e) {
    sendError.value = messageFrom(e)
  } finally {
    sending.value = false
  }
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
})
</script>

<template>
  <!-- Ocupa a altura que o pai der: banner e formulário fixos, a conversa rola no meio. -->
  <div class="flex h-full min-h-0 flex-col animate-fade-in">
    <!-- Canal assíncrono, não é teleconsulta nem emergência (claude.md §8). -->
    <div
      v-if="!embedded"
      class="mb-3 flex shrink-0 items-start gap-2.5 rounded-card border border-line bg-butter-soft px-4 py-3"
    >
      <ShieldAlert class="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <p class="text-xs leading-relaxed text-ink-soft">
        Canal de recados com o consultório, respondido em horário comercial.
        <strong>Em uma emergência, ligue para o consultório ou vá ao pronto-atendimento.</strong>
      </p>
    </div>

    <!-- Carregando -->
    <div v-if="loading" class="flex flex-1 flex-col items-center justify-center py-10 text-muted">
      <LoaderCircle class="h-6 w-6 animate-spin text-primary" />
      <p class="mt-3 text-sm">Carregando os recados…</p>
    </div>

    <!-- Erro na carga inicial -->
    <div v-else-if="error" class="surface-card p-6 text-center">
      <p class="text-sm text-ink">{{ error }}</p>
      <button class="btn-ghost mt-4" type="button" @click="refresh(true)">Tentar de novo</button>
    </div>

    <template v-else>
      <div
        ref="pane"
        class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1"
        role="log"
        aria-live="polite"
        aria-label="Conversa com o consultório"
      >
        <!-- Conversa curta fica ancorada embaixo, junto do campo de escrever — como num chat. -->
        <div class="flex-1" aria-hidden="true"></div>
        <p v-if="!messages.length" class="surface-card p-6 text-center text-sm text-muted">
          Ainda não há recados. Escreva abaixo para falar com o consultório.
        </p>

        <template v-for="(m, i) in messages" :key="m.id">
          <div v-if="isSessionStart(i)" class="flex justify-center py-0.5">
            <span
              class="tint-blue inline-flex items-center gap-1.5 rounded-pill border border-primary/25 px-3 py-1 text-xs font-medium text-primary-strong"
            >
              <Video class="h-3 w-3" />
              {{ sessionLabel(m.createdAt) }}
            </span>
          </div>
          <div class="flex" :class="m.senderKind === 'GUARDIAN' ? 'justify-end' : 'justify-start'">
            <div
              class="max-w-[82%] rounded-card px-4 py-2.5 shadow-soft"
              :class="
                m.senderKind === 'GUARDIAN'
                  ? 'gradient-primary text-white'
                  : 'border border-line bg-surface text-ink'
              "
            >
              <p
                v-if="m.senderKind === 'CLINIC'"
                class="mb-0.5 text-xs font-semibold text-primary-strong"
              >
                {{ m.authorName }}
              </p>
              <button
                v-if="m.hasImage"
                type="button"
                class="mb-1.5 block overflow-hidden rounded-control"
                @click="openLightbox(m.id)"
              >
                <img
                  v-if="imageUrls[m.id]"
                  :src="imageUrls[m.id]"
                  alt="Imagem enviada pelo consultório"
                  class="max-h-60 cursor-zoom-in rounded-control object-cover"
                />
                <span
                  v-else
                  class="flex h-32 w-44 items-center justify-center rounded-control bg-black/10 text-xs text-muted"
                >
                  carregando imagem…
                </span>
              </button>
              <p v-if="m.content" class="whitespace-pre-wrap text-sm leading-relaxed">
                {{ m.content }}
              </p>
              <p
                class="nums-tabular mt-1 text-[11px]"
                :class="m.senderKind === 'GUARDIAN' ? 'text-white/70' : 'text-muted'"
              >
                {{ formatDateTime(m.createdAt) }}
                <span v-if="m.senderKind === 'GUARDIAN' && m.readByClinicAt"> · lida</span>
              </p>
            </div>
          </div>
        </template>
      </div>

      <form class="mt-3 flex shrink-0 items-end gap-2" @submit.prevent="send">
        <label for="msg-input" class="sr-only">Escrever recado</label>
        <textarea
          id="msg-input"
          ref="input"
          v-model="draft"
          rows="1"
          maxlength="5000"
          placeholder="Escrever recado…"
          class="field max-h-32 flex-1 resize-none"
          @keydown.enter.exact.prevent="send"
        />
        <button
          type="submit"
          class="btn-primary shrink-0"
          :disabled="sending || !draft.trim()"
          aria-label="Enviar recado"
        >
          <LoaderCircle v-if="sending" class="h-4 w-4 animate-spin" />
          <Send v-else class="h-4 w-4" />
          <span>Enviar</span>
        </button>
      </form>
      <p v-if="sendError" class="mt-2 text-xs text-danger">{{ sendError }}</p>
    </template>

    <!-- Imagem em tela cheia (no body, para escapar de transform/overflow de ancestrais). -->
    <Teleport to="body">
      <div
        v-if="lightbox"
        class="fixed inset-0 z-50 flex items-center justify-center bg-shade/80 p-5 backdrop-blur-sm"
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
  </div>
</template>
