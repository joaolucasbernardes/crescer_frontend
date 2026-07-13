<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AxiosError } from 'axios'
import type { DailyRecord, DailyRecordType } from '@crescer/api'
import { createDiaryEntry, fetchDiary } from '@/services/diary'
import { formatDateTime } from '@/utils/format'
import {
  Baby,
  Check,
  LoaderCircle,
  Moon,
  NotebookPen,
  Plus,
  Scale,
  Send,
  Stethoscope,
  Thermometer,
  UtensilsCrossed,
} from 'lucide-vue-next'

const props = defineProps<{ childId: string; firstName: string }>()

interface TypeMeta {
  label: string
  icon: typeof Scale
  tint: string
  unit?: string
  valueLabel?: string
  min?: number
  max?: number
  step?: string
  notePlaceholder: string
}

// Peso/febre/sono levam número; o resto é relato curto. Espelha a validação do backend.
const typeMeta: Record<DailyRecordType, TypeMeta> = {
  WEIGHT: {
    label: 'Peso',
    icon: Scale,
    tint: 'tint-blue',
    unit: 'kg',
    valueLabel: 'Peso em kg',
    min: 0.3,
    max: 120,
    step: '0.01',
    notePlaceholder: 'Ex.: pesado na farmácia (opcional)',
  },
  FEVER: {
    label: 'Febre',
    icon: Thermometer,
    tint: 'tint-rose',
    unit: '°C',
    valueLabel: 'Temperatura em °C',
    min: 34,
    max: 43,
    step: '0.1',
    notePlaceholder: 'Como a criança estava? Deu remédio? (opcional)',
  },
  SLEEP: {
    label: 'Sono',
    icon: Moon,
    tint: 'tint-lavender',
    unit: 'h',
    valueLabel: 'Horas de sono',
    min: 0,
    max: 24,
    step: '0.5',
    notePlaceholder: 'Ex.: acordou duas vezes à noite (opcional)',
  },
  SYMPTOM: {
    label: 'Sintoma',
    icon: Stethoscope,
    tint: 'tint-peach',
    notePlaceholder: 'Descreva o que você observou',
  },
  FEEDING: {
    label: 'Alimentação',
    icon: UtensilsCrossed,
    tint: 'tint-mint',
    notePlaceholder: 'Ex.: recusou a papinha do almoço',
  },
  DIAPER: {
    label: 'Fralda',
    icon: Baby,
    tint: 'tint-butter',
    notePlaceholder: 'Ex.: evacuação mais mole que o normal',
  },
  NOTE: {
    label: 'Anotação',
    icon: NotebookPen,
    tint: 'tint-blue',
    notePlaceholder: 'O que você quer contar ao pediatra?',
  },
}

const typeKeys = Object.keys(typeMeta) as DailyRecordType[]

const entries = ref<DailyRecord[]>([])
const loading = ref(true)
const loadError = ref(false)

const formOpen = ref(false)
const type = ref<DailyRecordType>('FEVER')
const value = ref('')
const note = ref('')
const recordedAt = ref(nowLocal())
const saving = ref(false)
const savedFlash = ref(false)
const error = ref('')

const meta = computed(() => typeMeta[type.value])
const needsValue = computed(() => !!meta.value.unit)

