<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  getAgenda,
  confirmAppointment,
  cancelAppointment,
  completeAppointment,
  rescheduleAppointment,
  scheduleAppointment,
} from '@/services/appointments'
import { listPatients } from '@/services/patients'
import { listServiceTypes } from '@/services/billing'
import { listPatientDoctors } from '@/services/doctors'
import type {
  Appointment,
  AppointmentModality,
  AppointmentStatus,
  Patient,
  PatientDoctor,
  ServiceType,
} from '@/types/api'
import { formatMoney } from '@/utils/format'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle,
  XCircle,
  CalendarCheck,
  CalendarClock,
  FileText,
  Plus,
  X,
  Search,
  Video,
} from 'lucide-vue-next'

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

const statusLabel: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Agendado',
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
}

// Cor pastel do evento por situação (superfície; texto sempre em tinta de alto contraste).
const statusPill: Record<AppointmentStatus, string> = {
  SCHEDULED: 'bg-sky-soft text-primary-strong',
  CONFIRMED: 'bg-mint-soft text-primary-strong',
  CANCELLED: 'bg-danger-soft text-muted',
  COMPLETED: 'bg-lavender-soft text-primary-strong',
}

const statusBadge: Record<AppointmentStatus, { badge: string; icon: typeof Clock }> = {
  SCHEDULED: { badge: 'bg-surface-muted text-muted', icon: Clock },
  CONFIRMED: { badge: 'bg-success-soft text-ink', icon: CheckCircle },
  CANCELLED: { badge: 'bg-danger-soft text-ink', icon: XCircle },
  COMPLETED: { badge: 'bg-lavender-soft text-ink', icon: CalendarCheck },
}

// --- Datas (sempre no fuso local, para o dia/hora baterem com o que o usuário vê) ---
function pad(n: number): string {
  return String(n).padStart(2, '0')
}
function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}
function localDayOf(isoUtc: string): string {
  return toIso(new Date(isoUtc))
}
function localTimeOf(isoUtc: string): string {
  return new Date(isoUtc).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

const todayIso = toIso(new Date())
const cursor = ref(startOfMonth(new Date()))
const selectedIso = ref(todayIso)
const appointments = ref<Appointment[]>([])
const loading = ref(false)
const error = ref('')

const monthLabel = computed(
  () => `${MONTHS[cursor.value.getMonth()]} de ${cursor.value.getFullYear()}`,
)

// 6 semanas fixas (grade de altura estável), começando no domingo da semana do dia 1.
const weeks = computed(() => {
  const first = startOfMonth(cursor.value)
  const start = new Date(first)
  start.setDate(first.getDate() - first.getDay())
  const rows: { date: Date; iso: string; inMonth: boolean; isToday: boolean }[][] = []
  for (let w = 0; w < 6; w++) {
    const row = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(start)
      date.setDate(start.getDate() + w * 7 + d)
      const iso = toIso(date)
      row.push({
        date,
        iso,
        inMonth: date.getMonth() === first.getMonth(),
        isToday: iso === todayIso,
      })
    }
    rows.push(row)
  }
  return rows
})

const byDay = computed(() => {
  const map: Record<string, Appointment[]> = {}
  for (const a of appointments.value) {
    const day = localDayOf(a.scheduledAt)
    ;(map[day] ??= []).push(a)
  }
  for (const day of Object.keys(map)) {
    map[day].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
  }
  return map
})

const selectedAppts = computed(() => byDay.value[selectedIso.value] ?? [])

const selectedLabel = computed(() => {
  const [y, m, d] = selectedIso.value.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })
})

const summary = computed(() => {
  const count = (s: AppointmentStatus) => appointments.value.filter((a) => a.status === s).length
  return [
    { label: 'No mês', value: appointments.value.length, tint: 'tint-blue', icon: Calendar },
    { label: 'Confirmados', value: count('CONFIRMED'), tint: 'tint-mint', icon: CheckCircle },
    { label: 'Agendados', value: count('SCHEDULED'), tint: 'tint-peach', icon: Clock },
    { label: 'Concluídos', value: count('COMPLETED'), tint: 'tint-lavender', icon: CalendarCheck },
  ]
})

