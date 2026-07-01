<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  deleteAttachment,
  downloadAttachment,
  listAttachments,
  uploadAttachment,
} from '@/services/attachments'
import type { Attachment } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { Paperclip, Upload, Download, Trash2, FileText, Image, File } from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const items = ref<Attachment[]>([])
const loading = ref(true)
const error = ref('')
const uploading = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getFileIcon(name: string) {
  if (name.match(/\.(png|jpe?g|gif|webp)$/i)) return Image
  if (name.match(/\.pdf$/i)) return FileText
  return File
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
  uploading.value = true
  error.value = ''
  try {
    await uploadAttachment(props.patientId, file)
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
    <div class="mb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-warning/15">
          <Paperclip :size="16" class="text-primary-strong" />
        </div>
        <div>
          <h2 class="font-display text-lg font-semibold text-ink">Anexos</h2>
          <p class="text-sm text-muted">Exames, laudos e imagens (PDF, PNG ou JPEG, até 10 MB).</p>
        </div>
      </div>
      <button
        :disabled="uploading"
        class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5 disabled:opacity-60"
        @click="fileInput?.click()"
      >
        <Upload :size="14" />
        {{ uploading ? 'Enviando…' : 'Enviar arquivo' }}
      </button>
      <input
        ref="fileInput"
        type="file"
        accept="application/pdf,image/png,image/jpeg"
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
        class="flex items-center justify-between rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <div class="flex items-center gap-3">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-line/50">
            <component :is="getFileIcon(a.fileName)" :size="16" class="text-muted" />
          </div>
          <div>
            <p class="font-medium text-ink">{{ a.fileName }}</p>
            <p class="nums-tabular text-xs text-muted">
              {{ formatSize(a.sizeBytes) }} · {{ formatDateTime(a.createdAt) }}
            </p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button
            class="flex items-center gap-1 rounded-control bg-primary/10 px-2.5 py-1.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-primary/20"
            @click="download(a)"
          >
            <Download :size="13" />
            Baixar
          </button>
          <button
            class="flex items-center gap-1 rounded-control px-2 py-1.5 text-sm text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
            @click="remove(a)"
          >
            <Trash2 :size="13" />
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
