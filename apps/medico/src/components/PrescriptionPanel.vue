<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  createPrescription,
  deletePrescription,
  listPrescriptions,
  type CreatePrescriptionItemInput,
} from '@/services/prescriptions'
import { useAuthStore } from '@/stores/auth'
import type { Prescription } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { medicationRouteLabel as routeLabel } from '@/utils/medication'
import { Pill, Plus, Printer, Trash2, ClipboardList } from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()
const auth = useAuthStore()

const items = ref<Prescription[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const saving = ref(false)
const confirmDeleteId = ref<string | null>(null)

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

// Excluir prescrição é poder exclusivo do admin (espelha o gate do backend).
async function remove(id: string) {
  try {
    await deletePrescription(props.patientId, id)
    confirmDeleteId.value = null
    await load()
  } catch {
    error.value = 'Não foi possível excluir a prescrição.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-highlight/20">
          <Pill :size="16" class="text-primary-strong" />
        </div>
        <h2 class="font-display text-lg font-semibold text-ink">Prescrições</h2>
      </div>
      <button
        v-if="auth.isDoctor"
        class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5"
        @click="showForm = !showForm"
      >
        <Plus v-if="!showForm" :size="14" />
        {{ showForm ? 'Cancelar' : 'Nova prescrição' }}
      </button>
    </div>

    <p
      class="mb-4 flex items-start gap-2 rounded-card bg-highlight/10 px-4 py-2.5 text-sm text-muted"
    >
      <ClipboardList :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
      A prescrição é um registro clínico: emitida e consultada, não editada — uma correção é uma
      nova prescrição.
    </p>

    <div v-if="showForm" class="mb-6 animate-slide-down">
      <form
        class="space-y-4 rounded-card border border-line bg-surface p-5 shadow-card"
        @submit.prevent="submit"
      >
        <div
          v-for="(item, index) in form.items"
          :key="index"
          class="rounded-card border border-line bg-app/30 p-4"
        >
          <div class="mb-3 flex items-center justify-between">
            <span class="text-sm font-semibold text-ink">Item {{ index + 1 }}</span>
            <button
              v-if="form.items.length > 1"
              type="button"
              class="flex items-center gap-1 text-xs text-muted transition-smooth hover:text-danger"
              @click="removeItem(index)"
            >
              <Trash2 :size="12" />
              Remover
            </button>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-muted">Medicamento</label>
              <input
                v-model="item.medicationName"
                required
                class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-muted">Posologia</label>
              <input
                v-model="item.dosage"
                required
                placeholder="ex.: 250 mg"
                class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-muted">Via</label>
              <select
                v-model="item.route"
                class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
              >
                <option v-for="(label, value) in routeLabel" :key="value" :value="value">
                  {{ label }}
                </option>
              </select>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-muted">Frequência</label>
              <input
                v-model="item.frequency"
                required
                placeholder="ex.: 8/8h"
                class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-muted">Duração (dias)</label>
              <input
                v-model.number="item.durationDays"
                type="number"
                min="1"
                class="nums-tabular w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-muted"
                >Orientações (opcional)</label
              >
              <input
                v-model="item.instructions"
                class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          class="flex items-center gap-1 text-sm font-medium text-primary-strong hover:underline"
          @click="addItem"
        >
          <Plus :size="14" />
          Adicionar item
        </button>

        <div>
          <label class="mb-1.5 block text-sm font-medium text-muted">Observações (opcional)</label>
          <textarea
            v-model="form.notes"
            rows="2"
            class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
          ></textarea>
        </div>

        <button
          :disabled="saving"
          class="gradient-primary hover-lift rounded-control px-5 py-2.5 text-sm font-medium text-white shadow-soft disabled:opacity-60"
        >
          {{ saving ? 'Emitindo…' : 'Emitir prescrição' }}
        </button>
      </form>
    </div>

    <div v-if="loading" class="flex flex-col items-center gap-3 py-12">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <div
      v-else-if="error"
      class="rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <div
      v-else-if="!items.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-highlight/15">
        <Pill :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhuma prescrição emitida.</p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(p, i) in items"
        :key="p.id"
        class="rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <div class="mb-3 flex items-center justify-between gap-2">
          <p class="nums-tabular text-xs font-medium text-muted">
            {{ formatDateTime(p.createdAt) }}
            <span v-if="p.prescribedByName" class="font-normal"> · {{ p.prescribedByName }}</span>
          </p>
          <div class="flex items-center gap-1">
            <!-- Página limpa de impressão (imprimir / salvar PDF) -->
            <router-link
              :to="`/patients/${patientId}/prescricoes/${p.id}/imprimir`"
              class="flex items-center gap-1 rounded-control px-2.5 py-1 text-xs text-muted transition-smooth hover:bg-line/60 hover:text-primary-strong"
            >
              <Printer :size="12" />
              Imprimir
            </router-link>
            <!-- Excluir prescrição: poder exclusivo do admin (RN-18). -->
            <div v-if="auth.isAdmin" class="flex items-center gap-1">
              <template v-if="confirmDeleteId === p.id">
                <span class="text-xs text-muted">Excluir prescrição?</span>
                <button
                  type="button"
                  class="rounded-control px-2.5 py-1 text-xs font-medium text-danger transition-smooth hover:bg-danger-soft"
                  @click="remove(p.id)"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  class="rounded-control px-2.5 py-1 text-xs text-muted transition-smooth hover:bg-line/60"
                  @click="confirmDeleteId = null"
                >
                  Cancelar
                </button>
              </template>
              <button
                v-else
                type="button"
                class="flex items-center gap-1 rounded-control px-2.5 py-1 text-xs text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
                @click="confirmDeleteId = p.id"
              >
                <Trash2 :size="12" />
                Excluir
              </button>
            </div>
          </div>
        </div>
        <ul class="space-y-2">
          <li
            v-for="item in p.items"
            :key="item.id"
            class="flex items-start gap-2 text-sm text-ink"
          >
            <Pill :size="13" class="mt-0.5 shrink-0 text-highlight" />
            <div>
              <span class="font-medium">{{ item.medicationName }}</span> — {{ item.dosage }},
              {{ routeLabel[item.route] }}, {{ item.frequency }}
              <span v-if="item.durationDays"> por {{ item.durationDays }} dia(s)</span>
              <span v-if="item.instructions" class="text-muted"> · {{ item.instructions }}</span>
            </div>
          </li>
        </ul>
        <p v-if="p.notes" class="mt-3 rounded-control bg-app/50 px-3 py-2 text-sm text-muted">
          {{ p.notes }}
        </p>
      </li>
    </ul>
  </div>
</template>