function isActive(a: Appointment): boolean {
  return a.status === 'SCHEDULED' || a.status === 'CONFIRMED'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const grid = weeks.value
    const firstCell = grid[0][0].date
    const lastCell = grid[5][6].date
    const fromIso = new Date(
      firstCell.getFullYear(),
      firstCell.getMonth(),
      firstCell.getDate(),
      0,
      0,
      0,
    ).toISOString()
    const toIsoStr = new Date(
      lastCell.getFullYear(),
      lastCell.getMonth(),
      lastCell.getDate(),
      23,
      59,
      59,
    ).toISOString()
    appointments.value = await getAgenda(fromIso, toIsoStr)
  } catch {
    error.value = 'Não foi possível carregar a agenda.'
  } finally {
    loading.value = false
  }
}

function shiftMonth(delta: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + delta, 1)
}
function goToday() {
  cursor.value = startOfMonth(new Date())
  selectedIso.value = todayIso
}
function selectDay(iso: string) {
  selectedIso.value = iso
}

watch(cursor, load)

// --- Ações sobre um agendamento ---
const acting = ref<string | null>(null)

async function runAction(fn: () => Promise<Appointment>) {
  error.value = ''
  try {
    await fn()
    await load()
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível atualizar o agendamento.'
  }
}

async function confirm(a: Appointment) {
  acting.value = a.id
  await runAction(() => confirmAppointment(a.patientId, a.id))
  acting.value = null
}
async function complete(a: Appointment) {
  acting.value = a.id
  await runAction(() => completeAppointment(a.patientId, a.id))
  acting.value = null
}
async function cancel(a: Appointment) {
  acting.value = a.id
  await runAction(() => cancelAppointment(a.patientId, a.id))
  acting.value = null
}

