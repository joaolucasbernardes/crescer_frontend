<script setup lang="ts">
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { AxiosError } from 'axios'
import { useAuthStore } from '@/stores/auth'
import type { ApiError } from '@/types/api'
import { ShieldCheck, TrendingUp, HeartPulse, Syringe } from 'lucide-vue-next'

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

const highlights = [
  {
    icon: TrendingUp,
    label: 'Curvas de crescimento',
    desc: 'Percentis da OMS plotados automaticamente',
  },
  {
    icon: Syringe,
    label: 'Calendário vacinal',
    desc: 'Próxima dose calculada, atrasos sinalizados',
  },
  { icon: HeartPulse, label: 'Prontuário vivo', desc: 'A linha do tempo completa da criança' },
]
</script>

<template>
  <div class="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
    <!-- Painel decorativo (esquerda) -->
    <div
      class="relative hidden overflow-hidden gradient-hero lg:flex lg:flex-col lg:justify-between lg:p-12"
    >
      <!-- Linhas do crescimento como atmosfera -->
      <svg
        class="pointer-events-none absolute inset-0 h-full w-full text-primary"
        viewBox="0 0 600 800"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle
          cx="180"
          cy="170"
          r="96"
          fill="var(--color-butter)"
          opacity="0.16"
          class="animate-float"
        />
        <circle cx="470" cy="250" r="64" fill="var(--color-secondary)" opacity="0.18" />
        <path
          d="M-20 620C120 600 180 380 320 360c130-18 200 80 320 30"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          opacity="0.35"
          class="animate-draw"
        />
        <path
          d="M-20 700C140 690 200 520 340 510c140-10 210 60 320 40"
          stroke="var(--color-highlight)"
          stroke-width="2"
          stroke-linecap="round"
          opacity="0.4"
        />
        <circle cx="320" cy="360" r="6" fill="currentColor" opacity="0.5" />
      </svg>

      <!-- Marca -->
      <div class="relative flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-control bg-white/70 dark:bg-white/10 shadow-soft backdrop-blur"
        >
          <svg
            class="h-6 w-9 text-primary-strong"
            viewBox="0 0 48 36"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 32C12 30 16 10 26 9c8-1 12 9 20 6"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              class="animate-draw"
            />
            <circle cx="26" cy="9" r="3.5" fill="currentColor" />
          </svg>
        </div>
        <span class="font-display text-2xl font-semibold text-primary-strong">Crescer</span>
      </div>

      <!-- Mensagem central -->
      <div class="relative max-w-md">
        <h2 class="font-display text-3xl font-semibold leading-tight text-ink">
          O cuidado contínuo da infância, em um só lugar.
        </h2>
        <p class="mt-4 text-base text-ink-soft">
          Gestão clínica pensada para pediatras — registro rápido, cálculos automáticos e um canal
          vivo com a família.
        </p>

        <ul class="mt-8 space-y-3">
          <li
            v-for="(h, i) in highlights"
            :key="h.label"
            class="flex items-start gap-3 rounded-card border border-white/60 dark:border-white/10 bg-white/55 dark:bg-white/10 p-3.5 shadow-soft backdrop-blur-sm animate-slide-up"
            :class="`stagger-${i + 1}`"
          >
            <div class="section-icon bg-white/70 dark:bg-white/10 text-primary-strong">
              <component :is="h.icon" :size="18" :stroke-width="1.9" />
            </div>
            <div>
              <p class="text-sm font-semibold text-ink">{{ h.label }}</p>
              <p class="text-xs text-muted">{{ h.desc }}</p>
            </div>
          </li>
        </ul>
      </div>

      <!-- Rodapé do painel -->
      <p class="relative flex items-center gap-2 text-xs text-muted">
        <ShieldCheck :size="14" />
        Dados protegidos e auditados conforme a LGPD
      </p>
    </div>

    <!-- Formulário (direita) -->
    <div class="flex items-center justify-center px-6 py-12 app-canvas lg:bg-surface lg:bg-none">
      <div class="w-full max-w-sm animate-scale-in">
        <!-- Marca no mobile -->
        <div class="mb-8 flex items-center gap-2.5 lg:hidden">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-control bg-primary-strong/10"
          >
            <svg
              class="h-5 w-8 text-primary-strong"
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
          </div>
          <span class="font-display text-xl font-semibold text-primary-strong">Crescer</span>
        </div>

        <!-- Passo 1: credenciais -->
        <form
          v-if="!auth.mfaRequired && !auth.mfaSetup"
          class="space-y-5"
          @submit.prevent="submitCredentials"
        >
          <div>
            <h1 class="font-display text-2xl font-semibold text-ink">Bem-vindo de volta</h1>
            <p class="mt-1 text-sm text-muted">Entre para acessar os prontuários.</p>
          </div>
          <div>
            <label class="field-label" for="email">E-mail</label>
            <input
              id="email"
              v-model="email"
              type="email"
              required
              autocomplete="username"
              placeholder="voce@clinica.com"
              class="field"
            />
          </div>
          <div>
            <div class="flex items-baseline justify-between">
              <label class="field-label" for="password">Senha</label>
              <router-link
                to="/esqueci-senha"
                class="text-xs font-medium text-primary-strong transition-smooth hover:underline"
              >
                Esqueci minha senha
              </router-link>
            </div>
            <input
              id="password"
              v-model="password"
              type="password"
              required
              autocomplete="current-password"
              placeholder="••••••••"
              class="field"
            />
          </div>
          <button type="submit" :disabled="loading" class="btn-primary w-full">
            {{ loading ? 'Entrando…' : 'Entrar' }}
          </button>
        </form>

        <!-- Passo 2a: primeira configuração de MFA -->
        <form v-else-if="auth.mfaSetup" class="space-y-5" @submit.prevent="submitCode">
          <div>
            <h1 class="font-display text-2xl font-semibold text-ink">Verificação em duas etapas</h1>
            <p class="mt-1 text-sm text-muted">
              Escaneie a chave no seu app autenticador e informe o código gerado.
            </p>
          </div>
          <div class="rounded-card border border-line bg-surface-muted p-4">
            <p class="mb-1.5 text-xs font-medium text-muted">Chave manual</p>
            <code class="block break-all font-mono text-sm font-semibold text-primary-strong">
              {{ auth.mfaSetup.secret }}
            </code>
          </div>
          <div>
            <label class="field-label" for="code">Código de 6 dígitos</label>
            <input
              id="code"
              v-model="code"
              inputmode="numeric"
              pattern="\d{6}"
              maxlength="6"
              required
              placeholder="000000"
              class="field nums-tabular text-center text-lg tracking-[0.4em]"
            />
          </div>
          <button type="submit" :disabled="loading" class="btn-primary w-full">
            {{ loading ? 'Verificando…' : 'Ativar e entrar' }}
          </button>
        </form>

        <!-- Passo 2b: desafio de MFA -->
        <form v-else class="space-y-5" @submit.prevent="submitCode">
          <div>
            <h1 class="font-display text-2xl font-semibold text-ink">Verificação em duas etapas</h1>
            <p class="mt-1 text-sm text-muted">Informe o código do seu app autenticador.</p>
          </div>
          <div>
            <label class="field-label" for="mfacode">Código de 6 dígitos</label>
            <input
              id="mfacode"
              v-model="code"
              inputmode="numeric"
              pattern="\d{6}"
              maxlength="6"
              required
              placeholder="000000"
              class="field nums-tabular text-center text-lg tracking-[0.4em]"
            />
          </div>
          <button type="submit" :disabled="loading" class="btn-primary w-full">
            {{ loading ? 'Verificando…' : 'Entrar' }}
          </button>
        </form>

        <p
          v-if="error"
          class="mt-5 flex items-start gap-2 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink animate-slide-down"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
    </div>
  </div>
</template>
