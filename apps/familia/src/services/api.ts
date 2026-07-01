import { createApiClient, type TokenStorage } from '@crescer/api'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './tokens'

// Base relativa por padrão: o mesmo host serve o PWA e faz proxy de /api ao backend (mesma
// origem) — funciona em localhost e no IP da LAN (celular) sem rebuild nem CORS.
const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

const storage: TokenStorage = { getAccessToken, getRefreshToken, setTokens, clearTokens }

export const api = createApiClient({
  baseURL,
  storage,
  // O responsável autentica pelo próprio fluxo; a rotação de refresh também é a dele.
  refreshPath: '/guardian/auth/refresh',
  onUnauthorized: () => {
    if (window.location.pathname !== '/login') {
      window.location.assign('/login')
    }
  },
})
