<script setup lang="ts">
import { computed, ref } from 'vue'
import { calculateDose } from '@/services/safety'
import { searchMedications } from '@/services/medications'
import type { DoseCalculation } from '@/types/api'
import { formatDate } from '@/utils/format'
import { Calculator, AlertTriangle, Weight, ShieldCheck, Search } from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const form = ref<{
  medicationName: string
  mgPerKg: number | null
  maxSingleDoseMg: number | null
  dosesPerDay: number | null
}>({ medicationName: '', mgPerKg: null, maxSingleDoseMg: null, dosesPerDay: null })

const result = ref<DoseCalculation | null>(null)
const error = ref('')
const loading = ref(false)

// --- Autocomplete do nome (debounced; só sugere, não decide a dose) ---
const suggestions = ref<string[]>([])
const showSuggestions = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | undefined

function onMedInput() {
  showSuggestions.value = true
  result.value = null
  if (searchTimer) clearTimeout(searchTimer)
  const q = form.value.medicationName.trim()
  if (q.length < 2) {
    suggestions.value = []
    return
  }
  searchTimer = setTimeout(async () => {
    try {
      suggestions.value = await searchMedications(q)
    } catch {
      suggestions.value = []
    }
  }, 250)
}

function pickMed(name: string) {
  form.value.medicationName = name
  suggestions.value = []
  showSuggestions.value = false
}

// Dose diária estimada (mg/dia) quando o médico informa quantas doses por dia — só apresentação.
const dailyDoseMg = computed(() => {
  if (!result.value || !form.value.dosesPerDay) return null
  return Math.round(result.value.recommendedDoseMg * form.value.dosesPerDay * 1000) / 1000
})

async function submit() {
  error.value = ''
  result.value = null
  showSuggestions.value = false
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
    <div class="mb-4 flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-control bg-highlight/20">
        <Calculator :size="16" class="text-primary-strong" />
      </div>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Calculadora de dose por peso</h2>
        <p class="text-sm text-muted">
          Usa o peso mais recente do paciente e respeita o teto de segurança informado.
        </p>
      </div>
    </div>

    <form class="surface-card p-5" @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-4">
        <!-- Nome do medicamento com autocomplete -->
        <div class="relative sm:col-span-4">
          <label class="field-label" for="med">Medicamento</label>
          <div class="relative">
            <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Search :size="15" />
            </div>
            <input
              id="med"
              v-model="form.medicationName"
              autocomplete="off"
              placeholder="Digite o nome do medicamento…"
              class="field pl-9"
              @input="onMedInput"
              @focus="showSuggestions = true"
            />
          </div>
          <ul
            v-if="showSuggestions && suggestions.length"
            class="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-control border border-line bg-surface shadow-card"
          >
            <li v-for="name in suggestions" :key="name">
              <button
                type="button"
                class="block w-full px-3 py-2 text-left text-sm text-ink transition-smooth hover:bg-sky-soft"
                @click="pickMed(name)"
              >
                {{ name }}
              </button>
            </li>
          </ul>
          <p class="mt-1 text-xs text-muted">
            Sugestões de nome vêm de base pública (RxTerms/NLM). A dose por kg é sempre sua.
          </p>
        </div>

        <div>
          <label class="field-label" for="mgkg">Dose (mg/kg)</label>
          <input
            id="mgkg"
            v-model.number="form.mgPerKg"
            type="number"
            step="0.01"
            min="0.01"
            required
            class="field nums-tabular"
          />
        </div>
        <div>
          <label class="field-label" for="ceiling">Teto (mg)</label>
          <input
            id="ceiling"
            v-model.number="form.maxSingleDoseMg"
            type="number"
            step="0.01"
            min="0.01"
            required
            class="field nums-tabular"
          />
        </div>
        <div>
          <label class="field-label" for="perday">Doses/dia (opcional)</label>
          <input
            id="perday"
            v-model.number="form.dosesPerDay"
            type="number"
            step="1"
            min="1"
            placeholder="ex.: 3"
            class="field nums-tabular"
          />
        </div>
        <div class="flex items-end">
          <button :disabled="loading" class="btn-primary w-full justify-center disabled:opacity-60">
            <Calculator :size="14" />
            {{ loading ? 'Calculando…' : 'Calcular' }}
          </button>
        </div>
      </div>
    </form>

    <div
      v-if="error"
      class="mt-4 flex items-start gap-2 rounded-card border border-danger/20 bg-danger-soft px-5 py-3 text-sm text-ink animate-slide-up"
    >
      <AlertTriangle :size="16" class="mt-0.5 shrink-0 text-danger" />
      {{ error }}
    </div>

    <div
      v-if="result"
      class="mt-6 rounded-card border border-line bg-surface p-5 shadow-card animate-scale-in"
    >
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span class="inline-flex items-center gap-1.5">
          <Weight :size="14" class="text-primary-strong" />
          Peso usado:
          <span class="nums-tabular font-semibold text-ink">{{ result.weightKg }} kg</span>
        </span>
        <span class="nums-tabular">medido em {{ formatDate(result.weightMeasuredOn) }}</span>
      </div>

      <!-- Memória de cálculo: deixa a conta explícita (peso × mg/kg, com teto). -->
      <p class="nums-tabular mt-2 text-sm text-muted">
        {{ result.weightKg }} kg × {{ result.mgPerKg }} mg/kg
        <span v-if="result.ceilingApplied"> · teto {{ result.maxSingleDoseMg }} mg</span>
      </p>

      <div class="mt-4 flex flex-wrap items-stretch gap-3">
        <div class="flex items-center gap-3 rounded-card bg-primary/8 px-5 py-3">
          <ShieldCheck :size="20" class="text-primary-strong" />
          <div>
            <p class="text-sm text-muted">Dose por administração</p>
            <p class="nums-tabular text-2xl font-semibold text-primary-strong">
              {{ result.recommendedDoseMg }} mg
            </p>
          </div>
        </div>
        <div
          v-if="dailyDoseMg != null"
          class="flex items-center gap-3 rounded-card bg-secondary/20 px-5 py-3"
        >
          <div>
            <p class="text-sm text-muted">Total no dia ({{ form.dosesPerDay }}×)</p>
            <p class="nums-tabular text-2xl font-semibold text-ink">{{ dailyDoseMg }} mg</p>
          </div>
        </div>
      </div>

      <div
        v-if="result.ceilingApplied"
        class="mt-3 flex items-start gap-2 rounded-card bg-warning/15 px-4 py-2.5 text-sm text-ink"
      >
        <AlertTriangle :size="15" class="mt-0.5 shrink-0 text-warning" />
        Teto de segurança aplicado — a dose por peso excederia o máximo informado.
      </div>

      <div
        v-if="result.allergies.length"
        class="mt-4 flex items-start gap-2 rounded-card border border-danger/20 bg-danger-soft px-4 py-3"
      >
        <AlertTriangle :size="15" class="mt-0.5 shrink-0 text-danger" />
        <div>
          <p class="text-sm font-semibold text-ink">Alergias do paciente:</p>
          <ul class="mt-1 list-disc pl-5 text-sm text-ink">
            <li v-for="a in result.allergies" :key="a.id">{{ a.substance }}</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>
