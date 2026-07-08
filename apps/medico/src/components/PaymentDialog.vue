<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { payCharge } from '@/services/billing'
import { listGuardianLinks, listGuardians } from '@/services/guardians'
import type { Charge, PaymentMethod } from '@/types/api'
import { formatMoney } from '@/utils/format'
import { paymentMethods, paymentMethodLabel } from '@/utils/billing'
import { useScrollLock } from '@/composables/scrollLock'
import { Receipt, X } from 'lucide-vue-next'

const props = defineProps<{ charge: Charge }>()
const emit = defineEmits<{ close: []; paid: [charge: Charge] }>()

useScrollLock(ref(true))

function nowLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const method = ref<PaymentMethod>('PIX')
const paidAt = ref(nowLocal())
const payerName = ref('')
const payerDocument = ref('')
const submitting = ref(false)
const error = ref('')

// Pré-preenche o pagador com o responsável legal do paciente (editável).
async function prefillPayer() {
  try {
    const links = await listGuardianLinks(props.charge.patientId)
    if (!links.length) return
    payerName.value = links[0].guardianName
    const guardians = await listGuardians(0, 200)
    const match = guardians.content.find((g) => g.id === links[0].guardianId)
    if (match?.cpf) payerDocument.value = match.cpf
  } catch {
    // Sem responsável cadastrado o pagamento segue: a equipe digita o pagador.
  }
}

async function submit() {
  submitting.value = true
  error.value = ''
  try {
    const updated = await payCharge(props.charge.id, {
      method: method.value,
      paidAt: new Date(paidAt.value).toISOString(),
      payerName: payerName.value.trim() || undefined,
      payerDocument: payerDocument.value.trim() || undefined,
    })
    emit('paid', updated)
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível registrar o pagamento.'
  } finally {
    submitting.value = false
  }
}

onMounted(prefillPayer)
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-shade/40 p-4 backdrop-blur-sm"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-md surface-card p-6 animate-scale-in" role="dialog" aria-modal="true">
      <div class="mb-4 flex items-start justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <span class="section-icon tint-butter text-primary-strong"><Receipt :size="16" /></span>
          <div>
            <h3 class="font-display text-lg font-semibold text-ink">Registrar pagamento</h3>
            <p class="text-sm text-muted">{{ charge.description }}</p>
          </div>
        </div>
        <button class="text-muted hover:text-ink" aria-label="Fechar" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <div class="mb-4 flex items-baseline gap-2 rounded-control bg-surface-muted px-4 py-3">
        <span class="text-sm text-muted">Valor</span>
        <span class="nums-tabular font-display text-2xl font-semibold text-ink">
          {{ formatMoney(charge.amount) }}
        </span>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label class="field-label" for="pay-method">Forma de pagamento</label>
          <select id="pay-method" v-model="method" class="field">
            <option v-for="m in paymentMethods" :key="m" :value="m">
              {{ paymentMethodLabel[m] }}
            </option>
          </select>
        </div>

        <div>
          <label class="field-label" for="pay-when">Data do pagamento</label>
          <input id="pay-when" v-model="paidAt" type="datetime-local" class="field nums-tabular" />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="field-label" for="pay-payer">Pagador</label>
            <input
              id="pay-payer"
              v-model="payerName"
              placeholder="Nome de quem pagou"
              class="field"
            />
          </div>
          <div>
            <label class="field-label" for="pay-doc">CPF do pagador</label>
            <input
              id="pay-doc"
              v-model="payerDocument"
              placeholder="Somente números"
              class="field nums-tabular"
            />
          </div>
        </div>

        <p
          v-if="error"
          class="rounded-control border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-ink"
          role="alert"
        >
          {{ error }}
        </p>

        <div class="flex items-center justify-end gap-3 pt-1">
          <button type="button" class="btn-ghost" @click="emit('close')">Cancelar</button>
          <button type="submit" class="btn-primary" :disabled="submitting">
            {{ submitting ? 'Registrando…' : 'Registrar e emitir recibo' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
