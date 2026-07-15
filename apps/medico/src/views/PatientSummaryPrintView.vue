<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  getGrowthReference,
  getMeasurementSeries,
  getPatient,
  getVaccineStatus,
  listMeasurements,
} from '@/services/patients'
import { listAllergies } from '@/services/safety'
import { getClinicBillingProfile } from '@/services/billing'
import type {
  Allergy,
  ClinicBillingProfile,
  DoseStatus,
  DoseStatusLine,
  GrowthCurve,
  Measurement,
  MeasurementType,
  Patient,
} from '@/types/api'
import GrowthChart from '@/components/GrowthChart.vue'
import { useLightThemeWhileMounted } from '@/composables/theme'
import { formatAge, formatDate } from '@/utils/format'
import { ArrowLeft, Printer } from 'lucide-vue-next'

const props = defineProps<{ id: string }>()
const router = useRouter()

// Documento é papel: força o tema claro (o canvas dos gráficos não obedece CSS).
useLightThemeWhileMounted()

const patient = ref<Patient | null>(null)
const clinic = ref<ClinicBillingProfile | null>(null)
const allergies = ref<Allergy[]>([])
const measurements = ref<Measurement[]>([])
const weightSeries = ref<Measurement[]>([])
const weightReference = ref<GrowthCurve | null>(null)
const heightSeries = ref<Measurement[]>([])
const heightReference = ref<GrowthCurve | null>(null)
const vaccineStatus = ref<DoseStatusLine[]>([])
const loading = ref(true)
const error = ref('')

const measurementLabel: Record<MeasurementType, string> = {
  WEIGHT: 'Peso (kg)',
  HEIGHT: 'Estatura (cm)',
  HEAD_CIRCUMFERENCE: 'Perímetro cefálico (cm)',
  BMI: 'IMC (kg/m²)',
}

const doseStatusLabel: Record<DoseStatus, string> = {
  APPLIED: 'Aplicada',
  SCHEDULED: 'Agendada',
  DUE: 'A fazer',
  OVERDUE: 'Atrasada',
}

const generatedOn = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeStyle: 'short',
}).format(new Date())

const ageDays = computed(() => {
  if (!patient.value) return 0
  const [y, m, d] = patient.value.birthDate.split('-').map(Number)
  return Math.floor((Date.now() - new Date(y, m - 1, d).getTime()) / 86_400_000)
})

// Última medida de cada tipo (a lista já vem das mais recentes para as mais antigas).
const latestMeasurements = computed(() => {
  const seen = new Map<MeasurementType, Measurement>()
  for (const m of measurements.value) {
    if (!seen.has(m.type)) seen.set(m.type, m)
  }
  return [...seen.values()]
})

const overdueCount = computed(
  () => vaccineStatus.value.filter((d) => d.status === 'OVERDUE').length,
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [
      foundPatient,
      foundAllergies,
      allMeasurements,
      weight,
      weightRef,
      height,
      heightRef,
      status,
    ] = await Promise.all([
      getPatient(props.id),
      listAllergies(props.id),
      listMeasurements(props.id),
      getMeasurementSeries(props.id, 'WEIGHT'),
      getGrowthReference(props.id, 'WEIGHT'),
      getMeasurementSeries(props.id, 'HEIGHT'),
      getGrowthReference(props.id, 'HEIGHT'),
      getVaccineStatus(props.id),
    ])
    patient.value = foundPatient
    allergies.value = foundAllergies
    measurements.value = allMeasurements
    weightSeries.value = weight
    weightReference.value = weightRef
    heightSeries.value = height
    heightReference.value = heightRef
    vaccineStatus.value = status
    // Cabeçalho da clínica é desejável, não essencial.
    clinic.value = await getClinicBillingProfile().catch(() => null)
  } catch {
    error.value = 'Não foi possível montar o resumo. Verifique o link e tente de novo.'
  } finally {
    loading.value = false
  }
}

function print() {
  window.print()
}

onMounted(load)
</script>

