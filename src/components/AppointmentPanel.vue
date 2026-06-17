<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  cancelAppointment,
  completeAppointment,
  confirmAppointment,
  listAppointments,
  scheduleAppointment,
} from '@/services/appointments'
import type { Appointment, AppointmentStatus } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ patientId: string }>()

const appointments = ref<Appointment[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const form = ref<{ scheduledAt: string; reason: string }>({ scheduledAt: '', reason: '' })

const statusLabel: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Agendado',
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
}

const statusTone: Record<AppointmentStatus, string> = {
  SCHEDULED: 'bg-line text-muted',
  CONFIRMED: 'bg-success/25 text-ink',
  CANCELLED: 'bg-danger/25 text-ink',
  COMPLETED: 'bg-highlight/40 text-ink',
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    appointments.value = await listAppointments(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar os agendamentos.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  try {
    await scheduleAppointment(props.patientId, {
      scheduledAt: new Date(form.value.scheduledAt).toISOString(),
      reason: form.value.reason || undefined,
    })
    form.value = { scheduledAt: '', reason: '' }
    showForm.value = false
    await load()
  } catch {
    error.value = 'Não foi possível agendar.'
  }
}

async function act(action: 'confirm' | 'cancel' | 'complete', id: string) {
  try {
    if (action === 'confirm') await confirmAppointment(props.patientId, id)
    if (action === 'cancel') await cancelAppointment(props.patientId, id)
    if (action === 'complete') await completeAppointment(props.patientId, id)
    await load()
  } catch {
    error.value = 'Não foi possível atualizar o agendamento.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between">
      <h2 class="font-display text-lg font-medium text-ink">Agendamentos</h2>
      <button
        class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Novo agendamento' }}
      </button>
    </div>

    <form
      v-if="showForm"
      class="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-2"
      @submit.prevent="submit"
    >
      <div>
        <label class="mb-1 block text-sm text-muted" for="when">Data e hora</label>
        <input
          id="when"
          v-model="form.scheduledAt"
          type="datetime-local"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="reason">Motivo (opcional)</label>
        <input
          id="reason"
          v-model="form.reason"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
          Salvar agendamento
        </button>
      </div>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!appointments.length" class="text-muted">Nenhum agendamento.</p>

    <ul v-else class="space-y-2">
      <li
        v-for="a in appointments"
        :key="a.id"
        class="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
      >
        <div>
          <p class="nums-tabular font-medium text-ink">{{ formatDateTime(a.scheduledAt) }}</p>
          <p v-if="a.reason" class="text-sm text-muted">{{ a.reason }}</p>
        </div>
        <div class="flex items-center gap-2">
          <span
            class="rounded-full px-2.5 py-0.5 text-xs font-medium"
            :class="statusTone[a.status]"
          >
            {{ statusLabel[a.status] }}
          </span>
          <template v-if="a.status === 'SCHEDULED' || a.status === 'CONFIRMED'">
            <button
              v-if="a.status === 'SCHEDULED'"
              class="rounded-control border border-line px-2.5 py-1 text-xs text-ink hover:border-primary"
              @click="act('confirm', a.id)"
            >
              Confirmar
            </button>
            <button
              class="rounded-control border border-line px-2.5 py-1 text-xs text-ink hover:border-primary"
              @click="act('complete', a.id)"
            >
              Concluir
            </button>
            <button
              class="rounded-control border border-line px-2.5 py-1 text-xs text-muted hover:text-danger"
              @click="act('cancel', a.id)"
            >
              Cancelar
            </button>
          </template>
        </div>
      </li>
    </ul>
  </div>
</template>
