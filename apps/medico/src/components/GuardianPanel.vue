<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  createGuardian,
  linkGuardian,
  listGuardianLinks,
  listGuardians,
  unlinkGuardian,
  updateGuardian,
} from '@/services/guardians'
import type { AddressInput, Guardian, GuardianInput, GuardianLink, Relationship } from '@/types/api'
import { formatDateTime } from '@/utils/format'
import {
  UserCheck,
  UserPlus,
  Trash2,
  Shield,
  Pencil,
  Mail,
  Phone,
  IdCard,
  MapPin,
  X,
} from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()

const links = ref<GuardianLink[]>([])
const guardians = ref<Guardian[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const saving = ref(false)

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

type ContactForm = {
  fullName: string
  cpf: string
  email: string
  phone: string
  address: AddressForm
}

const blankAddress = (): AddressForm => ({
  postalCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
})

const blankContact = (): ContactForm => ({
  fullName: '',
  cpf: '',
  email: '',
  phone: '',
  address: blankAddress(),
})

const blankAdd = (): ContactForm & { relationship: Relationship; consentTermVersion: string } => ({
  ...blankContact(),
  relationship: 'MOTHER',
  consentTermVersion: 'v1',
})

const addForm = ref(blankAdd())

const editingId = ref<string | null>(null)
const editForm = ref<ContactForm>(blankContact())

// Os dados de contato vivem no responsável; o vínculo só guarda relação + consentimento.
// Cruzamos os dois para mostrar tudo numa linha só.
const guardianById = computed(() => {
  const map = new Map<string, Guardian>()
  for (const g of guardians.value) map.set(g.id, g)
  return map
})

function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
}

// Só envia o endereço se algo foi preenchido (minimização LGPD); campos vazios viram undefined.
function cleanAddress(a: AddressForm): AddressInput | undefined {
  const entries = Object.entries(a)
    .map(([k, v]) => [k, v.trim()] as const)
    .filter(([, v]) => v.length > 0)
  return entries.length ? Object.fromEntries(entries) : undefined
}

function toContactInput(f: ContactForm): GuardianInput {
  return {
    fullName: f.fullName.trim(),
    cpf: f.cpf.trim() || undefined,
    email: f.email.trim() || undefined,
    phone: f.phone.trim() || undefined,
    address: cleanAddress(f.address),
  }
}

// Monta o endereço numa linha legível, omitindo as partes ausentes.
function addressLine(guardianId: string): string {
  const a = guardianById.value.get(guardianId)?.address
  if (!a) return ''
  const street = [a.street, a.number].filter(Boolean).join(', ')
  const cityUf = [a.city, a.state].filter(Boolean).join('/')
  return [street, a.complement, a.neighborhood, cityUf, a.postalCode && `CEP ${a.postalCode}`]
    .filter(Boolean)
    .join(' · ')
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [l, g] = await Promise.all([
      listGuardianLinks(props.patientId),
      listGuardians().then((p) => p.content),
    ])
    links.value = l
    guardians.value = g
  } catch {
    error.value = 'Não foi possível carregar os responsáveis.'
  } finally {
    loading.value = false
  }
}

// Cadastra o responsável e já registra o vínculo + consentimento numa ação só.
async function submitAdd() {
  if (!addForm.value.fullName.trim()) return
  saving.value = true
  error.value = ''
  try {
    const created = await createGuardian(toContactInput(addForm.value))
    await linkGuardian(props.patientId, {
      guardianId: created.id,
      relationship: addForm.value.relationship,
      consentTermVersion: addForm.value.consentTermVersion,
    })
    addForm.value = blankAdd()
    showForm.value = false
    await load()
  } catch {
    error.value = 'Não foi possível cadastrar o responsável.'
  } finally {
    saving.value = false
  }
}

function startEdit(g: Guardian) {
  editingId.value = g.id
  editForm.value = {
    fullName: g.fullName,
    cpf: g.cpf ?? '',
    email: g.email ?? '',
    phone: g.phone ?? '',
    address: {
      postalCode: g.address?.postalCode ?? '',
      street: g.address?.street ?? '',
      number: g.address?.number ?? '',
      complement: g.address?.complement ?? '',
      neighborhood: g.address?.neighborhood ?? '',
      city: g.address?.city ?? '',
      state: g.address?.state ?? '',
    },
  }
  error.value = ''
}

