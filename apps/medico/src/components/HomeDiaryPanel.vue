<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { fetchDiary, reviewDiaryEntry } from '@/services/diary'
import type { DailyRecord, DailyRecordType } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import {
  Baby,
  Check,
  CheckCheck,
  Moon,
  NotebookPen,
  Scale,
  Stethoscope,
  UtensilsCrossed,
} from 'lucide-vue-next'

// Diário de casa (RN-15): tudo aqui foi informado pelo responsável — a origem fica sempre
// visível e o médico apenas carimba a revisão, sem editar o relato.
const props = defineProps<{ patientId: string }>()

const entries = ref<DailyRecord[]>([])
const loading = ref(true)
const error = ref('')
const reviewingId = ref<string | null>(null)

const typeMeta: Record<DailyRecordType, { label: string; icon: typeof Scale; unit?: string }> = {
  WEIGHT: { label: 'Peso', icon: Scale, unit: 'kg' },
  FEVER: { label: 'Febre', icon: Stethoscope, unit: '°C' },
  SLEEP: { label: 'Sono', icon: Moon, unit: 'h' },
  SYMPTOM: { label: 'Sintoma', icon: Stethoscope },
  FEEDING: { label: 'Alimentação', icon: UtensilsCrossed },
  DIAPER: { label: 'Fralda', icon: Baby },
  NOTE: { label: 'Anotação', icon: NotebookPen },
}

const pendingCount = computed(() => entries.value.filter((e) => !e.reviewedAt).length)

function entryValue(r: DailyRecord): string {
  if (r.value == null) return ''
  const unit = typeMeta[r.type].unit ?? ''
  return `${r.value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unit}`.trim()
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    entries.value = await fetchDiary(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar o diário de casa.'
  } finally {
    loading.value = false
  }
}

async function review(r: DailyRecord) {
  reviewingId.value = r.id
  try {
    const updated = await reviewDiaryEntry(props.patientId, r.id)
    const i = entries.value.findIndex((e) => e.id === r.id)
    if (i >= 0) entries.value[i] = updated
  } catch {
    error.value = 'Não foi possível marcar como revisado.'
  } finally {
    reviewingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-primary/12">
          <NotebookPen :size="16" class="text-primary-strong" />
        </div>
        <div>
          <h2 class="font-display text-lg font-semibold text-ink">Diário de casa</h2>
          <p class="text-xs text-muted">
            Registrado pela família — entra no prontuário como "informado pelo responsável".
          </p>
        </div>
      </div>
      <span v-if="pendingCount" class="badge bg-warning-soft text-ink">
        {{ pendingCount }} sem revisão
      </span>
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
      <button class="mt-2 block font-medium text-primary-strong underline" @click="load">
        Tentar de novo
      </button>
    </div>

    <div
      v-else-if="!entries.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <NotebookPen :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">
        A família ainda não registrou nada em casa. Os registros do app aparecem aqui.
      </p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="r in entries"
        :key="r.id"
        class="flex flex-wrap items-start justify-between gap-3 rounded-card border border-line bg-surface px-5 py-4 shadow-soft"
        :class="{ 'border-warning/40': !r.reviewedAt }"
      >
        <div class="flex min-w-0 items-start gap-3">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary/10"
          >
            <component :is="typeMeta[r.type].icon" :size="15" class="text-primary-strong" />
          </div>
          <div class="min-w-0">
            <p class="font-medium text-ink">
              {{ typeMeta[r.type].label }}
              <span v-if="entryValue(r)" class="nums-tabular">· {{ entryValue(r) }}</span>
            </p>
            <p v-if="r.note" class="mt-0.5 text-sm leading-relaxed text-ink-soft">{{ r.note }}</p>
            <p class="nums-tabular mt-1 text-xs text-muted">
              {{ formatDateTime(r.recordedAt) }} · informado por {{ r.guardianName }}
            </p>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <span
            v-if="r.reviewedAt"
            class="badge bg-success-soft text-ink"
            :title="`Revisado por ${r.reviewedByName ?? 'equipe'}`"
          >
            <CheckCheck :size="12" />
            Revisado
          </span>
          <button
            v-else
            class="flex items-center gap-1 rounded-control bg-success/12 px-2.5 py-1.5 text-xs font-medium text-ink transition-smooth hover:bg-success/25 disabled:opacity-50"
            :disabled="reviewingId === r.id"
            @click="review(r)"
          >
            <Check :size="12" />
            {{ reviewingId === r.id ? 'Revisando…' : 'Marcar como revisado' }}
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
