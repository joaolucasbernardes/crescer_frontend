<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  deleteAttachment,
  downloadAttachment,
  fetchAttachmentBlob,
  listAttachments,
  uploadAttachment,
} from '@/services/attachments'
import type { Attachment } from '@/types/api'
import {
  UPLOAD_ACCEPT,
  attachmentKind,
  formatFileSize,
  uploadLimitBytes,
  type AttachmentKind,
} from '@/utils/attachments'
import { formatDateTime } from '@/utils/format'
import AttachmentViewer from '@/components/viewer/AttachmentViewer.vue'
import {
  Paperclip,
  Upload,
  Download,
  Trash2,
  FileText,
  Image,
  Film,
  Music,
  File,
  Eye,
} from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const ICONS: Record<AttachmentKind, typeof File> = {
  pdf: FileText,
  image: Image,
  video: Film,
  audio: Music,
  other: File,
}

const items = ref<Attachment[]>([])
const loading = ref(true)
const error = ref('')
const uploading = ref(false)
const uploadProgress = ref<number | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const viewing = ref<number | null>(null)

function iconFor(file: Attachment) {
  return ICONS[attachmentKind(file.contentType)]
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = await listAttachments(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar os anexos.'
  } finally {
    loading.value = false
  }
}

async function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  error.value = ''
  // Checagem antecipada do teto: não faz o médico esperar o envio de um vídeo que será recusado.
  const limit = uploadLimitBytes(file.type)
  if (file.size > limit) {
    error.value = `O arquivo tem ${formatFileSize(file.size)}; o máximo para este tipo é ${formatFileSize(limit)}.`
    input.value = ''
    return
  }
  uploading.value = true
  uploadProgress.value = null
  try {
    await uploadAttachment(props.patientId, file, (ratio) => (uploadProgress.value = ratio))
    await load()
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível enviar o arquivo.'
  } finally {
    uploading.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

function view(index: number) {
  viewing.value = index
}

function loadForViewer(file: Attachment, onProgress: (ratio: number | null) => void) {
  return fetchAttachmentBlob(props.patientId, file, onProgress)
}

function downloadForViewer(file: Attachment) {
  return downloadAttachment(props.patientId, file)
}

async function download(file: Attachment) {
  try {
    await downloadAttachment(props.patientId, file)
  } catch {
    error.value = 'Não foi possível baixar o arquivo.'
  }
}

async function remove(file: Attachment) {
  try {
    await deleteAttachment(props.patientId, file.id)
    await load()
  } catch {
    error.value = 'Não foi possível remover o anexo.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-warning/15"
        >
          <Paperclip :size="16" class="text-primary-strong" />
        </div>
        <div>
          <h2 class="font-display text-lg font-semibold text-ink">Anexos</h2>
          <p class="text-sm text-muted">
            Exames, laudos e imagens (PDF, PNG, JPEG ou WebP, até 10 MB) e vídeos (MP4, MOV ou WebM,
            até 100 MB).
          </p>
        </div>
      </div>
      <button
        :disabled="uploading"
        class="flex shrink-0 items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5 disabled:opacity-60"
        @click="fileInput?.click()"
      >
        <Upload :size="14" />
        <span v-if="!uploading">Enviar arquivo</span>
        <span v-else class="nums-tabular">
          Enviando{{ uploadProgress !== null ? ` ${Math.round(uploadProgress * 100)}%` : '…' }}
        </span>
      </button>
      <input
        ref="fileInput"
        type="file"
        :accept="UPLOAD_ACCEPT"
        class="hidden"
        @change="onFileSelected"
      />
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-12">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <div
      v-else-if="error"
      class="rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <div
      v-else-if="!items.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/12">
        <Paperclip :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhum anexo enviado.</p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(a, i) in items"
        :key="a.id"
        class="flex flex-col gap-3 rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up sm:flex-row sm:items-center sm:justify-between"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <button
          type="button"
          class="group flex min-w-0 items-center gap-3 text-left"
          :aria-label="`Ver ${a.fileName}`"
          @click="view(i)"
        >
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-line/50">
            <component :is="iconFor(a)" :size="16" class="text-muted" />
          </div>
          <div class="min-w-0">
            <p class="truncate font-medium text-ink group-hover:text-primary-strong">
              {{ a.fileName }}
            </p>
            <p class="nums-tabular text-xs text-muted">
              {{ formatFileSize(a.sizeBytes) }} · {{ formatDateTime(a.createdAt) }}
            </p>
          </div>
        </button>
        <div class="flex shrink-0 items-center justify-end gap-2">
          <button
            type="button"
            class="flex items-center gap-1 rounded-control border border-line px-2.5 py-1.5 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5"
            @click="view(i)"
          >
            <Eye :size="13" />
            Ver
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-control bg-primary/10 px-2.5 py-1.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-primary/20"
            @click="download(a)"
          >
            <Download :size="13" />
            Baixar
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-control px-2 py-1.5 text-sm text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
            :aria-label="`Remover ${a.fileName}`"
            @click="remove(a)"
          >
            <Trash2 :size="13" />
          </button>
        </div>
      </li>
    </ul>

    <AttachmentViewer
      v-if="viewing !== null"
      v-model:index="viewing"
      :items="items"
      :load="loadForViewer"
      :download="downloadForViewer"
      @close="viewing = null"
    />
  </div>
</template>
