<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import type {
  Appointment,
  DoseStatus,
  DoseStatusLine,
  GrowthClassification,
  GrowthCurve,
  Measurement,
  MeasurementType,
  MilestoneDomain,
  MilestoneStatus,
  MilestoneStatusLine,
} from '@crescer/api'
import {
  fetchChildren,
  fetchGrowthCurve,
  fetchMeasurements,
  fetchMilestones,
  fetchVaccineStatus,
} from '@/services/caderneta'
import { fetchUnreadMessages } from '@/services/messages'
import { confirmAppointment, fetchAppointments, requestReschedule } from '@/services/appointments'
import type { GuardianChild } from '@/types/guardian'
import {
  ageLabel,
  dayHint,
  formatDate,
  formatDateTime,
  initialOf,
  monthsBetween,
  monthsLabel,
} from '@/utils/format'
import GrowthChart from '@/components/GrowthChart.vue'
import MessageThread from '@/components/MessageThread.vue'
import ChildHome from '@/components/ChildHome.vue'
import TriageForm from '@/components/TriageForm.vue'
// Carrega o vídeo (livekit-client, pesado) só quando o responsável entra numa teleconsulta.
const WaitingRoom = defineAsyncComponent(() => import('@/components/WaitingRoom.vue'))
import {
  ArrowLeft,
  CalendarClock,
  Check,
  ClipboardList,
  Home,
  Syringe,
  TrendingUp,
  Send,
  Sparkles,
  MessageCircle,
  MessageSquare,
  CalendarDays,
  Footprints,
  Puzzle,
  Users,
  Video,
  LoaderCircle,
} from 'lucide-vue-next'

const props = defineProps<{ id: string }>()
const router = useRouter()

type Tab = 'inicio' | 'vacinas' | 'crescimento' | 'desenvolvimento' | 'consultas' | 'recados'
// Início é a home da criança (conteúdo educativo + documentos) — a primeira coisa que aparece.
const tab = ref<Tab>('inicio')
const tabs: { key: Tab; label: string; icon: typeof Syringe }[] = [
  { key: 'inicio', label: 'Início', icon: Home },
  { key: 'vacinas', label: 'Vacinas', icon: Syringe },
  { key: 'crescimento', label: 'Crescimento', icon: TrendingUp },
  { key: 'desenvolvimento', label: 'Marcos', icon: Sparkles },
  { key: 'consultas', label: 'Consultas', icon: CalendarDays },
  { key: 'recados', label: 'Recados', icon: MessageCircle },
]
const unreadMessages = ref(0)

const child = ref<GuardianChild | null>(null)
const vaccines = ref<DoseStatusLine[]>([])
const milestones = ref<MilestoneStatusLine[]>([])
const curve = ref<GrowthCurve | null>(null)
const measurements = ref<Measurement[]>([])

const loading = ref(true)
const error = ref('')
const growthLoading = ref(false)

const firstName = computed(() => child.value?.fullName.trim().split(/\s+/)[0] ?? 'a criança')

const growthType = ref<MeasurementType>('WEIGHT')
const growthTypes: { key: MeasurementType; label: string; unit: string }[] = [
  { key: 'WEIGHT', label: 'Peso', unit: 'kg' },
  { key: 'HEIGHT', label: 'Estatura', unit: 'cm' },
  { key: 'HEAD_CIRCUMFERENCE', label: 'Perímetro cefálico', unit: 'cm' },
  { key: 'BMI', label: 'IMC', unit: 'kg/m²' },
]

const doseStyle: Record<DoseStatus, { label: string; cls: string }> = {
  APPLIED: { label: 'Aplicada', cls: 'bg-success-soft text-success' },
  SCHEDULED: { label: 'Prevista', cls: 'bg-sky-soft text-primary-strong' },
  DUE: { label: 'No prazo', cls: 'bg-warning-soft text-warning' },
  OVERDUE: { label: 'Atrasada', cls: 'bg-danger-soft text-danger' },
}

// --- Vacinas: linha do tempo por idade, como na caderneta de papel ---

