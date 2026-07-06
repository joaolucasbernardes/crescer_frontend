<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Room, RoomEvent, Track, setLogLevel, type RemoteTrack } from 'livekit-client'
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  PhoneOff,
  LoaderCircle,
  Maximize,
  Minimize,
  MessageSquare,
  X,
} from 'lucide-vue-next'
import MessagePanel from '@/components/MessagePanel.vue'

// O SDK loga a sinalização no console em nível info; warn evita expor detalhes da sessão.
setLogLevel('warn')

// `patientId` habilita o chat da chamada: é a mesma thread do prontuário (persiste depois — RN-16).
const props = defineProps<{
  serverUrl: string
  token: string
  peerLabel?: string
  patientId?: string
  // Quando definido, o chat é controlado pelo pai (v-model:chat-open) e a sala NÃO desenha o painel
  // interno — o pai o posiciona (ex.: ao lado do vídeo, na aba do médico). Sem isso, overlay interno.
  chatOpen?: boolean
}>()
const emit = defineEmits<{ end: []; 'update:chatOpen': [boolean] }>()

// Chat da chamada = mesma thread do prontuário (persiste depois — RN-16). Interno (overlay, família)
// ou controlado pelo pai (aba do médico), conforme a prop chatOpen esteja definida.
const internalChatOpen = ref(false)
const chatControlled = computed(() => props.chatOpen !== undefined)
const isChatOpen = computed(() => (chatControlled.value ? props.chatOpen! : internalChatOpen.value))
function toggleChat() {
  if (chatControlled.value) emit('update:chatOpen', !props.chatOpen)
  else internalChatOpen.value = !internalChatOpen.value
}

const room = new Room({ adaptiveStream: true, dynacast: true })
const connecting = ref(true)
const error = ref('')
const micOn = ref(true)
const camOn = ref(true)
const remoteConnected = ref(false)

const container = ref<HTMLElement | null>(null)
const localVideo = ref<HTMLVideoElement | null>(null)
const remoteVideo = ref<HTMLVideoElement | null>(null)

// Tela cheia: usa a Fullscreen API quando o navegador deixa; o modo expandido (fixed) é o fallback
// que cobre a viewport onde a API falha (ex.: Safari no iOS não abre <video> em fullscreen).
const expanded = ref(false)

async function toggleExpand() {
  expanded.value = !expanded.value
  try {
    if (expanded.value && container.value && !document.fullscreenElement) {
      await container.value.requestFullscreen()
    } else if (!expanded.value && document.fullscreenElement) {
      await document.exitFullscreen()
    }
  } catch {
    // Sem fullscreen nativo o modo expandido já preenche a tela — nada a fazer.
  }
}

// ESC sai do fullscreen nativo sem passar pelo botão: mantém o estado em sincronia.
function onFullscreenChange() {
  if (!document.fullscreenElement) expanded.value = false
}

function attachLocal() {
  const pub = room.localParticipant.getTrackPublication(Track.Source.Camera)
  if (pub?.videoTrack && localVideo.value) pub.videoTrack.attach(localVideo.value)
}

function onSubscribed(track: RemoteTrack) {
  if (track.kind === Track.Kind.Video && remoteVideo.value) {
    track.attach(remoteVideo.value)
    remoteConnected.value = true
  } else if (track.kind === Track.Kind.Audio) {
    track.attach() // elemento de áudio oculto
  }
}

