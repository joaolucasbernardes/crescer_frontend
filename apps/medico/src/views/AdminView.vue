<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AxiosError } from 'axios'
import {
  createUser,
  listArchivedPatients,
  listAudit,
  listUsers,
  requestUserPasswordReset,
  resetUserMfa,
  setUserActive,
  setUserRoles,
} from '@/services/admin'
import { restorePatient } from '@/services/patients'
import type { AdminUser, ApiError, AuditEntry, Patient, Role } from '@/types/api'
import { formatDate, formatDateTime } from '@/utils/format'
import {
  Users,
  Archive,
  ScrollText,
  UserPlus,
  KeyRound,
  MailCheck,
  Power,
  PowerOff,
  RotateCcw,
  Send,
  SlidersHorizontal,
  ShieldCheck,
  Check,
} from 'lucide-vue-next'

type TabKey = 'users' | 'archived' | 'audit'
const tabs: { key: TabKey; label: string; icon: typeof Users; tint: string }[] = [
  { key: 'users', label: 'Usuários', icon: Users, tint: 'tint-blue' },
  { key: 'archived', label: 'Pacientes arquivados', icon: Archive, tint: 'tint-rose' },
  { key: 'audit', label: 'Auditoria', icon: ScrollText, tint: 'tint-lavender' },
]
const active = ref<TabKey>('users')

const ALL_ROLES: Role[] = ['ADMIN', 'MEDICO', 'SECRETARIA']
const roleLabel: Record<Role, string> = {
  ADMIN: 'Administrador',
  MEDICO: 'Médico',
  SECRETARIA: 'Secretária',
}
const roleTint: Record<Role, string> = {
  ADMIN: 'bg-lavender-soft text-primary-strong',
  MEDICO: 'bg-sky-soft text-primary-strong',
  SECRETARIA: 'bg-mint-soft text-primary-strong',
}

const actionError = ref('')

function messageFrom(e: unknown, fallback: string): string {
  const err = e as AxiosError<ApiError>
  return err.response?.data?.message ?? fallback
}

function initials(name: string): string {
  return (
    name
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase() || '?'
  )
}

// --- Usuários ---
const users = ref<AdminUser[]>([])
const loadingUsers = ref(false)
const usersError = ref('')
const showUserForm = ref(false)
const savingUser = ref(false)
const userForm = ref<{ name: string; email: string; password: string; roles: Role[] }>({
  name: '',
  email: '',
  password: '',
  roles: ['SECRETARIA'],
})
const editingRolesFor = ref<string | null>(null)
const editRoles = ref<Role[]>([])

async function loadUsers() {
  loadingUsers.value = true
  usersError.value = ''
  try {
    users.value = await listUsers()
  } catch {
    usersError.value = 'Não foi possível carregar os usuários.'
  } finally {
    loadingUsers.value = false
  }
}

function toggleFormRole(role: Role) {
  const list = userForm.value.roles
  const i = list.indexOf(role)
  if (i >= 0) list.splice(i, 1)
  else list.push(role)
}

async function submitUser() {
  if (!userForm.value.roles.length) {
    actionError.value = 'Selecione ao menos um papel.'
    return
  }
  savingUser.value = true
  actionError.value = ''
  try {
    await createUser({ ...userForm.value })
    showUserForm.value = false
    userForm.value = { name: '', email: '', password: '', roles: ['SECRETARIA'] }
    await loadUsers()
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível criar o usuário.')
  } finally {
    savingUser.value = false
  }
}

async function toggleActive(user: AdminUser) {
  actionError.value = ''
  try {
    const updated = await setUserActive(user.id, !user.active)
    replaceUser(updated)
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível alterar o status.')
  }
}

async function doResetMfa(user: AdminUser) {
  actionError.value = ''
  try {
    const updated = await resetUserMfa(user.id)
    replaceUser(updated)
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível reiniciar o 2FA.')
  }
}

// Reset de senha pelo admin: o backend envia o link ao e-mail do usuário (o admin nunca vê nem
// define a senha). O aviso "link enviado" fica visível por alguns segundos no cartão.
const resetSentFor = ref<string | null>(null)

async function doSendPasswordReset(user: AdminUser) {
  actionError.value = ''
  try {
    await requestUserPasswordReset(user.id)
    resetSentFor.value = user.id
    setTimeout(() => {
      if (resetSentFor.value === user.id) resetSentFor.value = null
    }, 6000)
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível enviar o link de redefinição.')
  }
}

function startEditRoles(user: AdminUser) {
  editingRolesFor.value = editingRolesFor.value === user.id ? null : user.id
  editRoles.value = [...user.roles]
}

function toggleEditRole(role: Role) {
  const i = editRoles.value.indexOf(role)
  if (i >= 0) editRoles.value.splice(i, 1)
  else editRoles.value.push(role)
}

