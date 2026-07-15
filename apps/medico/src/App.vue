<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/composables/theme'
import NotificationDock from '@/components/NotificationDock.vue'
import { Users, Calendar, Receipt, ShieldCheck, LogOut, Menu, Moon, X } from 'lucide-vue-next'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const { dark, toggle } = useTheme()

// A teleconsulta abre em aba própria e o recibo em página de impressão limpa: ambos sem a sidebar.
const PRINT_ROUTES = ['recibo-print', 'prescricao-print', 'resumo-print']
const showChrome = computed(
  () =>
    route.name !== 'login' &&
    route.name !== 'teleconsulta' &&
    !PRINT_ROUTES.includes(String(route.name)),
)
const mobileSidebarOpen = ref(false)

// Cada seção tem uma identidade de cor pastel — dá riqueza sem comprometer a leitura.
const careItems = [
  {
    to: '/patients',
    label: 'Pacientes',
    icon: Users,
    tint: 'tint-blue',
    accent: 'text-primary-strong',
    chip: 'bg-sky-soft',
  },
  {
    to: '/agenda',
    label: 'Agenda',
    icon: Calendar,
    tint: 'tint-peach',
    accent: 'text-primary-strong',
    chip: 'bg-peach-soft',
  },
  {
    to: '/financeiro',
    label: 'Financeiro',
    icon: Receipt,
    tint: 'tint-butter',
    accent: 'text-primary-strong',
    chip: 'bg-butter-soft',
  },
]

// Seções da navegação. "Gestão" (administração) só aparece para o ADMIN — espelha o gate do
// backend (RN-18): quem não administra a clínica não vê a área.
const navSections = computed(() => {
  const sections = [{ title: 'Atendimento', items: careItems }]
  if (auth.isAdmin) {
    sections.push({
      title: 'Gestão',
      items: [
        {
          to: '/admin',
          label: 'Administração',
          icon: ShieldCheck,
          tint: 'tint-lavender',
          accent: 'text-primary-strong',
          chip: 'bg-lavender-soft',
        },
      ],
    })
  }
  return sections
})

const userInitials = computed(() => {
  const name = auth.user?.name ?? ''
  return (
    name
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase() || 'CR'
  )
})

async function logout() {
  await auth.logout()
  router.replace('/login')
}

function closeMobileSidebar() {
  mobileSidebarOpen.value = false
}
</script>

