<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import {
  cancelCharge,
  createServiceType,
  getBillingSummary,
  getClinicBillingProfile,
  listCharges,
  listServiceTypes,
  reverseCharge,
  setServiceTypeActive,
  updateClinicBillingProfile,
  updateServiceType,
} from '@/services/billing'
import { useAuthStore } from '@/stores/auth'
import type {
  ApiError,
  BillingSummary,
  Charge,
  ClinicBillingProfile,
  ServiceType,
  ServiceTypeKind,
  UpdateClinicBillingProfileInput,
} from '@/types/api'
import { formatDateTime } from '@/utils/format'
import { formatMoney } from '@/utils/format'
import { maskCnpj, maskPhone } from '@/utils/mask'
import { serviceKindLabel, serviceKinds, paymentMethodText } from '@/utils/billing'
import PaymentDialog from '@/components/PaymentDialog.vue'
import {
  Wallet,
  Receipt,
  CircleDollarSign,
  Clock,
  TrendingUp,
  Tags,
  Building2,
  Plus,
  Pencil,
  FileText,
  Check,
  Ban,
  RotateCcw,
} from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()

type TabKey = 'painel' | 'receber' | 'recebidos' | 'precos' | 'clinica'
const baseTabs: { key: TabKey; label: string; icon: typeof Wallet; tint: string }[] = [
  { key: 'painel', label: 'Painel', icon: TrendingUp, tint: 'tint-butter' },
  { key: 'receber', label: 'A receber', icon: Clock, tint: 'tint-peach' },
  { key: 'recebidos', label: 'Recebidos', icon: CircleDollarSign, tint: 'tint-mint' },
  { key: 'precos', label: 'Tabela de preços', icon: Tags, tint: 'tint-blue' },
]
const tabs = computed(() =>
  auth.isAdmin
    ? [
        ...baseTabs,
        {
          key: 'clinica' as TabKey,
          label: 'Dados da clínica',
          icon: Building2,
          tint: 'tint-lavender',
        },
      ]
    : baseTabs,
)
const active = ref<TabKey>('painel')

const actionError = ref('')
function messageFrom(e: unknown, fallback: string): string {
  return (e as AxiosError<ApiError>).response?.data?.message ?? fallback
}

// Janela = mês corrente (para o painel e os recebidos).
function monthRange(): { from: string; to: string } {
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0)
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
  return { from: from.toISOString(), to: to.toISOString() }
}
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(
  new Date(),
)

// --- Cobrança em pagamento (abre o diálogo) ---
const payingCharge = ref<Charge | null>(null)
function onPaid(updated: Charge) {
  payingCharge.value = null
  if (updated.receiptId) {
    router.push(`/financeiro/recibo/${updated.receiptId}`)
  } else {
    loadPending()
  }
}

// --- Painel ---
const summary = ref<BillingSummary | null>(null)
const loadingSummary = ref(false)
async function loadSummary() {
  loadingSummary.value = true
  try {
    const { from, to } = monthRange()
    summary.value = await getBillingSummary(from, to)
  } catch {
    summary.value = null
  } finally {
    loadingSummary.value = false
  }
}
const tiles = computed(() => {
  const s = summary.value
  return [
    {
      label: 'Recebido no mês',
      value: formatMoney(s?.received ?? 0),
      tint: 'tint-mint',
      icon: CircleDollarSign,
    },
    { label: 'A receber', value: formatMoney(s?.pending ?? 0), tint: 'tint-peach', icon: Clock },
    {
      label: 'Recebimentos',
      value: String(s?.receivedCount ?? 0),
      tint: 'tint-blue',
      icon: Receipt,
    },
    {
      label: 'Ticket médio',
      value: formatMoney(s?.averageTicket ?? 0),
      tint: 'tint-lavender',
      icon: TrendingUp,
    },
  ]
})

