<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import type { ApiError } from '@crescer/api'
import { useAuthStore } from '@/stores/auth'
import { Mail, Lock, LoaderCircle } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value.trim(), password.value)
    const redirect = (route.query.redirect as string) || '/filhos'
    router.replace(redirect)
  } catch (e) {
    const err = e as AxiosError<ApiError>
    error.value = err.response?.data?.message ?? 'Não foi possível entrar. Tente novamente.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="flex min-h-svh flex-col items-center justify-center px-6 py-10">
    <!-- Marca: a linha do crescimento -->
    <div class="mb-8 flex flex-col items-center text-center animate-slide-up">
      <div
        class="flex h-16 w-16 items-center justify-center rounded-card shadow-glow-primary"
        style="background: linear-gradient(135deg, var(--color-primary-strong), #4d80b7)"
      >
        <svg viewBox="0 0 48 48" class="h-9 w-9" fill="none" aria-hidden="true">
          <path
            d="M8 36C16 34 20 18 28 17c7-1 9 5 12 3"
            stroke="white"
            stroke-width="3.2"
            stroke-linecap="round"
          />
          <circle cx="40" cy="20" r="4.5" fill="white" />
          <circle cx="40" cy="20" r="2" fill="#34618e" />
        </svg>
      </div>
      <h1 class="mt-5 font-display text-2xl font-semibold text-primary-strong">Crescer</h1>
      <p class="mt-1 max-w-xs text-sm text-muted">
        A caderneta viva do seu filho — vacinas, crescimento e desenvolvimento, sempre no bolso.
      </p>
    </div>

    <!-- Cartão de login -->
    <form
      class="surface-card w-full max-w-sm p-6 animate-slide-up stagger-1"
      novalidate
      @submit.prevent="submit"
    >
      <h2 class="text-lg font-semibold text-ink">Entrar</h2>
      <p class="mt-1 text-sm text-muted">Use o acesso que o consultório criou para você.</p>

      <div class="mt-5 space-y-4">
        <div>
          <label for="email" class="field-label">E-mail</label>
          <div class="relative">
            <Mail class="pointer-events-none absolute left-3 top-3 h-5 w-5 text-muted" />
            <input
              id="email"
              v-model="email"
              type="email"
              autocomplete="username"
              inputmode="email"
              required
              class="field pl-10"
              placeholder="voce@exemplo.com"
            />
          </div>
        </div>

        <div>
          <label for="password" class="field-label">Senha</label>
          <div class="relative">
            <Lock class="pointer-events-none absolute left-3 top-3 h-5 w-5 text-muted" />
            <input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
              required
              class="field pl-10"
              placeholder="Sua senha"
            />
          </div>
        </div>
      </div>

      <p
        v-if="error"
        class="mt-4 rounded-control bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        role="alert"
      >
        {{ error }}
      </p>

      <button type="submit" class="btn-primary mt-6 w-full" :disabled="loading">
        <LoaderCircle v-if="loading" class="h-5 w-5 animate-spin" />
        <span>{{ loading ? 'Entrando…' : 'Entrar' }}</span>
      </button>
    </form>

    <p class="mt-6 max-w-xs text-center text-xs text-muted">
      Seus dados e os do seu filho são protegidos. Você só enxerga as crianças vinculadas a você.
    </p>
  </main>
</template>
