<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  addAddendum,
  createConsultation,
  createEvolution,
  listConsultations,
  listEvolutions,
  signEvolution,
  updateEvolutionDraft,
} from '@/services/consultations'
import { useAuthStore } from '@/stores/auth'
import type { Consultation, ConsultationType, Evolution } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ patientId: string }>()
const auth = useAuthStore()

const consultations = ref<Consultation[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)

const typeLabel: Record<ConsultationType, string> = {
  PUERICULTURA: 'Puericultura',
  ACUTE: 'Queixa aguda',
}

const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 16)

const form = reactive<{ type: ConsultationType; occurredAt: string; chiefComplaint: string }>({
  type: 'PUERICULTURA',
  occurredAt: nowLocal,
  chiefComplaint: '',
})

// Estado de evoluções por consulta (carregado sob demanda ao expandir).
const evolutions = reactive<Record<string, Evolution[]>>({})
const expanded = reactive<Record<string, boolean>>({})
const drafts = reactive<Record<string, string>>({})
const addenda = reactive<Record<string, string>>({})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const page = await listConsultations(props.patientId)
    consultations.value = page.content
  } catch {
    error.value = 'Não foi possível carregar as consultas.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  try {
    await createConsultation(props.patientId, {
      type: form.type,
      occurredAt: new Date(form.occurredAt).toISOString(),
      chiefComplaint: form.chiefComplaint || undefined,
    })
    form.chiefComplaint = ''
    showForm.value = false
    await load()
  } catch {
    error.value = 'Não foi possível registrar a consulta.'
  }
}

async function toggle(consultationId: string) {
  expanded[consultationId] = !expanded[consultationId]
  if (expanded[consultationId] && !evolutions[consultationId]) {
    evolutions[consultationId] = await listEvolutions(props.patientId, consultationId)
  }
}

async function addEvolution(consultationId: string) {
  const content = drafts[consultationId]?.trim()
  if (!content) return
  await createEvolution(props.patientId, consultationId, content)
  drafts[consultationId] = ''
  evolutions[consultationId] = await listEvolutions(props.patientId, consultationId)
}

async function saveDraft(consultationId: string, ev: Evolution) {
  await updateEvolutionDraft(props.patientId, consultationId, ev.id, ev.content)
  evolutions[consultationId] = await listEvolutions(props.patientId, consultationId)
}

async function sign(consultationId: string, ev: Evolution) {
  await signEvolution(props.patientId, consultationId, ev.id)
  evolutions[consultationId] = await listEvolutions(props.patientId, consultationId)
}

async function submitAddendum(consultationId: string, ev: Evolution) {
  const key = ev.id
  const content = addenda[key]?.trim()
  if (!content) return
  await addAddendum(props.patientId, consultationId, ev.id, content)
  addenda[key] = ''
  evolutions[consultationId] = await listEvolutions(props.patientId, consultationId)
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between">
      <h2 class="font-display text-lg font-medium text-ink">Prontuário</h2>
      <button
        class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Nova consulta' }}
      </button>
    </div>

    <form
      v-if="showForm"
      class="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-2"
      @submit.prevent="submit"
    >
      <div>
        <label class="mb-1 block text-sm text-muted" for="ctype">Tipo</label>
        <select
          id="ctype"
          v-model="form.type"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        >
          <option value="PUERICULTURA">Puericultura</option>
          <option value="ACUTE">Queixa aguda</option>
        </select>
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="coccurred">Data e hora</label>
        <input
          id="coccurred"
          v-model="form.occurredAt"
          type="datetime-local"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <label class="mb-1 block text-sm text-muted" for="complaint">Queixa (opcional)</label>
        <input
          id="complaint"
          v-model="form.chiefComplaint"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
          Salvar consulta
        </button>
      </div>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!consultations.length" class="text-muted">
      Nenhuma consulta registrada ainda.
    </p>

    <ul v-else class="space-y-3">
      <li
        v-for="c in consultations"
        :key="c.id"
        class="rounded-card border border-line bg-surface shadow-soft"
      >
        <button
          class="flex w-full items-center justify-between px-4 py-3 text-left"
          @click="toggle(c.id)"
        >
          <span>
            <span class="font-medium text-ink">{{ typeLabel[c.type] }}</span>
            <span v-if="c.chiefComplaint" class="text-muted"> · {{ c.chiefComplaint }}</span>
          </span>
          <span class="nums-tabular text-sm text-muted">{{ formatDateTime(c.occurredAt) }}</span>
        </button>

        <div v-if="expanded[c.id]" class="border-t border-line px-4 py-4">
          <div
            v-for="ev in evolutions[c.id] ?? []"
            :key="ev.id"
            class="mb-4 rounded-control border border-line p-3"
          >
            <div class="mb-2 flex items-center justify-between">
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="ev.signed ? 'bg-success/25 text-ink' : 'bg-warning/30 text-ink'"
              >
                {{ ev.signed ? 'Assinada' : 'Rascunho' }}
              </span>
              <span v-if="ev.signed" class="nums-tabular text-xs text-muted">
                {{ formatDateTime(ev.signedAt) }}
              </span>
            </div>

            <!-- Assinada é imutável (RN-01/02): só leitura + adendos. -->
            <p v-if="ev.signed" class="whitespace-pre-wrap text-sm text-ink">{{ ev.content }}</p>
            <textarea
              v-else
              v-model="ev.content"
              rows="4"
              class="w-full rounded-control border border-line px-3 py-2 text-sm focus:border-primary-strong focus:outline-none"
            />

            <div v-if="!ev.signed" class="mt-2 flex gap-2">
              <button
                class="rounded-control border border-line px-3 py-1.5 text-sm text-ink hover:border-primary"
                @click="saveDraft(c.id, ev)"
              >
                Salvar rascunho
              </button>
              <button
                class="rounded-control bg-primary-strong px-3 py-1.5 text-sm font-medium text-white"
                @click="sign(c.id, ev)"
              >
                Assinar
              </button>
            </div>

            <div v-if="ev.addenda.length" class="mt-3 space-y-2 border-t border-line pt-3">
              <p class="text-xs font-medium text-muted">Adendos</p>
              <div v-for="ad in ev.addenda" :key="ad.id" class="text-sm text-ink">
                <span class="nums-tabular text-xs text-muted"
                  >{{ formatDateTime(ad.createdAt) }} —
                </span>
                <span class="whitespace-pre-wrap">{{ ad.content }}</span>
              </div>
            </div>

            <div v-if="ev.signed" class="mt-3 flex gap-2">
              <input
                v-model="addenda[ev.id]"
                placeholder="Adicionar adendo…"
                class="flex-1 rounded-control border border-line px-3 py-1.5 text-sm focus:border-primary-strong focus:outline-none"
              />
              <button
                class="rounded-control border border-line px-3 py-1.5 text-sm text-ink hover:border-primary"
                @click="submitAddendum(c.id, ev)"
              >
                Adendar
              </button>
            </div>
          </div>

          <div v-if="auth.isDoctor" class="flex gap-2">
            <input
              v-model="drafts[c.id]"
              placeholder="Nova evolução…"
              class="flex-1 rounded-control border border-line px-3 py-2 text-sm focus:border-primary-strong focus:outline-none"
            />
            <button
              class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white"
              @click="addEvolution(c.id)"
            >
              Adicionar evolução
            </button>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
