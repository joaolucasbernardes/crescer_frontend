<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createPatient, listPatients } from '@/services/patients'
import type { BiologicalSex, Patient } from '@/types/api'

const router = useRouter()
const patients = ref<Patient[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)

const form = ref<{ fullName: string; birthDate: string; sex: BiologicalSex }>({
  fullName: '',
  birthDate: '',
  sex: 'MALE',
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

async function submit() {
  try {
    const created = await createPatient({ ...form.value })
    showForm.value = false
    form.value = { fullName: '', birthDate: '', sex: 'MALE' }
    router.push(`/patients/${created.id}`)
  } catch {
    error.value = 'Não foi possível cadastrar o paciente.'
  }
}

function open(id: string) {
  router.push(`/patients/${id}`)
}

onMounted(load)
</script>

<template>
  <section class="mx-auto max-w-4xl px-6 py-8">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="font-display text-2xl font-semibold text-ink">Pacientes</h1>
      <button
        class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Novo paciente' }}
      </button>
    </div>

    <form
      v-if="showForm"
      class="mb-6 grid gap-4 rounded-card border border-line bg-surface p-6 shadow-soft sm:grid-cols-3"
      @submit.prevent="submit"
    >
      <div class="sm:col-span-3">
        <label class="mb-1 block text-sm text-muted" for="name">Nome completo</label>
        <input
          id="name"
          v-model="form.fullName"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="birth">Nascimento</label>
        <input
          id="birth"
          v-model="form.birthDate"
          type="date"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="sex">Sexo</label>
        <select
          id="sex"
          v-model="form.sex"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        >
          <option value="MALE">Masculino</option>
          <option value="FEMALE">Feminino</option>
        </select>
      </div>
      <div class="flex items-end">
        <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
          Salvar paciente
        </button>
      </div>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!patients.length" class="text-muted">
      Nenhum paciente ainda. Cadastre o primeiro para começar.
    </p>

    <ul v-else class="space-y-2">
      <li
        v-for="p in patients"
        :key="p.id"
        class="flex cursor-pointer items-center justify-between rounded-card border border-line bg-surface px-5 py-3 shadow-soft transition hover:border-primary"
        @click="open(p.id)"
      >
        <span class="font-medium text-ink">{{ p.fullName }}</span>
        <span class="nums-tabular text-sm text-muted">{{ p.birthDate }}</span>
      </li>
    </ul>
  </section>
</template>
