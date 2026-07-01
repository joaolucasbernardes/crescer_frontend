<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getEducationalContent } from '@/services/education'
import type { EducationalContent } from '@/types/api'
import { GraduationCap, BookOpen } from 'lucide-vue-next'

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
    <div class="mb-4 flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-control bg-secondary/20">
        <GraduationCap :size="16" class="text-primary-strong" />
      </div>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Conteúdo educativo</h2>
        <p class="text-sm text-muted">Orientações adequadas à idade atual da criança.</p>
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
      v-else-if="!items.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary/12">
        <BookOpen :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhum conteúdo disponível para a idade atual.</p>
    </div>

    <div v-else class="space-y-4">
      <article
        v-for="(c, i) in items"
        :key="c.code"
        class="rounded-card border border-line bg-surface p-5 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <div class="flex items-start gap-3">
          <div
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-secondary/15"
          >
            <BookOpen :size="14" class="text-primary-strong" />
          </div>
          <div>
            <h3 class="font-display text-base font-semibold text-ink">{{ c.title }}</h3>
            <p class="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{{ c.body }}</p>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
