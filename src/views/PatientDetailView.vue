<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import AllergyPanel from '@/components/AllergyPanel.vue'
import AppointmentPanel from '@/components/AppointmentPanel.vue'
import AttachmentPanel from '@/components/AttachmentPanel.vue'
import ConsultationsPanel from '@/components/ConsultationsPanel.vue'
import DoseCalculator from '@/components/DoseCalculator.vue'
import EducationPanel from '@/components/EducationPanel.vue'
import GuardianPanel from '@/components/GuardianPanel.vue'
import MessagePanel from '@/components/MessagePanel.vue'
import MilestonePanel from '@/components/MilestonePanel.vue'
import PatientOverview from '@/components/PatientOverview.vue'
import PrescriptionPanel from '@/components/PrescriptionPanel.vue'
import { exportPatientData, getPatient } from '@/services/patients'
import { listAllergies } from '@/services/safety'
import { useAuthStore } from '@/stores/auth'
import type { Allergy, Patient } from '@/types/api'
import { formatAge, formatDate } from '@/utils/format'

const props = defineProps<{ id: string }>()
const auth = useAuthStore()

const patient = ref<Patient | null>(null)
const allergies = ref<Allergy[]>([])
const loading = ref(true)
const error = ref('')
const exporting = ref(false)

async function exportData() {
  exporting.value = true
  try {
    await exportPatientData(props.id)
  } catch {
    error.value = 'Não foi possível exportar os dados.'
  } finally {
    exporting.value = false
  }
}

type TabKey =
  | 'overview'
  | 'records'
  | 'safety'
  | 'prescriptions'
  | 'development'
  | 'appointments'
  | 'guardians'
  | 'messages'
  | 'attachments'
  | 'education'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Resumo' },
  { key: 'records', label: 'Prontuário' },
  { key: 'safety', label: 'Alergias e dose' },
  { key: 'prescriptions', label: 'Prescrições' },
  { key: 'development', label: 'Desenvolvimento' },
  { key: 'appointments', label: 'Agenda' },
  { key: 'guardians', label: 'Responsáveis' },
  { key: 'messages', label: 'Mensagens' },
  { key: 'attachments', label: 'Anexos' },
  { key: 'education', label: 'Conteúdo' },
]
const active = ref<TabKey>('overview')

const ageDays = computed(() => {
  if (!patient.value) return 0
  const [y, m, d] = patient.value.birthDate.split('-').map(Number)
  const birth = new Date(y, m - 1, d)
  return Math.floor((Date.now() - birth.getTime()) / 86_400_000)
})

async function loadAllergies() {
  try {
    allergies.value = await listAllergies(props.id)
  } catch {
    // O alerta de alergia é auxiliar; falha aqui não bloqueia o prontuário.
    allergies.value = []
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    patient.value = await getPatient(props.id)
    await loadAllergies()
  } catch {
    error.value = 'Não foi possível carregar o prontuário.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
// Recarrega ao navegar entre pacientes sem desmontar a view.
watch(() => props.id, load)
</script>

<template>
  <section class="mx-auto max-w-4xl px-6 py-8">
    <router-link to="/patients" class="text-sm text-primary-strong">← Pacientes</router-link>

    <p v-if="loading" class="mt-6 text-muted">Carregando…</p>
    <p v-else-if="error" class="mt-6 rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>

    <div v-else-if="patient" class="mt-4">
      <header class="mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">{{ patient.fullName }}</h1>
          <p class="nums-tabular text-sm text-muted">
            {{ formatDate(patient.birthDate) }} · {{ formatAge(ageDays) }} ·
            {{ patient.sex === 'MALE' ? 'Masculino' : 'Feminino' }}
          </p>
        </div>
        <button
          v-if="auth.isDoctor"
          :disabled="exporting"
          class="shrink-0 rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary disabled:opacity-60"
          @click="exportData"
        >
          {{ exporting ? 'Exportando…' : 'Exportar dados' }}
        </button>
      </header>

      <!-- Alergias sempre visíveis (RN-12). -->
      <div
        v-if="allergies.length"
        class="mb-6 rounded-card bg-danger/15 px-4 py-2 text-sm text-ink"
        role="alert"
      >
        <span class="font-medium">Alergias:</span>
        {{ allergies.map((a) => a.substance).join(', ') }}
      </div>

      <nav class="mb-6 flex flex-wrap gap-2 border-b border-line">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="-mb-px border-b-2 px-3 py-2 text-sm font-medium transition"
          :class="
            active === t.key
              ? 'border-primary-strong text-primary-strong'
              : 'border-transparent text-muted hover:text-ink'
          "
          @click="active = t.key"
        >
          {{ t.label }}
        </button>
      </nav>

      <PatientOverview v-if="active === 'overview'" :patient-id="patient.id" />
      <ConsultationsPanel v-else-if="active === 'records'" :patient-id="patient.id" />
      <div v-else-if="active === 'safety'" class="space-y-8">
        <AllergyPanel :patient-id="patient.id" @changed="loadAllergies" />
        <DoseCalculator :patient-id="patient.id" />
      </div>
      <PrescriptionPanel v-else-if="active === 'prescriptions'" :patient-id="patient.id" />
      <MilestonePanel v-else-if="active === 'development'" :patient-id="patient.id" />
      <AppointmentPanel v-else-if="active === 'appointments'" :patient-id="patient.id" />
      <GuardianPanel v-else-if="active === 'guardians'" :patient-id="patient.id" />
      <MessagePanel v-else-if="active === 'messages'" :patient-id="patient.id" />
      <AttachmentPanel v-else-if="active === 'attachments'" :patient-id="patient.id" />
      <EducationPanel v-else-if="active === 'education'" :patient-id="patient.id" />
    </div>
  </section>
</template>
