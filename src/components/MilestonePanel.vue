<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getMilestoneStatus, recordMilestone, unrecordMilestone } from '@/services/milestones'
import type { MilestoneDomain, MilestoneStatus, MilestoneStatusLine } from '@/types/api'
import { formatDate } from '@/utils/format'
import { Brain, CheckCircle, Clock, AlertTriangle, Check, RotateCcw } from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const lines = ref<MilestoneStatusLine[]>([])
const loading = ref(true)
const error = ref('')
const today = new Date().toISOString().slice(0, 10)
const achievedOn = ref<Record<string, string>>({})
const confirmUnmark = ref<string | null>(null)

const domainLabel: Record<MilestoneDomain, string> = {
  MOTOR: 'Motor',
  LANGUAGE: 'Linguagem',
  SOCIAL: 'Social',
  COGNITIVE: 'Cognitivo',
}

const domainColor: Record<MilestoneDomain, string> = {
  MOTOR: 'bg-primary/12',
  LANGUAGE: 'bg-accent/20',
  SOCIAL: 'bg-secondary/20',
  COGNITIVE: 'bg-highlight/20',
}

const statusLabel: Record<MilestoneStatus, string> = {
  ACHIEVED: 'Atingido',
  ON_TRACK: 'No esperado',
  ATTENTION: 'Atenção',
}

const statusConfig: Record<MilestoneStatus, { bg: string; icon: typeof CheckCircle }> = {
  ACHIEVED: { bg: 'bg-success/20 text-ink', icon: CheckCircle },
  ON_TRACK: { bg: 'bg-line text-muted', icon: Clock },
  ATTENTION: { bg: 'bg-danger/20 text-ink', icon: AlertTriangle },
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

// Reverte um marco marcado por engano.
async function unmark(code: string) {
  try {
    await unrecordMilestone(props.patientId, code)
    confirmUnmark.value = null
    await load()
  } catch {
    error.value = 'Não foi possível desmarcar o marco.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-4 flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-control bg-highlight/20">
        <Brain :size="16" class="text-primary-strong" />
      </div>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Marcos do desenvolvimento</h2>
        <p class="text-sm text-muted">
          Sinalização por idade — não é diagnóstico. "Atenção" indica marco esperado ainda não
          atingido.
        </p>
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

    <div v-else class="space-y-8">
      <div v-for="(items, domain) in grouped" :key="domain" class="animate-slide-up">
        <div class="mb-3 flex items-center gap-2">
          <span
            class="inline-flex h-6 items-center rounded-full px-3 text-xs font-semibold"
            :class="domainColor[domain as MilestoneDomain]"
          >
            {{ domainLabel[domain as MilestoneDomain] }}
          </span>
        </div>
        <ul class="space-y-2">
          <li
            v-for="m in items"
            :key="m.code"
            class="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card"
          >
            <div class="flex items-start gap-3">
              <component
                :is="statusConfig[m.status].icon"
                :size="16"
                class="mt-0.5 shrink-0"
                :class="
                  m.status === 'ACHIEVED'
                    ? 'text-success'
                    : m.status === 'ATTENTION'
                      ? 'text-danger'
                      : 'text-muted'
                "
              />
              <div>
                <p class="text-ink">{{ m.description }}</p>
                <p v-if="m.achievedOn" class="nums-tabular mt-0.5 text-xs text-muted">
                  Atingido em {{ formatDate(m.achievedOn) }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span
                class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="statusConfig[m.status].bg"
              >
                {{ statusLabel[m.status] }}
              </span>
              <template v-if="m.status !== 'ACHIEVED'">
                <input
                  v-model="achievedOn[m.code]"
                  type="date"
                  :max="today"
                  class="nums-tabular rounded-control border border-line px-2 py-1.5 text-xs transition-smooth focus:border-primary-strong focus:outline-none"
                />
                <button
                  class="flex items-center gap-1 rounded-control bg-primary-strong/10 px-3 py-1.5 text-xs font-medium text-primary-strong transition-smooth hover:bg-primary-strong/20"
                  @click="mark(m.code)"
                >
                  <Check :size="12" />
                  Marcar
                </button>
              </template>
              <!-- Atingido: permite reverter um clique errado. -->
              <template v-else>
                <template v-if="confirmUnmark === m.code">
                  <span class="text-xs text-muted">Desmarcar?</span>
                  <button
                    class="rounded-control px-2.5 py-1.5 text-xs font-medium text-danger transition-smooth hover:bg-danger-soft"
                    @click="unmark(m.code)"
                  >
                    Confirmar
                  </button>
                  <button
                    class="rounded-control px-2.5 py-1.5 text-xs text-muted transition-smooth hover:bg-line/60"
                    @click="confirmUnmark = null"
                  >
                    Cancelar
                  </button>
                </template>
                <button
                  v-else
                  class="flex items-center gap-1 rounded-control px-3 py-1.5 text-xs font-medium text-muted transition-smooth hover:bg-line/60 hover:text-ink"
                  @click="confirmUnmark = m.code"
                >
                  <RotateCcw :size="12" />
                  Desmarcar
                </button>
              </template>
            </div>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
