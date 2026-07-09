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
  PrimaryGuardianInput,
  RecordVaccineInput,
} from '@/types/api'

// Dados demográficos da criança. O cadastro exige também o responsável (ver CreatePatientInput).
export interface UpdatePatientInput {
  fullName: string
  birthDate: string
  sex: BiologicalSex
}

export interface CreatePatientInput extends UpdatePatientInput {
  // Responsável obrigatório: o backend cria criança + responsável + consentimento numa transação.
  guardian: PrimaryGuardianInput
  // Ao menos um médico responsável: define de quem a criança é paciente (agenda, escopo de acesso).
  doctorIds: string[]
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

// Correção do cadastro: dado demográfico não é registro clínico assinado, então é editável.
export async function updatePatient(id: string, input: UpdatePatientInput): Promise<Patient> {
  const { data } = await api.put<Patient>(`/patients/${id}`, input)
  return data
}

// Arquivar não apaga: o prontuário é preservado por guarda legal. Só o ADMIN executa (RN-18).
export async function archivePatient(id: string, reason?: string): Promise<Patient> {
  const { data } = await api.post<Patient>(`/patients/${id}/archive`, { reason })
  return data
}

export async function restorePatient(id: string): Promise<Patient> {
  const { data } = await api.post<Patient>(`/patients/${id}/restore`)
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

// Todas as medidas do paciente (mais recentes primeiro), para a lista de correção.
export async function listMeasurements(patientId: string): Promise<Measurement[]> {
  const { data } = await api.get<Measurement[]>(`/patients/${patientId}/measurements`)
  return data
}

export async function createMeasurement(
  patientId: string,
  input: CreateMeasurementInput,
): Promise<Measurement> {
  const { data } = await api.post<Measurement>(`/patients/${patientId}/measurements`, input)
  return data
}

// Corrige uma medida lançada com erro (ex.: 2500 no lugar de 25); o backend recalcula a curva.
export async function updateMeasurement(
  patientId: string,
  measurementId: string,
  input: CreateMeasurementInput,
): Promise<Measurement> {
  const { data } = await api.put<Measurement>(
    `/patients/${patientId}/measurements/${measurementId}`,
    input,
  )
  return data
}

export async function deleteMeasurement(patientId: string, measurementId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/measurements/${measurementId}`)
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

// Exclui uma dose aplicada por engano (médico/admin); o backend recalcula a situação vacinal.
export async function deleteAppliedVaccine(patientId: string, id: string): Promise<void> {
  await api.delete(`/patients/${patientId}/vaccines/${id}`)
}
