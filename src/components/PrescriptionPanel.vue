<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  createPrescription,
  listPrescriptions,
  type CreatePrescriptionItemInput,
} from '@/services/prescriptions'
import { useAuthStore } from '@/stores/auth'
import type { MedicationRoute, Prescription } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ patientId: string }>()
const auth = useAuthStore()

const items = ref<Prescription[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const saving = ref(false)

const routeLabel: Record<MedicationRoute, string> = {
  ORAL: 'Oral',
  TOPICAL: 'Tópica',
  INHALATION: 'Inalatória',
  INTRAVENOUS: 'Intravenosa',
  INTRAMUSCULAR: 'Intramuscular',
  SUBCUTANEOUS: 'Subcutânea',
  RECTAL: 'Retal',
  OPHTHALMIC: 'Oftálmica',
  OTHER: 'Outra',
}

function emptyItem(): CreatePrescriptionItemInput {
  return { medicationName: '', dosage: '', route: 'ORAL', frequency: '', durationDays: null }
}

const form = ref<{ notes: string; items: CreatePrescriptionItemInput[] }>({
  notes: '',
  items: [emptyItem()],
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = await listPrescriptions(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar as prescrições.'
  } finally {
    loading.value = false
  }
}

function addItem() {
  form.value.items.push(emptyItem())
}

function removeItem(index: number) {
  if (form.value.items.length > 1) form.value.items.splice(index, 1)
}

async function submit() {
  saving.value = true
  error.value = ''
  try {
    await createPrescription(props.patientId, {
      notes: form.value.notes || undefined,
      items: form.value.items.map((i) => ({
        ...i,
        durationDays: i.durationDays || undefined,
        instructions: i.instructions || undefined,
      })),
    })
    form.value = { notes: '', items: [emptyItem()] }
    showForm.value = false
    await load()
  } catch {
    error.value = 'Não foi possível emitir a prescrição.'
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between">
      <h2 class="font-display text-lg font-medium text-ink">Prescrições</h2>
      <button
        v-if="auth.isDoctor"
        class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Nova prescrição' }}
      </button>
    </div>

    <p class="mb-3 text-sm text-muted">
      A prescrição é um registro clínico: emitida e consultada, não editada — uma correção é uma
      nova prescrição.
    </p>

    <form
      v-if="showForm"
      class="mb-6 space-y-4 rounded-card border border-line bg-surface p-4 shadow-soft"
      @submit.prevent="submit"
    >
      <div
        v-for="(item, index) in form.items"
        :key="index"
        class="grid gap-3 rounded-control border border-line p-3 sm:grid-cols-2"
      >
        <div class="sm:col-span-2 flex items-center justify-between">
          <span class="text-sm font-medium text-muted">Item {{ index + 1 }}</span>
          <button
            v-if="form.items.length > 1"
            type="button"
            class="text-xs text-muted hover:text-danger"
            @click="removeItem(index)"
          >
            Remover item
          </button>
        </div>
        <div>
          <label class="mb-1 block text-sm text-muted">Medicamento</label>
          <input
            v-model="item.medicationName"
            required
            class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm text-muted">Posologia</label>
          <input
            v-model="item.dosage"
            required
            placeholder="ex.: 250 mg"
            class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm text-muted">Via</label>
          <select
            v-model="item.route"
            class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
          >
            <option v-for="(label, value) in routeLabel" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-sm text-muted">Frequência</label>
          <input
            v-model="item.frequency"
            required
            placeholder="ex.: 8/8h"
            class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm text-muted">Duração (dias)</label>
          <input
            v-model.number="item.durationDays"
            type="number"
            min="1"
            class="nums-tabular w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
          />
        </div>
        <div class="sm:col-span-2">
          <label class="mb-1 block text-sm text-muted">Orientações (opcional)</label>
          <input
            v-model="item.instructions"
            class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
          />
        </div>
      </div>

      <button type="button" class="text-sm text-primary-strong hover:underline" @click="addItem">
        + Adicionar item
      </button>

      <div>
        <label class="mb-1 block text-sm text-muted">Observações (opcional)</label>
        <textarea
          v-model="form.notes"
          rows="2"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        ></textarea>
      </div>

      <button
        :disabled="saving"
        class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {{ saving ? 'Emitindo…' : 'Emitir prescrição' }}
      </button>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!items.length" class="text-muted">Nenhuma prescrição emitida.</p>

    <ul v-else class="space-y-3">
      <li
        v-for="p in items"
        :key="p.id"
        class="rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
      >
        <p class="nums-tabular mb-2 text-xs text-muted">{{ formatDateTime(p.createdAt) }}</p>
        <ul class="space-y-1">
          <li v-for="item in p.items" :key="item.id" class="text-sm text-ink">
            <span class="font-medium">{{ item.medicationName }}</span> — {{ item.dosage }},
            {{ routeLabel[item.route] }}, {{ item.frequency }}
            <span v-if="item.durationDays">por {{ item.durationDays }} dia(s)</span>
            <span v-if="item.instructions" class="text-muted"> · {{ item.instructions }}</span>
          </li>
        </ul>
        <p v-if="p.notes" class="mt-2 text-sm text-muted">{{ p.notes }}</p>
      </li>
    </ul>
  </div>
</template>
