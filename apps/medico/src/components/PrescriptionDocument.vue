<script setup lang="ts">
import { computed } from 'vue'
import type { ClinicBillingProfile, Patient, Prescription } from '@/types/api'
import { formatDate } from '@/utils/format'
import { medicationRouteLabel } from '@/utils/medication'

const props = defineProps<{
  prescription: Prescription
  patient: Patient
  clinic: ClinicBillingProfile | null
}>()

const issuedOn = computed(() =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(
    new Date(props.prescription.createdAt),
  ),
)
</script>

<template>
  <article
    class="relative mx-auto w-full max-w-2xl overflow-hidden rounded-card border border-line bg-white p-8 text-ink shadow-card sm:p-10"
  >
    <!-- Motivo "linha do crescimento": acento sutil no topo -->
    <svg
      class="pointer-events-none absolute -right-6 -top-6 h-28 w-56 text-primary opacity-20"
      viewBox="0 0 220 100"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M0 82C40 74 64 24 120 22c46-2 66 30 100 14"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
      />
      <circle cx="120" cy="22" r="4" fill="currentColor" />
    </svg>

    <!-- Cabeçalho: clínica + tipo do documento -->
    <header
      class="relative flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6"
    >
      <div class="min-w-0">
        <h1 class="font-display text-2xl font-semibold text-primary-strong">
          {{ clinic?.name ?? 'Crescer' }}
        </h1>
        <div class="mt-1 space-y-0.5 text-sm text-muted">
          <p v-if="clinic?.cnpj" class="nums-tabular">CNPJ {{ clinic.cnpj }}</p>
          <p v-if="clinic?.address">{{ clinic.address }}</p>
          <p v-if="clinic?.phone" class="nums-tabular">{{ clinic.phone }}</p>
        </div>
      </div>
      <div class="text-right">
        <p class="text-xs font-semibold uppercase tracking-widest text-muted">Prescrição</p>
        <p class="nums-tabular text-sm text-muted">{{ formatDate(prescription.createdAt) }}</p>
      </div>
    </header>

    <!-- Paciente -->
    <div class="mt-6 rounded-card bg-sky-soft px-4 py-3">
      <p class="text-xs font-semibold uppercase tracking-widest text-muted">Paciente</p>
      <p class="mt-0.5 font-semibold text-ink">
        {{ patient.fullName }}
        <span class="nums-tabular font-normal text-muted">
          — {{ patient.sex === 'MALE' ? 'nascido' : 'nascida' }} em
          {{ formatDate(patient.birthDate) }}
        </span>
      </p>
    </div>

    <!-- Itens prescritos -->
    <ol class="mt-6 space-y-5">
      <li v-for="(item, index) in prescription.items" :key="item.id" class="flex gap-3">
        <span class="nums-tabular font-display text-lg font-semibold text-primary-strong">
          {{ index + 1 }}.
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-ink">
            {{ item.medicationName }}
            <span class="font-normal">— {{ item.dosage }}</span>
          </p>
          <p class="mt-0.5 text-sm text-ink-soft">
            Via {{ medicationRouteLabel[item.route].toLowerCase() }}, {{ item.frequency
            }}<template v-if="item.durationDays">, por {{ item.durationDays }} dia(s)</template>.
          </p>
          <p v-if="item.instructions" class="mt-0.5 text-sm text-muted">
            {{ item.instructions }}
          </p>
        </div>
      </li>
    </ol>

    <!-- Observações -->
    <p
      v-if="prescription.notes"
      class="mt-6 rounded-card border border-line bg-app px-4 py-3 text-sm text-ink-soft"
    >
      {{ prescription.notes }}
    </p>

    <!-- Rodapé: data + assinatura do médico (RN-03) -->
    <footer class="mt-12">
      <p class="nums-tabular text-right text-sm text-muted">{{ issuedOn }}</p>
      <div class="mt-12 flex flex-col items-center">
        <div class="w-64 border-t border-ink"></div>
        <p class="mt-1.5 text-sm font-medium text-ink">
          {{ prescription.prescribedByName ?? 'Médico(a) responsável' }}
        </p>
        <p class="text-xs text-muted">Assinatura e carimbo</p>
      </div>
    </footer>
  </article>
</template>
