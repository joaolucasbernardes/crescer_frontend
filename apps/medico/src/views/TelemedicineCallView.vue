<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { joinTelemedicine, endTelemedicine } from '@/services/telemedicine'
import type { TelemedicineJoin } from '@/types/api'
import MessagePanel from '@/components/MessagePanel.vue'
import { LoaderCircle, X } from 'lucide-vue-next'

// Vídeo (livekit-client) carregado sob demanda ao entrar na sala.
const TelemedicineRoom = defineAsyncComponent(() => import('@/components/TelemedicineRoom.vue'))

// Aba independente da teleconsulta: identifica a sala pela rota e entra por conta própria (a sessão
// do médico é compartilhada por localStorage na mesma origem). Reentrar é idempotente no backend.
const props = defineProps<{ patientId: string; appointmentId: string }>()
const route = useRoute()
const patientName = (route.query.paciente as string) || ''

const joining = ref(true)
const error = ref('')
const joinInfo = ref<TelemedicineJoin | null>(null)

// Chat da chamada: abre ao lado do vídeo (não sobre ele), ocupando o espaço livre à direita.
const chatOpen = ref(false)

onMounted(async () => {
  if (patientName) document.title = `Teleconsulta · ${patientName}`
  try {
    joinInfo.value = await joinTelemedicine(props.patientId, props.appointmentId)
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível entrar na teleconsulta. Verifique se a consulta está no horário.'
  } finally {
    joining.value = false
  }
})

// Fecha a aba (foi aberta por script, então window.close é permitido).
function leave() {
  window.close()
}

async function onEnd() {
  try {
    await endTelemedicine(props.patientId, props.appointmentId)
  } catch {
    // encerrar no servidor é best-effort; a sala já foi desconectada no cliente
  }
  leave()
}
</script>

<template>
  <div class="flex h-[100dvh] w-full flex-col bg-stage text-white">
    <!-- Barra superior: marca + contexto da chamada -->
    <header class="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <div class="flex items-center gap-2.5">
        <svg class="h-5 w-8 text-sky" viewBox="0 0 48 36" fill="none" aria-hidden="true">
          <path
            d="M2 32C12 30 16 10 26 9c8-1 12 9 20 6"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
          />
          <circle cx="26" cy="9" r="3.5" fill="currentColor" />
        </svg>
        <div class="min-w-0">
          <p class="font-display text-base font-semibold leading-tight">Teleconsulta</p>
          <p v-if="patientName" class="truncate text-xs text-white/60">{{ patientName }}</p>
        </div>
      </div>
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-smooth hover:bg-white/20"
        aria-label="Fechar aba"
        @click="leave"
      >
        <X class="h-5 w-5" />
      </button>
    </header>

    <!-- Palco: vídeo widescreen centralizado, ocupando a janela sem rolagem -->
    <main class="flex min-h-0 flex-1 flex-col px-3 pb-3 sm:px-6 sm:pb-6">
      <div
        v-if="joining"
        class="flex flex-1 flex-col items-center justify-center gap-3 text-white/80"
      >
        <LoaderCircle class="h-7 w-7 animate-spin" />
        <p class="text-sm">Entrando na teleconsulta…</p>
      </div>

      <div
        v-else-if="error"
        class="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <p class="max-w-md text-sm text-white/90">{{ error }}</p>
        <button
          type="button"
          class="rounded-full bg-white/15 px-5 py-2.5 text-sm font-medium text-white transition-smooth hover:bg-white/25"
          @click="leave"
        >
          Fechar aba
        </button>
      </div>

      <!-- Vídeo à esquerda; ao abrir o chat, ele ocupa a coluna livre à direita, sem cobrir o vídeo. -->
      <div v-else-if="joinInfo" class="flex min-h-0 flex-1 gap-3 sm:gap-4">
        <div class="flex min-w-0 flex-1 flex-col" :class="chatOpen ? '' : 'mx-auto max-w-6xl'">
          <TelemedicineRoom
            v-model:chat-open="chatOpen"
            :server-url="joinInfo.serverUrl"
            :token="joinInfo.token"
            :patient-id="props.patientId"
            peer-label="o responsável"
            @end="onEnd"
          />
        </div>
        <aside
          v-if="chatOpen"
          class="relative flex w-full max-w-sm shrink-0 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-elevated"
          aria-label="Chat da teleconsulta"
        >
          <button
            type="button"
            class="absolute right-3 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
            aria-label="Fechar chat"
            @click="chatOpen = false"
          >
            <X class="h-4 w-4" />
          </button>
          <MessagePanel :patient-id="props.patientId" embedded />
        </aside>
      </div>
    </main>
  </div>
</template>
