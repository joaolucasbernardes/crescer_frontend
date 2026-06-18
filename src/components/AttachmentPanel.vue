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
    <div class="mb-3 flex items-center justify-between">
      <h2 class="font-display text-lg font-medium text-ink">Anexos</h2>
      <button
        :disabled="uploading"
        class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary disabled:opacity-60"
        @click="fileInput?.click()"
      >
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

    <p class="mb-3 text-sm text-muted">Exames, laudos e imagens (PDF, PNG ou JPEG, até 10 MB).</p>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!items.length" class="text-muted">Nenhum anexo enviado.</p>

    <ul v-else class="space-y-2">
      <li
        v-for="a in items"
        :key="a.id"
        class="flex items-center justify-between rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
      >
        <div>
          <p class="font-medium text-ink">{{ a.fileName }}</p>
          <p class="nums-tabular text-xs text-muted">
            {{ formatSize(a.sizeBytes) }} · {{ formatDateTime(a.createdAt) }}
          </p>
        </div>
        <div class="flex items-center gap-3">
          <button class="text-sm text-primary-strong hover:underline" @click="download(a)">
            Baixar
          </button>
          <button class="text-sm text-muted hover:text-danger" @click="remove(a)">Remover</button>
        </div>
      </li>
    </ul>
  </div>
</template>
