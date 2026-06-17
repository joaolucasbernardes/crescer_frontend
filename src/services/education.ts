import { api } from './api'
import type { EducationalContent } from '@/types/api'

export async function getEducationalContent(patientId: string): Promise<EducationalContent[]> {
  const { data } = await api.get<EducationalContent[]>(
    `/patients/${patientId}/educational-content`,
  )
  return data
}
