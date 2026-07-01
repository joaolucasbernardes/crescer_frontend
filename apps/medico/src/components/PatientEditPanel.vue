<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { updatePatient } from '@/services/patients'
import type { BiologicalSex, Patient } from '@/types/api'
import { IdCard, Check, RotateCcw } from 'lucide-vue-next'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ patient: Patient }>()
const emit = defineEmits<{ updated: [patient: Patient] }>()

const today = new Date().toISOString().slice(0, 10)

const form = reactive<{ fullName: string; birthDate: string; sex: BiologicalSex }>({
  fullName: props.patient.fullName,
  birthDate: props.patient.birthDate,
  sex: props.patient.sex,
})

// Reflete um novo paciente carregado (navegação entre prontuários sem desmontar a view).
watch(
  () => props.patient,
  (p) => {
    form.fullName = p.fullName
    form.birthDate = p.birthDate
    form.sex = p.sex
  },
)

const saving = ref(false)
const saved = ref(false)
const error = ref('')

const dirty = computed(
  () =>
    form.fullName.trim() !== props.patient.fullName ||
    form.birthDate !== props.patient.birthDate ||
    form.sex !== props.patient.sex,
)

function reset() {
  form.fullName = props.patient.fullName
  form.birthDate = props.patient.birthDate
  form.sex = props.patient.sex
  error.value = ''
}

async function submit() {
  if (!dirty.value) return
  saving.value = true
  saved.value = false
  error.value = ''
  try {
    const updated = await updatePatient(props.patient.id, {
      fullName: form.fullName.trim(),
      birthDate: form.birthDate,
      sex: form.sex,
    })
    emit('updated', updated)
    saved.value = true
    setTimeout(() => (saved.value = false), 2500)
  } catch {
    error.value = 'Não foi possível salvar as alterações.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center gap-2.5">
      <span class="section-icon tint-blue text-primary-strong"><IdCard :size="18" /></span>
      <div>
        <h2 class="font-display text-lg font-semibold text-ink">Dados do cadastro</h2>
        <p class="text-sm text-muted">
          Corrija nome, data de nascimento ou sexo se algo foi digitado errado.
        </p>
      </div>
    </div>

    <form class="surface-card p-6" @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label class="field-label" for="edit-name">Nome completo</label>
          <input
            id="edit-name"
            v-model="form.fullName"
            required
            placeholder="Nome da criança"
            class="field"
          />
        </div>
        <div>
          <label class="field-label" for="edit-birth">Data de nascimento</label>
          <input
            id="edit-birth"
            v-model="form.birthDate"
            type="date"
            :max="today"
            required
            class="field nums-tabular"
          />
        </div>
        <div>
          <label class="field-label" for="edit-sex">Sexo</label>
          <select id="edit-sex" v-model="form.sex" class="field">
            <option value="MALE">Masculino</option>
            <option value="FEMALE">Feminino</option>
          </select>
        </div>
      </div>

      <div
        v-if="error"
        class="mt-4 rounded-control border border-danger/25 bg-danger-soft px-4 py-2.5 text-sm text-ink"
      >
        {{ error }}
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-3">
        <button class="btn-primary" :disabled="saving || !dirty">
          {{ saving ? 'Salvando…' : 'Salvar alterações' }}
        </button>
        <button v-if="dirty" type="button" class="btn-ghost" :disabled="saving" @click="reset">
          <RotateCcw :size="14" />
          Descartar
        </button>
        <span
          v-if="saved"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-success animate-fade-in"
        >
          <Check :size="15" />
          Cadastro atualizado
        </span>
      </div>
    </form>

    <p class="nums-tabular px-1 text-xs text-muted">
      Última atualização em {{ formatDateTime(patient.updatedAt) }}
    </p>
  </div>
</template>
