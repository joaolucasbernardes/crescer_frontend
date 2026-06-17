<script setup lang="ts">
import { onMounted, ref } from 'vue'
import GrowthChart from '@/components/GrowthChart.vue'
import VaccinePanel from '@/components/VaccinePanel.vue'
import { getMeasurementSeries, getPatient, getVaccineStatus } from '@/services/patients'
import type { DoseStatusLine, Measurement, MeasurementType, Patient } from '@/types/api'

const props = defineProps<{ id: string }>()

const patient = ref<Patient | null>(null)
const weight = ref<Measurement[]>([])
const height = ref<Measurement[]>([])
const vaccines = ref<DoseStatusLine[]>([])
const loading = ref(true)
const error = ref('')

const curveLabels: Record<MeasurementType, string> = {
  WEIGHT: 'Peso (kg)',
  HEIGHT: 'Estatura (cm)',
  HEAD_CIRCUMFERENCE: 'Perímetro cefálico (cm)',
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [p, w, h, v] = await Promise.all([
      getPatient(props.id),
      getMeasurementSeries(props.id, 'WEIGHT'),
      getMeasurementSeries(props.id, 'HEIGHT'),
      getVaccineStatus(props.id),
    ])
    patient.value = p
    weight.value = w
    height.value = h
    vaccines.value = v
  } catch {
    error.value = 'Não foi possível carregar o prontuário.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="mx-auto max-w-4xl px-6 py-8">
    <router-link to="/patients" class="text-sm text-primary-strong">← Pacientes</router-link>

    <p v-if="loading" class="mt-6 text-muted">Carregando…</p>
    <p v-else-if="error" class="mt-6 rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>

    <div v-else-if="patient" class="mt-4 space-y-8">
      <header>
        <h1 class="font-display text-2xl font-semibold text-ink">{{ patient.fullName }}</h1>
        <p class="nums-tabular text-sm text-muted">
          Nascimento: {{ patient.birthDate }} ·
          {{ patient.sex === 'MALE' ? 'Masculino' : 'Feminino' }}
        </p>
      </header>

      <div>
        <h2 class="mb-3 font-display text-lg font-medium text-ink">Curvas de crescimento</h2>
        <div class="grid gap-6 md:grid-cols-2">
          <div class="rounded-card border border-line bg-surface p-4 shadow-soft">
            <h3 class="mb-2 text-sm font-medium text-muted">{{ curveLabels.WEIGHT }}</h3>
            <GrowthChart :measurements="weight" :label="curveLabels.WEIGHT" />
          </div>
          <div class="rounded-card border border-line bg-surface p-4 shadow-soft">
            <h3 class="mb-2 text-sm font-medium text-muted">{{ curveLabels.HEIGHT }}</h3>
            <GrowthChart :measurements="height" :label="curveLabels.HEIGHT" />
          </div>
        </div>
      </div>

      <div>
        <h2 class="mb-3 font-display text-lg font-medium text-ink">Situação vacinal</h2>
        <VaccinePanel :doses="vaccines" />
      </div>
    </div>
  </section>
</template>
