<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { AxiosError } from 'axios'
import type { TelemedicineJoin, TelemedicineStatus } from '@crescer/api'
import { fetchTelemedicineStatus, joinTelemedicine } from '@/services/telemedicine'
import { formatDateTime } from '@/utils/format'
const TelemedicineRoom = defineAsyncComponent(() => import('@/components/TelemedicineRoom.vue'))
import { ArrowLeft, LoaderCircle, ShieldAlert, Video } from 'lucide-vue-next'

const props = defineProps<{
  childId: string
  appointmentId: string
  childName?: string
  scheduledAt?: string
}>()
const emit = defineEmits<{ leave: [] }>()

// Versão do TCLE aceito (registrado no backend antes do primeiro acesso — LGPD/§8).
const CONSENT_VERSION = 'tcle-teleconsulta-v1'
const POLL_MS = 4000

const status = ref<TelemedicineStatus | null>(null)
const consent = ref(false)
const joining = ref(false)
const joinInfo = ref<TelemedicineJoin | null>(null)
const error = ref('')
const previewError = ref('')

const previewVideo = ref<HTMLVideoElement | null>(null)
let previewStream: MediaStream | null = null
let timer: ReturnType<typeof setInterval> | null = null

async function startPreview() {
  try {
    previewStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    if (previewVideo.value) previewVideo.value.srcObject = previewStream
  } catch {
    previewError.value =
      'Não foi possível acessar a câmera. Verifique as permissões (a câmera exige uma conexão segura).'
  }
}

function stopPreview() {
  previewStream?.getTracks().forEach((t) => t.stop())
  previewStream = null
}

async function poll() {
  try {
    status.value = (await fetchTelemedicineStatus(props.childId, props.appointmentId)).status
    if (status.value === 'ENDED' || status.value === 'CANCELLED') stopPolling()
  } catch {
    // falha transitória de rede: mantém o último estado conhecido
  }
}

function stopPolling() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

async function enter() {
  if (status.value !== 'LIVE' || !consent.value || joining.value) return
  joining.value = true
  error.value = ''
  try {
    const info = await joinTelemedicine(props.childId, props.appointmentId, CONSENT_VERSION)
    stopPolling()
    stopPreview()
    joinInfo.value = info
  } catch (e) {
    const err = e as AxiosError
    error.value =
      err.response?.status === 409
        ? 'O médico ainda não abriu a sala. Aguarde mais um instante.'
        : 'Não foi possível entrar na consulta. Tente novamente.'
  } finally {
    joining.value = false
  }
}

function onRoomLeave() {
  emit('leave')
}

onMounted(async () => {
  await startPreview()
  await poll()
  timer = setInterval(poll, POLL_MS)
})

onBeforeUnmount(() => {
  stopPolling()
  stopPreview()
})
</script>

<template>
  <TelemedicineRoom
    v-if="joinInfo"
    :server-url="joinInfo.serverUrl"
    :token="joinInfo.token"
    :child-id="props.childId"
    @leave="onRoomLeave"
  />

  <div v-else class="animate-fade-in">
    <header class="mb-4 flex items-center gap-3">
      <button
        class="flex h-10 w-10 items-center justify-center rounded-control border border-line bg-surface text-primary-strong transition-smooth hover:bg-sky-soft"
        type="button"
        aria-label="Voltar"
        @click="emit('leave')"
      >
        <ArrowLeft class="h-5 w-5" />
      </button>
      <div class="min-w-0">
        <h1 class="truncate font-display text-xl font-semibold text-primary-strong">
          Teleconsulta
        </h1>
        <p v-if="scheduledAt" class="nums-tabular text-sm text-muted">
          {{ childName ? childName + ' · ' : '' }}{{ formatDateTime(scheduledAt) }}
        </p>
      </div>
    </header>

    <!-- Prévia da câmera -->
    <div class="overflow-hidden rounded-card bg-shade shadow-soft">
      <div class="relative aspect-[3/4] w-full sm:aspect-video">
        <video
          ref="previewVideo"
          class="h-full w-full bg-shade object-cover"
          autoplay
          playsinline
          muted
        ></video>
        <div
          v-if="previewError"
          class="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white/80"
        >
          {{ previewError }}
        </div>
      </div>
    </div>

    <!-- Situação da sala -->
    <div class="surface-card mt-4 flex items-center gap-3 p-4">
      <LoaderCircle v-if="status !== 'LIVE'" class="h-5 w-5 shrink-0 animate-spin text-primary" />
      <Video v-else class="h-5 w-5 shrink-0 text-success" />
      <p class="text-sm text-ink">
        <template v-if="status === 'LIVE'"
          >O médico entrou. Você já pode iniciar a consulta.</template
        >
        <template v-else-if="status === 'ENDED'">Esta teleconsulta foi encerrada.</template>
        <template v-else-if="status === 'CANCELLED'">Esta teleconsulta foi cancelada.</template>
        <template v-else>Aguardando o(a) médico(a) entrar na sala…</template>
      </p>
    </div>

    <!-- TCLE -->
    <label class="mt-4 flex items-start gap-2.5">
      <input v-model="consent" type="checkbox" class="mt-0.5 h-4 w-4" />
      <span class="text-xs leading-relaxed text-ink-soft">
        Li e concordo com o Termo de Consentimento para atendimento por telemedicina, ciente de que
        a teleconsulta não substitui o atendimento presencial quando este for necessário.
      </span>
    </label>

    <button
      class="btn-primary mt-4 w-full"
      :disabled="status !== 'LIVE' || !consent || joining"
      @click="enter"
    >
      <LoaderCircle v-if="joining" class="h-4 w-4 animate-spin" />
      <Video v-else class="h-4 w-4" />
      Entrar na consulta
    </button>
    <p v-if="error" class="mt-2 text-center text-xs text-danger">{{ error }}</p>

    <div
      class="mt-4 flex items-start gap-2.5 rounded-card border border-line bg-butter-soft px-4 py-3"
    >
      <ShieldAlert class="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <p class="text-xs leading-relaxed text-ink-soft">
        Em uma emergência, não espere pela teleconsulta: ligue para o consultório ou procure um
        pronto-atendimento.
      </p>
    </div>
  </div>
</template>
