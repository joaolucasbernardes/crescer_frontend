<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  listGuardians,
  linkGuardian,
  listGuardianLinks,
  unlinkGuardian,
} from '@/services/guardians'
import type { Guardian, GuardianLink, Relationship } from '@/types/api'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ patientId: string }>()

const links = ref<GuardianLink[]>([])
const guardians = ref<Guardian[]>([])
const loading = ref(true)
const error = ref('')
const showForm = ref(false)

const relationshipLabel: Record<Relationship, string> = {
  MOTHER: 'Mãe',
  FATHER: 'Pai',
  GRANDPARENT: 'Avô/avó',
  LEGAL_GUARDIAN: 'Responsável legal',
  OTHER: 'Outro',
}

const form = ref<{ guardianId: string; relationship: Relationship; consentTermVersion: string }>({
  guardianId: '',
  relationship: 'MOTHER',
  consentTermVersion: 'v1',
})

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

async function submit() {
  if (!form.value.guardianId) return
  try {
    await linkGuardian(props.patientId, {
      guardianId: form.value.guardianId,
      relationship: form.value.relationship,
      consentTermVersion: form.value.consentTermVersion,
    })
    form.value = { guardianId: '', relationship: 'MOTHER', consentTermVersion: 'v1' }
    showForm.value = false
    await load()
  } catch {
    error.value = 'Não foi possível vincular o responsável.'
  }
}

async function unlink(guardianId: string) {
  try {
    await unlinkGuardian(props.patientId, guardianId)
    await load()
  } catch {
    error.value = 'Não foi possível remover o vínculo.'
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between">
      <h2 class="font-display text-lg font-medium text-ink">Responsáveis</h2>
      <button
        class="rounded-control border border-line px-3 py-1.5 text-sm text-primary-strong hover:border-primary"
        @click="showForm = !showForm"
      >
        {{ showForm ? 'Cancelar' : 'Vincular responsável' }}
      </button>
    </div>

    <p class="mb-3 text-sm text-muted">
      O vínculo registra o consentimento do responsável (versão do termo e data).
    </p>

    <form
      v-if="showForm"
      class="mb-4 grid gap-3 rounded-card border border-line bg-surface p-4 shadow-soft sm:grid-cols-3"
      @submit.prevent="submit"
    >
      <div>
        <label class="mb-1 block text-sm text-muted" for="guardian">Responsável</label>
        <select
          id="guardian"
          v-model="form.guardianId"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        >
          <option value="" disabled>Selecione…</option>
          <option v-for="g in guardians" :key="g.id" :value="g.id">{{ g.fullName }}</option>
        </select>
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="relationship">Vínculo</label>
        <select
          id="relationship"
          v-model="form.relationship"
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        >
          <option value="MOTHER">Mãe</option>
          <option value="FATHER">Pai</option>
          <option value="GRANDPARENT">Avô/avó</option>
          <option value="LEGAL_GUARDIAN">Responsável legal</option>
          <option value="OTHER">Outro</option>
        </select>
      </div>
      <div>
        <label class="mb-1 block text-sm text-muted" for="term">Versão do termo</label>
        <input
          id="term"
          v-model="form.consentTermVersion"
          required
          class="w-full rounded-control border border-line px-3 py-2 focus:border-primary-strong focus:outline-none"
        />
      </div>
      <div class="sm:col-span-3">
        <button class="rounded-control bg-primary-strong px-4 py-2 text-sm font-medium text-white">
          Registrar vínculo e consentimento
        </button>
      </div>
    </form>

    <p v-if="loading" class="text-muted">Carregando…</p>
    <p v-else-if="error" class="rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
      {{ error }}
    </p>
    <p v-else-if="!links.length" class="text-muted">Nenhum responsável vinculado.</p>

    <ul v-else class="space-y-2">
      <li
        v-for="l in links"
        :key="l.id"
        class="flex items-center justify-between rounded-card border border-line bg-surface px-4 py-3 shadow-soft"
      >
        <div>
          <p class="font-medium text-ink">
            {{ l.guardianName }}
            <span class="text-sm font-normal text-muted"
              >· {{ relationshipLabel[l.relationship] }}</span
            >
          </p>
          <p class="nums-tabular text-xs text-muted">
            Consentimento {{ l.consentTermVersion }} em {{ formatDateTime(l.consentGrantedAt) }}
          </p>
        </div>
        <button class="text-sm text-muted hover:text-danger" @click="unlink(l.guardianId)">
          Remover
        </button>
      </li>
    </ul>
  </div>
</template>
