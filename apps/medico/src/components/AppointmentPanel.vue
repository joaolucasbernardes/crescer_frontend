<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  cancelAppointment,
  completeAppointment,
  confirmAppointment,
  listAppointments,
  scheduleAppointment,
} from '@/services/appointments'
import { listServiceTypes } from '@/services/billing'
import { fetchTriage } from '@/services/diary'
import { listPatientDoctors } from '@/services/doctors'
import { useAuthStore } from '@/stores/auth'
import type {
  Appointment,
  AppointmentModality,
  AppointmentStatus,
  PatientDoctor,
  ServiceType,
  Triage,
} from '@/types/api'
import { formatDateTime, formatMoney } from '@/utils/format'
import {
  CalendarDays,
  ClipboardList,
  Plus,
  Clock,
  CheckCircle,
  XCircle,
  CalendarCheck,
  Video,
} from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const appointments = ref<Appointment[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const serviceTypes = ref<ServiceType[]>([])
// Médicos vinculados a este paciente — só eles podem ser o responsável pela consulta.
const patientDoctors = ref<PatientDoctor[]>([])
const form = ref<{
  scheduledAt: string
  reason: string
  modality: AppointmentModality
  professionalId: string
  serviceTypeId: string
}>({
  scheduledAt: '',
  reason: '',
  modality: 'IN_PERSON',
  professionalId: '',
  serviceTypeId: '',
})

async function loadServiceTypes() {
  try {
    serviceTypes.value = await listServiceTypes()
  } catch {
    // O agendamento funciona sem a tabela de preços; só não oferece o tipo de atendimento.
  }
}

async function loadPatientDoctors() {
  try {
    patientDoctors.value = await listPatientDoctors(props.patientId)
    if (patientDoctors.value.length === 1) {
      form.value.professionalId = patientDoctors.value[0].doctorId
    }
  } catch {
    patientDoctors.value = []
  }
}

// --- Teleconsulta: abre em aba própria (janela independente da videoconferência). ---
function openRoom(a: Appointment) {
  const url = `/teleconsulta/${props.patientId}/${a.id}?paciente=${encodeURIComponent(a.patientName)}`
  window.open(url, '_blank', 'noopener')
}

const statusLabel: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Agendado',
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
}

const statusConfig: Record<AppointmentStatus, { bg: string; icon: typeof Clock }> = {
  SCHEDULED: { bg: 'bg-line text-muted', icon: Clock },
  CONFIRMED: { bg: 'bg-success/20 text-ink', icon: CheckCircle },
  CANCELLED: { bg: 'bg-danger/20 text-ink', icon: XCircle },
  COMPLETED: { bg: 'bg-highlight/30 text-ink', icon: CalendarCheck },
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    appointments.value = await listAppointments(props.patientId)
  } catch {
    error.value = 'Não foi possível carregar os agendamentos.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  if (!form.value.professionalId) return
  try {
    await scheduleAppointment(props.patientId, {
      scheduledAt: new Date(form.value.scheduledAt).toISOString(),
      reason: form.value.reason || undefined,
      modality: form.value.modality,
      professionalId: form.value.professionalId,
      serviceTypeId: form.value.serviceTypeId || undefined,
    })
    form.value = {
      scheduledAt: '',
      reason: '',
      modality: 'IN_PERSON',
      professionalId: patientDoctors.value.length === 1 ? patientDoctors.value[0].doctorId : '',
      serviceTypeId: '',
    }
    showForm.value = false
    await load()
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível agendar.'
  }
}

async function act(action: 'confirm' | 'cancel' | 'complete', id: string) {
  try {
    if (action === 'confirm') await confirmAppointment(props.patientId, id)
    if (action === 'cancel') await cancelAppointment(props.patientId, id)
    if (action === 'complete') await completeAppointment(props.patientId, id)
    await load()
  } catch {
    error.value = 'Não foi possível atualizar o agendamento.'
  }
}

// --- Preparo da família (triagem pré-consulta, RN-15) — conteúdo clínico: só médico/admin. ---
const auth = useAuthStore()
const canSeeTriage = computed(() => auth.isAdmin || auth.isDoctor)
const triageOpenFor = ref<string | null>(null)
// undefined = ainda não buscado; null = a família não preencheu.
const triageById = ref<Record<string, Triage | null>>({})
const triageLoadingFor = ref<string | null>(null)

async function toggleTriage(a: Appointment) {
  if (triageOpenFor.value === a.id) {
    triageOpenFor.value = null
    return
  }
  triageOpenFor.value = a.id
  if (triageById.value[a.id] !== undefined) return
  triageLoadingFor.value = a.id
  try {
    triageById.value[a.id] = await fetchTriage(props.patientId, a.id)
  } catch {
    triageOpenFor.value = null
  } finally {
    triageLoadingFor.value = null
  }
}

