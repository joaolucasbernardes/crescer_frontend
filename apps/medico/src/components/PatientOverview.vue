<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import GrowthChart from '@/components/GrowthChart.vue'
import {
  createMeasurement,
  deleteMeasurement,
  getGrowthReference,
  getMeasurementSeries,
  listMeasurements,
  updateMeasurement,
} from '@/services/patients'
import type { GrowthCurve, Measurement, MeasurementType } from '@/types/api'
import {
  TrendingUp,
  Plus,
  Ruler,
  Weight,
  Activity,
  Gauge,
  ClipboardList,
  Pencil,
  Trash2,
} from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const weight = ref<Measurement[]>([])
const height = ref<Measurement[]>([])
const head = ref<Measurement[]>([])
const bmi = ref<Measurement[]>([])
const weightCurve = ref<GrowthCurve | null>(null)
const heightCurve = ref<GrowthCurve | null>(null)
const headCurve = ref<GrowthCurve | null>(null)
const bmiCurve = ref<GrowthCurve | null>(null)
const allMeasures = ref<Measurement[]>([])
const loading = ref(true)
const error = ref('')
const today = new Date().toISOString().slice(0, 10)

const curveLabels: Record<MeasurementType, string> = {
  WEIGHT: 'Peso (kg)',
  HEIGHT: 'Estatura (cm)',
  HEAD_CIRCUMFERENCE: 'Perímetro cefálico (cm)',
  BMI: 'IMC (kg/m²)',
}

const measureUnit: Record<MeasurementType, string> = {
  WEIGHT: 'kg',
  HEIGHT: 'cm',
  HEAD_CIRCUMFERENCE: 'cm',
  BMI: 'kg/m²',
}

const measureTint: Record<MeasurementType, string> = {
  WEIGHT: 'bg-sky-soft text-primary-strong',
  HEIGHT: 'bg-mint-soft text-primary-strong',
  HEAD_CIRCUMFERENCE: 'bg-lavender-soft text-primary-strong',
  BMI: 'bg-peach-soft text-primary-strong',
}

function formatMeasureDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const curveIcons: Record<MeasurementType, typeof Weight> = {
  WEIGHT: Weight,
  HEIGHT: Ruler,
  HEAD_CIRCUMFERENCE: Activity,
  BMI: Gauge,
}

// Última medida da série (maior idade) para os tiles de resumo.
function latest(series: Measurement[]): Measurement | null {
  if (!series.length) return null
  return series.reduce((a, b) => (b.ageDays >= a.ageDays ? b : a))
}

const summaryTiles = computed(() => {
  const w = latest(weight.value)
  const h = latest(height.value)
  const hc = latest(allMeasures.value.filter((m) => m.type === 'HEAD_CIRCUMFERENCE'))

  const percentile = (m: Measurement | null) =>
    m?.percentile != null ? `P${Math.round(m.percentile)}` : '—'

  return [
    {
      label: 'Peso atual',
      value: w ? `${w.value} kg` : '—',
      sub: percentile(w),
      icon: Weight,
      tint: 'tint-blue',
    },
    {
      label: 'Estatura atual',
      value: h ? `${h.value} cm` : '—',
      sub: percentile(h),
      icon: Ruler,
      tint: 'tint-mint',
    },
    {
      label: 'Perímetro cefálico',
      value: hc ? `${hc.value} cm` : '—',
      sub: percentile(hc),
      icon: Activity,
      tint: 'tint-lavender',
    },
    {
      label: 'Medidas registradas',
      value: String(allMeasures.value.length),
      sub: 'no prontuário',
      icon: ClipboardList,
      tint: 'tint-peach',
    },
  ]
})

const showMeasure = ref(false)
const editingMeasureId = ref<string | null>(null)
const confirmDeleteId = ref<string | null>(null)
const measureForm = ref<{ type: MeasurementType; value: number | null; measuredOn: string }>({
  type: 'WEIGHT',
  value: null,
  measuredOn: today,
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [w, h, hd, bm, wc, htc, hdc, bmc, all] = await Promise.all([
      getMeasurementSeries(props.patientId, 'WEIGHT'),
      getMeasurementSeries(props.patientId, 'HEIGHT'),
      getMeasurementSeries(props.patientId, 'HEAD_CIRCUMFERENCE'),
      getMeasurementSeries(props.patientId, 'BMI'),
      getGrowthReference(props.patientId, 'WEIGHT'),
      getGrowthReference(props.patientId, 'HEIGHT'),
      getGrowthReference(props.patientId, 'HEAD_CIRCUMFERENCE'),
      getGrowthReference(props.patientId, 'BMI'),
      listMeasurements(props.patientId),
    ])
    weight.value = w
    height.value = h
    head.value = hd
    bmi.value = bm
    weightCurve.value = wc
    heightCurve.value = htc
    headCurve.value = hdc
    bmiCurve.value = bmc
    allMeasures.value = all
  } catch {
    error.value = 'Não foi possível carregar o resumo.'
  } finally {
    loading.value = false
  }
}

