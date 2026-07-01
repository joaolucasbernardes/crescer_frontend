// Chamadas à API da caderneta (endpoints do responsável, escopados por vínculo no backend).
import type {
  AppliedVaccine,
  DoseStatusLine,
  GrowthCurve,
  Measurement,
  MeasurementType,
  MilestoneStatusLine,
  TokenResponse,
} from '@crescer/api'
import type { GuardianChild } from '@/types/guardian'
import { api } from './api'

export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data } = await api.post<TokenResponse>('/guardian/auth/login', { email, password })
  return data
}

export async function logout(refreshToken: string): Promise<void> {
  await api.post('/guardian/auth/logout', { refreshToken })
}

export async function fetchChildren(): Promise<GuardianChild[]> {
  const { data } = await api.get<GuardianChild[]>('/guardian/children')
  return data
}

export async function fetchVaccineStatus(childId: string): Promise<DoseStatusLine[]> {
  const { data } = await api.get<DoseStatusLine[]>(`/guardian/children/${childId}/vaccines/status`)
  return data
}

export async function fetchAppliedVaccines(childId: string): Promise<AppliedVaccine[]> {
  const { data } = await api.get<AppliedVaccine[]>(`/guardian/children/${childId}/vaccines`)
  return data
}

export async function fetchMilestones(childId: string): Promise<MilestoneStatusLine[]> {
  const { data } = await api.get<MilestoneStatusLine[]>(
    `/guardian/children/${childId}/milestones/status`,
  )
  return data
}

export async function fetchGrowthCurve(
  childId: string,
  type: MeasurementType,
): Promise<GrowthCurve> {
  const { data } = await api.get<GrowthCurve>(`/guardian/children/${childId}/growth/reference`, {
    params: { type },
  })
  return data
}

export async function fetchMeasurements(
  childId: string,
  type: MeasurementType,
): Promise<Measurement[]> {
  const { data } = await api.get<Measurement[]>(`/guardian/children/${childId}/measurements`, {
    params: { type },
  })
  return data
}
