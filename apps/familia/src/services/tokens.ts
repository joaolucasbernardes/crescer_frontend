// Guarda os tokens JWT do responsável no navegador, sob um namespace próprio ('crescer.familia'):
// não colide com uma eventual sessão do painel do médico aberta no mesmo dispositivo.
import type { TokenResponse } from '@crescer/api'

const ACCESS_KEY = 'crescer.familia.accessToken'
const REFRESH_KEY = 'crescer.familia.refreshToken'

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

/** Lê o e-mail (claim "email") do access token atual. Null se não houver token válido. */
export function getEmail(): string | null {
  const token = getAccessToken()
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload.email === 'string' ? payload.email : null
  } catch {
    return null
  }
}
