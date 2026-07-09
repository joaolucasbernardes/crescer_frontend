import { api } from './api'
import type { Doctor, PatientDoctor } from '@/types/api'

// Médicos da clínica — alimenta os seletores da equipe (cadastro de paciente, painel de médicos).
export async function listDoctors(): Promise<Doctor[]> {
  const { data } = await api.get<Doctor[]>('/doctors')
  return data
}

// Médicos vinculados a um paciente; na agenda, define quem pode atendê-lo.
export async function listPatientDoctors(patientId: string): Promise<PatientDoctor[]> {
  const { data } = await api.get<PatientDoctor[]>(`/patients/${patientId}/doctors`)
  return data
}

export async function linkDoctor(patientId: string, doctorId: string): Promise<PatientDoctor> {
  const { data } = await api.post<PatientDoctor>(`/patients/${patientId}/doctors`, { doctorId })
  return data
}

export async function unlinkDoctor(patientId: string, doctorId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/doctors/${doctorId}`)
}
