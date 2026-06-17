import { api } from './api'
import type {
  BiologicalSex,
  DoseStatusLine,
  Measurement,
  MeasurementType,
  PagedResponse,
  Patient,
} from '@/types/api'

export interface CreatePatientInput {
  fullName: string
  birthDate: string
  sex: BiologicalSex
}

export async function listPatients(page = 0, size = 20): Promise<PagedResponse<Patient>> {
  const { data } = await api.get<PagedResponse<Patient>>('/patients', { params: { page, size } })
  return data
}

export async function getPatient(id: string): Promise<Patient> {
  const { data } = await api.get<Patient>(`/patients/${id}`)
  return data
}

export async function createPatient(input: CreatePatientInput): Promise<Patient> {
  const { data } = await api.post<Patient>('/patients', input)
  return data
}

export async function getMeasurementSeries(
  patientId: string,
  type: MeasurementType,
): Promise<Measurement[]> {
  const { data } = await api.get<Measurement[]>(`/patients/${patientId}/measurements`, {
    params: { type },
  })
  return data
}

export async function getVaccineStatus(patientId: string): Promise<DoseStatusLine[]> {
  const { data } = await api.get<DoseStatusLine[]>(`/patients/${patientId}/vaccines/status`)
  return data
}
