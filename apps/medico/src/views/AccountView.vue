<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import { changePassword } from '@/services/account'
import { useAuthStore } from '@/stores/auth'
import type { ApiError } from '@/types/api'
import { KeyRound, ShieldCheck, UserRound } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()

const currentPassword = ref('')
const newPassword = ref('')
const confirm = ref('')
const saving = ref(false)
const saved = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (newPassword.value !== confirm.value) {
    error.value = 'As senhas não coincidem.'
    return
  }
  saving.value = true
  try {
    await changePassword(currentPassword.value, newPassword.value)
    saved.value = true
    currentPassword.value = ''
    newPassword.value = ''
    confirm.value = ''
  } catch (e) {
    const err = e as AxiosError<ApiError>
    error.value = err.response?.data?.message ?? 'Não foi possível alterar a senha.'
  } finally {
    saving.value = false
  }
}

// A troca revoga os refresh tokens: esta sessão também expira em minutos. Oferecemos a saída
// imediata para a pessoa já entrar com a senha nova, em vez de ser desconectada no meio do uso.
async function reLogin() {
  await auth.logout()
  router.replace('/login')
}
</script>

<template>
  <section class="mx-auto max-w-2xl px-6 py-8 lg:px-8">
    <header
      class="relative mb-6 overflow-hidden rounded-xl border border-white/60 dark:border-white/10 gradient-hero p-6 shadow-card animate-slide-up"
    >
      <div class="relative flex items-center gap-4">
        <div
          class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/70 dark:bg-white/10 text-primary-strong shadow-soft backdrop-blur"
        >
          <UserRound :size="26" />
        </div>
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Minha conta</h1>
          <p v-if="auth.user" class="mt-1 text-sm text-ink-soft">{{ auth.user.email }}</p>
        </div>
      </div>
    </header>

    <!-- Confirmação da troca -->
    <div v-if="saved" class="surface-card ring-pastel p-6 animate-fade-in">
      <div class="flex items-start gap-3">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-mint-soft">
          <ShieldCheck :size="20" class="text-primary-strong" />
        </div>
        <div>
          <h2 class="text-sm font-semibold text-ink">Senha alterada</h2>
          <p class="mt-1 text-sm leading-relaxed text-muted">
            Todas as outras sessões foram desconectadas. Esta sessão também expira em alguns minutos
            — entre de novo com a nova senha para continuar sem interrupção.
          </p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button class="btn-primary" @click="reLogin">Entrar novamente agora</button>
            <button class="btn-ghost" @click="saved = false">Continuar por aqui</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Formulário de troca -->
    <form v-else class="surface-card ring-pastel p-6" @submit.prevent="submit">
      <h2 class="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
        <span class="section-icon tint-lavender text-primary-strong"><KeyRound :size="16" /></span>
        Alterar senha
      </h2>
      <div class="space-y-4">
        <div>
          <label class="field-label" for="current">Senha atual</label>
          <input
            id="current"
            v-model="currentPassword"
            type="password"
            required
            autocomplete="current-password"
            class="field"
          />
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="field-label" for="new">Nova senha</label>
            <input
              id="new"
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
            <label class="field-label" for="confirm">Repita a nova senha</label>
            <input
              id="confirm"
              v-model="confirm"
              type="password"
              required
              minlength="8"
              maxlength="72"
              autocomplete="new-password"
              class="field"
            />
          </div>
        </div>
      </div>
      <p class="mt-4 text-xs leading-relaxed text-muted">
        Por segurança, trocar a senha desconecta todas as sessões abertas — inclusive esta, em
        alguns minutos.
      </p>
      <div class="mt-5">
        <button type="submit" :disabled="saving" class="btn-primary">
          {{ saving ? 'Salvando…' : 'Salvar nova senha' }}
        </button>
      </div>
      <p
        v-if="error"
        class="mt-4 flex items-start gap-2 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink animate-slide-down"
        role="alert"
      >
        {{ error }}
      </p>
    </form>
  </section>
</template>
