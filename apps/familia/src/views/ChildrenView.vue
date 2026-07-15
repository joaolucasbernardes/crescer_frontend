<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import type { Relationship } from '@crescer/api'
import { useAuthStore } from '@/stores/auth'
import { fetchChildren } from '@/services/caderneta'
import type { GuardianChild } from '@/types/guardian'
import { ageLabel, initialOf } from '@/utils/format'
import { useTheme } from '@/composables/theme'
import PushSettings from '@/components/PushSettings.vue'
import { ChevronRight, LogOut, Moon, Sun, Users } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()
const { dark, toggle } = useTheme()

const children = ref<GuardianChild[]>([])
const loading = ref(true)
const error = ref('')

// Saudação pelo horário local — o app abre várias vezes ao dia; que ele cumprimente direito.
const greeting = (() => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia,'
  if (hour < 18) return 'Boa tarde,'
  return 'Boa noite,'
})()

// Só o primeiro nome: é uma saudação, não um cadastro.
const firstName = computed(() => auth.user?.name?.trim().split(/\s+/)[0] ?? 'responsável')

const relationshipLabel: Record<Relationship, string> = {
  MOTHER: 'Mãe',
  FATHER: 'Pai',
  GRANDPARENT: 'Avó/avô',
  LEGAL_GUARDIAN: 'Responsável legal',
  OTHER: 'Responsável',
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    children.value = await fetchChildren()
  } catch (e) {
    const err = e as AxiosError
    error.value =
      err.response?.status === 401
        ? 'Sua sessão expirou. Entre novamente.'
        : 'Não foi possível carregar seus filhos. Verifique a conexão e tente de novo.'
  } finally {
    loading.value = false
  }
}

async function logout() {
  await auth.logout()
  router.replace('/login')
}

function open(child: GuardianChild) {
  router.push({ name: 'caderneta', params: { id: child.id } })
}

onMounted(load)
</script>

<template>
  <div
    class="mx-auto min-h-svh w-full max-w-lg px-5 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))]"
  >
    <!-- Cabeçalho -->
    <header class="flex items-start justify-between">
      <div>
        <p class="text-sm text-muted">{{ greeting }}</p>
        <h1 class="font-display text-2xl font-semibold text-primary-strong">
          {{ firstName }}
        </h1>
      </div>
      <div class="flex items-center gap-2">
        <button
          class="btn-ghost px-2.5"
          type="button"
          :aria-pressed="dark"
          :aria-label="dark ? 'Desativar modo escuro' : 'Ativar modo escuro'"
          @click="toggle"
        >
          <Sun v-if="dark" class="h-4 w-4" />
          <Moon v-else class="h-4 w-4" />
        </button>
        <button class="btn-ghost" type="button" @click="logout">
          <LogOut class="h-4 w-4" />
          <span>Sair</span>
        </button>
      </div>
    </header>

    <!-- Lembretes por push deste aparelho (some quando o servidor não oferece push) -->
    <PushSettings />

    <h2 class="mt-8 text-sm font-semibold tracking-wide text-muted uppercase">Seus filhos</h2>

    <!-- Carregando -->
    <div v-if="loading" class="mt-4 space-y-3" aria-hidden="true">
      <div v-for="n in 2" :key="n" class="surface-card flex items-center gap-4 p-4">
        <div class="h-12 w-12 rounded-pill animate-shimmer"></div>
        <div class="flex-1 space-y-2">
          <div class="h-4 w-32 rounded-pill animate-shimmer"></div>
          <div class="h-3 w-20 rounded-pill animate-shimmer"></div>
        </div>
      </div>
    </div>

    <!-- Erro -->
    <div v-else-if="error" class="surface-card mt-4 p-6 text-center">
      <p class="text-sm text-ink">{{ error }}</p>
      <button class="btn-ghost mt-4" type="button" @click="load">Tentar de novo</button>
    </div>

    <!-- Vazio -->
    <div v-else-if="children.length === 0" class="surface-card mt-4 p-8 text-center">
      <div
        class="mx-auto flex h-12 w-12 items-center justify-center rounded-pill tint-blue text-primary-strong"
      >
        <Users class="h-6 w-6" />
      </div>
      <p class="mt-3 font-medium text-ink">Nenhuma criança vinculada ainda</p>
      <p class="mt-1 text-sm text-muted">
        Assim que o consultório vincular seu filho a você, ele aparece aqui.
      </p>
    </div>

    <!-- Lista -->
    <ul v-else class="mt-4 space-y-3">
      <li v-for="(child, i) in children" :key="child.id">
        <button
          type="button"
          class="surface-card hover-lift flex w-full items-center gap-4 p-4 text-left animate-slide-up"
          :class="`stagger-${Math.min(i + 1, 5)}`"
          @click="open(child)"
        >
          <span
            class="flex h-12 w-12 shrink-0 items-center justify-center rounded-pill font-display text-lg font-semibold text-primary-strong tint-blue"
          >
            {{ initialOf(child.fullName) }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-semibold text-ink">{{ child.fullName }}</span>
            <span class="block text-sm text-muted">
              {{ ageLabel(child.birthDate) }} · {{ relationshipLabel[child.relationship] }}
            </span>
          </span>
          <ChevronRight class="h-5 w-5 shrink-0 text-muted" />
        </button>
      </li>
    </ul>
  </div>
</template>
