// Agenda da criança vista pelo responsável (só leitura; escopada por vínculo no backend).
import type { Appointment } from '@crescer/api'
import { api } from './api'

export async function fetchAppointments(childId: string): Promise<Appointment[]> {
  const { data } = await api.get<Appointment[]>(`/guardian/children/${childId}/appointments`)
  return data
}
