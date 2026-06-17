<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const showChrome = computed(() => route.name !== 'login')

async function logout() {
  await auth.logout()
  router.replace('/login')
}
</script>

<template>
  <div class="min-h-svh">
    <header v-if="showChrome" class="border-b border-line bg-surface">
      <div class="mx-auto flex max-w-4xl items-center justify-between px-6 py-3">
        <div class="flex items-center gap-6">
          <router-link to="/patients" class="flex items-center gap-2">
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
              />
              <circle cx="26" cy="9" r="3.5" fill="currentColor" />
            </svg>
            <span class="font-display text-lg font-semibold text-primary-strong">Crescer</span>
          </router-link>
          <nav class="flex items-center gap-4 text-sm">
            <router-link
              to="/patients"
              class="text-muted hover:text-ink"
              active-class="text-primary-strong"
            >
              Pacientes
            </router-link>
            <router-link
              to="/agenda"
              class="text-muted hover:text-ink"
              active-class="text-primary-strong"
            >
              Agenda
            </router-link>
            <router-link
              to="/guardians"
              class="text-muted hover:text-ink"
              active-class="text-primary-strong"
            >
              Responsáveis
            </router-link>
          </nav>
        </div>
        <button class="text-sm text-muted hover:text-ink" @click="logout">Sair</button>
      </div>
    </header>

    <main>
      <router-view />
    </main>
  </div>
</template>
