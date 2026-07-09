<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { listDoctors, listPatientDoctors, linkDoctor, unlinkDoctor } from '@/services/doctors'
import type { ApiError, Doctor, PatientDoctor } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { AxiosError } from 'axios'
import { Stethoscope, Plus, Trash2, Shield } from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const links = ref<PatientDoctor[]>([])
const doctors = ref<Doctor[]>([])
const loading = ref(true)
const error = ref('')
const selectedDoctorId = ref('')
const saving = ref(false)

// Médicos ainda não vinculados — as opções do seletor de "Adicionar médico".
const available = computed(() => {
  const linked = new Set(links.value.map((l) => l.doctorId))
  return doctors.value.filter((d) => !linked.has(d.id))
})

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [l, d] = await Promise.all([listPatientDoctors(props.patientId), listDoctors()])
    links.value = l
    doctors.value = d
  } catch {
    error.value = 'Não foi possível carregar os médicos.'
  } finally {
    loading.value = false
  }
}

async function add() {
  if (!selectedDoctorId.value) return
  saving.value = true
  error.value = ''
  try {
    await linkDoctor(props.patientId, selectedDoctorId.value)
    selectedDoctorId.value = ''
    await load()
  } catch (e) {
    const err = e as AxiosError<ApiError>
    error.value = err.response?.data?.message ?? 'Não foi possível vincular o médico.'
  } finally {
    saving.value = false
  }
}

async function remove(doctorId: string) {
  error.value = ''
  try {
    await unlinkDoctor(props.patientId, doctorId)
    await load()
  } catch (e) {
    const err = e as AxiosError<ApiError>
    error.value = err.response?.data?.message ?? 'Não foi possível remover o médico.'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="section-icon tint-mint text-primary-strong"><Stethoscope :size="18" /></span>
        <div>
          <h2 class="font-display text-lg font-semibold text-ink">Médicos responsáveis</h2>
          <p class="text-sm text-muted">
            Quem atende a criança. Só estes médicos podem ser escolhidos na agenda dela.
          </p>
        </div>
      </div>
    </div>

    <p class="flex items-start gap-2 rounded-card bg-lavender-soft px-4 py-2.5 text-sm text-ink">
      <Shield :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
      Ao vincular um médico, a criança passa a aparecer para ele como paciente. O paciente mantém
      sempre ao menos um médico responsável.
    </p>

    <!-- Adicionar médico -->
    <div v-if="available.length" class="flex flex-wrap items-end gap-2">
      <div class="min-w-[12rem] flex-1">
        <label class="field-label" for="add-doctor">Adicionar médico</label>
        <select id="add-doctor" v-model="selectedDoctorId" class="field">
          <option value="">Selecione um médico…</option>
          <option v-for="d in available" :key="d.id" :value="d.id">{{ d.name }}</option>
        </select>
      </div>
      <button class="btn-primary" :disabled="!selectedDoctorId || saving" @click="add">
        <Plus :size="16" />
        {{ saving ? 'Vinculando…' : 'Vincular' }}
      </button>
    </div>

    <div
      v-if="error"
      class="rounded-control border border-danger/25 bg-danger-soft px-4 py-2.5 text-sm text-ink"
    >
      {{ error }}
    </div>

    <!-- Estados -->
    <div v-if="loading" class="flex flex-col items-center gap-3 py-12">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <div
      v-else-if="!links.length"
      class="flex flex-col items-center gap-3 py-12 text-center animate-fade-in"
    >
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl tint-mint">
        <Stethoscope :size="24" class="text-primary-strong" />
      </div>
      <div>
        <p class="font-medium text-ink">Nenhum médico vinculado</p>
        <p class="mt-1 text-sm text-muted">Vincule ao menos um médico responsável pela criança.</p>
      </div>
    </div>

    <!-- Lista de médicos vinculados -->
    <ul v-else class="space-y-3">
      <li
        v-for="(l, i) in links"
        :key="l.doctorId"
        class="flex flex-wrap items-center justify-between gap-4 surface-card p-5 animate-slide-up"
        :style="{ animationDelay: `${Math.min(i, 8) * 0.05}s` }"
      >
        <div class="flex min-w-0 items-center gap-3">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-mint-soft text-sm font-semibold text-primary-strong"
          >
            {{ getInitials(l.doctorName) }}
          </div>
          <div class="min-w-0">
            <p class="truncate font-medium text-ink">{{ l.doctorName }}</p>
            <p class="nums-tabular mt-0.5 text-xs text-muted">
              Responsável desde {{ formatDateTime(l.assignedAt) }}
            </p>
          </div>
        </div>
        <button
          class="flex shrink-0 items-center gap-1 rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
          @click="remove(l.doctorId)"
        >
          <Trash2 :size="13" />
          <span class="hidden sm:inline">Remover</span>
        </button>
      </li>
    </ul>
  </div>
</template>
