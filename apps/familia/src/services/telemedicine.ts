// Teleconsulta pelo lado do responsável: acompanhar a situação da sala e entrar quando o médico abrir.
import type { TelemedicineJoin, TelemedicineSessionInfo } from '@crescer/api'
import { api } from './api'

function base(childId: string, appointmentId: string): string {
  return `/guardian/children/${childId}/appointments/${appointmentId}/telemedicine`
}

export async function fetchTelemedicineStatus(
  childId: string,
  appointmentId: string,
): Promise<TelemedicineSessionInfo> {
  const { data } = await api.get<TelemedicineSessionInfo>(base(childId, appointmentId))
  return data
}

/** Entra na sala; o backend só devolve token quando o médico já abriu (status LIVE). */
export async function joinTelemedicine(
  childId: string,
  appointmentId: string,
  consentTermVersion: string,
): Promise<TelemedicineJoin> {
  const { data } = await api.post<TelemedicineJoin>(`${base(childId, appointmentId)}/join`, {
    consentTermVersion,
  })
  return data
}
