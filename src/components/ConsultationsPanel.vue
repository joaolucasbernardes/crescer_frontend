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
import {
  Stethoscope,
  Thermometer,
  Plus,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  FileEdit,
  PenLine,
  Save,
  FileText,
} from 'lucide-vue-next'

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

const typeIcon: Record<ConsultationType, typeof Stethoscope> = {
  PUERICULTURA: Stethoscope,
  ACUTE: Thermometer,
}

const typeColor: Record<ConsultationType, string> = {
  PUERICULTURA: 'bg-secondary/20 text-primary-strong',
  ACUTE: 'bg-warning/20 text-ink',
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
    <!-- Header -->
    <div class="mb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-primary/15">
          <FileText :size="16" class="text-primary-strong" />
        </div>
        <h2 class="font-display text-lg font-semibold text-ink">Prontuário</h2>
      </div>
      <button
        class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5"
        @click="showForm = !showForm"
      >
        <Plus v-if="!showForm" :size="14" />
        {{ showForm ? 'Cancelar' : 'Nova consulta' }}
      </button>
    </div>

    <!-- Form nova consulta -->
    <div v-if="showForm" class="mb-6 animate-slide-down">
      <form
        class="rounded-card border border-line bg-surface p-5 shadow-card"
        @submit.prevent="submit"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="ctype">Tipo</label>
            <select
              id="ctype"
              v-model="form.type"
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            >
              <option value="PUERICULTURA">Puericultura</option>
              <option value="ACUTE">Queixa aguda</option>
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="coccurred"
              >Data e hora</label
            >
            <input
              id="coccurred"
              v-model="form.occurredAt"
              type="datetime-local"
              required
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-muted" for="complaint"
              >Queixa (opcional)</label
            >
            <input
              id="complaint"
              v-model="form.chiefComplaint"
              placeholder="Motivo principal da consulta"
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
        </div>
        <div class="mt-4">
          <button
            class="gradient-primary hover-lift rounded-control px-5 py-2.5 text-sm font-medium text-white shadow-soft"
          >
            Salvar consulta
          </button>
        </div>
      </form>
    </div>

    <!-- Estados -->
    <div v-if="loading" class="flex flex-col items-center gap-3 py-16">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando consultas…</p>
    </div>

    <div
      v-else-if="error"
      class="rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink"
    >
      {{ error }}
    </div>

    <div
      v-else-if="!consultations.length"
      class="flex flex-col items-center gap-3 py-12 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <Stethoscope :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhuma consulta registrada ainda.</p>
    </div>

    <!-- Lista de consultas com timeline -->
    <ul v-else class="relative space-y-4">
      <!-- Linha da timeline -->
      <div class="absolute left-5 top-0 bottom-0 w-px bg-line" aria-hidden="true" />

      <li
        v-for="(c, i) in consultations"
        :key="c.id"
        class="relative pl-12 animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <!-- Dot da timeline -->
        <div
          class="absolute left-3.5 top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-line bg-surface"
        >
          <div class="h-1.5 w-1.5 rounded-full bg-primary-strong" />
        </div>

        <div
          class="rounded-card border border-line bg-surface shadow-soft transition-smooth hover:shadow-card"
        >
          <!-- Header da consulta -->
          <button
            class="flex w-full items-center justify-between px-5 py-4 text-left"
            @click="toggle(c.id)"
          >
            <div class="flex items-center gap-3">
              <span
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-control"
                :class="typeColor[c.type]"
              >
                <component :is="typeIcon[c.type]" :size="14" />
              </span>
              <div>
                <span class="font-medium text-ink">{{ typeLabel[c.type] }}</span>
                <span v-if="c.chiefComplaint" class="ml-2 text-sm text-muted"
                  >· {{ c.chiefComplaint }}</span
                >
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span class="nums-tabular text-sm text-muted">{{
                formatDateTime(c.occurredAt)
              }}</span>
              <component
                :is="expanded[c.id] ? ChevronDown : ChevronRight"
                :size="16"
                class="text-muted transition-smooth"
              />
            </div>
          </button>

          <!-- Evoluções -->
          <div v-if="expanded[c.id]" class="border-t border-line px-5 py-5 animate-fade-in">
            <div
              v-for="ev in evolutions[c.id] ?? []"
              :key="ev.id"
              class="mb-5 rounded-card border border-line bg-app/50 p-4"
            >
              <div class="mb-3 flex items-center justify-between">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                  :class="ev.signed ? 'bg-success/20 text-ink' : 'bg-warning/25 text-ink'"
                >
                  <component :is="ev.signed ? CheckCircle : FileEdit" :size="12" />
                  {{ ev.signed ? 'Assinada' : 'Rascunho' }}
                </span>
                <span v-if="ev.signed" class="nums-tabular text-xs text-muted">
                  {{ formatDateTime(ev.signedAt) }}
                </span>
              </div>

              <!-- Assinada é imutável (RN-01/02): só leitura + adendos. -->
              <p v-if="ev.signed" class="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                {{ ev.content }}
              </p>
              <textarea
                v-else
                v-model="ev.content"
                rows="4"
                class="w-full rounded-control border border-line bg-surface px-3 py-2.5 text-sm leading-relaxed transition-smooth focus:border-primary-strong focus:outline-none"
              />

              <div v-if="!ev.signed" class="mt-3 flex gap-2">
                <button
                  class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-ink transition-smooth hover:border-primary hover:bg-primary/5"
                  @click="saveDraft(c.id, ev)"
                >
                  <Save :size="13" />
                  Salvar rascunho
                </button>
                <button
                  class="flex items-center gap-1.5 gradient-primary rounded-control px-3 py-2 text-sm font-medium text-white shadow-soft"
                  @click="sign(c.id, ev)"
                >
                  <PenLine :size="13" />
                  Assinar
                </button>
              </div>

              <!-- Adendos -->
              <div v-if="ev.addenda.length" class="mt-4 space-y-2 border-t border-line pt-4">
                <p class="text-xs font-semibold uppercase tracking-wide text-muted">Adendos</p>
                <div
                  v-for="ad in ev.addenda"
                  :key="ad.id"
                  class="rounded-control bg-highlight/10 px-3 py-2 text-sm text-ink"
                >
                  <span class="nums-tabular text-xs text-muted"
                    >{{ formatDateTime(ad.createdAt) }} —
                  </span>
                  <span class="whitespace-pre-wrap">{{ ad.content }}</span>
                </div>
              </div>

              <!-- Adicionar adendo -->
              <div v-if="ev.signed" class="mt-4 flex gap-2">
                <input
                  v-model="addenda[ev.id]"
                  placeholder="Adicionar adendo…"
                  class="flex-1 rounded-control border border-line bg-surface px-3 py-2 text-sm transition-smooth focus:border-primary-strong focus:outline-none"
                />
                <button
                  class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-ink transition-smooth hover:border-primary hover:bg-primary/5"
                  @click="submitAddendum(c.id, ev)"
                >
                  <Plus :size="13" />
                  Adendar
                </button>
              </div>
            </div>

            <!-- Nova evolução -->
            <div v-if="auth.isDoctor" class="flex gap-2">
              <input
                v-model="drafts[c.id]"
                placeholder="Nova evolução…"
                class="flex-1 rounded-control border border-line bg-surface px-3 py-2.5 text-sm transition-smooth focus:border-primary-strong focus:outline-none"
              />
              <button
                class="flex items-center gap-1.5 gradient-primary rounded-control px-4 py-2.5 text-sm font-medium text-white shadow-soft"
                @click="addEvolution(c.id)"
              >
                <Plus :size="14" />
                Evolução
              </button>
            </div>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
