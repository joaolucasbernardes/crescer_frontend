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

/** Lê os papéis (claim "roles") do access token atual. Vazio se não houver token válido. */
export function getRoles(): string[] {
  const token = getAccessToken()
  if (!token) return []
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return Array.isArray(payload.roles) ? payload.roles : []
  } catch {
    return []
  }
}
