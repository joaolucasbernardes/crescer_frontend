<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createPatient, listPatients } from '@/services/patients'
import { listDoctors } from '@/services/doctors'
import type { AddressInput, BiologicalSex, Doctor, Patient, Relationship } from '@/types/api'
import {
  UserPlus,
  ChevronRight,
  Search,
  Baby,
  Users,
  Venus,
  Mars,
  Sparkles,
  UserCheck,
  Stethoscope,
  Phone,
  Mail,
  IdCard,
  MapPin,
  Shield,
} from 'lucide-vue-next'

const router = useRouter()
const patients = ref<Patient[]>([])
const doctors = ref<Doctor[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const submitting = ref(false)
const query = ref('')

const relationshipLabel: Record<Relationship, string> = {
  MOTHER: 'Mãe',
  FATHER: 'Pai',
  GRANDPARENT: 'Avô/avó',
  LEGAL_GUARDIAN: 'Responsável legal',
  OTHER: 'Outro',
}
const relationshipOptions = Object.entries(relationshipLabel) as [Relationship, string][]

type AddressForm = {
  postalCode: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
}

type PatientForm = {
  fullName: string
  birthDate: string
  sex: BiologicalSex
  doctorIds: string[]
  guardian: {
    fullName: string
    phone: string
    email: string
    cpf: string
    relationship: Relationship
    consentTermVersion: string
    address: AddressForm
  }
}

function blankForm(): PatientForm {
  return {
    fullName: '',
    birthDate: '',
    sex: 'MALE',
    doctorIds: [],
    guardian: {
      fullName: '',
      phone: '',
      email: '',
      cpf: '',
      relationship: 'MOTHER',
      consentTermVersion: 'v1',
      address: {
        postalCode: '',
        street: '',
        number: '',
        complement: '',
        neighborhood: '',
        city: '',
        state: '',
      },
    },
  }
}

const form = ref<PatientForm>(blankForm())

// Alterna um médico responsável na seleção do cadastro (≥1 obrigatório).
function toggleDoctor(id: string) {
  const list = form.value.doctorIds
  const i = list.indexOf(id)
  if (i === -1) list.push(id)
  else list.splice(i, 1)
}

// Só envia o endereço se algo foi preenchido (minimização LGPD); campos vazios viram undefined.
function cleanAddress(a: AddressForm): AddressInput | undefined {
  const entries = Object.entries(a)
    .map(([k, v]) => [k, v.trim()] as const)
    .filter(([, v]) => v.length > 0)
  return entries.length ? Object.fromEntries(entries) : undefined
}

// Identidade de cor pastel do avatar, derivada do nome — estável por paciente.
const avatarTints = [
  'bg-sky-soft text-primary-strong',
  'bg-mint-soft text-primary-strong',
  'bg-peach-soft text-primary-strong',
  'bg-lavender-soft text-primary-strong',
  'bg-butter-soft text-primary-strong',
]

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
}

function getInitialColor(name: string): string {
  return avatarTints[name.charCodeAt(0) % avatarTints.length]
}

function formatBirthDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function ageInMonths(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number)
  const birth = new Date(y, m - 1, d)
  const now = new Date()
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (now.getDate() < birth.getDate()) months--
  return Math.max(0, months)
}

function calcAge(dateStr: string): string {
  const months = ageInMonths(dateStr)
  const years = Math.floor(months / 12)
  const rest = months % 12
  return years > 0 ? `${years}a ${rest}m` : `${rest}m`
}

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return patients.value
  return patients.value.filter((p) => p.fullName.toLowerCase().includes(q))
})

const stats = computed(() => {
  const list = patients.value
  return [
    {
      label: 'Total',
      value: list.length,
      icon: Users,
      tint: 'tint-blue',
      ring: 'text-primary-strong',
    },
    {
      label: 'Meninos',
      value: list.filter((p) => p.sex === 'MALE').length,
      icon: Mars,
      tint: 'tint-mint',
      ring: 'text-primary-strong',
    },
    {
      label: 'Meninas',
      value: list.filter((p) => p.sex === 'FEMALE').length,
      icon: Venus,
      tint: 'tint-peach',
      ring: 'text-primary-strong',
    },
    {
      label: 'Até 2 anos',
      value: list.filter((p) => ageInMonths(p.birthDate) <= 24).length,
      icon: Sparkles,
      tint: 'tint-lavender',
      ring: 'text-primary-strong',
    },
  ]
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const page = await listPatients()
    patients.value = page.content
  } catch {
    error.value = 'Não foi possível carregar os pacientes.'
  } finally {
    loading.value = false
  }
}

