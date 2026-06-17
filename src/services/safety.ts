import { api } from './api'
import type {
  Allergy,
  CreateAllergyInput,
  DoseCalculation,
  DoseCalculationInput,
} from '@/types/api'

export async function listAllergies(patientId: string): Promise<Allergy[]> {
  const { data } = await api.get<Allergy[]>(`/patients/${patientId}/allergies`)
  return data
}

export async function createAllergy(
  patientId: string,
  input: CreateAllergyInput,
): Promise<Allergy> {
  const { data } = await api.post<Allergy>(`/patients/${patientId}/allergies`, input)
  return data
}

export async function deleteAllergy(patientId: string, allergyId: string): Promise<void> {
  await api.delete(`/patients/${patientId}/allergies/${allergyId}`)
}

export async function calculateDose(
  patientId: string,
  input: DoseCalculationInput,
): Promise<DoseCalculation> {
  const { data } = await api.post<DoseCalculation>(
    `/patients/${patientId}/dose-calculations`,
    input,
  )
  return data
}
