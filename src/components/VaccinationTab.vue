<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import VaccinePanel from '@/components/VaccinePanel.vue'
import VaccineCatalogPanel from '@/components/VaccineCatalogPanel.vue'
import {
  deleteAppliedVaccine,
  getVaccineStatus,
  listAppliedVaccines,
  recordVaccine,
} from '@/services/patients'
import { listVaccineCatalog } from '@/services/vaccineCatalog'
import { useAuthStore } from '@/stores/auth'
import type { AppliedVaccine, DoseStatusLine, VaccineCatalogEntry } from '@/types/api'
import {
  Syringe,
  Plus,
  Search,
  X,
  Settings2,
  Box,
  Factory,
  UserRound,
  CalendarDays,
  Trash2,
} from 'lucide-vue-next'

const props = defineProps<{ patientId: string }>()
const auth = useAuthStore()

const today = new Date().toISOString().slice(0, 10)

const doses = ref<DoseStatusLine[]>([])
const applied = ref<AppliedVaccine[]>([])
const catalog = ref<VaccineCatalogEntry[]>([])
const loading = ref(true)
const error = ref('')
const saving = ref(false)

const showForm = ref(false)
const showCatalog = ref(false)
const mode = ref<'pick' | 'manual'>('pick')
const vaccineQuery = ref('')

// Excluir dose aplicada é ato clínico: médico ou admin (espelha o gate do backend).
const canDelete = computed(() => auth.isDoctor || auth.isAdmin)
const confirmDeleteId = ref<string | null>(null)

const blankForm = () => ({
  code: '',
  name: '',
  manufacturer: '',
  doseNumber: 1,
  appliedOn: today,
  lot: '',
  applicator: '',
})
const form = ref(blankForm())

// Mapa código -> nome para mostrar o nome (e não o código) nas doses aplicadas.
const codeToName = computed(() => {
  const map = new Map<string, string>()
  for (const v of catalog.value) map.set(v.code, v.name)
  return map
})

const matches = computed(() => {
  const q = vaccineQuery.value.trim().toLowerCase()
  if (!q) return []
  return catalog.value
    .filter((v) => v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q))
    .slice(0, 8)
})

function formatDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('pt-BR')
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [s, a, c] = await Promise.all([
      getVaccineStatus(props.patientId),
      listAppliedVaccines(props.patientId),
      listVaccineCatalog(),
    ])
    doses.value = s
    applied.value = a
    catalog.value = c
  } catch {
    error.value = 'Não foi possível carregar as vacinas.'
  } finally {
    loading.value = false
  }
}

async function reloadCatalog() {
  try {
    catalog.value = await listVaccineCatalog()
  } catch {
    // mantém o catálogo anterior em caso de falha pontual
  }
}

// Seleciona uma vacina do catálogo: preenche código, nome e o fabricante padrão.
function pick(v: VaccineCatalogEntry) {
  form.value.code = v.code
  form.value.name = v.name
  form.value.manufacturer = v.manufacturer ?? ''
  vaccineQuery.value = ''
}
function clearPick() {
  form.value.code = ''
  form.value.name = ''
}

function openForm() {
  form.value = blankForm()
  mode.value = 'pick'
  vaccineQuery.value = ''
  showForm.value = true
}

async function submit() {
  if (!form.value.code.trim()) return
  saving.value = true
  error.value = ''
  try {
    await recordVaccine(props.patientId, {
      vaccineCode: form.value.code.trim(),
      doseNumber: form.value.doseNumber,
      appliedOn: form.value.appliedOn,
      lot: form.value.lot.trim() || undefined,
      manufacturer: form.value.manufacturer.trim() || undefined,
      applicator: form.value.applicator.trim() || undefined,
    })
    showForm.value = false
    await load()
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível registrar a dose.'
  } finally {
    saving.value = false
  }
}