interface VaccineGroup {
  months: number
  label: string
  dueDate: string
  doses: DoseStatusLine[]
  worst: DoseStatus
}

const doseRank: Record<DoseStatus, number> = { APPLIED: 0, SCHEDULED: 1, DUE: 2, OVERDUE: 3 }

const groupDot: Record<DoseStatus, string> = {
  APPLIED: 'border-success bg-success',
  SCHEDULED: 'border-line-strong bg-surface',
  DUE: 'border-warning bg-warning',
  OVERDUE: 'border-danger bg-danger',
}

const vaccineGroups = computed<VaccineGroup[]>(() => {
  if (!child.value) return []
  const birth = child.value.birthDate
  const byAge = new Map<number, DoseStatusLine[]>()
  for (const dose of vaccines.value) {
    const months = monthsBetween(birth, dose.dueDate)
    const group = byAge.get(months)
    if (group) group.push(dose)
    else byAge.set(months, [dose])
  }
  return [...byAge.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([months, doses]) => ({
      months,
      label: monthsLabel(months),
      dueDate: doses.reduce((min, d) => (d.dueDate < min ? d.dueDate : min), doses[0].dueDate),
      doses: [...doses].sort(
        (a, b) => a.dueDate.localeCompare(b.dueDate) || a.vaccineName.localeCompare(b.vaccineName),
      ),
      worst: doses.reduce<DoseStatus>(
        (w, d) => (doseRank[d.status] > doseRank[w] ? d.status : w),
        'APPLIED',
      ),
    }))
})

const vaccineSummary = computed(() => {
  const overdue = vaccines.value.filter((v) => v.status === 'OVERDUE').length
  const applied = vaccines.value.filter((v) => v.status === 'APPLIED').length
  const total = vaccines.value.length
  return { overdue, applied, total, pct: total ? Math.round((applied / total) * 100) : 0 }
})

// --- Crescimento: manchete da última medida ---

const latestMeasure = computed<Measurement | null>(() => {
  if (!measurements.value.length) return null
  return [...measurements.value].sort((a, b) => a.ageDays - b.ageDays)[
    measurements.value.length - 1
  ]
})

const classificationBadge: Record<GrowthClassification, { label: string; cls: string }> = {
  NORMAL: { label: 'na faixa esperada', cls: 'bg-success-soft text-success' },
  ATTENTION_LOW: { label: 'vale acompanhar', cls: 'bg-warning-soft text-warning' },
  ATTENTION_HIGH: { label: 'vale acompanhar', cls: 'bg-warning-soft text-warning' },
  ALERT_LOW: { label: 'converse com o pediatra', cls: 'bg-danger-soft text-danger' },
  ALERT_HIGH: { label: 'converse com o pediatra', cls: 'bg-danger-soft text-danger' },
}

const latestBadge = computed(() => {
  const m = latestMeasure.value
  if (!m || m.percentile == null) return null
  const p = `P${Math.round(m.percentile)}`
  if (!m.classification) return { text: p, cls: 'bg-sky-soft text-primary-strong' }
  const meta = classificationBadge[m.classification]
  return { text: `${p} · ${meta.label}`, cls: meta.cls }
})

const growthUnit = computed(() => growthTypes.find((g) => g.key === growthType.value)?.unit ?? 'kg')

