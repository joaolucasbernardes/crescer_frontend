<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getReceipt } from '@/services/billing'
import type { Receipt } from '@/types/api'
import ReceiptDocument from '@/components/ReceiptDocument.vue'
import { Printer, ArrowLeft } from 'lucide-vue-next'

const props = defineProps<{ id: string }>()
const router = useRouter()

const receipt = ref<Receipt | null>(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    receipt.value = await getReceipt(props.id)
  } catch {
    error.value = 'Não foi possível carregar o recibo. Verifique o link e tente de novo.'
  } finally {
    loading.value = false
  }
}

function print() {
  window.print()
}

onMounted(load)
</script>

<template>
  <div class="receipt-page min-h-svh px-4 py-8">
    <!-- Barra de ações — não sai na impressão -->
    <div class="no-print mx-auto mb-6 flex max-w-2xl items-center justify-between gap-3">
      <button class="btn-ghost" @click="router.push('/financeiro')">
        <ArrowLeft :size="16" />
        Voltar ao Financeiro
      </button>
      <button v-if="receipt" class="btn-primary" @click="print">
        <Printer :size="16" />
        Imprimir / Salvar PDF
      </button>
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-20">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p class="text-sm text-muted">Carregando recibo…</p>
    </div>

    <div
      v-else-if="error"
      class="no-print mx-auto max-w-2xl rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <ReceiptDocument v-else-if="receipt" :receipt="receipt" />
  </div>
</template>

<style scoped>
/*
 * O recibo é um documento (papel): sempre em modo claro, independente do tema do sistema. Fixamos a
 * paleta clara na página inteira, então as utilities (text-ink, bg-surface, border-line…) resolvem
 * para as cores claras mesmo sob .dark. Mesma lógica vale para a futura versão por e-mail.
 */
.receipt-page {
  color-scheme: light;
  background-color: #f7f9fc;
  --color-app: #f7f9fc;
  --color-surface: #ffffff;
  --color-surface-muted: #f4f7fb;
  --color-ink: #28303a;
  --color-ink-soft: #3e4a57;
  --color-muted: #6b7686;
  --color-line: #e6ecf3;
  --color-line-strong: #d4dde8;
  --color-primary: #8fb4e3;
  --color-primary-strong: #34618e;
  --color-sky-soft: #eaf2fd;
  --color-danger: #e08b84;
  --color-danger-soft: #fbe6e3;
}

@media print {
  .no-print {
    display: none !important;
  }
}
</style>
