import type { TokenResponse } from './types'

/** Abstrai onde os tokens JWT ficam guardados, para o mesmo cliente servir web e app nativo. */
export interface TokenStorage {
  getAccessToken(): string | null
  getRefreshToken(): string | null
  setTokens(tokens: TokenResponse): void
  clearTokens(): void
}

/**
 * Storage baseado no localStorage do navegador. Usado pelo app web da família; o painel do médico
 * mantém a própria implementação, que também decodifica os papéis do token.
 */
export function createWebStorage(prefix = 'crescer'): TokenStorage {
  const accessKey = `${prefix}.accessToken`
  const refreshKey = `${prefix}.refreshToken`
  return {
    getAccessToken: () => localStorage.getItem(accessKey),
    getRefreshToken: () => localStorage.getItem(refreshKey),
    setTokens: (tokens) => {
      localStorage.setItem(accessKey, tokens.accessToken)
      localStorage.setItem(refreshKey, tokens.refreshToken)
    },
    clearTokens: () => {
      localStorage.removeItem(accessKey)
      localStorage.removeItem(refreshKey)
    },
  }
}