// Remove uma dose lançada por engano; a situação vacinal é recalculada ao recarregar.
async function removeDose(id: string) {
  try {
    await deleteAppliedVaccine(props.patientId, id)
    confirmDeleteId.value = null
    await load()
  } catch {
    error.value = 'Não foi possível excluir a dose.'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="section-icon tint-peach text-primary-strong"><Syringe :size="18" /></span>
        <div>
          <h2 class="font-display text-lg font-semibold text-ink">Vacinas</h2>
          <p class="text-sm text-muted">Situação vacinal, registro de doses e cadastro.</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button class="btn-ghost" @click="showCatalog = !showCatalog">
          <Settings2 :size="14" />
          Cadastro
        </button>
        <button
          v-if="auth.isDoctor"
          class="btn-primary"
          @click="showForm ? (showForm = false) : openForm()"
        >
          <Plus v-if="!showForm" :size="16" />
          <X v-else :size="16" />
          {{ showForm ? 'Cancelar' : 'Registrar dose' }}
        </button>
      </div>
    </div>

    <div
      v-if="error"
      class="rounded-card border border-danger/25 bg-danger-soft px-5 py-3 text-sm text-ink"
    >
      {{ error }}
    </div>

    <!-- Cadastro de vacinas (catálogo da clínica) -->
    <div v-if="showCatalog" class="surface-card p-5 animate-slide-down">
      <VaccineCatalogPanel @changed="reloadCatalog" />
    </div>

    <!-- Formulário de registro de dose (inteligente) -->
    <form
      v-if="showForm"
      class="surface-card ring-pastel p-6 animate-slide-down"
      @submit.prevent="submit"
    >
      <h3 class="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
        <span class="section-icon tint-peach text-primary-strong"><Syringe :size="16" /></span>
        Registrar dose
      </h3>

      <!-- Seleção da vacina: por nome (autocomplete) ou manual -->
      <div class="mb-4">
        <label class="field-label" for="vac-search">Vacina</label>
        <div v-if="form.code && mode === 'pick'" class="flex items-center gap-2">
          <span class="flex-1 rounded-control bg-peach-soft px-3 py-2.5 text-sm text-ink">
            {{ form.name }} <span class="nums-tabular text-muted">· {{ form.code }}</span>
          </span>
          <button type="button" class="btn-ghost px-3" @click="clearPick">Trocar</button>
        </div>
        <template v-else-if="mode === 'pick'">
          <div class="relative">
            <div class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Search :size="15" />
            </div>
            <input
              id="vac-search"
              v-model="vaccineQuery"
              autocomplete="off"
              placeholder="Digite o nome da vacina…"
              class="field pl-9"
            />
            <ul
              v-if="matches.length"
              class="absolute z-10 mt-1 w-full overflow-hidden rounded-control border border-line bg-surface shadow-card"
            >
              <li v-for="v in matches" :key="v.id">
                <button
                  type="button"
                  class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-ink transition-smooth hover:bg-peach-soft"
                  @click="pick(v)"
                >
                  <span>{{ v.name }}</span>
                  <span class="nums-tabular text-xs text-muted">{{ v.code }}</span>
                </button>
              </li>
            </ul>
          </div>
          <button
            type="button"
            class="mt-1.5 text-xs font-medium text-primary-strong hover:underline"
            @click="mode = 'manual'"
          >
            Vacina fora do catálogo? Informar manualmente
          </button>
        </template>
        <!-- Modo manual: código + nome livres -->
        <div v-else class="grid gap-3 sm:grid-cols-3">
          <div>
            <input v-model="form.code" placeholder="Código" class="field uppercase" />
          </div>
          <div class="sm:col-span-2 flex gap-2">
            <input v-model="form.name" placeholder="Nome da vacina" class="field flex-1" />
            <button type="button" class="btn-ghost px-3" @click="mode = 'pick'">Catálogo</button>
          </div>
        </div>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <div>
          <label class="field-label" for="vac-dose">Dose</label>
          <input
            id="vac-dose"
            v-model.number="form.doseNumber"
            type="number"
            min="1"
            required
            class="field nums-tabular"
          />
        </div>
        <div>
          <label class="field-label" for="vac-date">Aplicada em</label>
          <input
            id="vac-date"
            v-model="form.appliedOn"
            type="date"
            :max="today"
            required
            class="field nums-tabular"
          />
        </div>
        <div>
          <label class="field-label" for="vac-lot">Lote</label>
          <input id="vac-lot" v-model="form.lot" class="field" />
        </div>
        <div>
          <label class="field-label" for="vac-manu">Fabricante</label>
          <input id="vac-manu" v-model="form.manufacturer" class="field" />
        </div>
        <div>
          <label class="field-label" for="vac-app">Aplicador</label>
          <input id="vac-app" v-model="form.applicator" class="field" />
        </div>
      </div>

      <div class="mt-5">
        <button class="btn-primary" :disabled="saving || !form.code.trim()">
          {{ saving ? 'Salvando…' : 'Salvar dose' }}
        </button>
      </div>
    </form>

    <!-- Estados -->
    <div v-if="loading" class="flex justify-center py-10">
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>

    <template v-else>
      <!-- Situação vacinal -->
      <div>
        <h3 class="mb-3 text-sm font-semibold text-ink">Situação vacinal</h3>
        <VaccinePanel :doses="doses" />
      </div>

      <!-- Doses aplicadas (com rastreabilidade) -->
      <div v-if="applied.length">
        <h3 class="mb-3 text-sm font-semibold text-ink">Doses aplicadas</h3>
        <ul class="space-y-2">
          <li
            v-for="a in applied"
            :key="a.id"
            class="flex flex-wrap items-center gap-x-4 gap-y-1.5 surface-card px-4 py-3"
          >
            <span class="font-medium text-ink">
              {{ codeToName.get(a.vaccineCode) ?? a.vaccineCode }}
            </span>
            <span class="badge bg-mint-soft text-primary-strong nums-tabular"
              >{{ a.doseNumber }}ª dose</span
            >
            <span class="nums-tabular inline-flex items-center gap-1 text-sm text-muted">
              <CalendarDays :size="13" />{{ formatDate(a.appliedOn) }}
            </span>
            <span v-if="a.lot" class="inline-flex items-center gap-1 text-sm text-muted">
              <Box :size="13" />Lote {{ a.lot }}
            </span>
            <span v-if="a.manufacturer" class="inline-flex items-center gap-1 text-sm text-muted">
              <Factory :size="13" />{{ a.manufacturer }}
            </span>
            <span v-if="a.applicator" class="inline-flex items-center gap-1 text-sm text-muted">
              <UserRound :size="13" />{{ a.applicator }}
            </span>

            <div v-if="canDelete" class="ml-auto flex items-center gap-1">
              <template v-if="confirmDeleteId === a.id">
                <span class="text-sm text-muted">Excluir dose?</span>
                <button
                  type="button"
                  class="rounded-control px-2.5 py-1.5 text-sm font-medium text-danger transition-smooth hover:bg-danger-soft"
                  @click="removeDose(a.id)"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  class="rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-line/60"
                  @click="confirmDeleteId = null"
                >
                  Cancelar
                </button>
              </template>
              <button
                v-else
                type="button"
                class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
                @click="confirmDeleteId = a.id"
              >
                <Trash2 :size="13" />
                <span class="hidden sm:inline">Excluir</span>
              </button>
            </div>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>
