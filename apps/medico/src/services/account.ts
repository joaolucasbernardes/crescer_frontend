import { api } from './api'

// Fluxos de senha. "Esqueci" e "redefinir" são públicos (sem sessão); a troca exige autenticação
// e a senha atual. Toda troca/redefinição bem-sucedida derruba as demais sessões no backend.

export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/password/forgot', { email })
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await api.post('/auth/password/reset', { token, newPassword })
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.put('/account/password', { currentPassword, newPassword })
}