onMounted(() => {
  load()
  loadServiceTypes()
  loadPatientDoctors()
})
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="flex h-8 w-8 items-center justify-center rounded-control bg-primary/12">
          <CalendarDays :size="16" class="text-primary-strong" />
        </div>
        <h2 class="font-display text-lg font-semibold text-ink">Agendamentos</h2>
      </div>
      <button
        class="flex items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm font-medium text-primary-strong transition-smooth hover:border-primary hover:bg-primary/5"
        @click="showForm = !showForm"
      >
        <Plus v-if="!showForm" :size="14" />
        {{ showForm ? 'Cancelar' : 'Novo agendamento' }}
      </button>
    </div>

    <div v-if="showForm" class="mb-6 animate-slide-down">
      <form
        class="rounded-card border border-line bg-surface p-5 shadow-card"
        @submit.prevent="submit"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="when"
              >Data e hora</label
            >
            <input
              id="when"
              v-model="form.scheduledAt"
              type="datetime-local"
              required
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-muted" for="reason"
              >Motivo (opcional)</label
            >
            <input
              id="reason"
              v-model="form.reason"
              placeholder="Puericultura, retorno, etc."
              class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
            />
          </div>
        </div>
        <div class="mt-4">
          <span class="mb-1.5 block text-sm font-medium text-muted">Modalidade</span>
          <div class="flex gap-1 rounded-control bg-surface-muted p-1">
            <button
              type="button"
              class="flex flex-1 items-center justify-center gap-1.5 rounded-[0.6rem] px-2 py-2 text-sm font-medium transition-smooth"
              :class="
                form.modality === 'IN_PERSON'
                  ? 'bg-surface text-primary-strong shadow-soft'
                  : 'text-muted'
              "
              @click="form.modality = 'IN_PERSON'"
            >
              <CalendarCheck :size="15" /> Presencial
            </button>
            <button
              type="button"
              class="flex flex-1 items-center justify-center gap-1.5 rounded-[0.6rem] px-2 py-2 text-sm font-medium transition-smooth"
              :class="
                form.modality === 'TELEMEDICINE'
                  ? 'bg-surface text-primary-strong shadow-soft'
                  : 'text-muted'
              "
              @click="form.modality = 'TELEMEDICINE'"
            >
              <Video :size="15" /> Telemedicina
            </button>
          </div>
        </div>
        <div class="mt-4">
          <label class="mb-1.5 block text-sm font-medium text-muted" for="ap-doctor"
            >Médico responsável</label
          >
          <select
            v-if="patientDoctors.length"
            id="ap-doctor"
            v-model="form.professionalId"
            class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
          >
            <option value="" disabled>Selecione o médico…</option>
            <option v-for="d in patientDoctors" :key="d.doctorId" :value="d.doctorId">
              {{ d.doctorName }}
            </option>
          </select>
          <p
            v-else
            class="rounded-control border border-line bg-surface-muted/50 px-3 py-2 text-xs text-muted"
          >
            Nenhum médico vinculado a este paciente.
            <router-link
              :to="{ query: { tab: 'doctors' } }"
              class="font-medium text-primary-strong hover:underline"
            >
              Vincule um médico
            </router-link>
            na aba Médicos para poder agendar.
          </p>
        </div>
        <div class="mt-4">
          <label class="mb-1.5 block text-sm font-medium text-muted" for="ap-service"
            >Tipo de atendimento</label
          >
          <select
            v-if="serviceTypes.length"
            id="ap-service"
            v-model="form.serviceTypeId"
            class="w-full rounded-control border border-line bg-surface px-3 py-2.5 transition-smooth focus:border-primary-strong focus:outline-none"
          >
            <option value="">Sem tipo — não gera cobrança</option>
            <option v-for="s in serviceTypes" :key="s.id" :value="s.id">
              {{ s.name }} — {{ formatMoney(s.price) }}
            </option>
          </select>
          <p
            v-else
            class="rounded-control border border-line bg-surface-muted/50 px-3 py-2 text-xs text-muted"
          >
            Nenhum tipo cadastrado.
            <router-link to="/financeiro" class="font-medium text-primary-strong hover:underline">
              Cadastre a tabela de preços
            </router-link>
            para gerar a cobrança ao concluir a consulta.
          </p>
        </div>
        <div class="mt-4">
          <button
            class="gradient-primary hover-lift rounded-control px-5 py-2.5 text-sm font-medium text-white shadow-soft disabled:opacity-50"
            :disabled="!form.professionalId"
          >
            Salvar agendamento
          </button>
        </div>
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
      v-else-if="!appointments.length"
      class="flex flex-col items-center gap-3 py-10 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <CalendarDays :size="22" class="text-primary-strong" />
      </div>
      <p class="text-sm text-muted">Nenhum agendamento.</p>
    </div>

    <ul v-else class="space-y-3">
      <li
        v-for="(a, i) in appointments"
        :key="a.id"
        class="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-5 py-4 shadow-soft transition-smooth hover:shadow-card animate-slide-up"
        :style="{ animationDelay: `${i * 0.05}s` }"
      >
        <div class="flex items-center gap-3">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary/10"
          >
            <Clock :size="15" class="text-primary-strong" />
          </div>
          <div>
            <p class="nums-tabular font-medium text-ink">{{ formatDateTime(a.scheduledAt) }}</p>
            <p v-if="a.reason" class="mt-0.5 text-sm text-muted">{{ a.reason }}</p>
            <span
              v-if="a.modality === 'TELEMEDICINE'"
              class="mt-1 inline-flex items-center gap-1 rounded-pill bg-sky-soft px-2 py-0.5 text-[0.7rem] font-medium text-primary-strong"
            >
              <Video :size="11" /> Telemedicina
            </span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="
              a.modality === 'TELEMEDICINE' &&
              (a.status === 'SCHEDULED' || a.status === 'CONFIRMED') &&
              a.telemedicineStatus !== 'ENDED'
            "
            class="flex items-center gap-1 rounded-control bg-primary-strong px-2.5 py-1.5 text-xs font-medium text-white dark:text-app transition-smooth hover:opacity-90"
            @click="openRoom(a)"
          >
            <Video :size="12" />
            {{ a.telemedicineStatus === 'LIVE' ? 'Entrar' : 'Iniciar' }}
          </button>
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
            :class="statusConfig[a.status].bg"
          >
            <component :is="statusConfig[a.status].icon" :size="12" />
            {{ statusLabel[a.status] }}
          </span>
          <template v-if="a.status === 'SCHEDULED' || a.status === 'CONFIRMED'">
            <button
              v-if="a.status === 'SCHEDULED'"
              class="flex items-center gap-1 rounded-control bg-success/12 px-2.5 py-1.5 text-xs font-medium text-ink transition-smooth hover:bg-success/25"
              @click="act('confirm', a.id)"
            >
              <CheckCircle :size="12" />
              Confirmar
            </button>
            <button
              class="flex items-center gap-1 rounded-control bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-ink transition-smooth hover:bg-primary/20"
              @click="act('complete', a.id)"
            >
              <CalendarCheck :size="12" />
              Concluir
            </button>
            <button
              class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-xs text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
              @click="act('cancel', a.id)"
            >
              <XCircle :size="12" />
              Cancelar
            </button>
          </template>
          <button
            v-if="canSeeTriage"
            class="flex items-center gap-1 rounded-control border border-line px-2.5 py-1.5 text-xs font-medium text-primary-strong transition-smooth hover:bg-primary/5"
            :aria-expanded="triageOpenFor === a.id"
            @click="toggleTriage(a)"
          >
            <ClipboardList :size="12" />
            Preparo da família
          </button>
        </div>

        <!-- Preparo enviado pela família antes da consulta (RN-15) -->
        <div
          v-if="triageOpenFor === a.id"
          class="w-full rounded-card border border-line bg-surface-muted/50 p-4 animate-slide-down"
        >
          <p v-if="triageLoadingFor === a.id" class="text-sm text-muted">Carregando preparo…</p>
          <p v-else-if="triageById[a.id] === null" class="text-sm text-muted">
            A família ainda não preencheu o preparo desta consulta.
          </p>
          <dl v-else-if="triageById[a.id]" class="space-y-2 text-sm">
            <div>
              <dt class="text-xs font-medium text-muted">Motivo</dt>
              <dd class="text-ink">{{ triageById[a.id]?.mainComplaint }}</dd>
            </div>
            <div v-if="triageById[a.id]?.symptoms">
              <dt class="text-xs font-medium text-muted">O que a família observou</dt>
              <dd class="whitespace-pre-wrap text-ink">{{ triageById[a.id]?.symptoms }}</dd>
            </div>
            <div v-if="triageById[a.id]?.startedDaysAgo != null">
              <dt class="text-xs font-medium text-muted">Início</dt>
              <dd class="nums-tabular text-ink">
                há {{ triageById[a.id]?.startedDaysAgo }}
                {{ triageById[a.id]?.startedDaysAgo === 1 ? 'dia' : 'dias' }}
              </dd>
            </div>
            <div v-if="triageById[a.id]?.medications">
              <dt class="text-xs font-medium text-muted">Remédios dados</dt>
              <dd class="text-ink">{{ triageById[a.id]?.medications }}</dd>
            </div>
            <div v-if="triageById[a.id]?.questions">
              <dt class="text-xs font-medium text-muted">Perguntas da família</dt>
              <dd class="whitespace-pre-wrap text-ink">{{ triageById[a.id]?.questions }}</dd>
            </div>
            <p class="pt-1 text-xs text-muted">
              Informado por {{ triageById[a.id]?.guardianName }} — RN-15: relato da família, não
              validado pelo médico.
            </p>
          </dl>
        </div>
      </li>
    </ul>
  </div>
</template>