// --- Remarcar (inline) ---
const reschedulingId = ref<string | null>(null)
const rescheduleAt = ref('')
function startReschedule(a: Appointment) {
  reschedulingId.value = a.id
  // datetime-local no fuso atual
  const d = new Date(a.scheduledAt)
  rescheduleAt.value = `${toIso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
async function submitReschedule(a: Appointment) {
  if (!rescheduleAt.value) return
  acting.value = a.id
  await runAction(() =>
    rescheduleAppointment(a.patientId, a.id, new Date(rescheduleAt.value).toISOString()),
  )
  reschedulingId.value = null
  acting.value = null
}

// --- Nova consulta ---
const patients = ref<Patient[]>([])
const serviceTypes = ref<ServiceType[]>([])
// Médicos vinculados ao paciente escolhido — só eles podem ser agendados para ele.
const patientDoctors = ref<PatientDoctor[]>([])
const loadingDoctors = ref(false)
const showCreate = ref(false)
const creating = ref(false)
const createForm = ref<{
  patientId: string
  patientQuery: string
  professionalId: string
  time: string
  reason: string
  modality: AppointmentModality
  serviceTypeId: string
}>({
  patientId: '',
  patientQuery: '',
  professionalId: '',
  time: '09:00',
  reason: '',
  modality: 'IN_PERSON',
  serviceTypeId: '',
})

// --- Teleconsulta: abre em aba própria (janela independente da videoconferência). ---
function openRoom(a: Appointment) {
  const url = `/teleconsulta/${a.patientId}/${a.id}?paciente=${encodeURIComponent(a.patientName)}`
  window.open(url, '_blank', 'noopener')
}

const patientMatches = computed(() => {
  const q = createForm.value.patientQuery.trim().toLowerCase()
  if (!q || createForm.value.patientId) return []
  return patients.value.filter((p) => p.fullName.toLowerCase().includes(q)).slice(0, 6)
})

function openCreate() {
  showCreate.value = true
  patientDoctors.value = []
  createForm.value = {
    patientId: '',
    patientQuery: '',
    professionalId: '',
    time: '09:00',
    reason: '',
    modality: 'IN_PERSON',
    serviceTypeId: '',
  }
}
// Ao escolher o paciente, carrega só os médicos vinculados a ele (evita agendar com quem não o
// atende). Com um único médico, já deixa selecionado.
async function pickPatient(p: Patient) {
  createForm.value.patientId = p.id
  createForm.value.patientQuery = p.fullName
  createForm.value.professionalId = ''
  loadingDoctors.value = true
  try {
    patientDoctors.value = await listPatientDoctors(p.id)
    if (patientDoctors.value.length === 1) {
      createForm.value.professionalId = patientDoctors.value[0].doctorId
    }
  } catch {
    patientDoctors.value = []
  } finally {
    loadingDoctors.value = false
  }
}
function clearPatient() {
  createForm.value.patientId = ''
  createForm.value.patientQuery = ''
  createForm.value.professionalId = ''
  patientDoctors.value = []
}

async function submitCreate() {
  if (!createForm.value.patientId || !createForm.value.professionalId) return
  creating.value = true
  error.value = ''
  try {
    const scheduledAt = new Date(`${selectedIso.value}T${createForm.value.time}`).toISOString()
    await scheduleAppointment(createForm.value.patientId, {
      scheduledAt,
      reason: createForm.value.reason.trim() || undefined,
      modality: createForm.value.modality,
      professionalId: createForm.value.professionalId,
      serviceTypeId: createForm.value.serviceTypeId || undefined,
    })
    showCreate.value = false
    await load()
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível agendar a consulta.'
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  await load()
  try {
    patients.value = (await listPatients(0, 200)).content
  } catch {
    // a agenda funciona sem a lista; só desabilita o autocomplete de paciente
  }
  try {
    serviceTypes.value = await listServiceTypes()
  } catch {
    // sem a tabela de preços, o agendamento segue sem o tipo de atendimento
  }
})
</script>

<template>
  <section class="mx-auto max-w-6xl px-6 py-8 lg:px-8">
    <!-- Header -->
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4 animate-slide-up">
      <div>
        <h1 class="font-display text-2xl font-semibold text-ink">Agenda</h1>
        <p class="mt-1 text-sm text-muted">Calendário de consultas da clínica</p>
      </div>
      <button class="btn-primary" @click="openCreate">
        <Plus :size="16" />
        Nova consulta
      </button>
    </div>

    <!-- Tiles de resumo -->
    <div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 animate-slide-up stagger-1">
      <div v-for="s in summary" :key="s.label" class="stat-tile" :class="s.tint">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted">{{ s.label }}</span>
          <span
            class="flex h-7 w-7 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10 text-primary-strong"
          >
            <component :is="s.icon" :size="14" />
          </span>
        </div>
        <p class="nums-tabular mt-2 font-display text-2xl font-semibold text-ink">{{ s.value }}</p>
      </div>
    </div>

    <div
      v-if="error"
      class="mb-4 rounded-card border border-danger/25 bg-danger-soft px-5 py-3 text-sm text-ink animate-slide-up"
    >
      {{ error }}
    </div>

    <div class="grid gap-6 lg:grid-cols-3 animate-slide-up stagger-2">
      <!-- Calendário -->
      <div class="lg:col-span-2">
        <div class="surface-card p-4 sm:p-5">
          <!-- Navegação do mês -->
          <div class="mb-4 flex items-center justify-between">
            <h2 class="font-display text-lg font-semibold capitalize text-ink">{{ monthLabel }}</h2>
            <div class="flex items-center gap-1">
              <button class="btn-ghost px-2.5" title="Hoje" @click="goToday">Hoje</button>
              <button
                class="flex h-8 w-8 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
                aria-label="Mês anterior"
                @click="shiftMonth(-1)"
              >
                <ChevronLeft :size="18" />
              </button>
              <button
                class="flex h-8 w-8 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
                aria-label="Próximo mês"
                @click="shiftMonth(1)"
              >
                <ChevronRight :size="18" />
              </button>
            </div>
          </div>

          <!-- Cabeçalho dos dias da semana -->
          <div class="grid grid-cols-7 gap-1 pb-1">
            <div
              v-for="d in WEEKDAYS"
              :key="d"
              class="py-1 text-center text-[0.7rem] font-semibold uppercase tracking-wide text-muted"
            >
              {{ d }}
            </div>
          </div>

          <!-- Grade -->
          <div v-if="loading" class="flex items-center justify-center py-20">
            <div
              class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
            />
          </div>
          <div v-else class="grid grid-cols-7 gap-1">
            <button
              v-for="cell in weeks.flat()"
              :key="cell.iso"
              type="button"
              class="flex min-h-[4.5rem] flex-col gap-1 rounded-xl border p-1.5 text-left transition-smooth sm:min-h-[5.5rem]"
              :class="[
                cell.inMonth ? 'bg-surface' : 'bg-surface-muted/40',
                selectedIso === cell.iso
                  ? 'border-primary ring-2 ring-primary/30'
                  : 'border-line hover:border-primary/40',
              ]"
              @click="selectDay(cell.iso)"
            >
              <span
                class="nums-tabular flex h-6 w-6 items-center justify-center self-end rounded-full text-xs font-semibold"
                :class="[
                  cell.isToday ? 'bg-primary-strong text-white dark:text-app' : '',
                  cell.inMonth ? 'text-ink' : 'text-muted/60',
                ]"
              >
                {{ cell.date.getDate() }}
              </span>
              <!-- Eventos (até 2 + contador) -->
              <span
                v-for="a in (byDay[cell.iso] ?? []).slice(0, 2)"
                :key="a.id"
                class="truncate rounded-md px-1.5 py-0.5 text-[0.65rem] font-medium leading-tight"
                :class="[statusPill[a.status], a.status === 'CANCELLED' ? 'line-through' : '']"
              >
                {{ localTimeOf(a.scheduledAt) }} {{ a.patientName }}
              </span>
              <span
                v-if="(byDay[cell.iso] ?? []).length > 2"
                class="px-1.5 text-[0.65rem] font-medium text-muted"
              >
                +{{ (byDay[cell.iso] ?? []).length - 2 }} mais
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- Painel do dia selecionado -->
      <div class="lg:col-span-1">
        <div class="surface-card p-5">
          <div class="mb-4 flex items-center gap-2.5">
            <span class="section-icon tint-peach text-primary-strong"
              ><CalendarClock :size="16"
            /></span>
            <h2 class="font-display text-base font-semibold capitalize text-ink">
              {{ selectedLabel }}
            </h2>
          </div>

          <!-- Vazio -->
          <div
            v-if="!selectedAppts.length"
            class="flex flex-col items-center gap-3 py-10 text-center"
          >
            <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted">
              <Calendar :size="20" class="text-muted" />
            </div>
            <p class="text-sm text-muted">Nenhuma consulta neste dia.</p>
            <button class="btn-ghost" @click="openCreate">
              <Plus :size="14" />
              Agendar
            </button>
          </div>

          <!-- Lista do dia -->
          <ul v-else class="space-y-3">
            <li
              v-for="a in selectedAppts"
              :key="a.id"
              class="rounded-card border border-line p-3.5"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="nums-tabular flex items-center gap-1.5 font-semibold text-ink">
                    <Clock :size="13" class="text-primary-strong" />
                    {{ localTimeOf(a.scheduledAt) }}
                  </p>
                  <p class="mt-0.5 truncate text-sm font-medium text-ink">{{ a.patientName }}</p>
                  <p v-if="a.reason" class="mt-0.5 text-sm text-muted">{{ a.reason }}</p>
                  <span
                    v-if="a.modality === 'TELEMEDICINE'"
                    class="mt-1 inline-flex items-center gap-1 rounded-pill bg-sky-soft px-2 py-0.5 text-[0.7rem] font-medium text-primary-strong"
                  >
                    <Video :size="11" /> Telemedicina
                  </span>
                </div>
                <span class="badge shrink-0" :class="statusBadge[a.status].badge">
                  <component :is="statusBadge[a.status].icon" :size="12" />
                  {{ statusLabel[a.status] }}
                </span>
              </div>

              <!-- Remarcar (inline) -->
              <div
                v-if="reschedulingId === a.id"
                class="mt-3 flex flex-wrap items-end gap-2 rounded-control bg-surface-muted/60 p-2.5"
              >
                <input
                  v-model="rescheduleAt"
                  type="datetime-local"
                  class="field nums-tabular flex-1 py-1.5"
                />
                <button
                  class="btn-primary px-3 py-1.5 text-sm"
                  :disabled="acting === a.id"
                  @click="submitReschedule(a)"
                >
                  Salvar
                </button>
                <button class="btn-ghost px-3 py-1.5 text-sm" @click="reschedulingId = null">
                  Cancelar
                </button>
              </div>

              <!-- Ações -->
              <div v-else class="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  v-if="
                    a.modality === 'TELEMEDICINE' && isActive(a) && a.telemedicineStatus !== 'ENDED'
                  "
                  class="inline-flex items-center gap-1 rounded-control bg-primary-strong px-2.5 py-1.5 text-xs font-medium text-white dark:text-app transition-smooth hover:opacity-90"
                  @click="openRoom(a)"
                >
                  <Video :size="13" />
                  {{ a.telemedicineStatus === 'LIVE' ? 'Entrar' : 'Iniciar' }} teleconsulta
                </button>
                <button
                  v-if="a.status === 'SCHEDULED'"
                  class="rounded-control bg-mint-soft px-2.5 py-1.5 text-xs font-medium text-primary-strong transition-smooth hover:opacity-80 disabled:opacity-50"
                  :disabled="acting === a.id"
                  @click="confirm(a)"
                >
                  Confirmar
                </button>
                <button
                  v-if="isActive(a)"
                  class="rounded-control bg-lavender-soft px-2.5 py-1.5 text-xs font-medium text-primary-strong transition-smooth hover:opacity-80 disabled:opacity-50"
                  :disabled="acting === a.id"
                  @click="complete(a)"
                >
                  Concluir
                </button>
                <button
                  v-if="isActive(a)"
                  class="rounded-control bg-surface-muted px-2.5 py-1.5 text-xs font-medium text-muted transition-smooth hover:text-ink"
                  @click="startReschedule(a)"
                >
                  Remarcar
                </button>
                <button
                  v-if="isActive(a)"
                  class="rounded-control px-2.5 py-1.5 text-xs font-medium text-danger transition-smooth hover:bg-danger-soft disabled:opacity-50"
                  :disabled="acting === a.id"
                  @click="cancel(a)"
                >
                  Cancelar
                </button>
                <router-link
                  :to="`/patients/${a.patientId}`"
                  class="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary-strong transition-smooth hover:gap-1.5"
                >
                  <FileText :size="13" />
                  Prontuário
                </router-link>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- Modal: nova consulta -->
    <div
      v-if="showCreate"
      class="fixed inset-0 z-50 flex items-center justify-center bg-shade/40 p-4 backdrop-blur-sm"
      @click.self="showCreate = false"
    >
      <div
        class="w-full max-w-md surface-card p-6 animate-scale-in"
        role="dialog"
        aria-modal="true"
      >
        <div class="mb-4 flex items-center justify-between">
          <h3 class="font-display text-lg font-semibold text-ink">Nova consulta</h3>
          <button class="text-muted hover:text-ink" @click="showCreate = false">
            <X :size="18" />
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="submitCreate">
          <!-- Paciente (autocomplete) -->
          <div class="relative">
            <label class="field-label" for="ap-patient">Paciente</label>
            <div v-if="createForm.patientId" class="flex items-center gap-2">
              <span class="flex-1 rounded-control bg-mint-soft px-3 py-2.5 text-sm text-ink">
                {{ createForm.patientQuery }}
              </span>
              <button type="button" class="btn-ghost px-3" @click="clearPatient">Trocar</button>
            </div>
            <template v-else>
              <div class="relative">
                <div
                  class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                >
                  <Search :size="15" />
                </div>
                <input
                  id="ap-patient"
                  v-model="createForm.patientQuery"
                  autocomplete="off"
                  placeholder="Buscar pelo nome…"
                  class="field pl-9"
                />
              </div>
              <ul
                v-if="patientMatches.length"
                class="absolute z-10 mt-1 w-full overflow-hidden rounded-control border border-line bg-surface shadow-card"
              >
                <li v-for="p in patientMatches" :key="p.id">
                  <button
                    type="button"
                    class="block w-full px-3 py-2 text-left text-sm text-ink transition-smooth hover:bg-sky-soft"
                    @click="pickPatient(p)"
                  >
                    {{ p.fullName }}
                  </button>
                </li>
              </ul>
            </template>
          </div>

          <!-- Médico responsável: só os vinculados ao paciente escolhido (evita quebra). -->
          <div v-if="createForm.patientId">
            <label class="field-label" for="ap-doctor">Médico responsável</label>
            <select
              v-if="patientDoctors.length"
              id="ap-doctor"
              v-model="createForm.professionalId"
              class="field"
            >
              <option value="" disabled>Selecione o médico…</option>
              <option v-for="d in patientDoctors" :key="d.doctorId" :value="d.doctorId">
                {{ d.doctorName }}
              </option>
            </select>
            <p v-else-if="loadingDoctors" class="px-1 py-2 text-xs text-muted">
              Carregando médicos…
            </p>
            <p
              v-else
              class="rounded-control border border-line bg-surface-muted/50 px-3 py-2 text-xs text-muted"
            >
              Este paciente não tem médico vinculado.
              <router-link
                :to="`/patients/${createForm.patientId}?tab=doctors`"
                class="font-medium text-primary-strong hover:underline"
              >
                Vincule um médico
              </router-link>
              no perfil para poder agendar.
            </p>
          </div>

          <!-- Modalidade: presencial ou telemedicina -->
          <div>
            <span class="field-label">Modalidade</span>
            <div class="flex gap-1 rounded-control bg-surface-muted p-1">
              <button
                type="button"
                class="flex flex-1 items-center justify-center gap-1.5 rounded-[0.6rem] px-2 py-2 text-sm font-medium transition-smooth"
                :class="
                  createForm.modality === 'IN_PERSON'
                    ? 'bg-surface text-primary-strong shadow-soft'
                    : 'text-muted'
                "
                @click="createForm.modality = 'IN_PERSON'"
              >
                <CalendarCheck :size="15" /> Presencial
              </button>
              <button
                type="button"
                class="flex flex-1 items-center justify-center gap-1.5 rounded-[0.6rem] px-2 py-2 text-sm font-medium transition-smooth"
                :class="
                  createForm.modality === 'TELEMEDICINE'
                    ? 'bg-surface text-primary-strong shadow-soft'
                    : 'text-muted'
                "
                @click="createForm.modality = 'TELEMEDICINE'"
              >
                <Video :size="15" /> Telemedicina
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="field-label" for="ap-date">Data</label>
              <input
                id="ap-date"
                v-model="selectedIso"
                type="date"
                :min="todayIso"
                class="field nums-tabular"
              />
            </div>
            <div>
              <label class="field-label" for="ap-time">Horário</label>
              <input
                id="ap-time"
                v-model="createForm.time"
                type="time"
                class="field nums-tabular"
              />
            </div>
          </div>

          <div>
            <label class="field-label" for="ap-reason">Motivo (opcional)</label>
            <input
              id="ap-reason"
              v-model="createForm.reason"
              placeholder="Ex.: puericultura, retorno…"
              class="field"
            />
          </div>

          <div>
            <label class="field-label" for="ap-service">Tipo de atendimento</label>
            <select
              v-if="serviceTypes.length"
              id="ap-service"
              v-model="createForm.serviceTypeId"
              class="field"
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

          <div class="flex items-center justify-end gap-3 pt-1">
            <button type="button" class="btn-ghost" @click="showCreate = false">Cancelar</button>
            <button
              class="btn-primary"
              :disabled="!createForm.patientId || !createForm.professionalId || creating"
            >
              {{ creating ? 'Agendando…' : 'Agendar consulta' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
