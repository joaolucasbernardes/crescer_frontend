<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { getNotifications } from '@/services/notifications'
import type { TelemedicineNotification, UnreadMessageNotification } from '@/types/api'
import { MessageSquare, Video, X } from 'lucide-vue-next'

// Poll folgado: o dock é um lembrete, não um canal em tempo real. Pausa quando a aba está oculta.
const POLL_MS = 20000
// O balão de mensagem some sozinho; o de teleconsulta só fecha no X.
const MESSAGE_TTL_MS = 5000

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const messageToasts = ref<UnreadMessageNotification[]>([])
const teleToasts = ref<TelemedicineNotification[]>([])

// Cada mensagem é avisada uma vez por sessão (senão o balão voltaria a cada poll até ser lida no
// prontuário); cada teleconsulta fechada no X não reaparece enquanto durar a janela.
const seenMessages = new Set<string>()
const dismissedTele = new Set<string>()
const messageTimers = new Map<string, ReturnType<typeof setTimeout>>()

let poll: ReturnType<typeof setInterval> | null = null
let fetching = false

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function scheduleDismiss(id: string) {
  messageTimers.set(
    id,
    setTimeout(() => removeMessage(id), MESSAGE_TTL_MS),
  )
}

function clearTimer(id: string) {
  const t = messageTimers.get(id)
  if (t) {
    clearTimeout(t)
    messageTimers.delete(id)
  }
}

function removeMessage(id: string) {
  messageToasts.value = messageToasts.value.filter((m) => m.messageId !== id)
  clearTimer(id)
}

// Hover segura o balão aberto para o médico ter tempo de ler e clicar.
function pauseMessage(id: string) {
  clearTimer(id)
}
function resumeMessage(id: string) {
  if (messageToasts.value.some((m) => m.messageId === id)) scheduleDismiss(id)
}

function openMessage(m: UnreadMessageNotification) {
  removeMessage(m.messageId)
  router.push(`/patients/${m.patientId}?tab=messages`)
}

function dismissTele(id: string) {
  dismissedTele.add(id)
  teleToasts.value = teleToasts.value.filter((t) => t.appointmentId !== id)
}

function openTele(t: TelemedicineNotification) {
  dismissTele(t.appointmentId)
  router.push('/agenda')
}

async function refresh() {
  if (fetching || !auth.authenticated || route.name === 'login' || document.hidden) return
  fetching = true
  try {
    const data = await getNotifications()
    for (const m of data.unreadMessages) {
      if (seenMessages.has(m.messageId)) continue
      seenMessages.add(m.messageId)
      messageToasts.value.push(m)
      scheduleDismiss(m.messageId)
    }
    // Persistentes: mostra as que ainda estão na janela e não foram fechadas no X.
    teleToasts.value = data.telemedicineToday.filter((t) => !dismissedTele.has(t.appointmentId))
  } catch {
    // Falha em silêncio: o dock é auxiliar e não pode atrapalhar o painel.
  } finally {
    fetching = false
  }
}

function onVisible() {
  if (!document.hidden) refresh()
}

onMounted(() => {
  refresh()
  poll = setInterval(refresh, POLL_MS)
  document.addEventListener('visibilitychange', onVisible)
})

onUnmounted(() => {
  if (poll) clearInterval(poll)
  document.removeEventListener('visibilitychange', onVisible)
  messageTimers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div
    class="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(21rem,calc(100vw-2rem))] flex-col gap-3"
    role="status"
    aria-live="polite"
  >
    <TransitionGroup name="toast">
      <!-- Teleconsulta: persistente, só fecha no X. -->
      <div
        v-for="t in teleToasts"
        :key="'tele-' + t.appointmentId"
        class="pointer-events-auto relative overflow-hidden rounded-card border border-line bg-surface shadow-elevated animate-slide-up"
      >
        <button
          type="button"
          class="flex w-full items-start gap-3 py-3.5 pl-4 pr-9 text-left transition-smooth hover:bg-peach-soft/40"
          @click="openTele(t)"
        >
          <span
            class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-peach-soft text-primary-strong"
          >
            <Video :size="17" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span class="text-sm font-semibold text-ink">Teleconsulta</span>
              <span
                v-if="t.status === 'LIVE'"
                class="rounded-pill bg-success-soft px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-ink"
              >
                ao vivo
              </span>
              <span
                v-else
                class="rounded-pill bg-sky-soft px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-primary-strong"
              >
                sala aberta
              </span>
            </span>
            <span class="mt-0.5 block truncate text-sm text-ink-soft">{{ t.patientName }}</span>
            <span class="nums-tabular mt-0.5 block text-xs text-muted">
              às {{ timeOf(t.scheduledAt) }} · entrar na sala
            </span>
          </span>
        </button>
        <button
          type="button"
          class="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
          aria-label="Dispensar lembrete de teleconsulta"
          @click="dismissTele(t.appointmentId)"
        >
          <X :size="14" />
        </button>
      </div>

      <!-- Mensagem do responsável: some em 5 s; clicar abre a conversa no prontuário. -->
      <div
        v-for="m in messageToasts"
        :key="'msg-' + m.messageId"
        class="pointer-events-auto relative overflow-hidden rounded-card border border-line bg-surface shadow-elevated animate-slide-up"
        @mouseenter="pauseMessage(m.messageId)"
        @mouseleave="resumeMessage(m.messageId)"
      >
        <button
          type="button"
          class="flex w-full items-start gap-3 py-3.5 pl-4 pr-9 text-left transition-smooth hover:bg-sky-soft/40"
          @click="openMessage(m)"
        >
          <span
            class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-sky-soft text-primary-strong"
          >
            <MessageSquare :size="17" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-semibold text-ink">
              Nova mensagem de {{ m.authorName }}
            </span>
            <span class="block truncate text-xs text-muted">{{ m.patientName }}</span>
            <span class="mt-1 line-clamp-2 text-sm text-ink-soft">{{ m.snippet }}</span>
          </span>
        </button>
        <button
          type="button"
          class="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
          aria-label="Dispensar aviso de mensagem"
          @click="removeMessage(m.messageId)"
        >
          <X :size="14" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
/* Saída suave dos balões; a entrada usa a animação do design system (animate-slide-up). */
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(1rem);
}

@media (prefers-reduced-motion: reduce) {
  .toast-leave-active {
    transition: none;
  }
}
</style>
