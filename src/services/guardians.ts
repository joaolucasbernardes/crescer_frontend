import { api } from './api'
import type {
  CreateGuardianLinkInput,
  Guardian,
  GuardianInput,
  GuardianLink,
  PagedResponse,
} from '@/types/api'

export async function listGuardians(page = 0, size = 50): Promise<PagedResponse<Guardian>> {
  const { data } = await api.get<PagedResponse<Guardian>>('/guardians', {
    params: { page, size },
  })
  return data
}

export async function createGuardian(input: GuardianInput): Promise<Guardian> {
  const { data } = await api.post<Guardian>('/guardians', input)
  return data
}

export async function updateGuardian(id: string, input: GuardianInput): Promise<Guardian> {
  const { data } = await api.put<Guardian>(`/guardians/${id}`, input)
  return data
}

export async function listGuardianLinks(patientId: string): Promise<GuardianLink[]> {
  const { data } = await api.get<GuardianLink[]>(`/patients/${patientId}/guardians`)
  return data
}

export async function linkGuardian(
  patientId: string,
  input: CreateGuardianLinkInput,
): Promise<GuardianLink> {
  const { data } = await api.post<GuardianLink>(`/patients/${patientId}/guardians`, input)
  return data
}

export async function unlinkGuardian(patientId: string, guardianId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/guardians/${guardianId}`)
}
