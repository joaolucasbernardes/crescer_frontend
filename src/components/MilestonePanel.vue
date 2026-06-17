<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getMilestoneStatus, recordMilestone } from '@/services/milestones'
import type { MilestoneDomain, MilestoneStatus, MilestoneStatusLine } from '@/types/api'
import { formatDate } from '@/utils/format'

const props = defineProps<{ patientId: string }>()

const lines = ref<MilestoneStatusLine[]>([])
const loading = ref(true)
const error = ref('')
const today = new Date().toISOString().slice(0, 10)
const achievedOn = ref<Record<string, string>>({})

const domainLabel: Record<MilestoneDomain, string> = {
  MOTOR: 'Motor',
  LANGUAGE: 'Linguagem',
  SOCIAL: 'Social',
  COGNITIVE: 'Cognitivo',
}

const statusLabel: Record<MilestoneStatus, string> = {
  ACHIEVED: 'Atingido',
  ON_TRACK: 'No esperado',
  ATTENTION: 'Atenção',
}

const statusTone: Record<MilestoneStatus, string> = {
  ACHIEVED: 'bg-success/25 text-ink',
  ON_TRACK: 'bg-line text-muted',
  ATTENTION: 'bg-danger/25 text-ink',
}

const grouped = computed(() => {
  const map: Record<string, MilestoneStatusLine[]> = {}
  for (const l of lines.value) {
    ;(map[l.domain] ??= []).push(l)
  }
  return map
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    lines.value = await getMilestoneStatus(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar os marcos.'
  } finally {
    loading.value = false
  }
}

async function mark(code: string) {
  const date = achievedOn.value[code] || today
  try {
    await recordMilestone(props.patientId, { milestoneCode: code, achievedOn: date })
    await load()
  } catch {
    error.value = 'Não foi possível registrar o marco.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <h2 class="mb-1 font-display text-lg font-medium text-ink">Marcos do desenvolvimento</h2>
    <p class="mb-3 text-sm text-muted">
      Sinalização por idade — não é diagnóstico. "Atenção" indica marco esperado ainda não atingido.
    </p>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>

    <div v-else class="space-y-6">
      <div v-for="(items, domain) in grouped" :key="domain">
        <h3 class="mb-2 text-sm font-medium text-muted">
          {{ domainLabel[domain as MilestoneDomain] }}
        </h3>
        <ul class="space-y-2">
          <li
            v-for="m in items"
            :key="m.code"
            class="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
          >
            <div>
              <p class="text-ink">{{ m.description }}</p>
              <p v-if="m.achievedOn" class="nums-tabular text-xs text-muted">
                Atingido em {{ formatDate(m.achievedOn) }}
              </p>
            </div>
            <div class="flex items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="statusTone[m.status]"
              >
                {{ statusLabel[m.status] }}
              </span>
              <template v-if="m.status !== 'ACHIEVED'">
                <input
                  v-model="achievedOn[m.code]"
                  type="date"
                  :max="today"
                  class="nums-tabular rounded-control border border-line px-2 py-1 text-xs focus:border-primary-strong focus:outline-none"
                />
                <button
                  class="rounded-control border border-line px-3 py-1 text-xs text-primary-strong hover:border-primary"
                  @click="mark(m.code)"
                >
                  Marcar
                </button>
              </template>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