function formatValue(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

// --- Marcos: o que pede atenção vem primeiro ---

const milestoneStyle: Record<MilestoneStatus, { label: string; cls: string }> = {
  ACHIEVED: { label: 'Conquistado', cls: 'bg-success-soft text-success' },
  ON_TRACK: { label: 'No caminho', cls: 'bg-sky-soft text-primary-strong' },
  ATTENTION: { label: 'Vale atenção', cls: 'bg-warning-soft text-warning' },
}

const milestoneRank: Record<MilestoneStatus, number> = { ATTENTION: 0, ON_TRACK: 1, ACHIEVED: 2 }

const domainMeta: Record<
  MilestoneDomain,
  { label: string; icon: typeof Footprints; tint: string }
> = {
  MOTOR: { label: 'Motor', icon: Footprints, tint: 'tint-blue' },
  LANGUAGE: { label: 'Linguagem', icon: MessageSquare, tint: 'tint-lavender' },
  SOCIAL: { label: 'Social', icon: Users, tint: 'tint-peach' },
  COGNITIVE: { label: 'Cognitivo', icon: Puzzle, tint: 'tint-mint' },
}

const sortedMilestones = computed(() =>
  [...milestones.value].sort((a, b) => milestoneRank[a.status] - milestoneRank[b.status]),
)

function milestoneLimit(m: MilestoneStatusLine): string {
  const months = Math.round(m.limitAgeDays / 30.4375)
  return months > 0 ? `até ${monthsLabel(months)}` : ''
}

// --- Consultas / teleconsulta ---

const appointments = ref<Appointment[]>([])
const roomAppt = ref<Appointment | null>(null)

const apptStatusLabel: Record<Appointment['status'], string> = {
  SCHEDULED: 'Agendada',
  CONFIRMED: 'Confirmada',
  CANCELLED: 'Cancelada',
  COMPLETED: 'Concluída',
}

// Uma consulta em andamento continua "próxima" por até 2h após o horário marcado.
const RECENT_MS = 2 * 60 * 60 * 1000

const upcomingAppointments = computed(() =>
  appointments.value
    .filter(
      (a) =>
        (a.status === 'SCHEDULED' || a.status === 'CONFIRMED') &&
        new Date(a.scheduledAt).getTime() >= Date.now() - RECENT_MS,
    )
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
)

const pastAppointments = computed(() =>
  appointments.value
    .filter((a) => !upcomingAppointments.value.includes(a))
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
)

const hasLiveTele = computed(() => appointments.value.some((a) => a.telemedicineStatus === 'LIVE'))

function canJoinTele(a: Appointment): boolean {
  return (
    a.modality === 'TELEMEDICINE' &&
    (a.status === 'SCHEDULED' || a.status === 'CONFIRMED') &&
    a.telemedicineStatus !== 'ENDED' &&
    a.telemedicineStatus !== 'CANCELLED'
  )
}

function closeRoom() {
  roomAppt.value = null
  fetchAppointments(props.id)
    .then((a) => (appointments.value = a))
    .catch(() => {})
}

// --- Confirmação e pedido de remarcação (o consultório é quem remarca de fato) ---

const confirmingId = ref<string | null>(null)
const rescheduleFor = ref<string | null>(null)
const rescheduleNote = ref('')
const rescheduleSending = ref(false)
const rescheduleSentFor = ref<string | null>(null)
const apptActionError = ref('')

async function doConfirm(a: Appointment) {
  apptActionError.value = ''
  confirmingId.value = a.id
  try {
    const updated = await confirmAppointment(props.id, a.id)
    const i = appointments.value.findIndex((x) => x.id === a.id)
    if (i >= 0) appointments.value[i] = updated
  } catch {
    apptActionError.value = 'Não foi possível confirmar agora. Tente de novo em instantes.'
  } finally {
    confirmingId.value = null
  }
}

function toggleReschedule(a: Appointment) {
  rescheduleFor.value = rescheduleFor.value === a.id ? null : a.id
  rescheduleNote.value = ''
}

async function sendReschedule(a: Appointment) {
  apptActionError.value = ''
  rescheduleSending.value = true
  try {
    await requestReschedule(props.id, a.id, rescheduleNote.value.trim())
    rescheduleSentFor.value = a.id
    rescheduleFor.value = null
  } catch {
    apptActionError.value = 'Não foi possível enviar o pedido. Tente de novo em instantes.'
  } finally {
    rescheduleSending.value = false
  }
}

// --- Preparo da consulta (triagem pré-consulta, RN-15) ---

const triageFor = ref<string | null>(null)

function toggleTriage(a: Appointment) {
  triageFor.value = triageFor.value === a.id ? null : a.id
}

function messageFrom(e: unknown): string {
  const err = e as AxiosError
  if (err.response?.status === 404) return 'Criança não encontrada.'
  if (err.response?.status === 401) return 'Sua sessão expirou. Entre novamente.'
  return 'Não foi possível carregar a caderneta. Verifique a conexão e tente de novo.'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [children, vax, marcos] = await Promise.all([
      fetchChildren(),
      fetchVaccineStatus(props.id),
      fetchMilestones(props.id),
    ])
    child.value = children.find((c) => c.id === props.id) ?? null
    if (!child.value) {
      error.value = 'Criança não encontrada.'
      return
    }
    vaccines.value = vax
    milestones.value = marcos
    // Não bloqueia a caderneta: recados e consultas carregam em paralelo e falham em silêncio.
    fetchUnreadMessages(props.id)
      .then((n) => (unreadMessages.value = n))
      .catch(() => {})
    fetchAppointments(props.id)
      .then((a) => (appointments.value = a))
      .catch(() => {})
    await loadGrowth()
  } catch (e) {
    error.value = messageFrom(e)
  } finally {
    loading.value = false
  }
}

