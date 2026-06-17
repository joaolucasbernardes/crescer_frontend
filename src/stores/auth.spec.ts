import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LoginResponse } from '@/types/api'

const { setTokens, clearTokens } = vi.hoisted(() => ({
  setTokens: vi.fn(),
  clearTokens: vi.fn(),
}))

vi.mock('@/services/tokens', () => ({
  getAccessToken: () => null,
  getRoles: () => [],
  setTokens,
  clearTokens,
}))

vi.mock('@/services/api', () => ({ api: { post: vi.fn() } }))

import { useAuthStore } from './auth'

describe('auth store — fluxo de login com MFA', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setTokens.mockClear()
  })

  it('autentica e guarda os tokens quando o status é AUTHENTICATED', () => {
    const store = useAuthStore()
    const res: LoginResponse = {
      status: 'AUTHENTICATED',
      tokens: { accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 900 },
    }
    store.handleLogin(res, 'medico@clinica.com', 'senha')
    expect(setTokens).toHaveBeenCalledOnce()
    expect(store.authenticated).toBe(true)
    expect(store.pending).toBeNull()
  })

  it('exige o código TOTP quando o status é MFA_REQUIRED', () => {
    const store = useAuthStore()
    store.handleLogin({ status: 'MFA_REQUIRED' }, 'medico@clinica.com', 'senha')
    expect(store.mfaRequired).toBe(true)
    expect(store.authenticated).toBe(false)
    expect(store.pending).toEqual({ email: 'medico@clinica.com', password: 'senha' })
    expect(setTokens).not.toHaveBeenCalled()
  })

  it('expõe o segredo para configurar o MFA quando o status é MFA_SETUP_REQUIRED', () => {
    const store = useAuthStore()
    store.handleLogin(
      { status: 'MFA_SETUP_REQUIRED', mfaSecret: 'ABC123', otpauthUri: 'otpauth://x' },
      'medico@clinica.com',
      'senha',
    )
    expect(store.mfaSetup).toEqual({ secret: 'ABC123', otpauthUri: 'otpauth://x' })
    expect(store.authenticated).toBe(false)
    expect(store.pending).not.toBeNull()
  })
})
