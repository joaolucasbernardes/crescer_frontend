<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { createAllergy, deleteAllergy, listAllergies } from '@/services/safety'
import type { Allergy, AllergySeverity } from '@/types/api'
import { formatDate } from '@/utils/format'

const props = defineProps<{ patientId: string }>()
const emit = defineEmits<{ changed: [] }>()

const allergies = ref<Allergy[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const today = new Date().toISOString().slice(0, 10)

const severityLabel: Record<AllergySeverity, string> = {
  MILD: 'Leve',
  MODERATE: 'Moderada',
  SEVERE: 'Grave',
}

const severityTone: Record<AllergySeverity, string> = {
  MILD: 'bg-warning/25 text-ink',
  MODERATE: 'bg-accent/40 text-ink',
  SEVERE: 'bg-danger/30 text-ink',
}

const form = ref<{
  substance: string
  reaction: string
  severity: AllergySeverity
  recordedOn: string
}>({ substance: '', reaction: '', severity: 'MODERATE', recordedOn: today })

async function load() {
  loading.value = true
  error.value = ''
  try {
    allergies.value = await listAllergies(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar as alergias.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  try {
    await createAllergy(props.patientId, {
      substance: form.value.substance,
      reaction: form.value.reaction || undefined,
      severity: form.value.severity,
      recordedOn: form.value.recordedOn,
    })
    form.value = { substance: '', reaction: '', severity: 'MODERATE', recordedOn: today }
    showForm.value = false
    await load()
    emit('changed')
  } catch {
    error.value = 'Não foi possível registrar a alergia.'
  }
}

async function remove(id: string) {
  try {
    await deleteAllergy(props.patientId, id)
    await load()
    emit('changed')
  } catch {
    error.value = 'Não foi possível remover a alergia.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between">
      <h2 class="font-display text-lg font-medium text-ink">Alergias</h2>
      <button
        class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Registrar alergia' }}
      </button>
    </div>

    <form
      v-if="showForm"
      class="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-2"
      @submit.prevent="submit"
    >
      <div class="sm:col-span-2">
        <label class="mb-1 block text-sm text-muted" for="substance">Substância</label>
        <input
          id="substance"
          v-model="form.substance"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <label class="mb-1 block text-sm text-muted" for="reaction">Reação (opcional)</label>
        <input
          id="reaction"
          v-model="form.reaction"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="severity">Gravidade</label>
        <select
          id="severity"
          v-model="form.severity"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        >
          <option value="MILD">Leve</option>
          <option value="MODERATE">Moderada</option>
          <option value="SEVERE">Grave</option>
        </select>
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="recordedOn">Registrada em</label>
        <input
          id="recordedOn"
          v-model="form.recordedOn"
          type="date"
          :max="today"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
          Salvar alergia
        </button>
      </div>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!allergies.length" class="text-muted">Nenhuma alergia registrada.</p>

    <ul v-else class="space-y-2">
      <li
        v-for="a in allergies"
        :key="a.id"
        class="flex items-center justify-between rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
      >
        <div>
          <div class="flex items-center gap-2">
            <span class="font-medium text-ink">{{ a.substance }}</span>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-medium"
              :class="severityTone[a.severity]"
            >
              {{ severityLabel[a.severity] }}
            </span>
          </div>
          <p v-if="a.reaction" class="text-sm text-muted">{{ a.reaction }}</p>
          <p class="nums-tabular text-xs text-muted">
            Registrada em {{ formatDate(a.recordedOn) }}
          </p>
        </div>
        <button class="text-sm text-muted hover:text-danger" @click="remove(a.id)">Remover</button>
      </li>
    </ul>
  </div>
</template>