<template>
  <div class="min-h-svh">
    <!-- Layout com sidebar para telas autenticadas -->
    <template v-if="showChrome">
      <!-- Overlay mobile -->
      <div
        v-if="mobileSidebarOpen"
        class="fixed inset-0 z-40 bg-shade/40 backdrop-blur-sm lg:hidden"
        @click="closeMobileSidebar"
      />

      <!-- Sidebar -->
      <aside
        :class="[
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-sidebar/95 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0',
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full',
        ]"
      >
        <!-- Logo e marca -->
        <div class="flex h-16 items-center gap-3 px-5">
          <div class="flex items-center gap-2.5">
            <div
              class="flex h-9 w-9 items-center justify-center rounded-control bg-gradient-to-br from-sky to-highlight/70 shadow-soft"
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
                  class="animate-draw"
                />
                <circle cx="26" cy="9" r="3.5" fill="currentColor" />
              </svg>
            </div>
            <span class="font-display text-xl font-semibold text-primary-strong">Crescer</span>
          </div>
          <button class="ml-auto text-muted hover:text-ink lg:hidden" @click="closeMobileSidebar">
            <X :size="20" />
          </button>
        </div>

        <!-- Navegação -->
        <nav class="flex-1 space-y-4 px-3 py-4">
          <div v-for="section in navSections" :key="section.title" class="space-y-1.5">
            <p class="px-3 pb-1 text-[0.7rem] font-semibold uppercase tracking-wider text-muted/70">
              {{ section.title }}
            </p>
            <router-link
              v-for="item in section.items"
              :key="item.to"
              :to="item.to"
              class="group relative flex items-center gap-3 overflow-hidden rounded-control px-3 py-2.5 text-sm font-medium transition-smooth"
              :class="
                route.path.startsWith(item.to)
                  ? [item.tint, item.accent, 'shadow-soft']
                  : 'text-muted hover:bg-surface/70 hover:text-ink'
              "
              @click="closeMobileSidebar"
            >
              <!-- Barra ativa à esquerda -->
              <span
                v-if="route.path.startsWith(item.to)"
                class="absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-primary-strong"
              />
              <span
                class="flex h-7 w-7 items-center justify-center rounded-lg transition-smooth"
                :class="
                  route.path.startsWith(item.to)
                    ? 'bg-white/70 dark:bg-white/10'
                    : 'group-hover:bg-line/60'
                "
              >
                <component
                  :is="item.icon"
                  :size="17"
                  :stroke-width="route.path.startsWith(item.to) ? 2.2 : 1.8"
                />
              </span>
              {{ item.label }}
            </router-link>
          </div>
        </nav>

        <!-- Decoração "linha do crescimento" -->
        <div class="px-5 py-2 opacity-40">
          <svg viewBox="0 0 200 40" fill="none" class="w-full text-primary" aria-hidden="true">
            <path
              d="M0 35C30 30 50 10 100 12c40 2 60 18 100 8"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              opacity="0.6"
            />
            <circle cx="100" cy="12" r="2.5" fill="currentColor" opacity="0.7" />
          </svg>
        </div>

        <!-- Rodapé da sidebar: usuário + logout -->
        <div class="border-t border-line p-3">
          <router-link
            v-if="auth.user"
            to="/conta"
            class="mb-2 flex items-center gap-3 rounded-control bg-surface/70 px-3 py-2.5 transition-smooth hover:bg-surface"
            title="Minha conta — alterar senha"
            @click="closeMobileSidebar"
          >
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky to-secondary text-xs font-semibold text-primary-strong"
            >
              {{ userInitials }}
            </div>
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-ink">{{ auth.user.name }}</p>
              <p class="truncate text-xs text-muted">{{ auth.user.email }}</p>
            </div>
          </router-link>
          <button
            class="mb-1 flex w-full items-center justify-between gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted transition-smooth hover:bg-surface/70 hover:text-ink"
            type="button"
            role="switch"
            :aria-checked="dark"
            @click="toggle"
          >
            <span class="flex items-center gap-3">
              <Moon :size="18" :stroke-width="1.8" />
              Modo escuro
            </span>
            <span
              class="relative h-5 w-9 shrink-0 rounded-pill transition-smooth"
              :class="dark ? 'bg-primary' : 'bg-line-strong'"
              aria-hidden="true"
            >
              <span
                class="absolute left-0.5 top-0.5 h-4 w-4 rounded-pill bg-white shadow-soft transition-transform duration-200"
                :class="dark ? 'translate-x-4' : ''"
              />
            </span>
          </button>
          <button
            class="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-muted transition-smooth hover:bg-danger-soft hover:text-danger"
            @click="logout"
          >
            <LogOut :size="18" :stroke-width="1.8" />
            Sair
          </button>
        </div>
      </aside>

      <!-- Conteúdo principal -->
      <div class="min-h-svh app-canvas lg:pl-64">
        <!-- Header mobile -->
        <header
          class="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-surface/80 px-4 backdrop-blur-md lg:hidden"
        >
          <button
            class="flex h-9 w-9 items-center justify-center rounded-control text-muted hover:bg-line hover:text-ink"
            @click="mobileSidebarOpen = true"
          >
            <Menu :size="20" />
          </button>
          <div class="flex items-center gap-2">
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
            <span class="font-display text-lg font-semibold text-primary-strong">Crescer</span>
          </div>
        </header>

        <main class="min-h-[calc(100svh-3.5rem)] lg:min-h-svh">
          <router-view />
        </main>
      </div>

      <!-- Avisos de mensagem e teleconsulta, sobrepostos no canto inferior direito. -->
      <NotificationDock />
    </template>

    <!-- Tela de login: sem sidebar, full-screen -->
    <template v-else>
      <main>
        <router-view />
      </main>
    </template>
  </div>
</template>
