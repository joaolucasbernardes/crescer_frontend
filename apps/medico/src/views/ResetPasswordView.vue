<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { AxiosError } from 'axios'
import { resetPassword } from '@/services/account'
import type { ApiError } from '@/types/api'
import { ArrowLeft, CheckCircle2 } from 'lucide-vue-next'

const route = useRoute()
const token = computed(() => (route.query.token as string) ?? '')

const newPassword = ref('')
const confirm = ref('')
const done = ref(false)
const loading = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (newPassword.value !== confirm.value) {
    error.value = 'As senhas não coincidem.'
    return
  }
  loading.value = true
  try {
    await resetPassword(token.value, newPassword.value)
    done.value = true
  } catch (e) {
    const err = e as AxiosError<ApiError>
    error.value =
      err.response?.data?.message ??
      'Não foi possível redefinir a senha. Peça um novo link e tente de novo.'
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

      <!-- Link sem token: direciona para pedir de novo -->
      <div v-if="!token" class="space-y-5">
        <h1 class="font-display text-2xl font-semibold text-ink">Link incompleto</h1>
        <p class="text-sm leading-relaxed text-muted">
          Este endereço não contém um código de redefinição. Abra o link mais recente que você
          recebeu por e-mail ou peça um novo.
        </p>
        <router-link to="/esqueci-senha" class="btn-primary">Pedir novo link</router-link>
      </div>

      <!-- Sucesso -->
      <div v-else-if="done" class="space-y-5">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-soft">
          <CheckCircle2 :size="24" class="text-primary-strong" />
        </div>
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Senha redefinida</h1>
          <p class="mt-2 text-sm leading-relaxed text-muted">
            Sua nova senha já vale e todas as sessões antigas foram desconectadas. Entre de novo
            para continuar.
          </p>
        </div>
        <router-link to="/login" class="btn-primary">Entrar</router-link>
      </div>

      <!-- Formulário -->
      <form v-else class="space-y-5" @submit.prevent="submit">
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Escolha a nova senha</h1>
          <p class="mt-1 text-sm text-muted">
            Ao salvar, todas as sessões abertas serão desconectadas.
          </p>
        </div>
        <div>
          <label class="field-label" for="new-password">Nova senha</label>
          <input
            id="new-password"
            v-model="newPassword"
            type="password"
            required
            minlength="8"
            maxlength="72"
            autocomplete="new-password"
            placeholder="mínimo 8 caracteres"
            class="field"
          />
        </div>
        <div>
          <label class="field-label" for="confirm-password">Repita a nova senha</label>
          <input
            id="confirm-password"
            v-model="confirm"
            type="password"
            required
            minlength="8"
            maxlength="72"
            autocomplete="new-password"
            placeholder="••••••••"
            class="field"
          />
        </div>
        <button type="submit" :disabled="loading" class="btn-primary w-full">
          {{ loading ? 'Salvando…' : 'Salvar nova senha' }}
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
