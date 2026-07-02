<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Room, RoomEvent, Track, setLogLevel, type RemoteTrack } from 'livekit-client'
import { Mic, MicOff, Video as VideoIcon, VideoOff, PhoneOff, LoaderCircle } from 'lucide-vue-next'

// O SDK loga a sinalização no console em nível info; warn evita expor detalhes da sessão.
setLogLevel('warn')

const props = defineProps<{ serverUrl: string; token: string; peerLabel?: string }>()
const emit = defineEmits<{ end: [] }>()

const room = new Room({ adaptiveStream: true, dynacast: true })
const connecting = ref(true)
const error = ref('')
const micOn = ref(true)
const camOn = ref(true)
const remoteConnected = ref(false)

const localVideo = ref<HTMLVideoElement | null>(null)
const remoteVideo = ref<HTMLVideoElement | null>(null)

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
})

onBeforeUnmount(() => room.disconnect())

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
  <div class="relative overflow-hidden rounded-card bg-shade shadow-elevated">
    <!-- Vídeo remoto (grande) -->
    <div class="relative aspect-video w-full bg-shade">
      <video
        ref="remoteVideo"
        class="h-full w-full bg-shade object-cover"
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
        class="absolute bottom-3 right-3 h-24 w-36 rounded-control border border-white/20 bg-shade object-cover shadow-soft sm:h-28 sm:w-44"
        autoplay
        playsinline
        muted
      ></video>
    </div>

    <!-- Controles -->
    <div class="flex items-center justify-center gap-3 bg-shade px-4 py-3">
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
        class="flex items-center gap-2 rounded-full bg-danger px-5 py-2.5 text-sm font-medium text-white transition-smooth hover:opacity-90"
        @click="end"
      >
        <PhoneOff class="h-4 w-4" />
        Encerrar
      </button>
    </div>
  </div>
</template>
