import { defineStore } from 'pinia'
import * as caderneta from '@/services/caderneta'
import {
  clearTokens,
  getAccessToken,
  getEmail,
  getRefreshToken,
  setTokens,
} from '@/services/tokens'

interface AuthState {
  authenticated: boolean
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    authenticated: !!getAccessToken(),
  }),

  getters: {
    // Responsável logado, para saudação (nome derivado do e-mail; o token não traz nome).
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
    async login(email: string, password: string): Promise<void> {
      const tokens = await caderneta.login(email, password)
      setTokens(tokens)
      this.authenticated = true
    },

    async logout(): Promise<void> {
      const refreshToken = getRefreshToken()
      // Revoga o refresh no servidor; se a rede falhar, a sessão local é encerrada mesmo assim.
      if (refreshToken) {
        try {
          await caderneta.logout(refreshToken)
        } catch {
          // encerramento local a seguir
        }
      }
      clearTokens()
      this.authenticated = false
    },
  },
})