// --- A receber ---
const pending = ref<Charge[]>([])
const loadingPending = ref(false)
const errorPending = ref('')
async function loadPending() {
  loadingPending.value = true
  errorPending.value = ''
  try {
    pending.value = await listCharges({ status: 'PENDING' })
  } catch {
    errorPending.value = 'Não foi possível carregar as cobranças a receber.'
  } finally {
    loadingPending.value = false
  }
}
async function doCancel(charge: Charge) {
  actionError.value = ''
  try {
    await cancelCharge(charge.id)
    pending.value = pending.value.filter((c) => c.id !== charge.id)
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível cancelar a cobrança.')
  }
}

// --- Recebidos ---
const paid = ref<Charge[]>([])
const loadingPaid = ref(false)
const errorPaid = ref('')
async function loadPaid() {
  loadingPaid.value = true
  errorPaid.value = ''
  try {
    const { from, to } = monthRange()
    paid.value = await listCharges({ status: 'PAID', from, to })
  } catch {
    errorPaid.value = 'Não foi possível carregar os recebimentos.'
  } finally {
    loadingPaid.value = false
  }
}
async function doReverse(charge: Charge) {
  actionError.value = ''
  try {
    await reverseCharge(charge.id)
    await loadPaid()
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível estornar o recebimento.')
  }
}

// --- Tabela de preços ---
const services = ref<ServiceType[]>([])
const loadingServices = ref(false)
const errorServices = ref('')
async function loadServices() {
  loadingServices.value = true
  errorServices.value = ''
  try {
    services.value = await listServiceTypes(true)
  } catch {
    errorServices.value = 'Não foi possível carregar a tabela de preços.'
  } finally {
    loadingServices.value = false
  }
}
const showServiceForm = ref(false)
const editingId = ref<string | null>(null)
// O "tipo" (kind) identifica o atendimento; o nome do serviço é o próprio rótulo do tipo.
const serviceForm = ref<{
  description: string
  price: number | null
  kind: ServiceTypeKind
}>({ description: '', price: null, kind: 'CONSULTATION' })
const savingService = ref(false)

function openCreateService() {
  editingId.value = null
  serviceForm.value = { description: '', price: null, kind: 'CONSULTATION' }
  showServiceForm.value = true
}
function openEditService(s: ServiceType) {
  editingId.value = s.id
  serviceForm.value = {
    description: s.description ?? '',
    price: s.price,
    kind: s.kind,
  }
  showServiceForm.value = true
}
async function saveService() {
  if (serviceForm.value.price == null) {
    actionError.value = 'Informe o valor.'
    return
  }
  savingService.value = true
  actionError.value = ''
  const input = {
    name: serviceKindLabel[serviceForm.value.kind],
    description: serviceForm.value.description.trim() || undefined,
    price: serviceForm.value.price,
    kind: serviceForm.value.kind,
  }
  try {
    if (editingId.value) {
      await updateServiceType(editingId.value, input)
    } else {
      await createServiceType(input)
    }
    showServiceForm.value = false
    await loadServices()
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível salvar o tipo de atendimento.')
  } finally {
    savingService.value = false
  }
}
async function toggleServiceActive(s: ServiceType) {
  actionError.value = ''
  try {
    await setServiceTypeActive(s.id, !s.active)
    await loadServices()
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível alterar o status.')
  }
}

// --- Dados da clínica ---
const profile = ref<ClinicBillingProfile | null>(null)
const profileForm = ref<UpdateClinicBillingProfileInput>({})
const loadingProfile = ref(false)
const savingProfile = ref(false)
const profileSaved = ref(false)
async function loadProfile() {
  loadingProfile.value = true
  try {
    profile.value = await getClinicBillingProfile()
    profileForm.value = {
      cnpj: profile.value.cnpj ?? '',
      address: profile.value.address ?? '',
      phone: profile.value.phone ?? '',
      issuerName: profile.value.issuerName ?? '',
      issuerRegistration: profile.value.issuerRegistration ?? '',
    }
  } catch {
    profile.value = null
  } finally {
    loadingProfile.value = false
  }
}
function onCnpjInput(e: Event) {
  profileForm.value.cnpj = maskCnpj((e.target as HTMLInputElement).value)
}
function onPhoneInput(e: Event) {
  profileForm.value.phone = maskPhone((e.target as HTMLInputElement).value)
}
async function saveProfile() {
  savingProfile.value = true
  actionError.value = ''
  profileSaved.value = false
  try {
    profile.value = await updateClinicBillingProfile(profileForm.value)
    profileSaved.value = true
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível salvar os dados da clínica.')
  } finally {
    savingProfile.value = false
  }
}

