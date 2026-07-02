<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { listMessages, postMessage } from '@/services/messages'
import type { Message } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { MessageSquare, Send } from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()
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
const listEnd = ref<HTMLElement | null>(null)

let timer: ReturnType<typeof setInterval> | null = null
let refreshing = false

// Só rola até o fim quando o médico já está no fim — não interrompe quem lê o histórico.
function nearBottom(): boolean {
  const el = pane.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight < 80
}

async function scrollToEnd() {
  await nextTick()
  listEnd.value?.scrollIntoView({ block: 'end' })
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

async function send() {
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

onMounted(async () => {
  await refresh(true)
  timer = setInterval(poll, POLL_MS)
  document.addEventListener('visibilitychange', poll)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
  document.removeEventListener('visibilitychange', poll)
})
</script>

<template>
  <div>
    <div class="mb-4 flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-control bg-secondary/20">
        <MessageSquare :size="16" class="text-primary-strong" />
      </div>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Mensagens</h2>
        <p class="text-sm text-muted">
          Comunicação segura com o responsável, registrada no prontuário.
        </p>
      </div>
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-12">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <div
      v-else-if="error && !messages.length"
      class="rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <div
      v-else-if="!messages.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/15">
        <MessageSquare :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhuma mensagem ainda.</p>
    </div>

    <div
      v-else
      ref="pane"
      class="max-h-[58vh] space-y-3 overflow-y-auto pr-1"
      role="log"
      aria-live="polite"
      aria-label="Conversa com o responsável"
    >
      <div
        v-for="(m, i) in messages"
        :key="m.id"
        class="flex animate-slide-up"
        :class="m.senderKind === 'CLINIC' ? 'justify-end' : 'justify-start'"
        :style="{ animationDelay: `${Math.min(i, 8) * 0.04}s` }"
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
          <p class="whitespace-pre-wrap text-sm leading-relaxed">{{ m.content }}</p>
          <p
            class="nums-tabular mt-1 text-[11px]"
            :class="m.senderKind === 'CLINIC' ? 'text-white/70' : 'text-muted'"
          >
            {{ formatDateTime(m.createdAt) }}
            <span v-if="m.senderKind === 'CLINIC' && m.readByGuardianAt"> · lida</span>
          </p>
        </div>
      </div>
      <div ref="listEnd" />
    </div>

    <p v-if="error && messages.length" class="mt-2 text-xs text-danger">{{ error }}</p>

    <form class="mt-6 flex gap-2" @submit.prevent="send">
      <label for="medico-msg" class="sr-only">Escrever mensagem</label>
      <input
        id="medico-msg"
        v-model="draft"
        maxlength="5000"
        placeholder="Escrever mensagem…"
        class="flex-1 rounded-control border border-line bg-surface px-4 py-2.5 text-sm transition-smooth focus:border-primary-strong focus:shadow-glow-primary/20 focus:outline-none"
      />
      <button
        class="flex items-center gap-1.5 gradient-primary hover-lift rounded-control px-4 py-2.5 text-sm font-medium text-white shadow-soft disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="sending || !draft.trim()"
      >
        <Send :size="14" />
        Enviar
      </button>
    </form>
  </div>
</template>