function resetMeasureForm() {
  measureForm.value = { type: 'WEIGHT', value: null, measuredOn: today }
  editingMeasureId.value = null
}

function toggleMeasureForm() {
  if (showMeasure.value) {
    showMeasure.value = false
    resetMeasureForm()
  } else {
    resetMeasureForm()
    showMeasure.value = true
  }
}

// Abre o formulário já preenchido para corrigir uma medida lançada com erro.
function startEditMeasure(m: Measurement) {
  editingMeasureId.value = m.id
  measureForm.value = { type: m.type, value: m.value, measuredOn: m.measuredOn }
  confirmDeleteId.value = null
  showMeasure.value = true
}

async function submitMeasure() {
  if (measureForm.value.value == null) return
  const payload = {
    type: measureForm.value.type,
    value: measureForm.value.value,
    measuredOn: measureForm.value.measuredOn,
  }
  try {
    if (editingMeasureId.value) {
      await updateMeasurement(props.patientId, editingMeasureId.value, payload)
    } else {
      await createMeasurement(props.patientId, payload)
    }
    showMeasure.value = false
    resetMeasureForm()
    await load()
  } catch {
    error.value = 'Não foi possível salvar a medida.'
  }
}

async function removeMeasure(id: string) {
  try {
    await deleteMeasurement(props.patientId, id)
    confirmDeleteId.value = null
    await load()
  } catch {
    error.value = 'Não foi possível excluir a medida.'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-10">
    <!-- Loading -->
    <div v-if="loading" class="flex flex-col items-center gap-3 py-16">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando resumo…</p>
    </div>

    <div
      v-else-if="error"
      class="rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <template v-else>
      <!-- Tiles de resumo -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 animate-slide-up">
        <div v-for="t in summaryTiles" :key="t.label" class="stat-tile" :class="t.tint">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-muted">{{ t.label }}</span>
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10 text-primary-strong"
            >
              <component :is="t.icon" :size="14" />
            </span>
          </div>
          <p class="nums-tabular mt-2 font-display text-xl font-semibold text-ink">{{ t.value }}</p>
          <p class="text-xs text-muted">{{ t.sub }}</p>
        </div>
      </div>

      <!-- Curvas de crescimento -->
      <section class="animate-slide-up stagger-1">
        <div class="mb-4 flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="section-icon tint-mint text-primary-strong">
              <TrendingUp :size="16" />
            </span>
            <h2 class="font-display text-lg font-semibold text-ink">Curvas de crescimento</h2>
          </div>
          <button class="btn-ghost" @click="toggleMeasureForm">
            <Plus v-if="!showMeasure" :size="14" />
            {{ showMeasure ? 'Cancelar' : 'Registrar medida' }}
          </button>
        </div>

        <!-- Form de medida (registro e correção) -->
        <div v-if="showMeasure" class="mb-6 animate-slide-down">
          <form class="surface-card p-5" @submit.prevent="submitMeasure">
            <h3 class="mb-4 text-sm font-semibold text-ink">
              {{ editingMeasureId ? 'Corrigir medida' : 'Registrar medida' }}
            </h3>
            <div class="grid gap-4 sm:grid-cols-3">
              <div>
                <label class="mb-1.5 block text-sm font-medium text-muted" for="mtype"
                  >Medida</label
                >
                <select
                  id="mtype"
                  v-model="measureForm.type"
                  class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
                >
                  <option value="WEIGHT">Peso (kg)</option>
                  <option value="HEIGHT">Estatura (cm)</option>
                  <option value="HEAD_CIRCUMFERENCE">Perímetro cefálico (cm)</option>
                </select>
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-muted" for="mvalue"
                  >Valor</label
                >
                <input
                  id="mvalue"
                  v-model.number="measureForm.value"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  class="nums-tabular w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-muted" for="mdate"
                  >Medido em</label
                >
                <input
                  id="mdate"
                  v-model="measureForm.measuredOn"
                  type="date"
                  :max="today"
                  required
                  class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
                />
              </div>
            </div>
            <div class="mt-4 flex items-center gap-3">
              <button class="btn-primary">
                {{ editingMeasureId ? 'Salvar correção' : 'Salvar medida' }}
              </button>
              <button type="button" class="btn-ghost" @click="toggleMeasureForm">Cancelar</button>
            </div>
          </form>
        </div>

        <!-- Gráficos lado a lado -->
        <div class="grid gap-6 md:grid-cols-2">
          <div class="surface-card p-5 hover-lift">
            <div class="mb-3 flex items-center gap-2">
              <component :is="curveIcons.WEIGHT" :size="14" class="text-primary-strong" />
              <h3 class="text-sm font-semibold text-ink">{{ curveLabels.WEIGHT }}</h3>
            </div>
            <GrowthChart
              :measurements="weight"
              :reference="weightCurve"
              :label="curveLabels.WEIGHT"
            />
          </div>
          <div class="surface-card p-5 hover-lift">
            <div class="mb-3 flex items-center gap-2">
              <component :is="curveIcons.HEIGHT" :size="14" class="text-primary-strong" />
              <h3 class="text-sm font-semibold text-ink">{{ curveLabels.HEIGHT }}</h3>
            </div>
            <GrowthChart
              :measurements="height"
              :reference="heightCurve"
              :label="curveLabels.HEIGHT"
            />
          </div>
          <!-- Perímetro cefálico e IMC: relevantes sobretudo nos primeiros anos. -->
          <div class="surface-card p-5 hover-lift">
            <div class="mb-3 flex items-center gap-2">
              <component
                :is="curveIcons.HEAD_CIRCUMFERENCE"
                :size="14"
                class="text-primary-strong"
              />
              <h3 class="text-sm font-semibold text-ink">{{ curveLabels.HEAD_CIRCUMFERENCE }}</h3>
            </div>
            <GrowthChart
              :measurements="head"
              :reference="headCurve"
              :label="curveLabels.HEAD_CIRCUMFERENCE"
            />
          </div>
          <!-- IMC é calculado do peso e da estatura (não é digitado); só aparece onde há os dois. -->
          <div class="surface-card p-5 hover-lift">
            <div class="mb-3 flex items-center gap-2">
              <component :is="curveIcons.BMI" :size="14" class="text-primary-strong" />
              <h3 class="text-sm font-semibold text-ink">{{ curveLabels.BMI }}</h3>
            </div>
            <GrowthChart :measurements="bmi" :reference="bmiCurve" :label="curveLabels.BMI" />
          </div>
        </div>

        <!-- Medidas registradas: permite corrigir um erro de digitação (ex.: 2500 → 25). -->
        <div v-if="allMeasures.length" class="mt-6">
          <h3 class="mb-3 text-sm font-semibold text-ink">Medidas registradas</h3>
          <ul class="space-y-2">
            <li
              v-for="m in allMeasures"
              :key="m.id"
              class="flex flex-wrap items-center gap-x-3 gap-y-2 surface-card px-4 py-3"
            >
              <span class="badge" :class="measureTint[m.type]">{{ curveLabels[m.type] }}</span>
              <span class="nums-tabular font-semibold text-ink">
                {{ m.value }} {{ measureUnit[m.type] }}
              </span>
              <span
                v-if="m.percentile != null"
                class="badge nums-tabular bg-surface-muted text-muted"
              >
                P{{ Math.round(m.percentile) }}
              </span>
              <span class="nums-tabular text-sm text-muted">
                {{ formatMeasureDate(m.measuredOn) }}
              </span>
              <span
                v-if="m.origin === 'REPORTED_BY_GUARDIAN'"
                class="badge bg-butter-soft text-primary-strong"
              >
                informado pelo responsável
              </span>

              <div class="ml-auto flex items-center gap-1">
                <template v-if="confirmDeleteId === m.id">
                  <span class="text-sm text-muted">Excluir esta medida?</span>
                  <button
                    type="button"
                    class="rounded-control px-2.5 py-1.5 text-sm font-medium text-danger transition-smooth hover:bg-danger-soft"
                    @click="removeMeasure(m.id)"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    class="rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-line/60"
                    @click="confirmDeleteId = null"
                  >
                    Cancelar
                  </button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-sky-soft"
                    @click="startEditMeasure(m)"
                  >
                    <Pencil :size="13" />
                    <span class="hidden sm:inline">Corrigir</span>
                  </button>
                  <button
                    type="button"
                    class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
                    @click="confirmDeleteId = m.id"
                  >
                    <Trash2 :size="13" />
                    <span class="hidden sm:inline">Excluir</span>
                  </button>
                </template>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </template>
  </div>
</template>
