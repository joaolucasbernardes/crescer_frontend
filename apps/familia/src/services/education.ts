import type { EducationalContent } from '@crescer/api'
import { api } from './api'

/** Conteúdo educativo adequado à idade atual da criança — a home do app da família. */
export async function fetchEducationalContent(childId: string): Promise<EducationalContent[]> {
  const { data } = await api.get<EducationalContent[]>(
    `/guardian/children/${childId}/educational-content`,
  )
  return data
}
