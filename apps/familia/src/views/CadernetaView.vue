<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import type {
  Appointment,
  DoseStatus,
  DoseStatusLine,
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
import { fetchAppointments } from '@/services/appointments'
import type { GuardianChild } from '@/types/guardian'
import { ageLabel, formatDate, formatDateTime } from '@/utils/format'
import GrowthChart from '@/components/GrowthChart.vue'
import MessageThread from '@/components/MessageThread.vue'
// Carrega o vídeo (livekit-client, pesado) só quando o responsável entra numa teleconsulta.
const WaitingRoom = defineAsyncComponent(() => import('@/components/WaitingRoom.vue'))
import {
  ArrowLeft,
  Syringe,
  TrendingUp,
  Sparkles,
  MessageCircle,
  CalendarDays,
  Video,
  LoaderCircle,
} from 'lucide-vue-next'

const props = defineProps<{ id: string }>()
const router = useRouter()

type Tab = 'vacinas' | 'crescimento' | 'desenvolvimento' | 'consultas' | 'recados'
const tab = ref<Tab>('vacinas')
const tabs: { key: Tab; label: string; icon: typeof Syringe }[] = [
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

const growthType = ref<MeasurementType>('WEIGHT')
const growthTypes: { key: MeasurementType; label: string }[] = [
  { key: 'WEIGHT', label: 'Peso' },
  { key: 'HEIGHT', label: 'Estatura' },
  { key: 'HEAD_CIRCUMFERENCE', label: 'Perímetro cefálico' },
]

const doseStyle: Record<DoseStatus, { label: string; cls: string }> = {
  APPLIED: { label: 'Aplicada', cls: 'bg-success-soft text-success' },
  SCHEDULED: { label: 'Prevista', cls: 'bg-sky-soft text-primary-strong' },
  DUE: { label: 'No prazo', cls: 'bg-warning-soft text-warning' },
  OVERDUE: { label: 'Atrasada', cls: 'bg-danger-soft text-danger' },
}

const milestoneStyle: Record<MilestoneStatus, { label: string; cls: string }> = {
  ACHIEVED: { label: 'Conquistado', cls: 'bg-success-soft text-success' },
  ON_TRACK: { label: 'No caminho', cls: 'bg-sky-soft text-primary-strong' },
  ATTENTION: { label: 'Vale atenção', cls: 'bg-warning-soft text-warning' },
}

const domainLabel: Record<MilestoneDomain, string> = {
  MOTOR: 'Motor',
  LANGUAGE: 'Linguagem',
  SOCIAL: 'Social',
  COGNITIVE: 'Cognitivo',
}

const vaccineSummary = computed(() => {
  const overdue = vaccines.value.filter((v) => v.status === 'OVERDUE').length
  const applied = vaccines.value.filter((v) => v.status === 'APPLIED').length
  return { overdue, applied, total: vaccines.value.length }
})

// --- Consultas / teleconsulta ---
const appointments = ref<Appointment[]>([])
const roomAppt = ref<Appointment | null>(null)

const apptStatusLabel: Record<Appointment['status'], string> = {
  SCHEDULED: 'Agendada',
  CONFIRMED: 'Confirmada',
  CANCELLED: 'Cancelada',
  COMPLETED: 'Concluída',
}

const sortedAppointments = computed(() =>
  [...appointments.value].sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)),
)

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
onMounted(load)
</script>

