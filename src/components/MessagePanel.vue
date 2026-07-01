<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { listMessages, postMessage } from '@/services/messages'
import type { Message } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { MessageSquare, Send } from 'lucide-vue-next'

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
    <div class="mb-4 flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-control bg-secondary/20">
        <MessageSquare :size="16" class="text-primary-strong" />
      </div>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Mensagens</h2>
        <p class="text-sm text-muted">Comunicação segura registrada no prontuário.</p>
      </div>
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
      v-else-if="!messages.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/15">
        <MessageSquare :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhuma mensagem ainda.</p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(m, i) in messages"
        :key="m.id"
        class="rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <p class="whitespace-pre-wrap text-sm leading-relaxed text-ink">{{ m.content }}</p>
        <p class="nums-tabular mt-2 text-xs text-muted">{{ formatDateTime(m.createdAt) }}</p>
      </li>
    </ul>

    <form class="mt-6 flex gap-2" @submit.prevent="send">
      <input
        v-model="draft"
        placeholder="Escrever mensagem…"
        class="flex-1 rounded-control border border-line bg-surface px-4 py-2.5 text-sm transition-smooth focus:border-primary-strong focus:shadow-glow-primary/20 focus:outline-none"
      />
      <button
        class="flex items-center gap-1.5 gradient-primary hover-lift rounded-control px-4 py-2.5 text-sm font-medium text-white shadow-soft"
      >
        <Send :size="14" />
        Enviar
      </button>
    </form>
  </div>
</template>
