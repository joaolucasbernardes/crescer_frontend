import type { ChargeStatus, PaymentMethod, ServiceTypeKind } from '@/types/api'

// Rótulos em pt-BR dos enums do Financeiro, compartilhados pela view, pelo diálogo e pelo recibo.

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  PIX: 'Pix',
  CREDIT_CARD: 'Cartão de crédito',
  DEBIT_CARD: 'Cartão de débito',
  CASH: 'Dinheiro',
  BANK_TRANSFER: 'Transferência',
  HEALTH_INSURANCE: 'Convênio',
}

export const chargeStatusLabel: Record<ChargeStatus, string> = {
  PENDING: 'A receber',
  PAID: 'Recebido',
  CANCELLED: 'Cancelado',
}

export const serviceKindLabel: Record<ServiceTypeKind, string> = {
  CONSULTATION: 'Consulta',
  URGENT: 'Urgência',
  RETURN: 'Retorno',
  PROCEDURE: 'Procedimento',
  TELEMEDICINE: 'Telemedicina',
  OTHER: 'Outro',
}

export const paymentMethods: PaymentMethod[] = [
  'PIX',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'CASH',
  'BANK_TRANSFER',
  'HEALTH_INSURANCE',
]

export const serviceKinds: ServiceTypeKind[] = [
  'CONSULTATION',
  'URGENT',
  'RETURN',
  'PROCEDURE',
  'TELEMEDICINE',
  'OTHER',
]
