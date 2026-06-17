<script setup lang="ts">
import { ref } from 'vue'
import { calculateDose } from '@/services/safety'
import type { DoseCalculation } from '@/types/api'
import { formatDate } from '@/utils/format'

const props = defineProps<{ patientId: string }>()

const form = ref<{ medicationName: string; mgPerKg: number | null; maxSingleDoseMg: number | null }>(
  { medicationName: '', mgPerKg: null, maxSingleDoseMg: null },
)
const result = ref<DoseCalculation | null>(null)
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  result.value = null
  if (form.value.mgPerKg == null || form.value.maxSingleDoseMg == null) return
  loading.value = true
  try {
    result.value = await calculateDose(props.patientId, {
      medicationName: form.value.medicationName,
      mgPerKg: form.value.mgPerKg,
      maxSingleDoseMg: form.value.maxSingleDoseMg,
    })
  } catch (e) {
    // Sem peso recente o backend recusa o cálculo (RN-11).
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível calcular a dose.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <h2 class="mb-1 font-display text-lg font-medium text-ink">Calculadora de dose por peso</h2>
    <p class="mb-3 text-sm text-muted">
      Usa o peso mais recente do paciente e respeita o teto de segurança informado.
    </p>

    <form
      class="grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-3"
      @submit.prevent="submit"
    >
      <div class="sm:col-span-3">
        <label class="mb-1 block text-sm text-muted" for="med">Medicamento</label>
        <input
          id="med"
          v-model="form.medicationName"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="mgkg">Dose (mg/kg)</label>
        <input
          id="mgkg"
          v-model.number="form.mgPerKg"
          type="number"
          step="0.01"
          min="0.01"
          required
          class="nums-tabular w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="ceiling">Teto (mg)</label>
        <input
          id="ceiling"
          v-model.number="form.maxSingleDoseMg"
          type="number"
          step="0.01"
          min="0.01"
          required
          class="nums-tabular w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="flex items-end">
        <button
          :disabled="loading"
          class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          Calcular
        </button>
      </div>
    </form>

    <p v-if="error" class="mt-3 rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>

    <div
      v-if="result"
      class="mt-4 rounded-card border border-line bg-surface p-4 shadow-soft"
    >
      <p class="text-sm text-muted">
        Peso usado:
        <span class="nums-tabular font-medium text-ink">{{ result.weightKg }} kg</span>
        (medido em {{ formatDate(result.weightMeasuredOn) }})
      </p>
      <p class="mt-2 text-lg">
        Dose recomendada:
        <span class="nums-tabular font-semibold text-primary-strong"
          >{{ result.recommendedDoseMg }} mg</span
        >
      </p>
      <p v-if="result.ceilingApplied" class="mt-1 text-sm text-ink">
        ⚠ Teto de segurança aplicado — a dose por peso excederia o máximo informado.
      </p>

      <div
        v-if="result.allergies.length"
        class="mt-4 rounded-control bg-danger/15 px-3 py-2 text-sm text-ink"
      >
        <p class="font-medium">Alergias do paciente:</p>
        <ul class="mt-1 list-disc pl-5">
          <li v-for="a in result.allergies" :key="a.id">{{ a.substance }}</li>
        </ul>
      </div>
    </div>
  </div>
</template>
