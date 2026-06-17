<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { AxiosError } from 'axios'
import { useAuthStore } from '@/stores/auth'
import type { ApiError } from '@/types/api'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const code = ref('')
const error = ref('')
const loading = ref(false)

function messageFrom(e: unknown): string {
  const err = e as AxiosError<ApiError>
  return err.response?.data?.message ?? 'Não foi possível entrar. Tente novamente.'
}

function goToApp() {
  const redirect = (route.query.redirect as string) || '/patients'
  router.replace(redirect)
}

async function submitCredentials() {
  error.value = ''
  loading.value = true
  try {
    const result = await auth.login(email.value, password.value)
    if (result.status === 'AUTHENTICATED') {
      goToApp()
    }
  } catch (e) {
    error.value = messageFrom(e)
  } finally {
    loading.value = false
  }
}

async function submitCode() {
  error.value = ''
  loading.value = true
  try {
    const result = await auth.submitMfaCode(code.value)
    if (result.status === 'AUTHENTICATED') {
      goToApp()
    } else {
      error.value = 'Código inválido. Tente novamente.'
    }
  } catch (e) {
    error.value = messageFrom(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-svh items-center justify-center px-6">
    <div class="w-full max-w-sm rounded-card border border-line bg-surface p-8 shadow-card">
      <div class="mb-6 flex items-center gap-2">
        <svg
          class="h-8 w-11 text-primary-strong"
          viewBox="0 0 48 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2 32C12 30 16 10 26 9c8-1 12 9 20 6"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
          />
          <circle cx="26" cy="9" r="3.5" fill="currentColor" />
        </svg>
        <h1 class="font-display text-2xl font-semibold text-primary-strong">Crescer</h1>
      </div>

      <!-- Passo 1: credenciais -->
      <form
        v-if="!auth.mfaRequired && !auth.mfaSetup"
        class="space-y-4"
        @submit.prevent="submitCredentials"
      >
        <h2 class="text-lg font-medium text-ink">Entrar</h2>
        <div>
          <label class="mb-1 block text-sm text-muted" for="email">E-mail</label>
          <input
            id="email"
            v-model="email"
            type="email"
            required
            autocomplete="username"
            class="w-full rounded-control border border-line px-3 py-2 text-ink focus:border-primary-strong focus:outline-none"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm text-muted" for="password">Senha</label>
          <input
            id="password"
            v-model="password"
            type="password"
            required
            autocomplete="current-password"
            class="w-full rounded-control border border-line px-3 py-2 text-ink focus:border-primary-strong focus:outline-none"
          />
        </div>
        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-control bg-primary-strong py-2 font-medium text-white disabled:opacity-60"
        >
          {{ loading ? 'Entrando…' : 'Entrar' }}
        </button>
      </form>

      <!-- Passo 2a: primeira configuração de MFA -->
      <form v-else-if="auth.mfaSetup" class="space-y-4" @submit.prevent="submitCode">
        <h2 class="text-lg font-medium text-ink">Configurar verificação em duas etapas</h2>
        <p class="text-sm text-muted">
          Escaneie o código no seu app autenticador e informe o código gerado. Chave manual:
        </p>
        <code class="block break-all rounded-control bg-app p-2 text-sm text-primary-strong">
          {{ auth.mfaSetup.secret }}
        </code>
        <div>
          <label class="mb-1 block text-sm text-muted" for="code">Código de 6 dígitos</label>
          <input
            id="code"
            v-model="code"
            inputmode="numeric"
            pattern="\d{6}"
            maxlength="6"
            required
            class="nums-tabular w-full rounded-control border border-line px-3 py-2 text-ink focus:border-primary-strong focus:outline-none"
          />
        </div>
        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-control bg-primary-strong py-2 font-medium text-white disabled:opacity-60"
        >
          {{ loading ? 'Verificando…' : 'Ativar e entrar' }}
        </button>
      </form>

      <!-- Passo 2b: desafio de MFA -->
      <form v-else class="space-y-4" @submit.prevent="submitCode">
        <h2 class="text-lg font-medium text-ink">Verificação em duas etapas</h2>
        <p class="text-sm text-muted">Informe o código do seu app autenticador.</p>
        <div>
          <label class="mb-1 block text-sm text-muted" for="mfacode">Código de 6 dígitos</label>
          <input
            id="mfacode"
            v-model="code"
            inputmode="numeric"
            pattern="\d{6}"
            maxlength="6"
            required
            class="nums-tabular w-full rounded-control border border-line px-3 py-2 text-ink focus:border-primary-strong focus:outline-none"
          />
        </div>
        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-control bg-primary-strong py-2 font-medium text-white disabled:opacity-60"
        >
          {{ loading ? 'Verificando…' : 'Entrar' }}
        </button>
      </form>

      <p v-if="error" class="mt-4 rounded-control bg-danger/15 px-3 py-2 text-sm text-ink">
        {{ error }}
      </p>
    </div>
  </div>
</template>
