import { api } from './api'
import type { VaccineCatalogEntry, VaccineCatalogInput } from '@/types/api'

// Catálogo de vacinas da clínica (cadastro) — alimenta o autocomplete do registro de dose.
export async function listVaccineCatalog(): Promise<VaccineCatalogEntry[]> {
  const { data } = await api.get<VaccineCatalogEntry[]>('/vaccines/catalog')
  return data
}

export async function createVaccineCatalog(
  input: VaccineCatalogInput,
): Promise<VaccineCatalogEntry> {
  const { data } = await api.post<VaccineCatalogEntry>('/vaccines/catalog', input)
  return data
}

export async function updateVaccineCatalog(
  id: string,
  input: VaccineCatalogInput,
): Promise<VaccineCatalogEntry> {
  const { data } = await api.put<VaccineCatalogEntry>(`/vaccines/catalog/${id}`, input)
  return data
}

export async function deleteVaccineCatalog(id: string): Promise<void> {
  await api.delete(`/vaccines/catalog/${id}`)
}
