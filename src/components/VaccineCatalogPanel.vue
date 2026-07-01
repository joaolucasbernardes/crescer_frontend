<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  listVaccineCatalog,
  createVaccineCatalog,
  updateVaccineCatalog,
  deleteVaccineCatalog,
} from '@/services/vaccineCatalog'
import type { VaccineCatalogEntry, VaccineCatalogInput } from '@/types/api'
import { Syringe, Plus, Pencil, Trash2, Factory, X } from 'lucide-vue-next'

const emit = defineEmits<{ changed: [] }>()

const items = ref<VaccineCatalogEntry[]>([])
const loading = ref(true)
const error = ref('')
const saving = ref(false)

const showForm = ref(false)
const editingId = ref<string | null>(null)
const confirmDeleteId = ref<string | null>(null)

const blank = (): VaccineCatalogInput => ({ code: '', name: '', manufacturer: '' })
const form = ref<VaccineCatalogInput>(blank())

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = await listVaccineCatalog()
  } catch {
    error.value = 'Não foi possível carregar o catálogo.'
  } finally {
    loading.value = false
  }
}

function startNew() {
  editingId.value = null
  form.value = blank()
  showForm.value = true
}

function startEdit(v: VaccineCatalogEntry) {
  editingId.value = v.id
  form.value = { code: v.code, name: v.name, manufacturer: v.manufacturer ?? '' }
  showForm.value = true
  confirmDeleteId.value = null
}

function cancel() {
  showForm.value = false
  editingId.value = null
}

async function submit() {
  if (!form.value.code.trim() || !form.value.name.trim()) return
  saving.value = true
  error.value = ''
  const payload: VaccineCatalogInput = {
    code: form.value.code.trim(),
    name: form.value.name.trim(),
    manufacturer: form.value.manufacturer?.trim() || undefined,
  }
  try {
    if (editingId.value) {
      await updateVaccineCatalog(editingId.value, payload)
    } else {
      await createVaccineCatalog(payload)
    }
    showForm.value = false
    editingId.value = null
    await load()
    emit('changed')
  } catch (e) {
    error.value =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ??
      'Não foi possível salvar a vacina.'
  } finally {
    saving.value = false
  }
}

async function remove(id: string) {
  try {
    await deleteVaccineCatalog(id)
    confirmDeleteId.value = null
    await load()
    emit('changed')
  } catch {
    error.value = 'Não foi possível excluir a vacina.'
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="section-icon tint-peach text-primary-strong"><Syringe :size="16" /></span>
        <div>
          <h3 class="font-display text-base font-semibold text-ink">Cadastro de vacinas</h3>
          <p class="text-sm text-muted">A lista da clínica que alimenta o registro de dose.</p>
        </div>
      </div>
      <button class="btn-ghost shrink-0" @click="showForm ? cancel() : startNew()">
        <Plus v-if="!showForm" :size="14" />
        <X v-else :size="14" />
        {{ showForm ? 'Cancelar' : 'Nova vacina' }}
      </button>
    </div>

    <form
      v-if="showForm"
      class="surface-card ring-pastel p-5 animate-slide-down"
      @submit.prevent="submit"
    >
      <div class="grid gap-4 sm:grid-cols-6">
        <div class="sm:col-span-1">
          <label class="field-label" for="vc-code">Código</label>
          <input
            id="vc-code"
            v-model="form.code"
            required
            placeholder="BCG"
            class="field uppercase"
          />
        </div>
        <div class="sm:col-span-3">
          <label class="field-label" for="vc-name">Nome</label>
          <input
            id="vc-name"
            v-model="form.name"
            required
            placeholder="Nome da vacina"
            class="field"
          />
        </div>
        <div class="sm:col-span-2">
          <label class="field-label" for="vc-manu">Fabricante (opcional)</label>
          <input
            id="vc-manu"
            v-model="form.manufacturer"
            placeholder="Ex.: Butantan"
            class="field"
          />
        </div>
      </div>
      <div class="mt-4">
        <button class="btn-primary" :disabled="saving">
          {{ saving ? 'Salvando…' : editingId ? 'Salvar alterações' : 'Cadastrar vacina' }}
        </button>
      </div>
    </form>

    <div
      v-if="error"
      class="rounded-control border border-danger/25 bg-danger-soft px-4 py-2.5 text-sm text-ink"
    >
      {{ error }}
    </div>

    <div v-if="loading" class="flex justify-center py-8">
      <div class="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>

    <div
      v-else-if="!items.length"
      class="rounded-card border border-dashed border-line py-8 text-center text-sm text-muted"
    >
      Nenhuma vacina cadastrada. Adicione a primeira para agilizar o registro de dose.
    </div>

    <ul v-else class="space-y-2">
      <li
        v-for="v in items"
        :key="v.id"
        class="flex flex-wrap items-center gap-x-3 gap-y-2 surface-card px-4 py-3"
      >
        <span class="badge nums-tabular bg-surface-muted text-muted">{{ v.code }}</span>
        <span class="font-medium text-ink">{{ v.name }}</span>
        <span v-if="v.manufacturer" class="inline-flex items-center gap-1 text-sm text-muted">
          <Factory :size="13" />
          {{ v.manufacturer }}
        </span>
        <div class="ml-auto flex items-center gap-1">
          <template v-if="confirmDeleteId === v.id">
            <span class="text-sm text-muted">Excluir?</span>
            <button
              type="button"
              class="rounded-control px-2.5 py-1.5 text-sm font-medium text-danger transition-smooth hover:bg-danger-soft"
              @click="remove(v.id)"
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
          <template v-else>
            <button
              type="button"
              class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm font-medium text-primary-strong transition-smooth hover:bg-sky-soft"
              @click="startEdit(v)"
            >
              <Pencil :size="13" />
              <span class="hidden sm:inline">Editar</span>
            </button>
            <button
              type="button"
              class="flex items-center gap-1 rounded-control px-2.5 py-1.5 text-sm text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
              @click="confirmDeleteId = v.id"
            >
              <Trash2 :size="13" />
              <span class="hidden sm:inline">Excluir</span>
            </button>
          </template>
        </div>
      </li>
    </ul>
  </div>
</template>
