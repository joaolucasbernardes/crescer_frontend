import { api } from './api'
import type { TelemedicineJoin, TelemedicineSessionInfo } from '@/types/api'

function base(patientId: string, appointmentId: string): string {
  return `/patients/${patientId}/appointments/${appointmentId}/telemedicine`
}

export async function getTelemedicineStatus(
  patientId: string,
  appointmentId: string,
): Promise<TelemedicineSessionInfo> {
  const { data } = await api.get<TelemedicineSessionInfo>(base(patientId, appointmentId))
  return data
}

/** O médico entra e abre a sala (WAITING → LIVE); devolve as credenciais de acesso. */
export async function joinTelemedicine(
  patientId: string,
  appointmentId: string,
): Promise<TelemedicineJoin> {
  const { data } = await api.post<TelemedicineJoin>(`${base(patientId, appointmentId)}/join`)
  return data
}

export async function endTelemedicine(
  patientId: string,
  appointmentId: string,
): Promise<TelemedicineSessionInfo> {
  const { data } = await api.post<TelemedicineSessionInfo>(`${base(patientId, appointmentId)}/end`)
  return data
}
