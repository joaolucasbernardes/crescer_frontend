import { api } from './api'
import type {
  AdminUser,
  AuditEntry,
  CreateUserInput,
  PagedResponse,
  Patient,
  Role,
} from '@/types/api'

// --- Usuários ---

export async function listUsers(): Promise<AdminUser[]> {
  const { data } = await api.get<AdminUser[]>('/admin/users')
  return data
}

export async function createUser(input: CreateUserInput): Promise<AdminUser> {
  const { data } = await api.post<AdminUser>('/admin/users', input)
  return data
}

export async function setUserActive(id: string, active: boolean): Promise<AdminUser> {
  const { data } = await api.put<AdminUser>(`/admin/users/${id}/active`, { active })
  return data
}

export async function setUserRoles(id: string, roles: Role[]): Promise<AdminUser> {
  const { data } = await api.put<AdminUser>(`/admin/users/${id}/roles`, { roles })
  return data
}

export async function resetUserMfa(id: string): Promise<AdminUser> {
  const { data } = await api.post<AdminUser>(`/admin/users/${id}/mfa-reset`)
  return data
}

// O admin não define a senha de ninguém: o backend envia ao usuário um link de redefinição.
export async function requestUserPasswordReset(id: string): Promise<void> {
  await api.post(`/admin/users/${id}/password-reset`)
}

// --- Pacientes arquivados ---

export async function listArchivedPatients(page = 0, size = 50): Promise<PagedResponse<Patient>> {
  const { data } = await api.get<PagedResponse<Patient>>('/patients/archived', {
    params: { page, size },
  })
  return data
}

// --- Auditoria ---

export async function listAudit(page = 0, size = 30): Promise<PagedResponse<AuditEntry>> {
  const { data } = await api.get<PagedResponse<AuditEntry>>('/admin/audit', {
    params: { page, size },
  })
  return data
}
