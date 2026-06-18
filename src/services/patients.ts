import { api } from './api'
import type {
  AppliedVaccine,
  BiologicalSex,
  CreateMeasurementInput,
  DoseStatusLine,
  GrowthCurve,
  Measurement,
  MeasurementType,
  PagedResponse,
  Patient,
  RecordVaccineInput,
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

export async function createMeasurement(
  patientId: string,
  input: CreateMeasurementInput,
): Promise<Measurement> {
  const { data } = await api.post<Measurement>(`/patients/${patientId}/measurements`, input)
  return data
}

/** Baixa a cópia completa dos dados do paciente em JSON (RN-17 / LGPD). */
export async function exportPatientData(patientId: string): Promise<void> {
  const { data } = await api.get<Blob>(`/patients/${patientId}/export`, { responseType: 'blob' })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = `paciente-${patientId}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export async function getGrowthReference(
  patientId: string,
  type: MeasurementType,
): Promise<GrowthCurve> {
  const { data } = await api.get<GrowthCurve>(`/patients/${patientId}/measurements/reference`, {
    params: { type },
  })
  return data
}

export async function getVaccineStatus(patientId: string): Promise<DoseStatusLine[]> {
  const { data } = await api.get<DoseStatusLine[]>(`/patients/${patientId}/vaccines/status`)
  return data
}

export async function listAppliedVaccines(patientId: string): Promise<AppliedVaccine[]> {
  const { data } = await api.get<AppliedVaccine[]>(`/patients/${patientId}/vaccines`)
  return data
}

export async function recordVaccine(
  patientId: string,
  input: RecordVaccineInput,
): Promise<AppliedVaccine> {
  const { data } = await api.post<AppliedVaccine>(`/patients/${patientId}/vaccines`, input)
  return data
}
