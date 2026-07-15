<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getPrescription } from '@/services/prescriptions'
import { getPatient } from '@/services/patients'
import { getClinicBillingProfile } from '@/services/billing'
import type { ClinicBillingProfile, Patient, Prescription } from '@/types/api'
import PrescriptionDocument from '@/components/PrescriptionDocument.vue'
import { useLightThemeWhileMounted } from '@/composables/theme'
import { ArrowLeft, Printer } from 'lucide-vue-next'

const props = defineProps<{ patientId: string; id: string }>()
const router = useRouter()

// Documento é papel: sai claro mesmo com o painel em modo escuro.
useLightThemeWhileMounted()

const prescription = ref<Prescription | null>(null)
const patient = ref<Patient | null>(null)
const clinic = ref<ClinicBillingProfile | null>(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [foundPrescription, foundPatient] = await Promise.all([
      getPrescription(props.patientId, props.id),
      getPatient(props.patientId),
    ])
    prescription.value = foundPrescription
    patient.value = foundPatient
    // Cabeçalho da clínica é desejável, não essencial: sem ele a prescrição ainda imprime.
    clinic.value = await getClinicBillingProfile().catch(() => null)
  } catch {
    error.value = 'Não foi possível carregar a prescrição. Verifique o link e tente de novo.'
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
    <div class="no-print mx-auto mb-6 flex max-w-2xl items-center justify-between gap-3">
      <button class="btn-ghost" @click="router.push(`/patients/${props.patientId}`)">
        <ArrowLeft :size="16" />
        Voltar ao paciente
      </button>
      <button v-if="prescription" class="btn-primary" @click="print">
        <Printer :size="16" />
        Imprimir / Salvar PDF
      </button>
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-20">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p class="text-sm text-muted">Carregando prescrição…</p>
    </div>

    <div
      v-else-if="error"
      class="no-print mx-auto max-w-2xl rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <PrescriptionDocument
      v-else-if="prescription && patient"
      :prescription="prescription"
      :patient="patient"
      :clinic="clinic"
    />
  </div>
</template>

<style scoped>
@media print {
  .no-print {
    display: none !important;
  }
}
</style>
