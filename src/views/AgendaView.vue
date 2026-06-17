<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getAgenda } from '@/services/appointments'
import type { Appointment, AppointmentStatus } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const today = new Date().toISOString().slice(0, 10)
const weekAhead = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)

const from = ref(today)
const to = ref(weekAhead)
const appointments = ref<Appointment[]>([])
const loading = ref(false)
const error = ref('')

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
    // Janela de dia inteiro: do início de "from" ao fim de "to".
    const fromIso = new Date(`${from.value}T00:00:00`).toISOString()
    const toIso = new Date(`${to.value}T23:59:59`).toISOString()
    appointments.value = await getAgenda(fromIso, toIso)
  } catch {
    error.value = 'Não foi possível carregar a agenda.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="mx-auto max-w-4xl px-6 py-8">
    <h1 class="mb-6 font-display text-2xl font-semibold text-ink">Agenda</h1>

    <form class="mb-6 flex flex-wrap items-end gap-3" @submit.prevent="load">
      <div>
        <label class="mb-1 block text-sm text-muted" for="from">De</label>
        <input
          id="from"
          v-model="from"
          type="date"
          class="rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="to">Até</label>
        <input
          id="to"
          v-model="to"
          type="date"
          class="rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
        Atualizar
      </button>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!appointments.length" class="text-muted">
      Nenhum agendamento no período selecionado.
    </p>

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
        <div class="flex items-center gap-3">
          <span
            class="rounded-full px-2.5 py-0.5 text-xs font-medium"
            :class="statusTone[a.status]"
          >
            {{ statusLabel[a.status] }}
          </span>
          <router-link
            :to="`/patients/${a.patientId}`"
            class="text-sm text-primary-strong hover:underline"
          >
            Abrir prontuário
          </router-link>
        </div>
      </li>
    </ul>
  </section>
</template>
