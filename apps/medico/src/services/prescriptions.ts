import { api } from './api'
import type { MedicationRoute, Prescription } from '@/types/api'

export interface CreatePrescriptionItemInput {
  medicationName: string
  dosage: string
  route: MedicationRoute
  frequency: string
  durationDays?: number | null
  instructions?: string | null
}

export interface CreatePrescriptionInput {
  notes?: string | null
  items: CreatePrescriptionItemInput[]
}

export async function listPrescriptions(patientId: string): Promise<Prescription[]> {
  const { data } = await api.get<Prescription[]>(`/patients/${patientId}/prescriptions`)
  return data
}

export async function getPrescription(patientId: string, id: string): Promise<Prescription> {
  const { data } = await api.get<Prescription>(`/patients/${patientId}/prescriptions/${id}`)
  return data
}

export async function createPrescription(
  patientId: string,
  input: CreatePrescriptionInput,
): Promise<Prescription> {
  const { data } = await api.post<Prescription>(`/patients/${patientId}/prescriptions`, input)
  return data
}

// Exclui uma prescrição emitida por engano. Poder exclusivo do ADMIN (gate também no backend).
export async function deletePrescription(patientId: string, id: string): Promise<void> {
  await api.delete(`/patients/${patientId}/prescriptions/${id}`)
}
