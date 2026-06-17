<script setup lang="ts">
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import type { GrowthCurve, Measurement } from '@/types/api'

ChartJS.register(LineElement, PointElement, LinearScale, Tooltip, Legend)

const props = defineProps<{
  measurements: Measurement[]
  label: string
  reference?: GrowthCurve | null
}>()

const DAYS_PER_MONTH = 30.4375

// Tons suaves do design system para as linhas de percentil (fundo), com P50 em destaque leve.
const percentileColor: Record<number, string> = {
  3: '#E59B95',
  15: '#A9D6BE',
  50: '#6B7280',
  85: '#A9D6BE',
  97: '#E59B95',
}

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const hasData = computed(
  () => props.measurements.length > 0 || (props.reference?.lines.length ?? 0) > 0,
)

const chartData = computed<ChartData<'line'>>(() => {
  const referenceLines = (props.reference?.lines ?? []).map((line) => ({
    label: `P${line.percentile}`,
    data: line.points.map((p) => ({ x: p.ageDays / DAYS_PER_MONTH, y: p.value })),
    borderColor: percentileColor[line.percentile] ?? '#E7EBF0',
    borderWidth: line.percentile === 50 ? 2 : 1,
    borderDash: line.percentile === 50 ? [] : [4, 4],
    pointRadius: 0,
    tension: 0.4,
    fill: false,
  }))

  const patientLine = {
    label: props.label,
    data: props.measurements.map((m) => ({ x: m.ageDays / DAYS_PER_MONTH, y: m.value })),
    borderColor: '#34618E',
    backgroundColor: '#8FB4E3',
    borderWidth: 2.5,
    tension: 0.35,
    pointRadius: 4,
  }

  return { datasets: [...referenceLines, patientLine] }
})

const options = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: prefersReducedMotion ? false : { duration: 800 },
  plugins: {
    legend: { display: true, labels: { boxWidth: 12, font: { size: 10 } } },
    tooltip: { callbacks: { title: (items) => `${(items[0]?.parsed.x ?? 0).toFixed(1)} meses` } },
  },
  scales: {
    x: {
      type: 'linear',
      title: { display: true, text: 'Idade (meses)' },
      ticks: { precision: 0 },
    },
    y: { beginAtZero: false, title: { display: true, text: props.label } },
  },
}))
</script>

<template>
  <div class="h-64">
    <Line v-if="hasData" :data="chartData" :options="options" />
    <p v-else class="py-8 text-center text-sm text-muted">
      Sem medidas registradas para esta curva.
    </p>
  </div>
</template>
