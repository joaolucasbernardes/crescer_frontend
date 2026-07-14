import { AxiosError } from 'axios'
import { api } from './api'
import type { DailyRecord, Triage } from '@/types/api'

// Diário de casa (RN-15): o que a família registrou, sempre atribuído ao responsável. O médico
// lê e carimba a revisão — o registro em si é imutável.

export async function fetchDiary(patientId: string): Promise<DailyRecord[]> {
  const { data } = await api.get<DailyRecord[]>(`/patients/${patientId}/diary`)
  return data
}

export async function reviewDiaryEntry(patientId: string, recordId: string): Promise<DailyRecord> {
  const { data } = await api.post<DailyRecord>(`/patients/${patientId}/diary/${recordId}/review`)
  return data
}

// Preparo da família para uma consulta; null quando a família ainda não preencheu.
export async function fetchTriage(
  patientId: string,
  appointmentId: string,
): Promise<Triage | null> {
  try {
    const { data } = await api.get<Triage>(
      `/patients/${patientId}/appointments/${appointmentId}/triage`,
    )
    return data
  } catch (e) {
    if ((e as AxiosError).response?.status === 404) return null
    throw e
  }
}
