<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { createAllergy, deleteAllergy, listAllergies } from '@/services/safety'
import type { Allergy, AllergySeverity } from '@/types/api'
import { formatDate } from '@/utils/format'
import { AlertTriangle, Plus, Trash2, ShieldAlert } from 'lucide-vue-next'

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
  MILD: 'bg-warning/20 text-ink',
  MODERATE: 'bg-accent/35 text-ink',
  SEVERE: 'bg-danger/25 text-ink',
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
    <div class="mb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-danger/12">
          <ShieldAlert :size="16" class="text-danger" />
        </div>
        <h2 class="font-display text-lg font-semibold text-ink">Alergias</h2>
      </div>
      <button
        class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5"
        @click="showForm = !showForm"
      >
        <Plus v-if="!showForm" :size="14" />
        {{ showForm ? 'Cancelar' : 'Registrar alergia' }}
      </button>
    </div>

    <div v-if="showForm" class="mb-6 animate-slide-down">
      <form
        class="rounded-card border border-line bg-surface p-5 shadow-card"
        @submit.prevent="submit"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-muted" for="substance"
              >Substância</label
            >
            <input
              id="substance"
              v-model="form.substance"
              required
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-muted" for="reaction"
              >Reação (opcional)</label
            >
            <input
              id="reaction"
              v-model="form.reaction"
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="severity"
              >Gravidade</label
            >
            <select
              id="severity"
              v-model="form.severity"
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            >
              <option value="MILD">Leve</option>
              <option value="MODERATE">Moderada</option>
              <option value="SEVERE">Grave</option>
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="recordedOn"
              >Registrada em</label
            >
            <input
              id="recordedOn"
              v-model="form.recordedOn"
              type="date"
              :max="today"
              required
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
        </div>
        <div class="mt-4">
          <button
            class="gradient-primary hover-lift rounded-control px-5 py-2.5 text-sm font-medium text-white shadow-soft"
          >
            Salvar alergia
          </button>
        </div>
      </form>
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-12">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <div
      v-else-if="error"
      class="rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <div
      v-else-if="!allergies.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/12">
        <ShieldAlert :size="22" class="text-success" />
      </div>
      <p class="text-sm text-muted">Nenhuma alergia registrada.</p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(a, i) in allergies"
        :key="a.id"
        class="flex items-center justify-between rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <div class="flex items-start gap-3">
          <AlertTriangle :size="16" class="mt-0.5 shrink-0 text-danger" />
          <div>
            <div class="flex items-center gap-2">
              <span class="font-medium text-ink">{{ a.substance }}</span>
              <span
                class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="severityTone[a.severity]"
              >
                {{ severityLabel[a.severity] }}
              </span>
            </div>
            <p v-if="a.reaction" class="mt-0.5 text-sm text-muted">{{ a.reaction }}</p>
            <p class="nums-tabular mt-0.5 text-xs text-muted">
              Registrada em {{ formatDate(a.recordedOn) }}
            </p>
          </div>
        </div>
        <button
          class="flex items-center gap-1 rounded-control px-2 py-1.5 text-sm text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
          @click="remove(a.id)"
        >
          <Trash2 :size="13" />
          <span class="hidden sm:inline">Remover</span>
        </button>
      </li>
    </ul>
  </div>
</template>
