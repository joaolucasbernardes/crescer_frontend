import type { BiologicalSex, Relationship } from '@crescer/api'

/** Criança vista pelo responsável na lista de filhos (resposta de /guardian/children). */
export interface GuardianChild {
  id: string
  fullName: string
  birthDate: string
  sex: BiologicalSex
  relationship: Relationship
}
