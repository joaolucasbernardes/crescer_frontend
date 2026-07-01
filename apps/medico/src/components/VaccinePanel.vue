<script setup lang="ts">
import type { DoseStatus, DoseStatusLine } from '@/types/api'
import { CheckCircle, Clock, AlertCircle, AlertTriangle, Syringe } from 'lucide-vue-next'

defineProps<{ doses: DoseStatusLine[] }>()

const labels: Record<DoseStatus, string> = {
  APPLIED: 'Aplicada',
  SCHEDULED: 'Agendada',
  DUE: 'A fazer',
  OVERDUE: 'Atrasada',
}

// Cores pastéis do design system por situação.
const tone: Record<DoseStatus, string> = {
  APPLIED: 'bg-success/20 text-ink',
  SCHEDULED: 'bg-line text-muted',
  DUE: 'bg-warning/25 text-ink',
  OVERDUE: 'bg-danger/20 text-ink',
}

const icons: Record<DoseStatus, typeof CheckCircle> = {
  APPLIED: CheckCircle,
  SCHEDULED: Clock,
  DUE: AlertCircle,
  OVERDUE: AlertTriangle,
}
</script>

<template>
  <div
    v-if="!doses.length"
    class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
  >
    <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15">
      <Syringe :size="22" class="text-primary-strong" />
    </div>
    <p class="text-sm text-muted">Nenhuma vacina registrada ainda.</p>
  </div>

  <div v-else class="overflow-hidden rounded-card border border-line shadow-soft">
    <table class="w-full text-left text-sm">
      <thead>
        <tr class="border-b border-line bg-line/30">
          <th class="px-5 py-3 text-xs font-semibold tracking-wide text-muted uppercase">Vacina</th>
          <th class="px-5 py-3 text-xs font-semibold tracking-wide text-muted uppercase">Dose</th>
          <th class="px-5 py-3 text-xs font-semibold tracking-wide text-muted uppercase">
            Prevista
          </th>
          <th class="px-5 py-3 text-xs font-semibold tracking-wide text-muted uppercase">
            Situação
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="d in doses"
          :key="d.vaccineCode + '-' + d.doseNumber"
          class="border-t border-line transition-smooth hover:bg-line/20"
        >
          <td class="px-5 py-3 font-medium text-ink">{{ d.vaccineName }}</td>
          <td class="nums-tabular px-5 py-3 text-ink">{{ d.doseNumber }}</td>
          <td class="nums-tabular px-5 py-3 text-muted">{{ d.dueDate }}</td>
          <td class="px-5 py-3">
            <span
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              :class="tone[d.status]"
            >
              <component :is="icons[d.status]" :size="12" />
              {{ labels[d.status] }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
