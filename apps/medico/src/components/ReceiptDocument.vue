<script setup lang="ts">
import { computed } from 'vue'
import type { Receipt } from '@/types/api'
import { formatMoney } from '@/utils/format'
import { paymentMethodText } from '@/utils/billing'
import { valorPorExtenso } from '@/utils/extenso'

const props = defineProps<{ receipt: Receipt }>()

const numberLabel = computed(() => String(props.receipt.number).padStart(6, '0'))

const issuedOn = computed(() =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date(props.receipt.issuedAt)),
)

const amountInWords = computed(() => valorPorExtenso(props.receipt.amount))

const payer = computed(() => props.receipt.payerName || props.receipt.patientName)
</script>

<template>
  <article
    class="receipt relative mx-auto w-full max-w-2xl overflow-hidden rounded-card border border-line bg-white p-8 text-ink shadow-card sm:p-10"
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

    <!-- Selo de estorno -->
    <div
      v-if="receipt.voidedAt"
      class="absolute right-8 top-16 rotate-12 rounded-lg border-2 border-danger px-3 py-1 text-sm font-bold uppercase tracking-widest text-danger opacity-80"
    >
      Estornado
    </div>

    <!-- Cabeçalho: clínica + número -->
    <header
      class="relative flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6"
    >
      <div class="min-w-0">
        <h1 class="font-display text-2xl font-semibold text-primary-strong">
          {{ receipt.clinicName }}
        </h1>
        <div class="mt-1 space-y-0.5 text-sm text-muted">
          <p v-if="receipt.clinicCnpj" class="nums-tabular">CNPJ {{ receipt.clinicCnpj }}</p>
          <p v-if="receipt.clinicAddress">{{ receipt.clinicAddress }}</p>
          <p v-if="receipt.clinicPhone" class="nums-tabular">{{ receipt.clinicPhone }}</p>
        </div>
      </div>
      <div class="text-right">
        <p class="text-xs font-semibold uppercase tracking-widest text-muted">Recibo</p>
        <p class="nums-tabular font-display text-xl font-semibold text-ink">Nº {{ numberLabel }}</p>
      </div>
    </header>

    <!-- Valor em destaque -->
    <div class="mt-6 flex items-baseline gap-2">
      <span class="text-sm text-muted">Valor</span>
      <span class="nums-tabular font-display text-3xl font-semibold text-ink">
        {{ formatMoney(receipt.amount) }}
      </span>
    </div>

    <!-- Corpo -->
    <p class="mt-4 text-[0.95rem] leading-relaxed text-ink-soft">
      Recebemos de <span class="font-semibold text-ink">{{ payer }}</span>
      <span v-if="receipt.payerDocument" class="nums-tabular">
        (CPF {{ receipt.payerDocument }})</span
      >
      a importância de
      <span class="font-semibold text-ink">{{ amountInWords }}</span
      >, referente a <span class="font-semibold text-ink">{{ receipt.description }}</span>
      <template v-if="receipt.patientName && receipt.patientName !== payer">
        (atendimento de {{ receipt.patientName }})</template
      ><template v-if="receipt.paymentMethod"
        >, pago via {{ paymentMethodText(receipt.paymentMethod, receipt.installments) }}</template
      >.
    </p>

    <!-- Rodapé: data + assinatura -->
    <footer class="mt-10">
      <p class="nums-tabular text-right text-sm text-muted">{{ issuedOn }}</p>
      <div class="mt-12 flex flex-col items-center">
        <div class="w-64 border-t border-ink"></div>
        <p class="mt-1.5 text-sm font-medium text-ink">
          {{ receipt.issuerName || receipt.clinicName }}
        </p>
        <p v-if="receipt.issuerRegistration" class="nums-tabular text-xs text-muted">
          {{ receipt.issuerRegistration }}
        </p>
      </div>
    </footer>
  </article>
</template>

<style scoped>
/*
 * Recibo = documento em modo claro, sempre. Fixa a paleta clara no próprio cartão para o caso de
 * ser embutido em contexto escuro (ou reaproveitado no e-mail): as utilities resolvem para claro.
 */
.receipt {
  color-scheme: light;
  --color-surface: #ffffff;
  --color-ink: #28303a;
  --color-ink-soft: #3e4a57;
  --color-muted: #6b7686;
  --color-line: #e6ecf3;
  --color-line-strong: #d4dde8;
  --color-primary: #8fb4e3;
  --color-primary-strong: #34618e;
  --color-danger: #e08b84;
}
</style>