<template>
  <div class="min-h-svh px-4 py-8">
    <!-- Barra de ações — não sai na impressão -->
    <div class="no-print mx-auto mb-6 flex max-w-3xl items-center justify-between gap-3">
      <button class="btn-ghost" @click="router.push(`/patients/${props.id}`)">
        <ArrowLeft :size="16" />
        Voltar ao paciente
      </button>
      <button v-if="patient" class="btn-primary" @click="print">
        <Printer :size="16" />
        Imprimir / Salvar PDF
      </button>
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-20">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p class="text-sm text-muted">Montando o resumo…</p>
    </div>

    <div
      v-else-if="error"
      class="no-print mx-auto max-w-3xl rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <article
      v-else-if="patient"
      class="relative mx-auto w-full max-w-3xl overflow-hidden rounded-card border border-line bg-white p-8 text-ink shadow-card sm:p-10"
    >
      <!-- Motivo "linha do crescimento" -->
      <svg
        class="pointer-events-none absolute -right-6 -top-6 h-28 w-56 text-primary opacity-20"
        viewBox="0 0 220 100"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 82C40 74 64 24 120 22c46-2 66 30 100 14"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <circle cx="120" cy="22" r="4" fill="currentColor" />
      </svg>

      <!-- Cabeçalho -->
      <header
        class="relative flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6"
      >
        <div class="min-w-0">
          <h1 class="font-display text-2xl font-semibold text-primary-strong">
            {{ clinic?.name ?? 'Crescer' }}
          </h1>
          <p class="mt-1 text-sm text-muted">Resumo do acompanhamento pediátrico</p>
        </div>
        <div class="text-right">
          <p class="text-xs font-semibold uppercase tracking-widest text-muted">Emitido em</p>
          <p class="nums-tabular text-sm text-muted">{{ generatedOn }}</p>
        </div>
      </header>

      <!-- Identificação -->
      <div class="mt-6 rounded-card bg-sky-soft px-4 py-3">
        <p class="text-xs font-semibold uppercase tracking-widest text-muted">Paciente</p>
        <p class="mt-0.5 font-semibold text-ink">
          {{ patient.fullName }}
          <span class="nums-tabular font-normal text-muted">
            — {{ patient.sex === 'MALE' ? 'nascido' : 'nascida' }} em
            {{ formatDate(patient.birthDate) }} ({{ formatAge(ageDays) }})
          </span>
        </p>
      </div>

      <!-- Alergias: sempre visíveis num documento clínico (RN-13) -->
      <section class="mt-6">
        <h2 class="font-display text-lg font-semibold text-ink">Alergias</h2>
        <ul v-if="allergies.length" class="mt-2 space-y-1">
          <li v-for="a in allergies" :key="a.id" class="text-sm text-ink">
            <span class="font-semibold">{{ a.substance }}</span>
            <span v-if="a.reaction" class="text-muted"> — {{ a.reaction }}</span>
          </li>
        </ul>
        <p v-else class="mt-2 text-sm text-muted">Nenhuma alergia registrada.</p>
      </section>

      <!-- Últimas medidas -->
      <section class="mt-6">
        <h2 class="font-display text-lg font-semibold text-ink">Últimas medidas</h2>
        <table v-if="latestMeasurements.length" class="mt-2 w-full text-sm">
          <thead>
            <tr class="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
              <th class="py-1.5 pr-3 font-medium">Medida</th>
              <th class="py-1.5 pr-3 font-medium">Valor</th>
              <th class="py-1.5 pr-3 font-medium">Data</th>
              <th class="py-1.5 font-medium">Percentil</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in latestMeasurements" :key="m.id" class="border-b border-line/60">
              <td class="py-1.5 pr-3">{{ measurementLabel[m.type] }}</td>
              <td class="nums-tabular py-1.5 pr-3 font-medium">{{ m.value }}</td>
              <td class="nums-tabular py-1.5 pr-3">{{ formatDate(m.measuredOn) }}</td>
              <td class="nums-tabular py-1.5">
                {{ m.percentile != null ? `P${m.percentile}` : '—' }}
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="mt-2 text-sm text-muted">Nenhuma medida registrada.</p>
      </section>

      <!-- Curvas de crescimento (OMS) -->
      <section class="mt-6 break-inside-avoid">
        <h2 class="font-display text-lg font-semibold text-ink">Curva de peso por idade</h2>
        <div class="mt-2 rounded-card border border-line p-3">
          <GrowthChart
            :measurements="weightSeries"
            label="Peso (kg)"
            :reference="weightReference"
          />
        </div>
      </section>

      <section class="mt-6 break-inside-avoid">
        <h2 class="font-display text-lg font-semibold text-ink">Curva de estatura por idade</h2>
        <div class="mt-2 rounded-card border border-line p-3">
          <GrowthChart
            :measurements="heightSeries"
            label="Estatura (cm)"
            :reference="heightReference"
          />
        </div>
      </section>

      <!-- Situação vacinal -->
      <section class="mt-6 break-inside-avoid">
        <h2 class="font-display text-lg font-semibold text-ink">
          Situação vacinal
          <span v-if="overdueCount" class="text-sm font-normal text-muted">
            ({{ overdueCount }} dose(s) em atraso)
          </span>
        </h2>
        <table v-if="vaccineStatus.length" class="mt-2 w-full text-sm">
          <thead>
            <tr class="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
              <th class="py-1.5 pr-3 font-medium">Vacina</th>
              <th class="py-1.5 pr-3 font-medium">Dose</th>
              <th class="py-1.5 pr-3 font-medium">Prevista para</th>
              <th class="py-1.5 pr-3 font-medium">Situação</th>
              <th class="py-1.5 font-medium">Aplicada em</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="d in vaccineStatus"
              :key="`${d.vaccineCode}-${d.doseNumber}`"
              class="border-b border-line/60"
            >
              <td class="py-1.5 pr-3">{{ d.vaccineName }}</td>
              <td class="nums-tabular py-1.5 pr-3">{{ d.doseNumber }}ª</td>
              <td class="nums-tabular py-1.5 pr-3">{{ formatDate(d.dueDate) }}</td>
              <td class="py-1.5 pr-3" :class="d.status === 'OVERDUE' ? 'font-semibold' : ''">
                {{ doseStatusLabel[d.status] }}
              </td>
              <td class="nums-tabular py-1.5">
                {{ d.appliedOn ? formatDate(d.appliedOn) : '—' }}
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="mt-2 text-sm text-muted">Sem calendário vacinal calculado.</p>
      </section>

      <!-- Rodapé -->
      <footer class="mt-8 border-t border-line pt-4">
        <p class="text-xs text-muted">
          Documento gerado pelo consultório para acompanhamento. Não substitui o prontuário.
        </p>
      </footer>
    </article>
  </div>
</template>

<style scoped>
.break-inside-avoid {
  break-inside: avoid;
}

@media print {
  .no-print {
    display: none !important;
  }
}
</style>