// datetime-local não aceita ISO com fuso: formata o agora no fuso local, minuto a minuto.
function nowLocal(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

function selectType(t: DailyRecordType) {
  type.value = t
  value.value = ''
  error.value = ''
}

function openForm() {
  formOpen.value = true
  recordedAt.value = nowLocal()
}

async function submit() {
  error.value = ''
  saving.value = true
  try {
    const created = await createDiaryEntry(props.childId, {
      type: type.value,
      value: needsValue.value ? Number(value.value.replace(',', '.')) : undefined,
      note: note.value.trim() || undefined,
      recordedAt: new Date(recordedAt.value).toISOString(),
    })
    entries.value = [created, ...entries.value]
    value.value = ''
    note.value = ''
    formOpen.value = false
    savedFlash.value = true
    setTimeout(() => (savedFlash.value = false), 4000)
  } catch (e) {
    const err = e as AxiosError<{ message?: string }>
    error.value = err.response?.data?.message ?? 'Não foi possível salvar. Tente de novo.'
  } finally {
    saving.value = false
  }
}

function entryValue(r: DailyRecord): string {
  if (r.value == null) return ''
  const unit = typeMeta[r.type].unit ?? ''
  return `${r.value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unit}`.trim()
}

const recentEntries = computed(() => entries.value.slice(0, 8))

async function load() {
  loading.value = true
  loadError.value = false
  try {
    entries.value = await fetchDiary(props.childId)
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section>
    <header class="mb-3 flex items-center gap-2.5">
      <span class="section-icon tint-mint text-primary-strong" aria-hidden="true">
        <NotebookPen class="h-5 w-5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="font-display text-lg font-semibold text-ink">Diário de casa</h2>
        <p class="text-xs text-muted">
          O que você registra aqui chega ao pediatra e prepara a próxima consulta.
        </p>
      </div>
    </header>

    <!-- Confirmação de envio -->
    <p
      v-if="savedFlash"
      class="mb-3 flex items-center gap-2 rounded-control px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft tint-mint animate-fade-in"
      role="status"
    >
      <Check class="h-4 w-4 shrink-0 text-primary-strong" />
      Registrado — o consultório vê como "informado pelo responsável".
    </p>

    <!-- Registrar -->
    <div class="surface-card p-4">
      <button v-if="!formOpen" class="btn-primary min-h-11 w-full" type="button" @click="openForm">
        <Plus class="h-4 w-4" />
        Registrar como foi em casa
      </button>

      <form v-else class="space-y-4" @submit.prevent="submit">
        <!-- Tipo -->
        <div>
          <p class="mb-2 text-xs font-medium text-muted">O que aconteceu?</p>
          <div class="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Tipo de registro">
            <button
              v-for="t in typeKeys"
              :key="t"
              type="button"
              role="radio"
              :aria-checked="type === t"
              class="flex min-h-14 flex-col items-center justify-center gap-1 rounded-control border px-1 py-2 text-[0.65rem] font-medium leading-tight transition-smooth"
              :class="
                type === t
                  ? [typeMeta[t].tint, 'border-white/70 text-primary-strong shadow-soft']
                  : 'border-line bg-surface text-muted'
              "
              @click="selectType(t)"
            >
              <component :is="typeMeta[t].icon" class="h-4 w-4" />
              {{ typeMeta[t].label }}
            </button>
          </div>
        </div>

        <!-- Valor (peso/febre/sono) -->
        <div v-if="needsValue">
          <label class="mb-1 block text-xs font-medium text-muted" for="diary-value">
            {{ meta.valueLabel }}
          </label>
          <div class="relative">
            <input
              id="diary-value"
              v-model="value"
              type="number"
              inputmode="decimal"
              required
              :min="meta.min"
              :max="meta.max"
              :step="meta.step"
              class="field nums-tabular w-full pr-12"
            />
            <span
              class="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted"
            >
              {{ meta.unit }}
            </span>
          </div>
        </div>

        <!-- Nota -->
        <div>
          <label class="mb-1 block text-xs font-medium text-muted" for="diary-note">
            {{ needsValue ? 'Observação' : 'Descrição' }}
          </label>
          <textarea
            id="diary-note"
            v-model="note"
            rows="2"
            maxlength="500"
            :required="!needsValue"
            :placeholder="meta.notePlaceholder"
            class="field min-h-16 w-full resize-none text-sm"
          />
        </div>

        <!-- Quando -->
        <div>
          <label class="mb-1 block text-xs font-medium text-muted" for="diary-when">Quando</label>
          <input
            id="diary-when"
            v-model="recordedAt"
            type="datetime-local"
            required
            :max="nowLocal()"
            class="field nums-tabular w-full"
          />
        </div>

        <div class="flex gap-2">
          <button class="btn-ghost min-h-11 flex-1" type="button" @click="formOpen = false">
            Cancelar
          </button>
          <button class="btn-primary min-h-11 flex-1" type="submit" :disabled="saving">
            <Send class="h-4 w-4" />
            {{ saving ? 'Salvando…' : 'Registrar' }}
          </button>
        </div>

        <p
          v-if="error"
          class="rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink"
          role="alert"
        >
          {{ error }}
        </p>
      </form>
    </div>

    <!-- Últimos registros -->
    <div v-if="loading" class="flex justify-center py-6 text-muted">
      <LoaderCircle class="h-5 w-5 animate-spin text-primary" />
    </div>
    <p v-else-if="loadError" class="surface-card mt-3 p-4 text-center text-sm text-ink">
      Não foi possível carregar o diário agora.
      <button class="mt-2 block w-full text-primary-strong underline" @click="load">
        Tentar de novo
      </button>
    </p>
    <ul v-else-if="recentEntries.length" class="mt-3 space-y-2">
      <li v-for="r in recentEntries" :key="r.id" class="surface-card flex items-start gap-3 p-3.5">
        <span
          class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-primary-strong"
          :class="typeMeta[r.type].tint"
          aria-hidden="true"
        >
          <component :is="typeMeta[r.type].icon" class="h-4 w-4" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium text-ink">
            {{ typeMeta[r.type].label }}
            <span v-if="entryValue(r)" class="nums-tabular">· {{ entryValue(r) }}</span>
          </p>
          <p v-if="r.note" class="mt-0.5 text-xs leading-relaxed text-ink-soft">{{ r.note }}</p>
          <p class="nums-tabular mt-0.5 text-xs text-muted">{{ formatDateTime(r.recordedAt) }}</p>
        </div>
        <span
          v-if="r.reviewedAt"
          class="badge shrink-0 bg-success-soft text-success"
          :title="`Visto pelo consultório`"
        >
          <Check class="h-3 w-3" />
          Visto
        </span>
      </li>
    </ul>
    <p v-else class="surface-card mt-3 p-5 text-center text-sm text-muted">
      Nenhum registro ainda. Peso, febre, sono, alimentação — tudo o que você registrar aqui ajuda o
      pediatra a acompanhar {{ firstName }}.
    </p>
  </section>
</template>
