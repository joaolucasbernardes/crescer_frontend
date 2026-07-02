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

/** Decodifica o payload do access token atual. Null se não houver token válido. */
function decodePayload(): Record<string, unknown> | null {
  const token = getAccessToken()
  if (!token) return null
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
  } catch {
    return null
  }
}

/** Lê os papéis (claim "roles") do access token atual. Vazio se não houver token válido. */
export function getRoles(): string[] {
  const roles = decodePayload()?.roles
  return Array.isArray(roles) ? roles : []
}

/** Lê o e-mail (claim "email") do access token atual. Null se não houver token válido. */
export function getEmail(): string | null {
  const email = decodePayload()?.email
  return typeof email === 'string' ? email : null
}

/** Id do usuário logado (claim "sub" do token). Usado, ex., para se atribuir como médico da consulta. */
export function getUserId(): string | null {
  const sub = decodePayload()?.sub
  return typeof sub === 'string' ? sub : null
}
