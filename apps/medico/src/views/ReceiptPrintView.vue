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
  <div class="min-h-svh bg-app px-4 py-8">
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
@media print {
  .no-print {
    display: none !important;
  }
}
</style>
