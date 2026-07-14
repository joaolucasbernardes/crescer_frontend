// Agenda da criança vista pelo responsável (escopada por vínculo no backend). Além de ler, o
// responsável confirma presença e pede remarcação — quem remarca de fato é o consultório.
import type { Appointment } from '@crescer/api'
import { api } from './api'

export async function fetchAppointments(childId: string): Promise<Appointment[]> {
  const { data } = await api.get<Appointment[]>(`/guardian/children/${childId}/appointments`)
  return data
}

export async function confirmAppointment(
  childId: string,
  appointmentId: string,
): Promise<Appointment> {
  const { data } = await api.post<Appointment>(
    `/guardian/children/${childId}/appointments/${appointmentId}/confirm`,
  )
  return data
}

// O pedido vira uma mensagem na conversa com o consultório (fica no prontuário).
export async function requestReschedule(
  childId: string,
  appointmentId: string,
  note: string,
): Promise<void> {
  await api.post(`/guardian/children/${childId}/appointments/${appointmentId}/reschedule-request`, {
    note: note || null,
  })
}