<template>
  <div class="mx-auto min-h-svh w-full max-w-lg px-5 pb-16 pt-6">
    <!-- Cabeçalho -->
    <header class="flex items-center gap-3">
      <button
        class="flex h-10 w-10 items-center justify-center rounded-control border border-line bg-surface text-primary-strong transition-smooth hover:bg-sky-soft"
        type="button"
        aria-label="Voltar"
        @click="router.back()"
      >
        <ArrowLeft class="h-5 w-5" />
      </button>
      <div class="min-w-0">
        <h1 class="truncate font-display text-xl font-semibold text-primary-strong">
          {{ child?.fullName ?? 'Caderneta' }}
        </h1>
        <p v-if="child" class="text-sm text-muted">{{ ageLabel(child.birthDate) }}</p>
      </div>
    </header>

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
      <!-- Abas (roláveis no celular) -->
      <nav
        class="mt-6 flex gap-1 overflow-x-auto rounded-control bg-surface-muted p-1"
        role="tablist"
      >
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="tab === t.key"
          class="flex flex-none items-center justify-center gap-1 rounded-[0.6rem] px-3 py-2 text-xs font-medium whitespace-nowrap transition-smooth"
          :class="tab === t.key ? 'bg-surface text-primary-strong shadow-soft' : 'text-muted'"
          @click="tab = t.key"
        >
          <component :is="t.icon" class="h-4 w-4 shrink-0" />
          <span>{{ t.label }}</span>
          <span
            v-if="t.key === 'recados' && unreadMessages"
            class="nums-tabular inline-flex min-w-[1.05rem] items-center justify-center rounded-pill bg-danger px-1 text-[10px] leading-none font-semibold text-white"
            :aria-label="`${unreadMessages} não lidas`"
          >
            {{ unreadMessages }}
          </span>
          <span
            v-else-if="
              t.key === 'consultas' && appointments.some((a) => a.telemedicineStatus === 'LIVE')
            "
            class="h-2 w-2 shrink-0 rounded-full bg-success"
            aria-label="Teleconsulta ao vivo"
          />
        </button>
      </nav>

      <!-- Vacinas -->
      <section v-if="tab === 'vacinas'" class="mt-5 animate-fade-in">
        <div class="flex gap-3">
          <div class="stat-tile flex-1 tint-peach">
            <p class="text-2xl font-semibold text-ink nums-tabular">{{ vaccineSummary.applied }}</p>
            <p class="text-xs text-muted">aplicadas</p>
          </div>
          <div class="stat-tile flex-1" :class="vaccineSummary.overdue ? 'tint-rose' : 'tint-mint'">
            <p class="text-2xl font-semibold text-ink nums-tabular">{{ vaccineSummary.overdue }}</p>
            <p class="text-xs text-muted">atrasadas</p>
          </div>
        </div>

        <ul v-if="vaccines.length" class="mt-4 space-y-2">
          <li
            v-for="v in vaccines"
            :key="`${v.vaccineCode}-${v.doseNumber}`"
            class="surface-card flex items-center justify-between gap-3 p-3.5"
          >
            <div class="min-w-0">
              <p class="truncate font-medium text-ink">
                {{ v.vaccineName }} <span class="text-muted">· dose {{ v.doseNumber }}</span>
              </p>
              <p class="text-xs text-muted nums-tabular">
                {{
                  v.status === 'APPLIED'
                    ? 'aplicada em ' + formatDate(v.appliedOn)
                    : 'prevista para ' + formatDate(v.dueDate)
                }}
              </p>
            </div>
            <span class="badge shrink-0" :class="doseStyle[v.status].cls">
              {{ doseStyle[v.status].label }}
            </span>
          </li>
        </ul>
        <p v-else class="surface-card mt-4 p-6 text-center text-sm text-muted">
          Ainda não há vacinas no calendário desta criança.
        </p>
      </section>

      <!-- Crescimento -->
      <section v-else-if="tab === 'crescimento'" class="mt-5 animate-fade-in">
        <div class="flex gap-1 rounded-control bg-surface-muted p-1">
          <button
            v-for="g in growthTypes"
            :key="g.key"
            type="button"
            class="flex-1 rounded-[0.6rem] px-2 py-1.5 text-xs font-medium transition-smooth"
            :class="
              growthType === g.key ? 'bg-surface text-primary-strong shadow-soft' : 'text-muted'
            "
            @click="growthType = g.key"
          >
            {{ g.label }}
          </button>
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
      <section v-else-if="tab === 'desenvolvimento'" class="mt-5 animate-fade-in">
        <ul v-if="milestones.length" class="space-y-2">
          <li
            v-for="m in milestones"
            :key="m.code"
            class="surface-card flex items-center justify-between gap-3 p-3.5"
          >
            <div class="min-w-0">
              <p class="truncate font-medium text-ink">{{ m.description }}</p>
              <p class="text-xs text-muted">
                {{ domainLabel[m.domain] }}
                <template v-if="m.achievedOn"
                  >· conquistado em {{ formatDate(m.achievedOn) }}</template
                >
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
          Cada criança tem seu ritmo. "Vale atenção" é só um lembrete para conversar com o pediatra
          — não é um diagnóstico.
        </p>
      </section>

      <!-- Consultas -->
      <section v-else-if="tab === 'consultas'" class="mt-5 animate-fade-in">
        <ul v-if="sortedAppointments.length" class="space-y-2">
          <li
            v-for="a in sortedAppointments"
            :key="a.id"
            class="surface-card p-3.5"
            :class="{ 'opacity-70': a.status === 'CANCELLED' }"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="nums-tabular font-medium text-ink">{{ formatDateTime(a.scheduledAt) }}</p>
                <p v-if="a.reason" class="mt-0.5 truncate text-sm text-muted">{{ a.reason }}</p>
                <div class="mt-1 flex flex-wrap items-center gap-1.5">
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
              class="btn-primary mt-3 w-full"
              type="button"
              @click="roomAppt = a"
            >
              <Video class="h-4 w-4" />
              {{
                a.telemedicineStatus === 'LIVE'
                  ? 'Entrar na teleconsulta'
                  : 'Entrar (sala de espera)'
              }}
            </button>
          </li>
        </ul>
        <p v-else class="surface-card p-6 text-center text-sm text-muted">
          Nenhuma consulta agendada por enquanto.
        </p>
      </section>

      <!-- Recados -->
      <section v-else-if="tab === 'recados'" class="mt-5">
        <MessageThread :child-id="props.id" @read="unreadMessages = 0" />
      </section>
    </template>

    <!-- Sala de espera / teleconsulta (tela cheia) -->
    <div v-if="roomAppt" class="fixed inset-0 z-50 overflow-y-auto bg-app px-5 pb-16 pt-6">
      <div class="mx-auto w-full max-w-lg">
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
