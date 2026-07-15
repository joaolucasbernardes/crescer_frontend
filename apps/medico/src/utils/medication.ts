import type { MedicationRoute } from '@/types/api'

// Rótulos em PT das vias de administração — compartilhados entre o painel e a impressão.
export const medicationRouteLabel: Record<MedicationRoute, string> = {
  ORAL: 'Oral',
  TOPICAL: 'Tópica',
  INHALATION: 'Inalatória',
  INTRAVENOUS: 'Intravenosa',
  INTRAMUSCULAR: 'Intramuscular',
  SUBCUTANEOUS: 'Subcutânea',
  RECTAL: 'Retal',
  OPHTHALMIC: 'Oftálmica',
  OTHER: 'Outra',
}
