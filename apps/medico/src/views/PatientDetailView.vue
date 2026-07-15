<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import AllergyPanel from '@/components/AllergyPanel.vue'
import AppointmentPanel from '@/components/AppointmentPanel.vue'
import AttachmentPanel from '@/components/AttachmentPanel.vue'
import ConsultationsPanel from '@/components/ConsultationsPanel.vue'
import DoseCalculator from '@/components/DoseCalculator.vue'
import EducationPanel from '@/components/EducationPanel.vue'
import GuardianPanel from '@/components/GuardianPanel.vue'
import HomeDiaryPanel from '@/components/HomeDiaryPanel.vue'
import MessagePanel from '@/components/MessagePanel.vue'
import MilestonePanel from '@/components/MilestonePanel.vue'
import PatientDoctorPanel from '@/components/PatientDoctorPanel.vue'
import PatientEditPanel from '@/components/PatientEditPanel.vue'
import PatientOverview from '@/components/PatientOverview.vue'
import PrescriptionPanel from '@/components/PrescriptionPanel.vue'
import VaccinationTab from '@/components/VaccinationTab.vue'
import { archivePatient, exportPatientData, getPatient } from '@/services/patients'
import { listAllergies } from '@/services/safety'
import { unreadMessageCount } from '@/services/messages'
import { useScrollLock } from '@/composables/scrollLock'
import { useAuthStore } from '@/stores/auth'
import { useRoute, useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import type { Allergy, ApiError, Patient } from '@/types/api'
import { formatAge, formatDate } from '@/utils/format'
import {
  ArrowLeft,
  LayoutDashboard,
  IdCard,
  FileText,
  NotebookPen,
  ShieldAlert,
  Pill,
  Brain,
  Syringe,
  CalendarDays,
  UserCheck,
  Stethoscope,
  MessageSquare,
  Paperclip,
  GraduationCap,
  Download,
  Printer,
  Archive,
  AlertTriangle,
  Lock,
  X,
} from 'lucide-vue-next'

const props = defineProps<{ id: string }>()
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const patient = ref<Patient | null>(null)
const allergies = ref<Allergy[]>([])
const unreadMessages = ref(0)
const loading = ref(true)
const error = ref('')
const exporting = ref(false)

// Arquivamento (poder do ADMIN): não apaga o prontuário, apenas o inativa.
const showArchive = ref(false)
const archiveReason = ref('')
const archiving = ref(false)

async function exportData() {
  exporting.value = true
  try {
    await exportPatientData(props.id)
  } catch {
    error.value = 'Não foi possível exportar os dados.'
  } finally {
    exporting.value = false
  }
}

async function archive() {
  archiving.value = true
  error.value = ''
  try {
    await archivePatient(props.id, archiveReason.value.trim() || undefined)
    router.push('/patients')
  } catch (e) {
    const err = e as AxiosError<ApiError>
    error.value = err.response?.data?.message ?? 'Não foi possível arquivar o paciente.'
  } finally {
    archiving.value = false
  }
}

type TabKey =
  | 'overview'
  | 'profile'
  | 'records'
  | 'diary'
  | 'safety'
  | 'prescriptions'
  | 'development'
  | 'vaccines'
  | 'appointments'
  | 'guardians'
  | 'doctors'
  | 'attachments'
  | 'education'

const tabs: { key: TabKey; label: string; icon: typeof LayoutDashboard; tint: string }[] = [
  { key: 'overview', label: 'Resumo', icon: LayoutDashboard, tint: 'tint-blue' },
  { key: 'profile', label: 'Cadastro', icon: IdCard, tint: 'tint-blue' },
  { key: 'records', label: 'Prontuário', icon: FileText, tint: 'tint-blue' },
  { key: 'diary', label: 'Diário de casa', icon: NotebookPen, tint: 'tint-mint' },
  { key: 'safety', label: 'Alergias e dose', icon: ShieldAlert, tint: 'tint-rose' },
  { key: 'prescriptions', label: 'Prescrições', icon: Pill, tint: 'tint-mint' },
  { key: 'development', label: 'Desenvolvimento', icon: Brain, tint: 'tint-lavender' },
  { key: 'vaccines', label: 'Vacinas', icon: Syringe, tint: 'tint-peach' },
  { key: 'appointments', label: 'Agenda', icon: CalendarDays, tint: 'tint-peach' },
  { key: 'guardians', label: 'Responsáveis', icon: UserCheck, tint: 'tint-mint' },
  { key: 'doctors', label: 'Médicos', icon: Stethoscope, tint: 'tint-mint' },
  { key: 'attachments', label: 'Anexos', icon: Paperclip, tint: 'tint-lavender' },
  { key: 'education', label: 'Conteúdo', icon: GraduationCap, tint: 'tint-butter' },
]

// A secretaria (perfil sem acesso clínico) enxerga só a parte administrativa do paciente: cadastro,
// vacinas, agenda, responsáveis, médicos e anexos — nunca prontuário, alergias/dose, prescrições,
// crescimento/resumo, desenvolvimento ou conteúdo. Espelha o gate do backend (P-06/§7.4).
const SECRETARIA_TABS: TabKey[] = [
  'profile',
  'vaccines',
  'appointments',
  'guardians',
  'doctors',
  'attachments',
]
// Quem tem papel clínico (médico) ou administra a clínica (admin) vê tudo — mesmo que também seja
// secretaria. A restrição vale só para o perfil exclusivamente de secretaria.
const canSeeAllTabs = computed(() => auth.isAdmin || auth.isDoctor)
const visibleTabs = computed(() =>
  canSeeAllTabs.value ? tabs : tabs.filter((t) => SECRETARIA_TABS.includes(t.key)),
)

function resolveTab(value: unknown): TabKey {
  const allowed = visibleTabs.value
  const match = allowed.find((t) => t.key === value)
  return match ? match.key : allowed[0].key
}
const active = ref<TabKey>(resolveTab(route.query.tab))

// Mensagens saíram das abas: agora abrem num popup pelo balão flutuante. O link do balão de
// notificação (?tab=messages) e o clique com o paciente já aberto passam a abrir o chat.
const chatOpen = ref(route.query.tab === 'messages')
watch(
  () => route.query.tab,
  (value) => {
    if (value === 'messages') chatOpen.value = true
    else active.value = resolveTab(value)
  },
)

// Popup de mensagens aberto: congela o fundo (sem barra de scroll); só o chat rola por dentro.
useScrollLock(chatOpen)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && chatOpen.value) chatOpen.value = false
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))