async function saveRoles(user: AdminUser) {
  if (!editRoles.value.length) {
    actionError.value = 'Selecione ao menos um papel.'
    return
  }
  actionError.value = ''
  try {
    const updated = await setUserRoles(user.id, editRoles.value)
    replaceUser(updated)
    editingRolesFor.value = null
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível atualizar os papéis.')
  }
}

function replaceUser(updated: AdminUser) {
  const i = users.value.findIndex((u) => u.id === updated.id)
  if (i >= 0) users.value[i] = updated
}

// --- Pacientes arquivados ---
const archived = ref<Patient[]>([])
const loadingArchived = ref(false)
const archivedError = ref('')

async function loadArchived() {
  loadingArchived.value = true
  archivedError.value = ''
  try {
    const page = await listArchivedPatients()
    archived.value = page.content
  } catch {
    archivedError.value = 'Não foi possível carregar os pacientes arquivados.'
  } finally {
    loadingArchived.value = false
  }
}

async function doRestore(patient: Patient) {
  actionError.value = ''
  try {
    await restorePatient(patient.id)
    archived.value = archived.value.filter((p) => p.id !== patient.id)
  } catch (e) {
    actionError.value = messageFrom(e, 'Não foi possível restaurar o paciente.')
  }
}

// --- Auditoria ---
const audit = ref<AuditEntry[]>([])
const loadingAudit = ref(false)
const auditError = ref('')
const auditPage = ref(0)
const auditTotalPages = ref(1)

async function loadAudit(reset = true) {
  loadingAudit.value = true
  auditError.value = ''
  try {
    const next = reset ? 0 : auditPage.value + 1
    const page = await listAudit(next)
    audit.value = reset ? page.content : [...audit.value, ...page.content]
    auditPage.value = page.page
    auditTotalPages.value = page.totalPages
  } catch {
    auditError.value = 'Não foi possível carregar a auditoria.'
  } finally {
    loadingAudit.value = false
  }
}

const auditHasMore = computed(() => auditPage.value + 1 < auditTotalPages.value)

function statusTint(status: number | null): string {
  if (status === null) return 'bg-surface-muted text-muted'
  if (status >= 500) return 'bg-danger-soft text-ink'
  if (status >= 400) return 'bg-warning-soft text-ink'
  return 'bg-success-soft text-ink'
}

function selectTab(key: TabKey) {
  active.value = key
  if (key === 'users' && !users.value.length) loadUsers()
  if (key === 'archived' && !archived.value.length) loadArchived()
  if (key === 'audit' && !audit.value.length) loadAudit()
}

onMounted(loadUsers)
</script>

