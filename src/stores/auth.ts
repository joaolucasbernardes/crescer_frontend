import { defineStore } from 'pinia'
import { api } from '@/services/api'
import { clearTokens, getAccessToken, getEmail, getRoles, setTokens } from '@/services/tokens'
import type { LoginResponse } from '@/types/api'

interface AuthState {
  authenticated: boolean
  // Estado do desafio de MFA durante o login (RN-19).
  mfaRequired: boolean
  mfaSetup: { secret: string; otpauthUri: string } | null
  pending: { email: string; password: string } | null
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    authenticated: !!getAccessToken(),
    mfaRequired: false,
    mfaSetup: null,
    pending: null,
  }),

  getters: {
    roles: (): string[] => getRoles(),
    // Só o médico escreve, assina e adiciona evoluções (RN-03).
    isDoctor: (): boolean => getRoles().includes('MEDICO'),
    // O admin administra a clínica: usuários, arquivamento de pacientes e auditoria (RN-18).
    isAdmin: (): boolean => getRoles().includes('ADMIN'),
    // Usuário logado para exibição (nome derivado do e-mail; o token não traz nome).
    user: (state): { email: string; name: string } | null => {
      if (!state.authenticated) return null
      const email = getEmail()
      if (!email) return null
      const name =
        email
          .split('@')[0]
          .split(/[._-]+/)
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(' ') || email
      return { email, name }
    },
  },

  actions: {
    /** Primeiro passo do login: e-mail + senha. Pode exigir MFA ou configuração de MFA. */
    async login(email: string, password: string): Promise<LoginResponse> {
      const { data } = await api.post<LoginResponse>('/auth/login', { email, password })
      return this.handleLogin(data, email, password)
    },

    /** Segundo passo: reenvia credenciais com o código TOTP. */
    async submitMfaCode(code: string): Promise<LoginResponse> {
      if (!this.pending) {
        throw new Error('Nenhum login pendente.')
      }
      const { email, password } = this.pending
      const { data } = await api.post<LoginResponse>('/auth/login', { email, password, code })
      return this.handleLogin(data, email, password)
    },

    handleLogin(data: LoginResponse, email: string, password: string): LoginResponse {
      if (data.status === 'AUTHENTICATED' && data.tokens) {
        setTokens(data.tokens)
        this.authenticated = true
        this.mfaRequired = false
        this.mfaSetup = null
        this.pending = null
      } else if (data.status === 'MFA_REQUIRED') {
        this.mfaRequired = true
        this.pending = { email, password }
      } else if (data.status === 'MFA_SETUP_REQUIRED') {
        this.mfaSetup = { secret: data.mfaSecret ?? '', otpauthUri: data.otpauthUri ?? '' }
        this.pending = { email, password }
      }
      return data
    },

    async logout(): Promise<void> {
      clearTokens()
      this.authenticated = false
      this.mfaRequired = false
      this.mfaSetup = null
      this.pending = null
    },
  },
})
