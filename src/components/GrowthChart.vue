<script setup lang="ts">
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import type { Measurement } from '@/types/api'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend)

const props = defineProps<{ measurements: Measurement[]; label: string }>()

const chartData = computed<ChartData<'line'>>(() => ({
  labels: props.measurements.map((m) => m.measuredOn),
  datasets: [
    {
      label: props.label,
      data: props.measurements.map((m) => m.value),
      borderColor: '#34618E',
      backgroundColor: '#8FB4E3',
      tension: 0.35,
      pointRadius: 4,
    },
  ],
}))

const options: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: true } },
  scales: { y: { beginAtZero: false } },
}
</script>

<template>
  <div class="h-64">
    <Line v-if="measurements.length" :data="chartData" :options="options" />
    <p v-else class="py-8 text-center text-sm text-muted">
      Sem medidas registradas para esta curva.
    </p>
  </div>
</template>
