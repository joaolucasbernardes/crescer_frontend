<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getEducationalContent } from '@/services/education'
import type { EducationalContent } from '@/types/api'

const props = defineProps<{ patientId: string }>()

const items = ref<EducationalContent[]>([])
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = await getEducationalContent(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar o conteúdo.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <h2 class="mb-1 font-display text-lg font-medium text-ink">Conteúdo educativo</h2>
    <p class="mb-3 text-sm text-muted">Orientações adequadas à idade atual da criança.</p>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!items.length" class="text-muted">
      Nenhum conteúdo disponível para a idade atual.
    </p>

    <div v-else class="space-y-3">
      <article
        v-for="c in items"
        :key="c.code"
        class="rounded-card border border-line bg-surface p-4 shadow-soft"
      >
        <h3 class="font-display text-base font-medium text-ink">{{ c.title }}</h3>
        <p class="mt-1 whitespace-pre-wrap text-sm text-muted">{{ c.body }}</p>
      </article>
    </div>
  </div>
</template>
