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
import { useTheme } from '@/composables/theme'
import { LineChart } from 'lucide-vue-next'

ChartJS.register(LineElement, PointElement, LinearScale, Tooltip, Legend)

// Canvas não herda CSS: as cores do gráfico acompanham o tema pelo estado reativo.
const { dark } = useTheme()

const props = defineProps<{
  measurements: Measurement[]
  label: string
  reference?: GrowthCurve | null
}>()

const DAYS_PER_MONTH = 30.4375

// Tons suaves do design system para as linhas de percentil (fundo), com P50 em destaque leve.
const percentileColor = computed<Record<number, string>>(() => ({
  3: '#E59B95',
  15: '#A9D6BE',
  50: dark.value ? '#8fa0b5' : '#6B7280',
  85: '#A9D6BE',
  97: '#E59B95',
}))

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const hasData = computed(
  () => props.measurements.length > 0 || (props.reference?.lines.length ?? 0) > 0,
)

const chartData = computed<ChartData<'line'>>(() => {
  const referenceLines = (props.reference?.lines ?? []).map((line) => ({
    label: `P${line.percentile}`,
    data: line.points.map((p) => ({ x: p.ageDays / DAYS_PER_MONTH, y: p.value })),
    borderColor: percentileColor.value[line.percentile] ?? (dark.value ? '#334154' : '#E7EBF0'),
    borderWidth: line.percentile === 50 ? 2 : 1,
    borderDash: line.percentile === 50 ? [] : [4, 4],
    pointRadius: 0,
    tension: 0.4,
    fill: false,
  }))

  const patientLine = {
    label: props.label,
    data: props.measurements.map((m) => ({ x: m.ageDays / DAYS_PER_MONTH, y: m.value })),
    borderColor: dark.value ? '#8fb4e3' : '#34618E',
    backgroundColor: '#8FB4E3',
    borderWidth: 2.5,
    tension: 0.35,
    pointRadius: 5,
    pointBackgroundColor: dark.value ? '#8fb4e3' : '#34618E',
    pointBorderColor: dark.value ? '#161e29' : '#ffffff',
    pointBorderWidth: 2,
    pointHoverRadius: 7,
  }

  return { datasets: [...referenceLines, patientLine] }
})

const options = computed<ChartOptions<'line'>>(() => {
  const axisColor = dark.value ? '#8fa0b5' : '#6B7280'
  const gridColor = dark.value ? 'rgba(255, 255, 255, 0.07)' : 'rgba(231, 235, 240, 0.5)'
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: prefersReducedMotion ? false : { duration: 1000, easing: 'easeOutQuart' },
    plugins: {
      legend: {
        display: true,
        labels: {
          boxWidth: 12,
          font: { size: 10, family: "'Hanken Grotesk', sans-serif" },
          padding: 12,
          usePointStyle: true,
          pointStyle: 'circle',
          color: axisColor,
        },
      },
      tooltip: {
        backgroundColor: 'rgba(46, 51, 56, 0.92)',
        titleFont: { size: 12, family: "'Hanken Grotesk', sans-serif" },
        bodyFont: { size: 11, family: "'Hanken Grotesk', sans-serif" },
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          title: (items) => `${(items[0]?.parsed.x ?? 0).toFixed(1)} meses`,
        },
      },
    },
    scales: {
      x: {
        type: 'linear' as const,
        title: {
          display: true,
          text: 'Idade (meses)',
          font: { size: 11, family: "'Hanken Grotesk', sans-serif" },
          color: axisColor,
        },
        ticks: {
          precision: 0,
          color: axisColor,
          font: { size: 10 },
        },
        grid: { color: gridColor },
      },
      y: {
        beginAtZero: false,
        title: {
          display: true,
          text: props.label,
          font: { size: 11, family: "'Hanken Grotesk', sans-serif" },
          color: axisColor,
        },
        ticks: {
          color: axisColor,
          font: { size: 10 },
        },
        grid: { color: gridColor },
      },
    },
  }
})
</script>

<template>
  <div class="h-64">
    <Line v-if="hasData" :data="chartData" :options="options" />
    <div v-else class="flex h-full flex-col items-center justify-center gap-2 text-center">
      <div class="flex h-10 w-10 items-center justify-center rounded-2xl bg-line/60">
        <LineChart :size="20" class="text-muted" />
      </div>
      <p class="text-sm text-muted">Sem medidas registradas para esta curva.</p>
    </div>
  </div>
</template>
