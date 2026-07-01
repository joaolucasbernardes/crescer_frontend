<script setup lang="ts">
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import type { GrowthCurve, Measurement, MeasurementType } from '@crescer/api'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend)

const props = defineProps<{
  curve: GrowthCurve
  measurements: Measurement[]
}>()

const MONTH = 30.4375

const unitByType: Record<MeasurementType, string> = {
  WEIGHT: 'kg',
  HEIGHT: 'cm',
  HEAD_CIRCUMFERENCE: 'cm',
}

// Percentis mais centrais recebem mais destaque; P50 é a mediana de referência.
function lineColor(percentile: number): string {
  if (percentile === 50) return '#34618e'
  if (percentile === 15 || percentile === 85) return '#a9d6be'
  return '#d4dde8'
}

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const chartData = computed<ChartData<'line'>>(() => {
  const percentileLines = props.curve.lines.map((line) => ({
    label: `P${line.percentile}`,
    data: line.points.map((p) => ({ x: p.ageDays / MONTH, y: p.value })),
    borderColor: lineColor(line.percentile),
    borderWidth: line.percentile === 50 ? 2 : 1,
    pointRadius: 0,
    tension: 0.4,
  }))

  const childPoints = {
    label: 'Seu filho',
    data: props.measurements.map((m) => ({ x: m.ageDays / MONTH, y: m.value })),
    borderColor: '#e08b84',
    backgroundColor: '#f4cbb4',
    borderWidth: 2,
    pointRadius: 4,
    pointHoverRadius: 6,
    showLine: props.measurements.length > 1,
    tension: 0.3,
  }

  return { datasets: [...percentileLines, childPoints] }
})

const chartOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: reducedMotion ? false : { duration: 900 },
  interaction: { intersect: false, mode: 'nearest' },
  scales: {
    x: {
      type: 'linear',
      title: { display: true, text: 'idade (meses)' },
      ticks: { maxTicksLimit: 8 },
      grid: { color: '#eef2f7' },
    },
    y: {
      title: { display: true, text: unitByType[props.curve.type] },
      grid: { color: '#eef2f7' },
    },
  },
  plugins: {
    legend: {
      display: true,
      position: 'bottom',
      labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, font: { size: 11 } },
    },
    tooltip: {
      callbacks: {
        title: (items) => `${Math.round(Number(items[0].parsed.x))} meses`,
        label: (item) => `${item.dataset.label}: ${item.parsed.y} ${unitByType[props.curve.type]}`,
      },
    },
  },
}))
</script>

<template>
  <div class="h-72 w-full">
    <Line :data="chartData" :options="chartOptions" />
  </div>
</template>
