import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import type { TokenResponse } from './types'
import type { TokenStorage } from './storage'

export interface ApiClientConfig {
  /** Base da API, ex.: "/api/v1". */
  baseURL: string
  /** Onde ler e gravar os tokens JWT (localStorage no web, secure storage no app). */
  storage: TokenStorage
  /** Reação quando a sessão expira e não há como renovar (ex.: redirecionar ao login). */
  onUnauthorized: () => void
  /**
   * Caminho de rotação do refresh token, relativo à baseURL. O médico usa "/auth/refresh"
   * (padrão); o app da família autentica pelo próprio fluxo em "/guardian/auth/refresh".
   */
  refreshPath?: string
}

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

/**
 * Cria a instância Axios compartilhada por médico e família: anexa o Bearer token a cada
 * requisição e, em 401, tenta rotacionar o refresh token uma única vez antes de encerrar a sessão.
 */
export function createApiClient(config: ApiClientConfig): AxiosInstance {
  const { baseURL, storage, onUnauthorized, refreshPath = '/auth/refresh' } = config
  const api = axios.create({ baseURL })

  api.interceptors.request.use((request) => {
    const token = storage.getAccessToken()
    if (token) {
      request.headers.Authorization = `Bearer ${token}`
    }
    return request
  })

  api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const original = error.config as RetriableConfig | undefined
      const isAuthCall = original?.url?.includes('/auth/')

      if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
        original._retried = true
        const refreshToken = storage.getRefreshToken()
        if (refreshToken) {
          try {
            const { data } = await axios.post<TokenResponse>(`${baseURL}${refreshPath}`, {
              refreshToken,
            })
            storage.setTokens(data)
            original.headers.Authorization = `Bearer ${data.accessToken}`
            return api(original)
          } catch {
            endSession(storage, onUnauthorized)
          }
        } else {
          endSession(storage, onUnauthorized)
        }
      }
      return Promise.reject(error)
    },
  )

  return api
}

function endSession(storage: TokenStorage, onUnauthorized: () => void): void {
  storage.clearTokens()
  onUnauthorized()
}