function cancelEdit() {
  editingId.value = null
}

async function saveEdit() {
  if (!editingId.value || !editForm.value.fullName.trim()) return
  saving.value = true
  error.value = ''
  try {
    await updateGuardian(editingId.value, toContactInput(editForm.value))
    editingId.value = null
    await load()
  } catch {
    error.value = 'Não foi possível salvar as alterações.'
  } finally {
    saving.value = false
  }
}

async function unlink(guardianId: string) {
  try {
    await unlinkGuardian(props.patientId, guardianId)
    if (editingId.value === guardianId) editingId.value = null
    await load()
  } catch {
    error.value = 'Não foi possível remover o vínculo.'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="section-icon tint-mint text-primary-strong"><UserCheck :size="18" /></span>
        <div>
          <h2 class="font-display text-lg font-semibold text-ink">Responsáveis</h2>
          <p class="text-sm text-muted">
            Cadastre e mantenha os dados de quem responde pela criança.
          </p>
        </div>
      </div>
      <button class="btn-primary shrink-0" @click="showForm = !showForm">
        <UserPlus v-if="!showForm" :size="16" />
        <X v-else :size="16" />
        {{ showForm ? 'Cancelar' : 'Adicionar responsável' }}
      </button>
    </div>

    <p class="flex items-start gap-2 rounded-card bg-lavender-soft px-4 py-2.5 text-sm text-ink">
      <Shield :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
      O vínculo registra o consentimento do responsável (versão do termo e data). CPF e contato são
      opcionais (LGPD).
    </p>

    <!-- Formulário de cadastro: cria o responsável e já vincula à criança. -->
    <form
      v-if="showForm"
      class="surface-card ring-pastel p-6 animate-slide-down"
      @submit.prevent="submitAdd"
    >
      <h3 class="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
        <span class="section-icon tint-mint text-primary-strong"><UserPlus :size="16" /></span>
        Novo responsável
      </h3>
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <label class="field-label" for="g-name">Nome completo</label>
          <input
            id="g-name"
            v-model="addForm.fullName"
            required
            placeholder="Nome do responsável"
            class="field"
          />
        </div>
        <div>
          <label class="field-label" for="g-cpf">CPF (opcional)</label>
          <input
            id="g-cpf"
            v-model="addForm.cpf"
            inputmode="numeric"
            pattern="\d{11}"
            placeholder="Somente dígitos"
            class="field nums-tabular"
          />
        </div>
        <div>
          <label class="field-label" for="g-phone">Telefone (opcional)</label>
          <input id="g-phone" v-model="addForm.phone" placeholder="(00) 00000-0000" class="field" />
        </div>
        <div class="sm:col-span-2">
          <label class="field-label" for="g-email">E-mail (opcional)</label>
          <input
            id="g-email"
            v-model="addForm.email"
            type="email"
            placeholder="email@exemplo.com"
            class="field"
          />
        </div>
        <div>
          <label class="field-label" for="g-rel">Vínculo</label>
          <select id="g-rel" v-model="addForm.relationship" class="field">
            <option v-for="[value, label] in relationshipOptions" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
        </div>
        <div>
          <label class="field-label" for="g-term">Versão do termo de consentimento</label>
          <input
            id="g-term"
            v-model="addForm.consentTermVersion"
            required
            class="field nums-tabular"
          />
        </div>
      </div>
      <p
        class="mb-3 mt-5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"
      >
        <MapPin :size="13" />Endereço (opcional)
      </p>
      <div class="grid gap-4 sm:grid-cols-6">
        <div class="sm:col-span-2">
          <label class="field-label" for="ga-cep">CEP</label>
          <input
            id="ga-cep"
            v-model="addForm.address.postalCode"
            inputmode="numeric"
            pattern="\d{8}"
            placeholder="Somente dígitos"
            class="field nums-tabular"
          />
        </div>
        <div class="sm:col-span-3">
          <label class="field-label" for="ga-street">Logradouro</label>
          <input
            id="ga-street"
            v-model="addForm.address.street"
            placeholder="Rua, avenida…"
            class="field"
          />
        </div>
        <div class="sm:col-span-1">
          <label class="field-label" for="ga-num">Número</label>
          <input id="ga-num" v-model="addForm.address.number" class="field" />
        </div>
        <div class="sm:col-span-2">
          <label class="field-label" for="ga-comp">Complemento</label>
          <input
            id="ga-comp"
            v-model="addForm.address.complement"
            placeholder="Apto, bloco…"
            class="field"
          />
        </div>
        <div class="sm:col-span-2">
          <label class="field-label" for="ga-bairro">Bairro</label>
          <input id="ga-bairro" v-model="addForm.address.neighborhood" class="field" />
        </div>
        <div class="sm:col-span-1">
          <label class="field-label" for="ga-city">Cidade</label>
          <input id="ga-city" v-model="addForm.address.city" class="field" />
        </div>
        <div class="sm:col-span-1">
          <label class="field-label" for="ga-uf">UF</label>
          <input
            id="ga-uf"
            v-model="addForm.address.state"
            maxlength="2"
            placeholder="SP"
            class="field uppercase"
          />
        </div>
      </div>
      <div class="mt-5">
        <button class="btn-primary" :disabled="saving">
          {{ saving ? 'Salvando…' : 'Cadastrar e registrar consentimento' }}
        </button>
      </div>
    </form>

    <div
      v-if="error"
      class="rounded-control border border-danger/25 bg-danger-soft px-4 py-2.5 text-sm text-ink"
    >
      {{ error }}
    </div>

    <!-- Estados -->
    <div v-if="loading" class="flex flex-col items-center gap-3 py-12">
      <div class="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <p class="text-sm text-muted">Carregando…</p>
    </div>

    <div
      v-else-if="!links.length"
      class="flex flex-col items-center gap-3 py-12 text-center animate-fade-in"
    >
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl tint-mint">
        <UserCheck :size="24" class="text-primary-strong" />
      </div>
      <div>
        <p class="font-medium text-ink">Nenhum responsável vinculado</p>
        <p class="mt-1 text-sm text-muted">
          Adicione o responsável legal para registrar o consentimento.
        </p>
      </div>
    </div>

    <!-- Lista de vínculos com os dados completos do responsável. -->
    <ul v-else class="space-y-3">
      <li
        v-for="(l, i) in links"
        :key="l.id"
        class="surface-card p-5 animate-slide-up"
        :style="{ animationDelay: `${Math.min(i, 8) * 0.05}s` }"
      >
        <!-- Modo edição -->
        <form v-if="editingId === l.guardianId" class="space-y-4" @submit.prevent="saveEdit">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2">
              <label class="field-label" :for="`e-name-${l.id}`">Nome completo</label>
              <input :id="`e-name-${l.id}`" v-model="editForm.fullName" required class="field" />
            </div>
            <div>
              <label class="field-label" :for="`e-cpf-${l.id}`">CPF</label>
              <input
                :id="`e-cpf-${l.id}`"
                v-model="editForm.cpf"
                inputmode="numeric"
                pattern="\d{11}"
                placeholder="Somente dígitos"
                class="field nums-tabular"
              />
            </div>
            <div>
              <label class="field-label" :for="`e-phone-${l.id}`">Telefone</label>
              <input :id="`e-phone-${l.id}`" v-model="editForm.phone" class="field" />
            </div>
            <div class="sm:col-span-2">
              <label class="field-label" :for="`e-email-${l.id}`">E-mail</label>
              <input :id="`e-email-${l.id}`" v-model="editForm.email" type="email" class="field" />
            </div>
          </div>
          <p
            class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted"
          >
            <MapPin :size="13" />Endereço
          </p>
          <div class="grid gap-4 sm:grid-cols-6">
            <div class="sm:col-span-2">
              <label class="field-label" :for="`e-cep-${l.id}`">CEP</label>
              <input
                :id="`e-cep-${l.id}`"
                v-model="editForm.address.postalCode"
                inputmode="numeric"
                pattern="\d{8}"
                placeholder="Somente dígitos"
                class="field nums-tabular"
              />
            </div>
            <div class="sm:col-span-3">
              <label class="field-label" :for="`e-street-${l.id}`">Logradouro</label>
              <input :id="`e-street-${l.id}`" v-model="editForm.address.street" class="field" />
            </div>
            <div class="sm:col-span-1">
              <label class="field-label" :for="`e-num-${l.id}`">Número</label>
              <input :id="`e-num-${l.id}`" v-model="editForm.address.number" class="field" />
            </div>
            <div class="sm:col-span-2">
              <label class="field-label" :for="`e-comp-${l.id}`">Complemento</label>
              <input :id="`e-comp-${l.id}`" v-model="editForm.address.complement" class="field" />
            </div>
            <div class="sm:col-span-2">
              <label class="field-label" :for="`e-bairro-${l.id}`">Bairro</label>
              <input
                :id="`e-bairro-${l.id}`"
                v-model="editForm.address.neighborhood"
                class="field"
              />
            </div>
            <div class="sm:col-span-1">
              <label class="field-label" :for="`e-city-${l.id}`">Cidade</label>
              <input :id="`e-city-${l.id}`" v-model="editForm.address.city" class="field" />
            </div>
            <div class="sm:col-span-1">
              <label class="field-label" :for="`e-uf-${l.id}`">UF</label>
              <input
                :id="`e-uf-${l.id}`"
                v-model="editForm.address.state"
                maxlength="2"
                class="field uppercase"
              />
            </div>
          </div>
          <div class="flex items-center gap-3">
            <button class="btn-primary" :disabled="saving">
              {{ saving ? 'Salvando…' : 'Salvar' }}
            </button>
            <button type="button" class="btn-ghost" :disabled="saving" @click="cancelEdit">
              Cancelar
            </button>
          </div>
        </form>

        <!-- Modo leitura -->
        <div v-else class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex min-w-0 items-start gap-3">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-mint-soft text-sm font-semibold text-primary-strong"
            >
              {{ getInitials(l.guardianName) }}
            </div>
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 font-medium text-ink">
                {{ l.guardianName }}
                <span class="badge bg-mint-soft text-primary-strong">
                  {{ relationshipLabel[l.relationship] }}
                </span>
              </p>
              <div class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                <span
                  v-if="guardianById.get(l.guardianId)?.email"
                  class="inline-flex items-center gap-1"
                >
                  <Mail :size="13" />
                  {{ guardianById.get(l.guardianId)?.email }}
                </span>
                <span
                  v-if="guardianById.get(l.guardianId)?.phone"
                  class="inline-flex items-center gap-1"
                >
                  <Phone :size="13" />
                  {{ guardianById.get(l.guardianId)?.phone }}
                </span>
                <span
                  v-if="guardianById.get(l.guardianId)?.cpf"
                  class="nums-tabular inline-flex items-center gap-1"
                >
                  <IdCard :size="13" />
                  {{ guardianById.get(l.guardianId)?.cpf }}
                </span>
              </div>
              <p
                v-if="addressLine(l.guardianId)"
                class="mt-1 flex items-start gap-1 text-sm text-muted"
              >
                <MapPin :size="13" class="mt-0.5 shrink-0" />
                {{ addressLine(l.guardianId) }}
              </p>
              <p class="nums-tabular mt-1.5 flex items-center gap-1 text-xs text-muted">
                <Shield :size="11" />
                Consentimento {{ l.consentTermVersion }} em {{ formatDateTime(l.consentGrantedAt) }}
              </p>
            </div>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            <button
              class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-sky-soft"
              :disabled="!guardianById.get(l.guardianId)"
              @click="guardianById.get(l.guardianId) && startEdit(guardianById.get(l.guardianId)!)"
            >
              <Pencil :size="13" />
              <span class="hidden sm:inline">Editar</span>
            </button>
            <button
              class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
              @click="unlink(l.guardianId)"
            >
              <Trash2 :size="13" />
              <span class="hidden sm:inline">Remover</span>
            </button>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
