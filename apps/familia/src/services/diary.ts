// Diário de casa (RN-15): o que a família registra entra no prontuário como
// "informado pelo responsável" e prepara a próxima consulta.
import type { CreateDailyRecordInput, DailyRecord } from '@crescer/api'
import { api } from './api'

export async function fetchDiary(childId: string): Promise<DailyRecord[]> {
  const { data } = await api.get<DailyRecord[]>(`/guardian/children/${childId}/diary`)
  return data
}

export async function createDiaryEntry(
  childId: string,
  input: CreateDailyRecordInput,
): Promise<DailyRecord> {
  const { data } = await api.post<DailyRecord>(`/guardian/children/${childId}/diary`, input)
  return data
}