async function loadDoctors() {
  try {
    doctors.value = await listDoctors()
  } catch {
    // O cadastro depende de médicos; se falhar, o formulário mostra o estado vazio orientando.
  }
}

async function submit() {
  if (!form.value.doctorIds.length) return
  submitting.value = true
  error.value = ''
  try {
    const g = form.value.guardian
    const created = await createPatient({
      fullName: form.value.fullName.trim(),
      birthDate: form.value.birthDate,
      sex: form.value.sex,
      doctorIds: form.value.doctorIds,
      guardian: {
        fullName: g.fullName.trim(),
        phone: g.phone.trim(),
        email: g.email.trim() || undefined,
        cpf: g.cpf.trim() || undefined,
        relationship: g.relationship,
        consentTermVersion: g.consentTermVersion.trim() || 'v1',
        address: cleanAddress(g.address),
      },
    })
    showForm.value = false
    form.value = blankForm()
    router.push(`/patients/${created.id}`)
  } catch {
    error.value = 'Não foi possível cadastrar o paciente.'
  } finally {
    submitting.value = false
  }
}

function open(id: string) {
  router.push(`/patients/${id}`)
}

onMounted(() => {
  load()
  loadDoctors()
})
</script>

<template>
  <section class="mx-auto max-w-5xl px-6 py-8 lg:px-8">
    <!-- Header da seção -->
    <div class="mb-7 flex items-start justify-between gap-4 animate-slide-up">
      <div>
        <h1 class="font-display text-2xl font-semibold text-ink">Pacientes</h1>
        <p class="mt-1 text-sm text-muted">Gerencie o prontuário longitudinal de cada criança</p>
      </div>
      <button class="btn-primary" @click="showForm = !showForm">
        <UserPlus v-if="!showForm" :size="16" />
        {{ showForm ? 'Cancelar' : 'Novo paciente' }}
      </button>
    </div>

    <!-- Faixa de estatísticas -->
    <div class="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 animate-slide-up stagger-1">
      <div v-for="s in stats" :key="s.label" class="stat-tile" :class="s.tint">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted">{{ s.label }}</span>
          <span
            class="flex h-7 w-7 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10"
            :class="s.ring"
          >
            <component :is="s.icon" :size="14" />
          </span>
        </div>
        <p class="nums-tabular mt-2 font-display text-2xl font-semibold text-ink">{{ s.value }}</p>
      </div>
    </div>

    <!-- Formulário de novo paciente: criança + responsável legal numa única ação. -->
    <div v-if="showForm" class="mb-6 animate-slide-down">
      <form class="surface-card ring-pastel p-6" @submit.prevent="submit">
        <!-- Seção 1: dados da criança -->
        <h3 class="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <span class="section-icon tint-blue text-primary-strong"><Baby :size="16" /></span>
          Dados da criança
        </h3>
        <div class="grid gap-4 sm:grid-cols-3">
          <div class="sm:col-span-3">
            <label class="field-label" for="name">Nome completo</label>
            <input
              id="name"
              v-model="form.fullName"
              required
              placeholder="Nome da criança"
              class="field"
            />
          </div>
          <div>
            <label class="field-label" for="birth">Nascimento</label>
            <input id="birth" v-model="form.birthDate" type="date" required class="field" />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="sex">Sexo</label>
            <select id="sex" v-model="form.sex" class="field">
              <option value="MALE">Masculino</option>
              <option value="FEMALE">Feminino</option>
            </select>
          </div>
        </div>

        <!-- Seção 2: médico(s) responsável(is) — ao menos um; define de quem a criança é paciente. -->
        <div class="my-6 border-t border-line" />
        <h3 class="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
          <span class="section-icon tint-mint text-primary-strong"><Stethoscope :size="16" /></span>
          Médico(s) responsável(is)
        </h3>
        <p class="mb-3 text-sm text-muted">
          A criança fica vinculada a quem vai atendê-la — só esses médicos aparecem na agenda dela.
          Selecione ao menos um; é possível acrescentar outros depois no perfil.
        </p>
        <div v-if="doctors.length" class="flex flex-wrap gap-2">
          <button
            v-for="d in doctors"
            :key="d.id"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-sm font-medium transition-smooth"
            :class="
              form.doctorIds.includes(d.id)
                ? 'border-primary bg-sky-soft text-primary-strong'
                : 'border-line text-muted hover:border-primary/40 hover:text-ink'
            "
            :aria-pressed="form.doctorIds.includes(d.id)"
            @click="toggleDoctor(d.id)"
          >
            <Stethoscope :size="13" />
            {{ d.name }}
          </button>
        </div>
        <p
          v-else
          class="rounded-control border border-line bg-surface-muted/50 px-3 py-2 text-sm text-muted"
        >
          Nenhum médico cadastrado. Cadastre um médico na Administração para poder registrar
          pacientes.
        </p>

        <!-- Seção 3: responsável legal (obrigatório) -->
        <div class="my-6 border-t border-line" />
        <h3 class="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
          <span class="section-icon tint-mint text-primary-strong"><UserCheck :size="16" /></span>
          Responsável legal
        </h3>
        <p
          class="mb-4 flex items-start gap-2 rounded-card bg-lavender-soft px-4 py-2.5 text-sm text-ink"
        >
          <Shield :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
          Toda criança é cadastrada com um responsável e seu consentimento (LGPD). Quanto mais
          contato, mais fácil localizar a família — só o nome, o vínculo e o telefone são exigidos.
        </p>
        <div class="grid gap-4 sm:grid-cols-6">
          <div class="sm:col-span-4">
            <label class="field-label" for="g-name">Nome completo</label>
            <input
              id="g-name"
              v-model="form.guardian.fullName"
              required
              placeholder="Nome do responsável"
              class="field"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="g-rel">Vínculo</label>
            <select id="g-rel" v-model="form.guardian.relationship" class="field">
              <option v-for="[value, label] in relationshipOptions" :key="value" :value="value">
                {{ label }}
              </option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="g-phone">
              <Phone :size="12" class="mr-1 inline" />Telefone
            </label>
            <input
              id="g-phone"
              v-model="form.guardian.phone"
              required
              inputmode="tel"
              placeholder="(00) 00000-0000"
              class="field"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="g-email">
              <Mail :size="12" class="mr-1 inline" />E-mail (opcional)
            </label>
            <input
              id="g-email"
              v-model="form.guardian.email"
              type="email"
              placeholder="email@exemplo.com"
              class="field"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="g-cpf">
              <IdCard :size="12" class="mr-1 inline" />CPF (opcional)
            </label>
            <input
              id="g-cpf"
              v-model="form.guardian.cpf"
              inputmode="numeric"
              pattern="\d{11}"
              placeholder="Somente dígitos"
              class="field nums-tabular"
            />
          </div>
        </div>

        <!-- Endereço do responsável -->
        <p
          class="mb-3 mt-5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"
        >
          <MapPin :size="13" />Endereço (opcional)
        </p>
        <div class="grid gap-4 sm:grid-cols-6">
          <div class="sm:col-span-2">
            <label class="field-label" for="g-cep">CEP</label>
            <input
              id="g-cep"
              v-model="form.guardian.address.postalCode"
              inputmode="numeric"
              pattern="\d{8}"
              placeholder="Somente dígitos"
              class="field nums-tabular"
            />
          </div>
          <div class="sm:col-span-3">
            <label class="field-label" for="g-street">Logradouro</label>
            <input
              id="g-street"
              v-model="form.guardian.address.street"
              placeholder="Rua, avenida…"
              class="field"
            />
          </div>
          <div class="sm:col-span-1">
            <label class="field-label" for="g-num">Número</label>
            <input id="g-num" v-model="form.guardian.address.number" class="field" />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="g-comp">Complemento</label>
            <input
              id="g-comp"
              v-model="form.guardian.address.complement"
              placeholder="Apto, bloco…"
              class="field"
            />
          </div>
          <div class="sm:col-span-2">
            <label class="field-label" for="g-bairro">Bairro</label>
            <input id="g-bairro" v-model="form.guardian.address.neighborhood" class="field" />
          </div>
          <div class="sm:col-span-1">
            <label class="field-label" for="g-city">Cidade</label>
            <input id="g-city" v-model="form.guardian.address.city" class="field" />
          </div>
          <div class="sm:col-span-1">
            <label class="field-label" for="g-uf">UF</label>
            <input
              id="g-uf"
              v-model="form.guardian.address.state"
              maxlength="2"
              placeholder="SP"
              class="field uppercase"
            />
          </div>
        </div>

        <div class="mt-6 flex items-center justify-end gap-3">
          <button type="button" class="btn-ghost" :disabled="submitting" @click="showForm = false">
            Cancelar
          </button>
          <button class="btn-primary" :disabled="submitting || !form.doctorIds.length">
            {{ submitting ? 'Salvando…' : 'Salvar paciente e responsável' }}
          </button>
        </div>
        <p v-if="!form.doctorIds.length" class="mt-2 text-right text-xs text-muted">
          Selecione ao menos um médico responsável para salvar.
        </p>
      </form>
    </div>

    <!-- Barra de busca -->
    <div class="relative mb-5 animate-slide-up stagger-2">
      <div class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
        <Search :size="16" />
      </div>
      <input
        v-model="query"
        type="text"
        placeholder="Buscar pacientes pelo nome…"
        class="field py-2.5 pl-10"
      />
    </div>

    <!-- Estados -->
    <div v-if="loading" class="flex flex-col items-center gap-3 py-16">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p class="text-sm text-muted">Carregando pacientes…</p>
    </div>

    <div
      v-else-if="error"
      class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink animate-slide-up"
    >
      {{ error }}
    </div>

    <!-- Empty state -->
    <div
      v-else-if="!patients.length"
      class="flex flex-col items-center gap-4 py-16 text-center animate-fade-in"
    >
      <div class="flex h-16 w-16 items-center justify-center rounded-2xl tint-blue">
        <Baby :size="28" class="text-primary-strong" />
      </div>
      <div>
        <p class="font-medium text-ink">Nenhum paciente ainda</p>
        <p class="mt-1 text-sm text-muted">
          Cadastre o primeiro paciente para começar a usar o prontuário.
        </p>
      </div>
    </div>

    <!-- Sem resultado de busca -->
    <div
      v-else-if="!filtered.length"
      class="flex flex-col items-center gap-3 py-14 text-center animate-fade-in"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted">
        <Search :size="20" class="text-muted" />
      </div>
      <p class="text-sm text-muted">Nenhum paciente encontrado para "{{ query }}".</p>
    </div>

    <!-- Grid de pacientes -->
    <ul v-else class="grid gap-3 sm:grid-cols-2">
      <li
        v-for="(p, i) in filtered"
        :key="p.id"
        class="group flex cursor-pointer items-center gap-4 surface-card p-4 transition-smooth hover:border-primary/50 hover-lift animate-slide-up"
        :style="{ animationDelay: `${Math.min(i, 8) * 0.04}s` }"
        @click="open(p.id)"
      >
        <div
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-semibold"
          :class="getInitialColor(p.fullName)"
        >
          {{ getInitials(p.fullName) }}
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate font-medium text-ink">{{ p.fullName }}</p>
          <div class="mt-1 flex flex-wrap items-center gap-1.5">
            <span class="badge nums-tabular bg-surface-muted text-muted">
              {{ formatBirthDate(p.birthDate) }}
            </span>
            <span class="badge bg-sky-soft text-primary-strong">{{ calcAge(p.birthDate) }}</span>
          </div>
        </div>
        <ChevronRight
          :size="18"
          class="shrink-0 text-line-strong transition-smooth group-hover:translate-x-0.5 group-hover:text-primary-strong"
        />
      </li>
    </ul>
  </section>
</template>
