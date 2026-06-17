<script setup lang="ts">
import { onMounted, ref } from 'vue'
import GrowthChart from '@/components/GrowthChart.vue'
import VaccinePanel from '@/components/VaccinePanel.vue'
import {
  createMeasurement,
  getGrowthReference,
  getMeasurementSeries,
  getVaccineStatus,
  recordVaccine,
} from '@/services/patients'
import { useAuthStore } from '@/stores/auth'
import type { DoseStatusLine, GrowthCurve, Measurement, MeasurementType } from '@/types/api'

const props = defineProps<{ patientId: string }>()
const auth = useAuthStore()

const weight = ref<Measurement[]>([])
const height = ref<Measurement[]>([])
const weightCurve = ref<GrowthCurve | null>(null)
const heightCurve = ref<GrowthCurve | null>(null)
const vaccines = ref<DoseStatusLine[]>([])
const loading = ref(true)
const error = ref('')
const today = new Date().toISOString().slice(0, 10)

const curveLabels: Record<MeasurementType, string> = {
  WEIGHT: 'Peso (kg)',
  HEIGHT: 'Estatura (cm)',
  HEAD_CIRCUMFERENCE: 'Perímetro cefálico (cm)',
}

const showMeasure = ref(false)
const measureForm = ref<{ type: MeasurementType; value: number | null; measuredOn: string }>({
  type: 'WEIGHT',
  value: null,
  measuredOn: today,
})

const showVaccine = ref(false)
const vaccineForm = ref<{
  vaccineCode: string
  doseNumber: number
  appliedOn: string
  lot: string
  manufacturer: string
  applicator: string
}>({ vaccineCode: '', doseNumber: 1, appliedOn: today, lot: '', manufacturer: '', applicator: '' })

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [w, h, wc, hc, v] = await Promise.all([
      getMeasurementSeries(props.patientId, 'WEIGHT'),
      getMeasurementSeries(props.patientId, 'HEIGHT'),
      getGrowthReference(props.patientId, 'WEIGHT'),
      getGrowthReference(props.patientId, 'HEIGHT'),
      getVaccineStatus(props.patientId),
    ])
    weight.value = w
    height.value = h
    weightCurve.value = wc
    heightCurve.value = hc
    vaccines.value = v
  } catch {
    error.value = 'Não foi possível carregar o resumo.'
  } finally {
    loading.value = false
  }
}

async function submitMeasure() {
  if (measureForm.value.value == null) return
  try {
    await createMeasurement(props.patientId, {
      type: measureForm.value.type,
      value: measureForm.value.value,
      measuredOn: measureForm.value.measuredOn,
    })
    measureForm.value = { type: 'WEIGHT', value: null, measuredOn: today }
    showMeasure.value = false
    await load()
  } catch {
    error.value = 'Não foi possível registrar a medida.'
  }
}

async function submitVaccine() {
  try {
    await recordVaccine(props.patientId, {
      vaccineCode: vaccineForm.value.vaccineCode,
      doseNumber: vaccineForm.value.doseNumber,
      appliedOn: vaccineForm.value.appliedOn,
      lot: vaccineForm.value.lot || undefined,
      manufacturer: vaccineForm.value.manufacturer || undefined,
      applicator: vaccineForm.value.applicator || undefined,
    })
    vaccineForm.value = {
      vaccineCode: '',
      doseNumber: 1,
      appliedOn: today,
      lot: '',
      manufacturer: '',
      applicator: '',
    }
    showVaccine.value = false
    await load()
  } catch {
    error.value = 'Não foi possível registrar a dose.'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-8">
    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>

    <template v-else>
      <div>
        <div class="mb-3 flex items-center justify-between">
          <h2 class="font-display text-lg font-medium text-ink">Curvas de crescimento</h2>
          <button
            class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
            @click="showMeasure = !showMeasure"
          >
            {{ showMeasure ? 'Cancelar' : 'Registrar medida' }}
          </button>
        </div>

        <form
          v-if="showMeasure"
          class="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-3"
          @submit.prevent="submitMeasure"
        >
          <div>
            <label class="mb-1 block text-sm text-muted" for="mtype">Medida</label>
            <select
              id="mtype"
              v-model="measureForm.type"
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            >
              <option value="WEIGHT">Peso (kg)</option>
              <option value="HEIGHT">Estatura (cm)</option>
              <option value="HEAD_CIRCUMFERENCE">Perímetro cefálico (cm)</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="mvalue">Valor</label>
            <input
              id="mvalue"
              v-model.number="measureForm.value"
              type="number"
              step="0.01"
              min="0.01"
              required
              class="nums-tabular w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="mdate">Medido em</label>
            <input
              id="mdate"
              v-model="measureForm.measuredOn"
              type="date"
              :max="today"
              required
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div class="sm:col-span-3">
            <button
              class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white"
            >
              Salvar medida
            </button>
          </div>
        </form>

        <div class="grid gap-6 md:grid-cols-2">
          <div class="rounded-card border border-line bg-surface p-4 shadow-soft">
            <h3 class="mb-2 text-sm font-medium text-muted">{{ curveLabels.WEIGHT }}</h3>
            <GrowthChart
              :measurements="weight"
              :reference="weightCurve"
              :label="curveLabels.WEIGHT"
            />
          </div>
          <div class="rounded-card border border-line bg-surface p-4 shadow-soft">
            <h3 class="mb-2 text-sm font-medium text-muted">{{ curveLabels.HEIGHT }}</h3>
            <GrowthChart
              :measurements="height"
              :reference="heightCurve"
              :label="curveLabels.HEIGHT"
            />
          </div>
        </div>
      </div>

      <div>
        <div class="mb-3 flex items-center justify-between">
          <h2 class="font-display text-lg font-medium text-ink">Situação vacinal</h2>
          <button
            v-if="auth.isDoctor"
            class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
            @click="showVaccine = !showVaccine"
          >
            {{ showVaccine ? 'Cancelar' : 'Registrar dose' }}
          </button>
        </div>

        <form
          v-if="showVaccine"
          class="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-3"
          @submit.prevent="submitVaccine"
        >
          <div>
            <label class="mb-1 block text-sm text-muted" for="vcode">Código da vacina</label>
            <input
              id="vcode"
              v-model="vaccineForm.vaccineCode"
              required
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="vdose">Dose</label>
            <input
              id="vdose"
              v-model.number="vaccineForm.doseNumber"
              type="number"
              min="1"
              required
              class="nums-tabular w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="vdate">Aplicada em</label>
            <input
              id="vdate"
              v-model="vaccineForm.appliedOn"
              type="date"
              :max="today"
              required
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="vlot">Lote</label>
            <input
              id="vlot"
              v-model="vaccineForm.lot"
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="vmanu">Fabricante</label>
            <input
              id="vmanu"
              v-model="vaccineForm.manufacturer"
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm text-muted" for="vapp">Aplicador</label>
            <input
              id="vapp"
              v-model="vaccineForm.applicator"
              class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div class="sm:col-span-3">
            <button
              class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white"
            >
              Salvar dose
            </button>
          </div>
        </form>

        <VaccinePanel :doses="vaccines" />
      </div>
    </template>
  </div>
</template>
