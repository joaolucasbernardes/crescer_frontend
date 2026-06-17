import { api } from './api'
import type {
  Addendum,
  Consultation,
  CreateConsultationInput,
  Evolution,
  PagedResponse,
} from '@/types/api'

export async function listConsultations(
  patientId: string,
  page = 0,
  size = 20,
): Promise<PagedResponse<Consultation>> {
  const { data } = await api.get<PagedResponse<Consultation>>(
    `/patients/${patientId}/consultations`,
    { params: { page, size } },
  )
  return data
}

export async function createConsultation(
  patientId: string,
  input: CreateConsultationInput,
): Promise<Consultation> {
  const { data } = await api.post<Consultation>(`/patients/${patientId}/consultations`, input)
  return data
}

function evolutionsPath(patientId: string, consultationId: string): string {
  return `/patients/${patientId}/consultations/${consultationId}/evolutions`
}

export async function listEvolutions(
  patientId: string,
  consultationId: string,
): Promise<Evolution[]> {
  const { data } = await api.get<Evolution[]>(evolutionsPath(patientId, consultationId))
  return data
}

export async function createEvolution(
  patientId: string,
  consultationId: string,
  content: string,
): Promise<Evolution> {
  const { data } = await api.post<Evolution>(evolutionsPath(patientId, consultationId), { content })
  return data
}

export async function updateEvolutionDraft(
  patientId: string,
  consultationId: string,
  evolutionId: string,
  content: string,
): Promise<Evolution> {
  const { data } = await api.put<Evolution>(
    `${evolutionsPath(patientId, consultationId)}/${evolutionId}`,
    { content },
  )
  return data
}

export async function signEvolution(
  patientId: string,
  consultationId: string,
  evolutionId: string,
): Promise<Evolution> {
  const { data } = await api.post<Evolution>(
    `${evolutionsPath(patientId, consultationId)}/${evolutionId}/sign`,
  )
  return data
}

export async function addAddendum(
  patientId: string,
  consultationId: string,
  evolutionId: string,
  content: string,
): Promise<Addendum> {
  const { data } = await api.post<Addendum>(
    `${evolutionsPath(patientId, consultationId)}/${evolutionId}/addenda`,
    { content },
  )
  return data
}
