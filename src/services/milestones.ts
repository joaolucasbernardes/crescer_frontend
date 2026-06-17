import { api } from './api'
import type { MilestoneStatusLine, RecordMilestoneInput } from '@/types/api'

export async function getMilestoneStatus(patientId: string): Promise<MilestoneStatusLine[]> {
  const { data } = await api.get<MilestoneStatusLine[]>(`/patients/${patientId}/milestones/status`)
  return data
}

export async function recordMilestone(
  patientId: string,
  input: RecordMilestoneInput,
): Promise<void> {
  await api.post(`/patients/${patientId}/milestones`, input)
}
