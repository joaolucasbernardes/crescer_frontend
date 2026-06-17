<script setup lang="ts">
import type { DoseStatus, DoseStatusLine } from '@/types/api'

defineProps<{ doses: DoseStatusLine[] }>()

const labels: Record<DoseStatus, string> = {
  APPLIED: 'Aplicada',
  SCHEDULED: 'Agendada',
  DUE: 'A fazer',
  OVERDUE: 'Atrasada',
}

// Cores pastéis do design system por situação.
const tone: Record<DoseStatus, string> = {
  APPLIED: 'bg-success/25 text-ink',
  SCHEDULED: 'bg-line text-muted',
  DUE: 'bg-warning/30 text-ink',
  OVERDUE: 'bg-danger/25 text-ink',
}
</script>

<template>
  <div class="overflow-hidden rounded-card border border-line">
    <table class="w-full text-left text-sm">
      <thead class="bg-app text-muted">
        <tr>
          <th class="px-4 py-2 font-medium">Vacina</th>
          <th class="px-4 py-2 font-medium">Dose</th>
          <th class="px-4 py-2 font-medium">Prevista</th>
          <th class="px-4 py-2 font-medium">Situação</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="d in doses"
          :key="d.vaccineCode + '-' + d.doseNumber"
          class="border-t border-line"
        >
          <td class="px-4 py-2 text-ink">{{ d.vaccineName }}</td>
          <td class="nums-tabular px-4 py-2 text-ink">{{ d.doseNumber }}</td>
          <td class="nums-tabular px-4 py-2 text-muted">{{ d.dueDate }}</td>
          <td class="px-4 py-2">
            <span class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="tone[d.status]">
              {{ labels[d.status] }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
