// Guarda os tokens JWT no navegador. Mantido num único módulo para os interceptors e o store de
// autenticação compartilharem a mesma fonte de verdade.
import type { TokenResponse } from '@/types/api'

const ACCESS_KEY = 'crescer.accessToken'
const REFRESH_KEY = 'crescer.refreshToken'

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}

export function setTokens(tokens: TokenResponse): void {
  localStorage.setItem(ACCESS_KEY, tokens.accessToken)
  localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}
