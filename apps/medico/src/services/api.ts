import { createApiClient, type TokenStorage } from '@crescer/api'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './tokens'

// Base relativa por padrão: o Nginx (ou o proxy do Vite em dev) encaminha /api ao backend na
// mesma origem — funciona em localhost e no IP da LAN (celular) sem rebuild nem CORS.
const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

// O painel do médico guarda os tokens no localStorage; tokens.ts ainda lê os papéis do JWT.
const storage: TokenStorage = { getAccessToken, getRefreshToken, setTokens, clearTokens }

export const api = createApiClient({
  baseURL,
  storage,
  // O cliente já limpa os tokens; aqui só redirecionamos ao login se ainda não estivermos nele.
  onUnauthorized: () => {
    if (window.location.pathname !== '/login') {
      window.location.assign('/login')
    }
  },
})