onMounted(async () => {
  try {
    room.on(RoomEvent.TrackSubscribed, (track) => onSubscribed(track))
    room.on(RoomEvent.ParticipantDisconnected, () => (remoteConnected.value = false))
    await room.connect(props.serverUrl, props.token)
    await room.localParticipant.setCameraEnabled(true)
    await room.localParticipant.setMicrophoneEnabled(true)
    attachLocal()
    room.remoteParticipants.forEach((p) =>
      p.trackPublications.forEach((pub) => {
        if (pub.track) onSubscribed(pub.track as RemoteTrack)
      }),
    )
  } catch {
    error.value = 'Não foi possível conectar à sala. Verifique a câmera/microfone e a conexão.'
  } finally {
    connecting.value = false
  }
  document.addEventListener('fullscreenchange', onFullscreenChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  room.disconnect()
})

async function toggleMic() {
  micOn.value = !micOn.value
  await room.localParticipant.setMicrophoneEnabled(micOn.value)
}
async function toggleCam() {
  camOn.value = !camOn.value
  await room.localParticipant.setCameraEnabled(camOn.value)
  if (camOn.value) attachLocal()
}
function end() {
  room.disconnect()
  emit('end')
}
</script>

<template>
  <!-- O navegador força inset:0 no elemento que entra em fullscreen nativo (UA stylesheet com
       !important): não dá para "encolher" esse elemento. Por isso o alvo do fullscreen é este
       wrapper (some do layout via `contents` fora da tela cheia) e o cartão visual arredondado
       fica num filho, com padding no wrapper criando a moldura igual nos 4 lados. -->
  <div
    ref="container"
    :class="expanded ? 'fixed inset-0 z-[60] flex bg-black p-3 sm:p-6' : 'contents'"
  >
    <div
      class="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-card bg-screen shadow-elevated"
    >
      <!-- Vídeo remoto: ocupa toda a altura que o container der (o pai dimensiona a moldura). -->
      <div class="relative min-h-0 w-full flex-1 bg-screen">
        <video
          ref="remoteVideo"
          class="h-full w-full bg-screen"
          :class="expanded ? 'object-contain' : 'object-cover'"
          autoplay
          playsinline
        ></video>

        <div
          v-if="connecting"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80"
        >
          <LoaderCircle class="h-7 w-7 animate-spin" />
          <p class="text-sm">Conectando à sala…</p>
        </div>
        <div
          v-else-if="error"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white/90"
        >
          <p class="text-sm">{{ error }}</p>
        </div>
        <div
          v-else-if="!remoteConnected"
          class="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white/70"
        >
          <p class="text-sm">Aguardando {{ peerLabel ?? 'o responsável' }} entrar na sala…</p>
        </div>

        <!-- Vídeo local (PiP) -->
        <video
          ref="localVideo"
          class="absolute bottom-3 right-3 h-24 w-36 rounded-control border border-white/20 bg-screen object-cover shadow-soft sm:h-28 sm:w-44"
          autoplay
          playsinline
          muted
        ></video>
      </div>

      <!-- Controles -->
      <div class="flex items-center justify-center gap-3 bg-screen px-4 py-3">
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-full text-white transition-smooth"
          :class="micOn ? 'bg-white/15 hover:bg-white/25' : 'bg-danger'"
          :aria-label="micOn ? 'Desligar microfone' : 'Ligar microfone'"
          @click="toggleMic"
        >
          <Mic v-if="micOn" class="h-5 w-5" />
          <MicOff v-else class="h-5 w-5" />
        </button>
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-full text-white transition-smooth"
          :class="camOn ? 'bg-white/15 hover:bg-white/25' : 'bg-danger'"
          :aria-label="camOn ? 'Desligar câmera' : 'Ligar câmera'"
          @click="toggleCam"
        >
          <VideoIcon v-if="camOn" class="h-5 w-5" />
          <VideoOff v-else class="h-5 w-5" />
        </button>
        <button
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-smooth hover:bg-white/25"
          :aria-label="expanded ? 'Sair da tela cheia' : 'Tela cheia'"
          @click="toggleExpand"
        >
          <Minimize v-if="expanded" class="h-5 w-5" />
          <Maximize v-else class="h-5 w-5" />
        </button>
        <button
          v-if="patientId"
          type="button"
          class="flex h-11 w-11 items-center justify-center rounded-full text-white transition-smooth"
          :class="isChatOpen ? 'bg-primary' : 'bg-white/15 hover:bg-white/25'"
          :aria-label="isChatOpen ? 'Fechar chat' : 'Abrir chat'"
          :aria-pressed="isChatOpen"
          @click="toggleChat"
        >
          <MessageSquare class="h-5 w-5" />
        </button>
        <button
          type="button"
          class="flex items-center gap-2 rounded-full bg-danger px-5 py-2.5 text-sm font-medium text-white transition-smooth hover:opacity-90"
          @click="end"
        >
          <PhoneOff class="h-4 w-4" />
          Encerrar
        </button>
      </div>

      <!-- Chat da chamada: mesma thread do prontuário; desliza sobre o vídeo. -->
      <Transition
        enter-active-class="transition-transform duration-200 motion-reduce:transition-none"
        enter-from-class="translate-x-full"
        leave-active-class="transition-transform duration-200 motion-reduce:transition-none"
        leave-to-class="translate-x-full"
      >
        <aside
          v-if="patientId && isChatOpen && !chatControlled"
          class="absolute inset-y-0 right-0 z-10 flex w-full max-w-sm flex-col border-l border-line bg-surface shadow-elevated"
          aria-label="Chat da teleconsulta"
        >
          <button
            type="button"
            class="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
            aria-label="Fechar chat"
            @click="toggleChat"
          >
            <X class="h-4 w-4" />
          </button>
          <MessagePanel :patient-id="patientId" embedded />
        </aside>
      </Transition>
    </div>
  </div>
</template>
