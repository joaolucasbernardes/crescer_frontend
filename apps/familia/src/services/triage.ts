// Triagem pré-consulta (RN-15): o preparo que a família envia antes do atendimento.
import type { SaveTriageInput, Triage } from '@crescer/api'
import { api } from './api'

// 204 = ainda não há preparo para esta consulta (não é erro).
export async function fetchTriage(childId: string, appointmentId: string): Promise<Triage | null> {
  const { data, status } = await api.get<Triage>(
    `/guardian/children/${childId}/appointments/${appointmentId}/triage`,
  )
  return status === 204 ? null : data
}

export async function saveTriage(
  childId: string,
  appointmentId: string,
  input: SaveTriageInput,
): Promise<Triage> {
  const { data } = await api.put<Triage>(
    `/guardian/children/${childId}/appointments/${appointmentId}/triage`,
    input,
  )
  return data
}
