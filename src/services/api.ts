import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { TokenResponse } from '@/types/api'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './tokens'

// Relativo por padrão: o Nginx (ou o proxy do Vite em dev) encaminha /api ao backend, na mesma
// origem. Assim funciona em localhost e no IP da LAN (celular) sem rebuild nem CORS.
const baseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export const api = axios.create({ baseURL })

// Anexa o access token a cada requisição.
api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

// Em 401, tenta rotacionar o refresh token uma vez e repete a requisição; se falhar, desloga.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined
    const isAuthCall = original?.url?.includes('/auth/')

    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        try {
          const { data } = await axios.post<TokenResponse>(`${baseURL}/auth/refresh`, {
            refreshToken,
          })
          setTokens(data)
          original.headers.Authorization = `Bearer ${data.accessToken}`
          return api(original)
        } catch {
          forceLogout()
        }
      } else {
        forceLogout()
      }
    }
    return Promise.reject(error)
  },
)

function forceLogout(): void {
  clearTokens()
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}
