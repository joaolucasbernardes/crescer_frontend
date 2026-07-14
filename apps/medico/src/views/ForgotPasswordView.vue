<script setup lang="ts">
import { ref } from 'vue'
import { forgotPassword } from '@/services/account'
import { ArrowLeft, MailCheck } from 'lucide-vue-next'

const email = ref('')
const sent = ref(false)
const loading = ref(false)
const error = ref('')

// O backend responde igual exista ou não a conta (sem enumeração) — o "enviado" aqui é sempre
// a mesma mensagem, de propósito.
async function submit() {
  error.value = ''
  loading.value = true
  try {
    await forgotPassword(email.value)
    sent.value = true
  } catch {
    error.value = 'Não foi possível enviar agora. Aguarde um instante e tente de novo.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-svh items-center justify-center app-canvas px-6 py-12">
    <div class="w-full max-w-sm animate-scale-in">
      <!-- Marca -->
      <div class="mb-8 flex items-center gap-2.5">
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

      <!-- Confirmação -->
      <div v-if="sent" class="space-y-5">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-soft">
          <MailCheck :size="24" class="text-primary-strong" />
        </div>
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Verifique seu e-mail</h1>
          <p class="mt-2 text-sm leading-relaxed text-muted">
            Se existir uma conta para <strong class="text-ink">{{ email }}</strong
            >, enviamos um link para escolher uma nova senha. O link vale por 30 minutos e só pode
            ser usado uma vez.
          </p>
        </div>
        <router-link to="/login" class="btn-ghost">
          <ArrowLeft :size="14" />
          Voltar ao login
        </router-link>
      </div>

      <!-- Formulário -->
      <form v-else class="space-y-5" @submit.prevent="submit">
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Esqueceu a senha?</h1>
          <p class="mt-1 text-sm text-muted">
            Informe o e-mail da sua conta e enviaremos um link para redefinir.
          </p>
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
        <button type="submit" :disabled="loading" class="btn-primary w-full">
          {{ loading ? 'Enviando…' : 'Enviar link de redefinição' }}
        </button>
        <router-link
          to="/login"
          class="flex items-center gap-1.5 text-sm font-medium text-muted transition-smooth hover:text-ink"
        >
          <ArrowLeft :size="14" />
          Voltar ao login
        </router-link>
        <p
          v-if="error"
          class="flex items-start gap-2 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink animate-slide-down"
          role="alert"
        >
          {{ error }}
        </p>
      </form>
    </div>
  </div>
</template>