function selectTab(key: TabKey) {
  active.value = key
  if (key === 'receber' && !pending.value.length) loadPending()
  if (key === 'recebidos' && !paid.value.length) loadPaid()
  if (key === 'precos' && !services.value.length) loadServices()
  if (key === 'clinica' && !profile.value) loadProfile()
}

onMounted(loadSummary)
</script>

<template>
  <section class="mx-auto max-w-5xl px-6 py-8 lg:px-8">
    <!-- Header-hero -->
    <header
      class="relative mb-6 overflow-hidden rounded-xl border border-white/60 dark:border-white/10 gradient-hero p-6 shadow-card animate-slide-up"
    >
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
      <div class="relative flex items-center gap-4">
        <div
          class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/70 dark:bg-white/10 text-primary-strong shadow-soft backdrop-blur"
        >
          <Wallet :size="26" />
        </div>
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Financeiro</h1>
          <p class="mt-1 text-sm text-ink-soft">
            Cobranças, recebimentos e recibos — {{ monthLabel }}.
          </p>
        </div>
      </div>
    </header>

    <p
      v-if="actionError"
      class="mb-4 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink animate-slide-down"
      role="alert"
    >
      {{ actionError }}
    </p>

    <!-- Abas -->
    <nav class="mb-6 overflow-x-auto pb-1">
      <div class="flex gap-1.5">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="flex shrink-0 items-center gap-1.5 rounded-pill border px-3.5 py-2 text-sm font-medium transition-smooth whitespace-nowrap"
          :class="
            active === t.key
              ? [t.tint, 'border-white/70 dark:border-white/15 text-primary-strong shadow-soft']
              : 'border-line bg-surface/60 text-muted hover:bg-surface hover:text-ink'
          "
          @click="selectTab(t.key)"
        >
          <component :is="t.icon" :size="14" />
          {{ t.label }}
        </button>
      </div>
    </nav>

    <!-- ===================== PAINEL ===================== -->
    <div v-if="active === 'painel'" class="animate-fade-in">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="tile in tiles" :key="tile.label" class="stat-tile" :class="tile.tint">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-muted">{{ tile.label }}</span>
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10 text-primary-strong"
            >
              <component :is="tile.icon" :size="14" />
            </span>
          </div>
          <p class="nums-tabular mt-2 font-display text-xl font-semibold text-ink">
            {{ tile.value }}
          </p>
        </div>
      </div>
      <p class="mt-4 text-sm text-muted">
        Ao concluir uma consulta com tipo de atendimento, a cobrança aparece em
        <button
          class="font-medium text-primary-strong hover:underline"
          @click="selectTab('receber')"
        >
          A receber
        </button>
        . Registre o pagamento para emitir o recibo.
      </p>
    </div>

    <!-- ===================== A RECEBER ===================== -->
    <div v-else-if="active === 'receber'" class="animate-fade-in">
      <div v-if="loadingPending" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando cobranças…</p>
      </div>
      <div
        v-else-if="errorPending"
        class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
      >
        {{ errorPending }}
      </div>
      <div v-else-if="!pending.length" class="flex flex-col items-center gap-3 py-16 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl tint-peach">
          <Clock :size="24" class="text-primary-strong" />
        </div>
        <div>
          <p class="font-medium text-ink">Nada a receber por enquanto</p>
          <p class="mt-1 text-sm text-muted">
            As cobranças de consultas concluídas aparecem aqui para você registrar o pagamento.
          </p>
        </div>
      </div>

      <div v-else class="surface-card overflow-hidden p-0">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-line bg-surface-muted/60 text-xs text-muted">
              <tr>
                <th class="px-4 py-2.5 font-medium">Paciente</th>
                <th class="px-4 py-2.5 font-medium">Atendimento</th>
                <th class="px-4 py-2.5 text-right font-medium">Valor</th>
                <th class="px-4 py-2.5 font-medium">Criado</th>
                <th class="px-4 py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line/70">
              <tr
                v-for="c in pending"
                :key="c.id"
                class="transition-smooth hover:bg-surface-muted/40"
              >
                <td class="px-4 py-3 font-medium text-ink">{{ c.patientName }}</td>
                <td class="px-4 py-3 text-muted">{{ c.description }}</td>
                <td class="nums-tabular px-4 py-3 text-right font-semibold text-ink">
                  {{ formatMoney(c.amount) }}
                </td>
                <td class="nums-tabular whitespace-nowrap px-4 py-3 text-muted">
                  {{ formatDateTime(c.createdAt) }}
                </td>
                <td class="px-4 py-3">
                  <div class="flex items-center justify-end gap-1.5">
                    <button
                      class="inline-flex items-center gap-1 rounded-control bg-success/15 px-2.5 py-1.5 text-xs font-medium text-ink transition-smooth hover:bg-success/25"
                      @click="payingCharge = c"
                    >
                      <Check :size="12" /> Registrar pagamento
                    </button>
                    <button
                      class="inline-flex items-center gap-1 rounded-control px-2.5 py-1.5 text-xs text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
                      @click="doCancel(c)"
                    >
                      <Ban :size="12" /> Cancelar
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ===================== RECEBIDOS ===================== -->
    <div v-else-if="active === 'recebidos'" class="animate-fade-in">
      <p class="mb-4 text-sm text-muted">Recebimentos de {{ monthLabel }}.</p>
      <div v-if="loadingPaid" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando recebimentos…</p>
      </div>
      <div
        v-else-if="errorPaid"
        class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
      >
        {{ errorPaid }}
      </div>
      <div v-else-if="!paid.length" class="flex flex-col items-center gap-3 py-16 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl tint-mint">
          <CircleDollarSign :size="24" class="text-primary-strong" />
        </div>
        <div>
          <p class="font-medium text-ink">Nenhum recebimento no mês</p>
          <p class="mt-1 text-sm text-muted">
            Os pagamentos registrados aparecem aqui com o recibo.
          </p>
        </div>
      </div>

      <div v-else class="surface-card overflow-hidden p-0">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-line bg-surface-muted/60 text-xs text-muted">
              <tr>
                <th class="px-4 py-2.5 font-medium">Recibo</th>
                <th class="px-4 py-2.5 font-medium">Paciente</th>
                <th class="px-4 py-2.5 font-medium">Atendimento</th>
                <th class="px-4 py-2.5 text-right font-medium">Valor</th>
                <th class="px-4 py-2.5 font-medium">Forma</th>
                <th class="px-4 py-2.5 font-medium">Pago em</th>
                <th class="px-4 py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line/70">
              <tr v-for="c in paid" :key="c.id" class="transition-smooth hover:bg-surface-muted/40">
                <td class="nums-tabular px-4 py-3 font-medium text-primary-strong">
                  {{
                    c.receiptNumber != null ? `Nº ${String(c.receiptNumber).padStart(6, '0')}` : '—'
                  }}
                </td>
                <td class="px-4 py-3 text-ink">{{ c.patientName }}</td>
                <td class="px-4 py-3 text-muted">{{ c.description }}</td>
                <td class="nums-tabular px-4 py-3 text-right font-semibold text-ink">
                  {{ formatMoney(c.amount) }}
                </td>
                <td class="px-4 py-3">
                  <span class="badge bg-mint-soft text-primary-strong">
                    {{ paymentMethodText(c.paymentMethod, c.installments) }}
                  </span>
                </td>
                <td class="nums-tabular whitespace-nowrap px-4 py-3 text-muted">
                  {{ formatDateTime(c.paidAt) }}
                </td>
                <td class="px-4 py-3">
                  <div class="flex items-center justify-end gap-1.5">
                    <router-link
                      v-if="c.receiptId"
                      :to="`/financeiro/recibo/${c.receiptId}`"
                      class="inline-flex items-center gap-1 rounded-control bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary-strong transition-smooth hover:bg-primary/20"
                    >
                      <FileText :size="12" /> Ver recibo
                    </router-link>
                    <button
                      v-if="auth.isAdmin"
                      class="inline-flex items-center gap-1 rounded-control px-2.5 py-1.5 text-xs text-muted transition-smooth hover:bg-danger/10 hover:text-danger"
                      @click="doReverse(c)"
                    >
                      <RotateCcw :size="12" /> Estornar
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ===================== TABELA DE PREÇOS ===================== -->
    <div v-else-if="active === 'precos'" class="animate-fade-in">
      <div class="mb-4 flex items-center justify-between gap-4">
        <p class="text-sm text-muted">
          Tipos de atendimento e valores usados no agendamento e nas cobranças.
        </p>
        <button v-if="auth.isAdmin" class="btn-primary" @click="openCreateService">
          <Plus :size="16" /> Novo tipo
        </button>
      </div>

      <!-- Formulário (ADMIN) -->
      <form
        v-if="auth.isAdmin && showServiceForm"
        class="surface-card ring-pastel mb-6 p-6 animate-slide-down"
        @submit.prevent="saveService"
      >
        <h3 class="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <span class="section-icon tint-blue text-primary-strong"><Tags :size="16" /></span>
          {{ editingId ? 'Editar tipo de atendimento' : 'Novo tipo de atendimento' }}
        </h3>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="field-label" for="s-kind">Tipo de atendimento</label>
            <select id="s-kind" v-model="serviceForm.kind" class="field">
              <option v-for="k in serviceKinds" :key="k" :value="k">
                {{ serviceKindLabel[k] }}
              </option>
            </select>
            <p class="mt-1 text-xs text-muted">Vira o nome no agendamento e no recibo.</p>
          </div>
          <div>
            <label class="field-label" for="s-price">Valor (R$)</label>
            <input
              id="s-price"
              v-model.number="serviceForm.price"
              type="number"
              min="0"
              step="0.01"
              required
              class="field nums-tabular"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="s-desc">Descrição (opcional)</label>
            <input
              id="s-desc"
              v-model="serviceForm.description"
              placeholder="Ex.: puericultura, primeira consulta…"
              class="field"
            />
          </div>
        </div>
        <div class="mt-5 flex items-center gap-3">
          <button type="submit" :disabled="savingService" class="btn-primary">
            {{ savingService ? 'Salvando…' : 'Salvar' }}
          </button>
          <button type="button" class="btn-ghost" @click="showServiceForm = false">Cancelar</button>
        </div>
      </form>

      <!-- Estados -->
      <div v-if="loadingServices" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando tabela de preços…</p>
      </div>
      <div
        v-else-if="errorServices"
        class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
      >
        {{ errorServices }}
      </div>
      <div v-else-if="!services.length" class="flex flex-col items-center gap-3 py-16 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl tint-blue">
          <Tags :size="24" class="text-primary-strong" />
        </div>
        <div>
          <p class="font-medium text-ink">Nenhum tipo de atendimento</p>
          <p class="mt-1 text-sm text-muted">
            {{
              auth.isAdmin
                ? 'Crie o primeiro para poder cobrar por consulta, urgência, retorno…'
                : 'A administração ainda não cadastrou a tabela de preços.'
            }}
          </p>
        </div>
      </div>

      <div v-else class="surface-card overflow-hidden p-0">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-line bg-surface-muted/60 text-xs text-muted">
              <tr>
                <th class="px-4 py-2.5 font-medium">Tipo</th>
                <th class="px-4 py-2.5 text-right font-medium">Valor</th>
                <th class="px-4 py-2.5 font-medium">Situação</th>
                <th v-if="auth.isAdmin" class="px-4 py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line/70">
              <tr
                v-for="s in services"
                :key="s.id"
                class="transition-smooth hover:bg-surface-muted/40"
                :class="{ 'opacity-60': !s.active }"
              >
                <td class="px-4 py-3">
                  <span class="badge bg-sky-soft text-primary-strong">{{
                    serviceKindLabel[s.kind]
                  }}</span>
                  <p v-if="s.description" class="mt-1 text-xs text-muted">{{ s.description }}</p>
                </td>
                <td class="nums-tabular px-4 py-3 text-right font-semibold text-ink">
                  {{ formatMoney(s.price) }}
                </td>
                <td class="px-4 py-3">
                  <span
                    class="badge"
                    :class="s.active ? 'bg-success-soft text-ink' : 'bg-surface-muted text-muted'"
                  >
                    {{ s.active ? 'Ativo' : 'Inativo' }}
                  </span>
                </td>
                <td v-if="auth.isAdmin" class="px-4 py-3">
                  <div class="flex items-center justify-end gap-1.5">
                    <button
                      class="inline-flex items-center gap-1 rounded-control border border-line px-2.5 py-1.5 text-xs font-medium text-primary-strong transition-smooth hover:bg-sky-soft"
                      @click="openEditService(s)"
                    >
                      <Pencil :size="12" /> Editar
                    </button>
                    <button
                      class="inline-flex items-center gap-1 rounded-control px-2.5 py-1.5 text-xs font-medium text-muted transition-smooth hover:bg-surface-muted hover:text-ink"
                      @click="toggleServiceActive(s)"
                    >
                      {{ s.active ? 'Desativar' : 'Ativar' }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ===================== DADOS DA CLÍNICA (ADMIN) ===================== -->
    <div v-else-if="active === 'clinica'" class="animate-fade-in">
      <p class="mb-4 text-sm text-muted">
        Estes dados aparecem no cabeçalho do recibo. São gravados no recibo no momento da emissão.
      </p>
      <div v-if="loadingProfile" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando dados da clínica…</p>
      </div>
      <form v-else class="surface-card max-w-2xl p-6" @submit.prevent="saveProfile">
        <p class="mb-4 text-sm">
          <span class="font-medium text-ink">{{ profile?.name }}</span>
          <span class="text-muted"> — nome da clínica (editado na administração)</span>
        </p>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="field-label" for="c-cnpj">CNPJ</label>
            <input
              id="c-cnpj"
              :value="profileForm.cnpj"
              inputmode="numeric"
              maxlength="18"
              placeholder="00.000.000/0000-00"
              class="field nums-tabular"
              @input="onCnpjInput"
            />
          </div>
          <div>
            <label class="field-label" for="c-phone">Telefone</label>
            <input
              id="c-phone"
              :value="profileForm.phone"
              inputmode="tel"
              maxlength="15"
              placeholder="(00) 00000-0000"
              class="field nums-tabular"
              @input="onPhoneInput"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="c-address">Endereço</label>
            <input id="c-address" v-model="profileForm.address" class="field" />
          </div>
          <div>
            <label class="field-label" for="c-issuer">Responsável (recibo)</label>
            <input id="c-issuer" v-model="profileForm.issuerName" class="field" />
          </div>
          <div>
            <label class="field-label" for="c-reg">CRM / documento</label>
            <input id="c-reg" v-model="profileForm.issuerRegistration" class="field nums-tabular" />
          </div>
        </div>
        <div class="mt-5 flex items-center gap-3">
          <button type="submit" :disabled="savingProfile" class="btn-primary">
            {{ savingProfile ? 'Salvando…' : 'Salvar dados da clínica' }}
          </button>
          <span
            v-if="profileSaved"
            class="inline-flex items-center gap-1 text-sm text-primary-strong"
          >
            <Check :size="14" /> Salvo
          </span>
        </div>
      </form>
    </div>

    <!-- Diálogo de pagamento -->
    <PaymentDialog
      v-if="payingCharge"
      :charge="payingCharge"
      @close="payingCharge = null"
      @paid="onPaid"
    />
  </section>
</template>
