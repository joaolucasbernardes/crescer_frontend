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
import { CalendarDays, Plus, Clock, CheckCircle, XCircle, CalendarCheck } from 'lucide-vue-next'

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

const statusConfig: Record<AppointmentStatus, { bg: string; icon: typeof Clock }> = {
  SCHEDULED: { bg: 'bg-line text-muted', icon: Clock },
  CONFIRMED: { bg: 'bg-success/20 text-ink', icon: CheckCircle },
  CANCELLED: { bg: 'bg-danger/20 text-ink', icon: XCircle },
  COMPLETED: { bg: 'bg-highlight/30 text-ink', icon: CalendarCheck },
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
    <div class="mb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-primary/12">
          <CalendarDays :size="16" class="text-primary-strong" />
        </div>
        <h2 class="font-display text-lg font-semibold text-ink">Agendamentos</h2>
      </div>
      <button
        class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5"
        @click="showForm = !showForm"
      >
        <Plus v-if="!showForm" :size="14" />
        {{ showForm ? 'Cancelar' : 'Novo agendamento' }}
      </button>
    </div>

    <div v-if="showForm" class="mb-6 animate-slide-down">
      <form
        class="rounded-card border border-line bg-surface p-5 shadow-card"
        @submit.prevent="submit"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="when"
              >Data e hora</label
            >
            <input
              id="when"
              v-model="form.scheduledAt"
              type="datetime-local"
              required
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="reason"
              >Motivo (opcional)</label
            >
            <input
              id="reason"
              v-model="form.reason"
              placeholder="Puericultura, retorno, etc."
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
        </div>
        <div class="mt-4">
          <button
            class="gradient-primary hover-lift rounded-control px-5 py-2.5 text-sm font-medium text-white shadow-soft"
          >
            Salvar agendamento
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
      v-else-if="!appointments.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <CalendarDays :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhum agendamento.</p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(a, i) in appointments"
        :key="a.id"
        class="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <div class="flex items-center gap-3">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary/10"
          >
            <Clock :size="15" class="text-primary-strong" />
          </div>
          <div>
            <p class="nums-tabular font-medium text-ink">{{ formatDateTime(a.scheduledAt) }}</p>
            <p v-if="a.reason" class="mt-0.5 text-sm text-muted">{{ a.reason }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
            :class="statusConfig[a.status].bg"
          >
            <component :is="statusConfig[a.status].icon" :size="12" />
            {{ statusLabel[a.status] }}
          </span>
          <template v-if="a.status === 'SCHEDULED' || a.status === 'CONFIRMED'">
            <button
              v-if="a.status === 'SCHEDULED'"
              class="flex items-center gap-1 rounded-control bg-success/12 px-2.5 py-1.5 text-xs font-medium text-ink transition-smooth hover:bg-success/25"
              @click="act('confirm', a.id)"
            >
              <CheckCircle :size="12" />
              Confirmar
            </button>
            <button
              class="flex items-center gap-1 rounded-control bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-ink transition-smooth hover:bg-primary/20"
              @click="act('complete', a.id)"
            >
              <CalendarCheck :size="12" />
              Concluir
            </button>
            <button
              class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-xs text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
              @click="act('cancel', a.id)"
            >
              <XCircle :size="12" />
              Cancelar
            </button>
          </template>
        </div>
      </li>
    </ul>
  </div>
</template>