<template>
  <section class="mx-auto max-w-5xl px-6 py-8 lg:px-8">
    <!-- Header-hero -->
    <header
      class="relative mb-6 overflow-hidden rounded-xl border border-white/60 dark:border-white/10 gradient-hero p-6 shadow-card animate-slide-up"
    >
      <svg
        class="pointer-events-none absolute -right-4 -top-6 h-40 w-72 text-primary opacity-30"
        viewBox="0 0 280 160"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 130C50 120 80 50 150 45c60-4 90 40 130 20"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          class="animate-draw"
        />
        <circle cx="150" cy="45" r="4" fill="currentColor" />
      </svg>
      <div class="relative flex items-center gap-4">
        <div
          class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/70 dark:bg-white/10 text-primary-strong shadow-soft backdrop-blur"
        >
          <ShieldCheck :size="26" />
        </div>
        <div>
          <h1 class="font-display text-2xl font-semibold text-ink">Administração</h1>
          <p class="mt-1 text-sm text-ink-soft">
            Gestão da clínica: usuários, pacientes arquivados e trilha de auditoria.
          </p>
        </div>
      </div>
    </header>

    <!-- Erro de ação (global) -->
    <p
      v-if="actionError"
      class="mb-4 flex items-start gap-2 rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-ink animate-slide-down"
      role="alert"
    >
      {{ actionError }}
    </p>

    <!-- Abas -->
    <nav class="mb-6 overflow-x-auto pb-1">
      <div class="flex gap-1.5">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="flex shrink-0 items-center gap-1.5 rounded-pill border px-3.5 py-2 text-sm font-medium transition-smooth whitespace-nowrap"
          :class="
            active === t.key
              ? [t.tint, 'border-white/70 dark:border-white/15 text-primary-strong shadow-soft']
              : 'border-line bg-surface/60 text-muted hover:bg-surface hover:text-ink'
          "
          @click="selectTab(t.key)"
        >
          <component :is="t.icon" :size="14" />
          {{ t.label }}
        </button>
      </div>
    </nav>

    <!-- ===================== USUÁRIOS ===================== -->
    <div v-if="active === 'users'" class="animate-fade-in">
      <div class="mb-5 flex items-center justify-between gap-4">
        <p class="text-sm text-muted">Quem acessa o sistema e com quais papéis.</p>
        <button class="btn-primary" @click="showUserForm = !showUserForm">
          <UserPlus v-if="!showUserForm" :size="16" />
          {{ showUserForm ? 'Cancelar' : 'Novo usuário' }}
        </button>
      </div>

      <!-- Formulário de novo usuário -->
      <form
        v-if="showUserForm"
        class="surface-card ring-pastel mb-6 p-6 animate-slide-down"
        @submit.prevent="submitUser"
      >
        <h3 class="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
          <span class="section-icon tint-blue text-primary-strong"><UserPlus :size="16" /></span>
          Cadastrar usuário
        </h3>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="field-label" for="u-name">Nome</label>
            <input id="u-name" v-model="userForm.name" required class="field" />
          </div>
          <div>
            <label class="field-label" for="u-email">E-mail</label>
            <input id="u-email" v-model="userForm.email" type="email" required class="field" />
          </div>
          <div>
            <label class="field-label" for="u-pass">Senha provisória</label>
            <input
              id="u-pass"
              v-model="userForm.password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="mínimo 8 caracteres"
              class="field"
            />
          </div>
          <div>
            <span class="field-label">Papéis</span>
            <div class="mt-1 flex flex-wrap gap-2">
              <button
                v-for="r in ALL_ROLES"
                :key="r"
                type="button"
                class="badge border transition-smooth"
                :class="
                  userForm.roles.includes(r)
                    ? [roleTint[r], 'border-white/70 dark:border-white/15 shadow-soft']
                    : 'border-line bg-surface text-muted hover:text-ink'
                "
                @click="toggleFormRole(r)"
              >
                <Check v-if="userForm.roles.includes(r)" :size="12" />
                {{ roleLabel[r] }}
              </button>
            </div>
          </div>
        </div>
        <div class="mt-5 flex items-center gap-3">
          <button type="submit" :disabled="savingUser" class="btn-primary">
            {{ savingUser ? 'Salvando…' : 'Criar usuário' }}
          </button>
          <p class="text-xs text-muted">
            Perfis clínicos (médico/admin) configuram o 2FA no primeiro acesso.
          </p>
        </div>
      </form>

      <!-- Estados -->
      <div v-if="loadingUsers" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando usuários…</p>
      </div>
      <div
        v-else-if="usersError"
        class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
      >
        {{ usersError }}
      </div>

      <!-- Lista de usuários -->
      <ul v-else class="space-y-3">
        <li
          v-for="u in users"
          :key="u.id"
          class="surface-card p-4 transition-smooth hover-lift"
          :class="{ 'opacity-70': !u.active }"
        >
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="flex items-center gap-3">
              <div
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-soft text-sm font-semibold text-primary-strong"
              >
                {{ initials(u.name) }}
              </div>
              <div class="min-w-0">
                <p class="font-medium text-ink">{{ u.name }}</p>
                <p class="truncate text-sm text-muted">{{ u.email }}</p>
                <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span v-for="r in u.roles" :key="r" class="badge" :class="roleTint[r]">
                    {{ roleLabel[r] }}
                  </span>
                  <span
                    class="badge"
                    :class="u.active ? 'bg-success-soft text-ink' : 'bg-surface-muted text-muted'"
                  >
                    {{ u.active ? 'Ativo' : 'Inativo' }}
                  </span>
                  <span
                    class="badge"
                    :class="
                      u.mfaEnabled ? 'bg-mint-soft text-primary-strong' : 'bg-butter-soft text-ink'
                    "
                  >
                    2FA {{ u.mfaEnabled ? 'ativo' : 'pendente' }}
                  </span>
                </div>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="btn-ghost" @click="startEditRoles(u)">
                <SlidersHorizontal :size="14" />
                Papéis
              </button>
              <button class="btn-ghost" @click="doResetMfa(u)">
                <KeyRound :size="14" />
                Reiniciar 2FA
              </button>
              <span
                v-if="resetSentFor === u.id"
                class="badge bg-mint-soft text-primary-strong animate-fade-in"
              >
                <MailCheck :size="12" />
                Link enviado por e-mail
              </span>
              <button v-else class="btn-ghost" @click="doSendPasswordReset(u)">
                <Send :size="14" />
                Redefinir senha
              </button>
              <button
                class="btn-ghost"
                :class="u.active ? 'text-danger hover:bg-danger-soft' : 'text-primary-strong'"
                @click="toggleActive(u)"
              >
                <component :is="u.active ? PowerOff : Power" :size="14" />
                {{ u.active ? 'Desativar' : 'Ativar' }}
              </button>
            </div>
          </div>

          <!-- Editor de papéis inline -->
          <div
            v-if="editingRolesFor === u.id"
            class="mt-4 rounded-card border border-line bg-surface-muted p-4 animate-slide-down"
          >
            <span class="field-label">Editar papéis</span>
            <div class="mt-1 flex flex-wrap items-center gap-2">
              <button
                v-for="r in ALL_ROLES"
                :key="r"
                type="button"
                class="badge border transition-smooth"
                :class="
                  editRoles.includes(r)
                    ? [roleTint[r], 'border-white/70 dark:border-white/15 shadow-soft']
                    : 'border-line bg-surface text-muted hover:text-ink'
                "
                @click="toggleEditRole(r)"
              >
                <Check v-if="editRoles.includes(r)" :size="12" />
                {{ roleLabel[r] }}
              </button>
              <button class="btn-primary ml-auto" @click="saveRoles(u)">Salvar papéis</button>
            </div>
          </div>
        </li>
      </ul>
    </div>

    <!-- ===================== ARQUIVADOS ===================== -->
    <div v-else-if="active === 'archived'" class="animate-fade-in">
      <p class="mb-5 text-sm text-muted">
        Pacientes inativados. O prontuário é preservado por guarda legal — restaure para voltar à
        operação.
      </p>

      <div v-if="loadingArchived" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando arquivados…</p>
      </div>
      <div
        v-else-if="archivedError"
        class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
      >
        {{ archivedError }}
      </div>
      <div v-else-if="!archived.length" class="flex flex-col items-center gap-4 py-16 text-center">
        <div class="flex h-16 w-16 items-center justify-center rounded-2xl tint-rose">
          <Archive :size="28" class="text-primary-strong" />
        </div>
        <div>
          <p class="font-medium text-ink">Nenhum paciente arquivado</p>
          <p class="mt-1 text-sm text-muted">Os pacientes que você arquivar aparecem aqui.</p>
        </div>
      </div>

      <ul v-else class="space-y-3">
        <li
          v-for="p in archived"
          :key="p.id"
          class="flex flex-wrap items-center justify-between gap-3 surface-card p-4 transition-smooth hover-lift"
        >
          <div class="flex items-center gap-4">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-soft text-sm font-semibold text-primary-strong"
            >
              {{ initials(p.fullName) }}
            </div>
            <div>
              <p class="font-medium text-ink">{{ p.fullName }}</p>
              <div class="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted">
                <span class="badge nums-tabular bg-surface-muted text-muted">
                  Arquivado em {{ formatDate(p.archivedAt) }}
                </span>
                <span v-if="p.archivedReason" class="text-xs">— {{ p.archivedReason }}</span>
              </div>
            </div>
          </div>
          <button class="btn-ghost text-primary-strong" @click="doRestore(p)">
            <RotateCcw :size="14" />
            Restaurar
          </button>
        </li>
      </ul>
    </div>

    <!-- ===================== AUDITORIA ===================== -->
    <div v-else class="animate-fade-in">
      <p class="mb-5 text-sm text-muted">
        Registro imutável de acessos e ações na clínica (quem, quando, o quê).
      </p>

      <div v-if="loadingAudit && !audit.length" class="flex flex-col items-center gap-3 py-14">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p class="text-sm text-muted">Carregando auditoria…</p>
      </div>
      <div
        v-else-if="auditError"
        class="rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-ink"
      >
        {{ auditError }}
      </div>

      <div v-else class="surface-card overflow-hidden p-0">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-line bg-surface-muted/60 text-xs text-muted">
              <tr>
                <th class="px-4 py-2.5 font-medium">Quando</th>
                <th class="px-4 py-2.5 font-medium">Ator</th>
                <th class="px-4 py-2.5 font-medium">Evento</th>
                <th class="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line/70">
              <tr
                v-for="e in audit"
                :key="e.id"
                class="transition-smooth hover:bg-surface-muted/40"
              >
                <td class="nums-tabular whitespace-nowrap px-4 py-2.5 text-muted">
                  {{ formatDateTime(e.occurredAt) }}
                </td>
                <td class="px-4 py-2.5 text-ink">{{ e.actorEmail ?? 'sistema' }}</td>
                <td class="px-4 py-2.5">
                  <span class="nums-tabular text-ink">
                    <span class="font-medium text-muted">{{ e.httpMethod }}</span>
                    {{ e.path }}
                  </span>
                </td>
                <td class="px-4 py-2.5">
                  <span class="badge nums-tabular" :class="statusTint(e.statusCode)">
                    {{ e.statusCode ?? '—' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="auditHasMore" class="border-t border-line p-3 text-center">
          <button class="btn-ghost" :disabled="loadingAudit" @click="loadAudit(false)">
            {{ loadingAudit ? 'Carregando…' : 'Carregar mais' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
