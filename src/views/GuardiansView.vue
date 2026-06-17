<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { createGuardian, listGuardians } from '@/services/guardians'
import type { Guardian } from '@/types/api'

const guardians = ref<Guardian[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)
const form = ref<{ fullName: string; cpf: string; email: string; phone: string }>({
  fullName: '',
  cpf: '',
  email: '',
  phone: '',
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const page = await listGuardians()
    guardians.value = page.content
  } catch {
    error.value = 'Não foi possível carregar os responsáveis.'
  } finally {
    loading.value = false
  }
}

async function submit() {
  try {
    await createGuardian({
      fullName: form.value.fullName,
      cpf: form.value.cpf || undefined,
      email: form.value.email || undefined,
      phone: form.value.phone || undefined,
    })
    form.value = { fullName: '', cpf: '', email: '', phone: '' }
    showForm.value = false
    await load()
  } catch {
    error.value = 'Não foi possível cadastrar o responsável.'
  }
}

onMounted(load)
</script>

<template>
  <section class="mx-auto max-w-4xl px-6 py-8">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="font-display text-2xl font-semibold text-ink">Responsáveis</h1>
      <button
        class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Novo responsável' }}
      </button>
    </div>

    <p class="mb-4 text-sm text-muted">
      Coletamos apenas o necessário (LGPD). CPF e contato são opcionais.
    </p>

    <form
      v-if="showForm"
      class="mb-6 grid gap-4 rounded-card border border-line bg-surface p-6 shadow-soft sm:grid-cols-2"
      @submit.prevent="submit"
    >
      <div class="sm:col-span-2">
        <label class="mb-1 block text-sm text-muted" for="name">Nome completo</label>
        <input
          id="name"
          v-model="form.fullName"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="cpf">CPF (opcional)</label>
        <input
          id="cpf"
          v-model="form.cpf"
          inputmode="numeric"
          pattern="\d{11}"
          placeholder="Somente dígitos"
          class="nums-tabular w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="phone">Telefone (opcional)</label>
        <input
          id="phone"
          v-model="form.phone"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <label class="mb-1 block text-sm text-muted" for="email">E-mail (opcional)</label>
        <input
          id="email"
          v-model="form.email"
          type="email"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-2">
        <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
          Salvar responsável
        </button>
      </div>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!guardians.length" class="text-muted">Nenhum responsável cadastrado.</p>

    <ul v-else class="space-y-2">
      <li
        v-for="g in guardians"
        :key="g.id"
        class="rounded-card border border-line bg-surface px-5 py-3 shadow-soft"
      >
        <p class="font-medium text-ink">{{ g.fullName }}</p>
        <p class="text-sm text-muted">
          <span v-if="g.email">{{ g.email }}</span>
          <span v-if="g.email && g.phone"> · </span>
          <span v-if="g.phone">{{ g.phone }}</span>
        </p>
      </li>
    </ul>
  </section>
</template>
