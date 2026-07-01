import { api } from './api'

// Autocomplete do nome do medicamento (proxy do backend para a base RxTerms da NLM).
// Só o nome — a dose por peso continua sendo informada e confirmada pelo médico.
export async function searchMedications(q: string): Promise<string[]> {
  const { data } = await api.get<string[]>('/medications', { params: { q } })
  return data
}
