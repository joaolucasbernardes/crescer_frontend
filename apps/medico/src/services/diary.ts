import { api } from './api'
import type { DailyRecord } from '@/types/api'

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
