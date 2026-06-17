<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { listMessages, postMessage } from '@/services/messages'
import type { Message } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ patientId: string }>()

const messages = ref<Message[]>([])
const loading = ref(true)
const error = ref('')
const draft = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    messages.value = await listMessages(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar as mensagens.'
  } finally {
    loading.value = false
  }
}

async function send() {
  const content = draft.value.trim()
  if (!content) return
  try {
    await postMessage(props.patientId, content)
    draft.value = ''
    await load()
  } catch {
    error.value = 'Não foi possível enviar a mensagem.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <h2 class="mb-1 font-display text-lg font-medium text-ink">Mensagens</h2>
    <p class="mb-3 text-sm text-muted">Comunicação segura registrada no prontuário.</p>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!messages.length" class="text-muted">Nenhuma mensagem ainda.</p>

    <ul v-else class="space-y-2">
      <li
        v-for="m in messages"
        :key="m.id"
        class="rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
      >
        <p class="whitespace-pre-wrap text-sm text-ink">{{ m.content }}</p>
        <p class="nums-tabular mt-1 text-xs text-muted">{{ formatDateTime(m.createdAt) }}</p>
      </li>
    </ul>

    <form class="mt-4 flex gap-2" @submit.prevent="send">
      <input
        v-model="draft"
        placeholder="Escrever mensagem…"
        class="flex-1 rounded-control border border-line px-3 py-2 text-sm focus:border-primary-strong focus:outline-none"
      />
      <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
        Enviar
      </button>
    </form>
  </div>
</template>