const ageDays = computed(() => {
  if (!patient.value) return 0
  const [y, m, d] = patient.value.birthDate.split('-').map(Number)
  const birth = new Date(y, m - 1, d)
  return Math.floor((Date.now() - birth.getTime()) / 86_400_000)
})

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
}

async function loadAllergies() {
  try {
    allergies.value = await listAllergies(props.id)
  } catch {
    // O alerta de alergia é auxiliar; falha aqui não bloqueia o prontuário.
    allergies.value = []
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    patient.value = await getPatient(props.id)
    await loadAllergies()
    // Indicador da aba Mensagens: carrega em paralelo e falha em silêncio (não bloqueia o prontuário).
    unreadMessageCount(props.id)
      .then((n) => (unreadMessages.value = n))
      .catch(() => {})
  } catch {
    error.value = 'Não foi possível carregar o prontuário.'
  } finally {
    loading.value = false
  }
}

// Reflete no cabeçalho a correção feita na aba de cadastro, sem recarregar tudo.
function onPatientUpdated(updated: Patient) {
  patient.value = updated
}

onMounted(load)
// Recarrega ao navegar entre pacientes sem desmontar a view.
watch(() => props.id, load)
</script>

<template>
  <section class="mx-auto max-w-5xl px-6 py-8 lg:px-8">
    <!-- Botão voltar -->
    <router-link
      to="/patients"
      class="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary-strong transition-smooth hover:gap-2.5 animate-fade-in"
    >
      <ArrowLeft :size="16" />
      Pacientes
    </router-link>

    <!-- Loading -->
    <div v-if="loading" class="flex flex-col items-center gap-3 py-16">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando prontuário…</p>
    </div>

    <!-- Error -->
    <div
      v-else-if="error"
      class="mt-6 rounded-card border border-danger/20 bg-danger/8 px-5 py-4 text-sm text-ink animate-slide-up"
    >
      {{ error }}
    </div>

    <div v-else-if="patient" class="animate-slide-up">
      <!-- Header-hero do paciente -->
      <header
        class="relative mb-6 overflow-hidden rounded-xl border border-white/60 dark:border-white/10 gradient-hero p-6 shadow-card"
      >
        <!-- Linha do crescimento decorativa -->
        <svg
          class="pointer-events-none absolute -right-4 -top-6 h-40 w-72 text-primary opacity-30"
          viewBox="0 0 280 160"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M0 130C50 120 80 50 150 45c60-4 90 40 130 20"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            class="animate-draw"
          />
          <circle cx="150" cy="45" r="4" fill="currentColor" />
        </svg>

        <div class="relative flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-center gap-4">
            <div
              class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/70 dark:bg-white/10 text-xl font-semibold text-primary-strong shadow-soft backdrop-blur"
            >
              {{ getInitials(patient.fullName) }}
            </div>
            <div>
              <h1 class="font-display text-2xl font-semibold text-ink">{{ patient.fullName }}</h1>
              <div class="mt-2 flex flex-wrap items-center gap-2">
                <span class="badge nums-tabular bg-white/70 dark:bg-white/10 text-muted">
                  {{ formatDate(patient.birthDate) }}
                </span>
                <span class="badge bg-sky-soft text-primary-strong">{{ formatAge(ageDays) }}</span>
                <span class="badge bg-peach-soft text-ink">
                  {{ patient.sex === 'MALE' ? 'Masculino' : 'Feminino' }}
                </span>
              </div>
            </div>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <!-- Resumo (curvas + vacinas) em página limpa: imprimir ou salvar PDF. Conteúdo
                 clínico — a secretaria não vê (mesmo gate das abas clínicas). -->
            <router-link
              v-if="canSeeAllTabs"
              :to="`/patients/${props.id}/resumo/imprimir`"
              class="btn-ghost bg-white/70 dark:bg-white/10"
            >
              <Printer :size="14" />
              Imprimir resumo
            </router-link>
            <button
              v-if="auth.isDoctor"
              :disabled="exporting"
              class="btn-ghost bg-white/70 dark:bg-white/10"
              @click="exportData"
            >
              <Download :size="14" />
              {{ exporting ? 'Exportando…' : 'Exportar dados' }}
            </button>
            <!-- Arquivar é exclusivo do ADMIN e some da operação sem destruir o prontuário. -->
            <button
              v-if="auth.isAdmin"
              class="btn-ghost bg-white/70 dark:bg-white/10 text-danger hover:bg-danger-soft"
              @click="showArchive = !showArchive"
            >
              <Archive :size="14" />
              Arquivar
            </button>
            <!-- Chat: abre a conversa com o responsável num popup. -->
            <button
              type="button"
              class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full gradient-primary text-white shadow-soft transition-smooth hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong"
              :aria-label="unreadMessages ? `Mensagens (${unreadMessages} não lidas)` : 'Mensagens'"
              @click="chatOpen = true"
            >
              <MessageSquare :size="18" />
              <!-- Bolinha vermelha de não lidas. -->
              <span
                v-if="unreadMessages"
                class="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-danger ring-2 ring-white"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </header>

      <!-- Confirmação de arquivamento (ADMIN) -->
      <div
        v-if="showArchive"
        class="surface-card ring-pastel mb-6 p-5 animate-slide-down"
        role="alertdialog"
        aria-labelledby="archive-title"
      >
        <div class="flex items-start gap-3">
          <span class="section-icon shrink-0 tint-rose text-danger"><Archive :size="18" /></span>
          <div class="flex-1">
            <h2 id="archive-title" class="font-display text-base font-semibold text-ink">
              Arquivar este paciente?
            </h2>
            <p class="mt-1 text-sm text-muted">
              Ele sai da operação do dia a dia, mas o prontuário é preservado por obrigação legal de
              guarda. Você pode restaurá-lo depois na área de administração.
            </p>
            <label class="field-label mt-4 block" for="archive-reason">Motivo (opcional)</label>
            <input
              id="archive-reason"
              v-model="archiveReason"
              maxlength="500"
              placeholder="Ex.: cadastro duplicado, transferência de clínica…"
              class="field"
            />
            <div class="mt-4 flex items-center gap-3">
              <button :disabled="archiving" class="btn-primary" @click="archive">
                <Archive :size="14" />
                {{ archiving ? 'Arquivando…' : 'Confirmar arquivamento' }}
              </button>
              <button class="btn-ghost" @click="showArchive = false">Cancelar</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Alergias sempre visíveis (RN-12). -->
      <div
        v-if="allergies.length"
        class="mb-6 flex items-start gap-3 rounded-card border border-danger/30 bg-danger-soft px-5 py-3.5 animate-slide-down"
        role="alert"
      >
        <span class="section-icon shrink-0 bg-white/70 dark:bg-white/10 text-danger"
          ><AlertTriangle :size="18"
        /></span>
        <div class="pt-1">
          <span class="text-sm font-semibold text-ink">Alergias:</span>
          <span class="ml-1 text-sm text-ink">
            {{ allergies.map((a) => a.substance).join(', ') }}
          </span>
        </div>
      </div>

      <!-- Navegação do prontuário: grid responsivo, sem scroll lateral,
           identidade de cor por categoria. -->
      <nav
        class="surface-card mb-8 grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-3 lg:grid-cols-5 animate-slide-up"
        aria-label="Seções do prontuário"
      >
        <button
          v-for="t in visibleTabs"
          :key="t.key"
          type="button"
          class="group flex items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium transition-smooth"
          :class="
            active === t.key
              ? [t.tint, 'text-primary-strong shadow-soft']
              : 'text-muted hover:bg-surface-muted hover:text-ink'
          "
          :aria-current="active === t.key ? 'page' : undefined"
          @click="active = t.key"
        >
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth"
            :class="
              active === t.key
                ? 'bg-white/70 dark:bg-white/10 text-primary-strong'
                : 'bg-surface-muted text-muted group-hover:text-ink'
            "
          >
            <component :is="t.icon" :size="16" />
          </span>
          <span class="truncate">{{ t.label }}</span>
        </button>
      </nav>

      <!-- Painéis -->
      <div class="animate-fade-in" :key="active">
        <PatientOverview v-if="active === 'overview'" :patient-id="patient.id" />
        <PatientEditPanel
          v-else-if="active === 'profile'"
          :patient="patient"
          @updated="onPatientUpdated"
        />
        <ConsultationsPanel v-else-if="active === 'records'" :patient-id="patient.id" />
        <HomeDiaryPanel v-else-if="active === 'diary'" :patient-id="patient.id" />
        <div v-else-if="active === 'safety'" class="space-y-8">
          <AllergyPanel :patient-id="patient.id" @changed="loadAllergies" />
          <!-- Cálculo de dose é ato médico (RN-03): só o perfil MEDICO calcula. -->
          <DoseCalculator v-if="auth.isDoctor" :patient-id="patient.id" />
          <div v-else class="surface-card flex items-start gap-3 p-5">
            <span class="section-icon shrink-0 tint-rose text-danger"><Lock :size="18" /></span>
            <div>
              <h2 class="font-display text-base font-semibold text-ink">
                Cálculo de dose restrito ao médico
              </h2>
              <p class="mt-1 text-sm text-muted">
                Prescrever e calcular dose é um ato médico. Entre com um perfil de médico para usar
                a calculadora de dose por peso.
              </p>
            </div>
          </div>
        </div>
        <PrescriptionPanel v-else-if="active === 'prescriptions'" :patient-id="patient.id" />
        <MilestonePanel v-else-if="active === 'development'" :patient-id="patient.id" />
        <VaccinationTab v-else-if="active === 'vaccines'" :patient-id="patient.id" />
        <AppointmentPanel v-else-if="active === 'appointments'" :patient-id="patient.id" />
        <GuardianPanel v-else-if="active === 'guardians'" :patient-id="patient.id" />
        <PatientDoctorPanel v-else-if="active === 'doctors'" :patient-id="patient.id" />
        <AttachmentPanel v-else-if="active === 'attachments'" :patient-id="patient.id" />
        <EducationPanel v-else-if="active === 'education'" :patient-id="patient.id" />
      </div>
    </div>

    <!-- Popup de mensagens: fundo do painel em blur, fecha ao clicar fora ou no Esc. -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-opacity duration-200 motion-reduce:transition-none"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-200 motion-reduce:transition-none"
        leave-to-class="opacity-0"
      >
        <div
          v-if="chatOpen && patient"
          class="fixed inset-0 z-50 flex items-center justify-center bg-shade/40 p-4 backdrop-blur-md sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Mensagens"
          @click.self="chatOpen = false"
        >
          <div class="relative w-full max-w-2xl animate-slide-up">
            <button
              type="button"
              class="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-control text-muted transition-smooth hover:bg-line/60 hover:text-ink"
              aria-label="Fechar mensagens"
              @click="chatOpen = false"
            >
              <X :size="16" />
            </button>
            <MessagePanel :patient-id="patient.id" @read="unreadMessages = 0" />
          </div>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>