async function loadGrowth() {
  growthLoading.value = true
  try {
    const [c, m] = await Promise.all([
      fetchGrowthCurve(props.id, growthType.value),
      fetchMeasurements(props.id, growthType.value),
    ])
    curve.value = c
    measurements.value = m
  } catch {
    curve.value = null
  } finally {
    growthLoading.value = false
  }
}

watch(growthType, loadGrowth)
// Trocar de seção volta ao topo — cada seção começa do começo.
watch(tab, () => window.scrollTo(0, 0))
onMounted(load)
</script>

<template>
  <div class="min-h-svh">
    <!-- Cabeçalho fixo: identidade da criança sempre à vista -->
    <header class="glass sticky top-0 z-30 border-b border-line/70 pt-safe">
      <div class="mx-auto flex w-full max-w-lg items-center gap-3 px-5 py-3">
        <button
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-primary-strong transition-smooth hover:bg-sky-soft"
          type="button"
          aria-label="Voltar para seus filhos"
          @click="router.back()"
        >
          <ArrowLeft class="h-5 w-5" />
        </button>
        <div class="min-w-0 flex-1">
          <h1 class="truncate font-display text-lg font-semibold text-primary-strong">
            {{ child?.fullName ?? 'Caderneta' }}
          </h1>
          <p v-if="child" class="text-xs text-muted">{{ ageLabel(child.birthDate) }}</p>
        </div>
        <span
          v-if="child"
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill font-display text-base font-semibold text-primary-strong tint-blue"
          aria-hidden="true"
        >
          {{ initialOf(child.fullName) }}
        </span>
      </div>
    </header>

    <!-- Na aba Recados a própria seção reserva o espaço do menu, para o campo de escrever
         terminar colado nele — sem o respiro padrão das outras abas. -->
    <main
      class="mx-auto w-full max-w-lg px-5 pt-4"
      :class="
        tab === 'recados' && !loading && !error
          ? 'pb-0'
          : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]'
      "
    >
      <!-- Carregando (primeira carga) -->
      <div v-if="loading" class="mt-10 flex flex-col items-center text-muted">
        <LoaderCircle class="h-7 w-7 animate-spin text-primary" />
        <p class="mt-3 text-sm">Carregando a caderneta…</p>
      </div>

      <!-- Erro -->
      <div v-else-if="error" class="surface-card mt-6 p-6 text-center">
        <p class="text-sm text-ink">{{ error }}</p>
        <button class="btn-ghost mt-4" type="button" @click="load">Tentar de novo</button>
      </div>

      <template v-else>
        <!-- Início: a home da criança (conteúdo educativo + documentos do consultório) -->
        <section v-if="tab === 'inicio'">
          <ChildHome :child-id="props.id" :first-name="firstName" />
        </section>

        <!-- Vacinas -->
        <section v-else-if="tab === 'vacinas'" class="animate-fade-in">
          <!-- Resumo: progresso e o que fazer a seguir -->
          <div class="surface-card p-4">
            <div class="flex items-baseline justify-between gap-3">
              <p class="text-sm font-medium text-ink">Doses aplicadas</p>
              <p class="nums-tabular text-sm text-muted">
                <span class="text-lg font-semibold text-ink">{{ vaccineSummary.applied }}</span>
                de {{ vaccineSummary.total }}
              </p>
            </div>
            <div
              class="mt-2.5 h-1.5 overflow-hidden rounded-pill bg-surface-muted"
              role="progressbar"
              :aria-valuenow="vaccineSummary.pct"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Progresso do calendário vacinal"
            >
              <div
                class="h-full rounded-pill transition-smooth"
                :style="{
                  width: `${vaccineSummary.pct}%`,
                  background:
                    'linear-gradient(90deg, var(--color-primary), var(--color-secondary))',
                }"
              />
            </div>
            <p
              v-if="vaccineSummary.overdue"
              class="mt-3 rounded-control px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft tint-rose"
            >
              <strong class="nums-tabular">
                {{ vaccineSummary.overdue }}
                {{ vaccineSummary.overdue === 1 ? 'dose atrasada' : 'doses atrasadas' }}.
              </strong>
              Fale com o consultório para colocar o calendário em dia.
            </p>
            <p
              v-else-if="vaccineSummary.total && vaccineSummary.applied === vaccineSummary.total"
              class="mt-3 rounded-control px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft tint-mint"
            >
              Calendário em dia — todas as doses previstas foram aplicadas.
            </p>
          </div>

          <!-- Linha do tempo por idade, como na caderneta de papel -->
          <ol v-if="vaccineGroups.length" class="relative mt-6" aria-label="Vacinas por idade">
            <div
              class="absolute bottom-6 left-[0.5625rem] top-2 w-px bg-line-strong"
              aria-hidden="true"
            />
            <li v-for="g in vaccineGroups" :key="g.months" class="relative pb-5 pl-8">
              <span
                class="absolute left-0 top-0.5 flex h-[1.1875rem] w-[1.1875rem] items-center justify-center rounded-full border-2"
                :class="groupDot[g.worst]"
                aria-hidden="true"
              >
                <Check v-if="g.worst === 'APPLIED'" class="h-3 w-3 text-white" :stroke-width="3" />
              </span>
              <div class="flex items-baseline justify-between gap-3">
                <h3 class="text-sm font-semibold text-ink">{{ g.label }}</h3>
                <p class="nums-tabular text-xs text-muted">{{ formatDate(g.dueDate) }}</p>
              </div>
              <div class="surface-card mt-2 divide-y divide-line">
                <div
                  v-for="v in g.doses"
                  :key="`${v.vaccineCode}-${v.doseNumber}`"
                  class="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div class="min-w-0">
                    <p class="truncate text-sm text-ink">
                      {{ v.vaccineName }}
                      <span class="text-muted">· dose {{ v.doseNumber }}</span>
                    </p>
                    <p v-if="v.appliedOn" class="nums-tabular text-xs text-muted">
                      aplicada em {{ formatDate(v.appliedOn) }}
                    </p>
                  </div>
                  <span class="badge shrink-0 px-2.5 py-0.5" :class="doseStyle[v.status].cls">
                    {{ doseStyle[v.status].label }}
                  </span>
                </div>
              </div>
            </li>
          </ol>
          <p v-else class="surface-card mt-4 p-6 text-center text-sm text-muted">
            Ainda não há vacinas no calendário desta criança.
          </p>
        </section>

        <!-- Crescimento -->
        <section v-else-if="tab === 'crescimento'" class="animate-fade-in">
          <!-- Quatro indicadores: grade 2×2 para os rótulos longos (perímetro cefálico) caberem. -->
          <div class="grid grid-cols-2 gap-1 rounded-control bg-surface-muted p-1" role="tablist">
            <button
              v-for="g in growthTypes"
              :key="g.key"
              type="button"
              role="tab"
              :aria-selected="growthType === g.key"
              class="min-h-10 rounded-[0.6rem] px-2 py-1.5 text-xs font-medium transition-smooth"
              :class="
                growthType === g.key ? 'bg-surface text-primary-strong shadow-soft' : 'text-muted'
              "
              @click="growthType = g.key"
            >
              {{ g.label }}
            </button>
          </div>

          <!-- Última medida: a resposta rápida, antes do gráfico -->
          <div v-if="latestMeasure && !growthLoading" class="surface-card mt-4 p-4 tint-mint">
            <p class="text-xs text-muted">Última medida</p>
            <div class="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1.5">
              <p class="nums-tabular text-2xl font-semibold text-ink">
                {{ formatValue(latestMeasure.value) }}
                <span class="text-sm font-normal text-muted">{{ growthUnit }}</span>
              </p>
              <span v-if="latestBadge" class="badge" :class="latestBadge.cls">
                {{ latestBadge.text }}
              </span>
            </div>
            <p class="nums-tabular mt-1 text-xs text-muted">
              em {{ formatDate(latestMeasure.measuredOn) }}
            </p>
          </div>

          <div class="surface-card mt-4 p-4">
            <div v-if="growthLoading" class="flex h-72 items-center justify-center text-muted">
              <LoaderCircle class="h-6 w-6 animate-spin text-primary" />
            </div>
            <GrowthChart v-else-if="curve" :curve="curve" :measurements="measurements" />
            <p v-else class="py-16 text-center text-sm text-muted">
              Não foi possível montar a curva agora.
            </p>
          </div>

          <p class="mt-3 px-1 text-xs text-muted">
            As linhas são a referência da OMS (percentis 3 a 97). Os pontos são as medidas do seu
            filho registradas pelo pediatra.
          </p>
        </section>

        <!-- Desenvolvimento -->
        <section v-else-if="tab === 'desenvolvimento'" class="animate-fade-in">
          <ul v-if="sortedMilestones.length" class="space-y-2">
            <li
              v-for="m in sortedMilestones"
              :key="m.code"
              class="surface-card flex items-center gap-3 p-3.5"
            >
              <span
                class="section-icon rounded-control text-primary-strong"
                :class="domainMeta[m.domain].tint"
                aria-hidden="true"
              >
                <component :is="domainMeta[m.domain].icon" class="h-5 w-5" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium leading-snug text-ink">{{ m.description }}</p>
                <p class="mt-0.5 text-xs text-muted">
                  {{ domainMeta[m.domain].label }}
                  <template v-if="m.achievedOn">
                    · conquistado em {{ formatDate(m.achievedOn) }}
                  </template>
                  <template v-else-if="milestoneLimit(m)"> · {{ milestoneLimit(m) }}</template>
                </p>
              </div>
              <span class="badge shrink-0" :class="milestoneStyle[m.status].cls">
                {{ milestoneStyle[m.status].label }}
              </span>
            </li>
          </ul>
          <p v-else class="surface-card p-6 text-center text-sm text-muted">
            Ainda não há marcos para acompanhar nesta idade.
          </p>

          <p class="mt-3 px-1 text-xs text-muted">
            Cada criança tem seu ritmo. "Vale atenção" é só um lembrete para conversar com o
            pediatra — não é um diagnóstico.
          </p>
        </section>

        <!-- Consultas -->
        <section v-else-if="tab === 'consultas'" class="animate-fade-in">
          <p
            v-if="apptActionError"
            class="mb-3 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink"
            role="alert"
          >
            {{ apptActionError }}
          </p>
          <template v-if="upcomingAppointments.length">
            <h3 class="text-xs font-semibold uppercase tracking-wide text-muted">Próximas</h3>
            <ul class="mt-2 space-y-3">
              <li
                v-for="(a, i) in upcomingAppointments"
                :key="a.id"
                class="surface-card p-4"
                :class="{ 'tint-blue': i === 0 }"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <p class="nums-tabular text-base font-semibold text-ink">
                        {{ formatDateTime(a.scheduledAt) }}
                      </p>
                      <span
                        v-if="dayHint(a.scheduledAt)"
                        class="rounded-pill bg-primary-strong px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-white dark:text-app"
                      >
                        {{ dayHint(a.scheduledAt) }}
                      </span>
                    </div>
                    <p v-if="a.reason" class="mt-0.5 truncate text-sm text-muted">{{ a.reason }}</p>
                    <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        v-if="a.modality === 'TELEMEDICINE'"
                        class="inline-flex items-center gap-1 rounded-pill bg-sky-soft px-2 py-0.5 text-[0.7rem] font-medium text-primary-strong"
                      >
                        <Video class="h-3 w-3" /> Telemedicina
                      </span>
                      <span v-if="a.professionalName" class="text-[0.7rem] text-muted">
                        {{ a.professionalName }}
                      </span>
                    </div>
                  </div>
                  <span class="badge shrink-0 bg-surface-muted text-muted">
                    {{ apptStatusLabel[a.status] }}
                  </span>
                </div>

                <button
                  v-if="canJoinTele(a)"
                  class="btn-primary mt-3 min-h-11 w-full"
                  type="button"
                  @click="roomAppt = a"
                >
                  <span
                    v-if="a.telemedicineStatus === 'LIVE'"
                    class="h-2 w-2 rounded-full bg-white animate-pulse-soft"
                    aria-hidden="true"
                  />
                  <Video v-else class="h-4 w-4" />
                  {{
                    a.telemedicineStatus === 'LIVE'
                      ? 'O médico entrou — participar agora'
                      : 'Entrar na sala de espera'
                  }}
                </button>

                <!-- Confirmar presença / pedir remarcação -->
                <div class="mt-3 flex flex-wrap gap-2">
                  <button
                    v-if="a.status === 'SCHEDULED'"
                    class="btn-primary min-h-11 flex-1"
                    type="button"
                    :disabled="confirmingId === a.id"
                    @click="doConfirm(a)"
                  >
                    <Check class="h-4 w-4" />
                    {{ confirmingId === a.id ? 'Confirmando…' : 'Confirmar presença' }}
                  </button>
                  <button
                    v-if="rescheduleSentFor !== a.id"
                    class="btn-ghost min-h-11 flex-1"
                    type="button"
                    @click="toggleReschedule(a)"
                  >
                    <CalendarClock class="h-4 w-4" />
                    Pedir remarcação
                  </button>
                </div>

                <!-- Preparar a consulta (triagem pré-consulta) -->
                <button
                  class="btn-ghost mt-2 min-h-11 w-full"
                  type="button"
                  :aria-expanded="triageFor === a.id"
                  @click="toggleTriage(a)"
                >
                  <ClipboardList class="h-4 w-4" />
                  {{ triageFor === a.id ? 'Fechar o preparo' : 'Preparar a consulta' }}
                </button>
                <TriageForm v-if="triageFor === a.id" :child-id="props.id" :appointment-id="a.id" />

                <!-- Pedido enviado -->
                <p
                  v-if="rescheduleSentFor === a.id"
                  class="mt-2 rounded-control px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft tint-mint"
                >
                  Pedido de remarcação enviado. O consultório combina o novo horário com você pelos
                  <strong>Recados</strong>.
                </p>

                <!-- Formulário do pedido -->
                <form
                  v-else-if="rescheduleFor === a.id"
                  class="mt-2 space-y-2"
                  @submit.prevent="sendReschedule(a)"
                >
                  <label class="sr-only" :for="`reschedule-${a.id}`">Motivo da remarcação</label>
                  <textarea
                    :id="`reschedule-${a.id}`"
                    v-model="rescheduleNote"
                    rows="2"
                    maxlength="300"
                    placeholder="Conte o motivo, se quiser (opcional)"
                    class="field min-h-16 w-full resize-none text-sm"
                  />
                  <button
                    class="btn-primary min-h-11 w-full"
                    type="submit"
                    :disabled="rescheduleSending"
                  >
                    <Send class="h-4 w-4" />
                    {{ rescheduleSending ? 'Enviando…' : 'Enviar pedido de remarcação' }}
                  </button>
                </form>
              </li>
            </ul>
          </template>

          <template v-if="pastAppointments.length">
            <h3
              class="text-xs font-semibold uppercase tracking-wide text-muted"
              :class="upcomingAppointments.length ? 'mt-6' : ''"
            >
              Anteriores
            </h3>
            <ul class="mt-2 space-y-2">
              <li
                v-for="a in pastAppointments"
                :key="a.id"
                class="surface-card flex items-center justify-between gap-3 p-3.5 opacity-80"
              >
                <div class="min-w-0">
                  <p class="nums-tabular text-sm font-medium text-ink">
                    {{ formatDateTime(a.scheduledAt) }}
                  </p>
                  <p v-if="a.reason" class="truncate text-xs text-muted">{{ a.reason }}</p>
                </div>
                <span class="badge shrink-0 bg-surface-muted text-muted">
                  {{ apptStatusLabel[a.status] }}
                </span>
              </li>
            </ul>
          </template>

          <p
            v-if="!upcomingAppointments.length && !pastAppointments.length"
            class="surface-card p-6 text-center text-sm text-muted"
          >
            Nenhuma consulta agendada por enquanto.
          </p>
        </section>

        <!-- Recados: altura exata da tela (menos cabeçalho e menu) — o chat preenche tudo -->
        <section
          v-else-if="tab === 'recados'"
          class="flex min-h-[18rem] flex-col h-[calc(100dvh-9.25rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]"
        >
          <MessageThread :child-id="props.id" @read="unreadMessages = 0" />
        </section>
      </template>
    </main>

    <!-- Navegação inferior: as cinco seções na zona do polegar -->
    <nav
      v-if="!loading && !error"
      class="glass fixed inset-x-0 bottom-0 z-40 border-t border-line/70 pb-safe"
      aria-label="Seções da caderneta"
    >
      <div class="mx-auto grid w-full max-w-lg grid-cols-6" role="tablist">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="tab === t.key"
          class="flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.62rem] font-medium leading-tight transition-smooth"
          :class="tab === t.key ? 'text-primary-strong' : 'text-muted'"
          @click="tab = t.key"
        >
          <span
            class="relative flex h-7 w-12 items-center justify-center rounded-pill transition-smooth"
            :class="tab === t.key ? 'bg-sky-soft' : ''"
          >
            <component
              :is="t.icon"
              class="h-[1.35rem] w-[1.35rem]"
              :stroke-width="tab === t.key ? 2.4 : 2"
            />
            <span
              v-if="t.key === 'recados' && unreadMessages"
              class="nums-tabular absolute -right-0.5 -top-1 inline-flex min-w-[1.05rem] items-center justify-center rounded-pill bg-danger px-1 text-[10px] font-semibold leading-4 text-white"
              :aria-label="`${unreadMessages} recados não lidos`"
            >
              {{ unreadMessages }}
            </span>
            <span
              v-else-if="t.key === 'consultas' && hasLiveTele"
              class="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-success animate-pulse-soft"
              aria-label="Teleconsulta ao vivo"
            />
          </span>
          <span>{{ t.label }}</span>
        </button>
      </div>
    </nav>

    <!-- Sala de espera / teleconsulta (tela cheia). Coluna flex: em chamada, a sala preenche toda
         a altura; na sala de espera (conteúdo maior), o miolo rola. -->
    <div v-if="roomAppt" class="fixed inset-0 z-50 flex flex-col bg-app">
      <div
        class="mx-auto flex w-full max-w-lg flex-1 flex-col overflow-y-auto px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]"
      >
        <WaitingRoom
          :child-id="props.id"
          :appointment-id="roomAppt.id"
          :child-name="child?.fullName"
          :scheduled-at="roomAppt.scheduledAt"
          @leave="closeRoom"
        />
      </div>
    </div>
  </div>
</template>
