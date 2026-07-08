import { api } from './api'
import type {
  BillingSummary,
  Charge,
  ChargeStatus,
  ClinicBillingProfile,
  CreateChargeInput,
  CreateServiceTypeInput,
  Receipt,
  RegisterPaymentInput,
  ServiceType,
  UpdateClinicBillingProfileInput,
  UpdateServiceTypeInput,
} from '@/types/api'

// --- Tabela de preços ---

export async function listServiceTypes(includeInactive = false): Promise<ServiceType[]> {
  const { data } = await api.get<ServiceType[]>('/billing/service-types', {
    params: { includeInactive },
  })
  return data
}

export async function createServiceType(input: CreateServiceTypeInput): Promise<ServiceType> {
  const { data } = await api.post<ServiceType>('/billing/service-types', input)
  return data
}

export async function updateServiceType(
  id: string,
  input: UpdateServiceTypeInput,
): Promise<ServiceType> {
  const { data } = await api.put<ServiceType>(`/billing/service-types/${id}`, input)
  return data
}

export async function setServiceTypeActive(id: string, active: boolean): Promise<ServiceType> {
  const { data } = await api.patch<ServiceType>(`/billing/service-types/${id}/active`, null, {
    params: { active },
  })
  return data
}

// --- Contas a receber ---

export async function listCharges(params: {
  status?: ChargeStatus
  patientId?: string
  from?: string
  to?: string
}): Promise<Charge[]> {
  const { data } = await api.get<Charge[]>('/billing/charges', { params })
  return data
}

export async function createCharge(input: CreateChargeInput): Promise<Charge> {
  const { data } = await api.post<Charge>('/billing/charges', input)
  return data
}

export async function payCharge(id: string, input: RegisterPaymentInput): Promise<Charge> {
  const { data } = await api.post<Charge>(`/billing/charges/${id}/pay`, input)
  return data
}

export async function cancelCharge(id: string): Promise<Charge> {
  const { data } = await api.post<Charge>(`/billing/charges/${id}/cancel`)
  return data
}

export async function reverseCharge(id: string): Promise<Charge> {
  const { data } = await api.post<Charge>(`/billing/charges/${id}/reverse`)
  return data
}

export async function getBillingSummary(from: string, to: string): Promise<BillingSummary> {
  const { data } = await api.get<BillingSummary>('/billing/summary', { params: { from, to } })
  return data
}

// --- Recibos ---

export async function getReceipt(id: string): Promise<Receipt> {
  const { data } = await api.get<Receipt>(`/billing/receipts/${id}`)
  return data
}

export async function getChargeReceipt(chargeId: string): Promise<Receipt> {
  const { data } = await api.get<Receipt>(`/billing/charges/${chargeId}/receipt`)
  return data
}

// --- Dados fiscais da clínica ---

export async function getClinicBillingProfile(): Promise<ClinicBillingProfile> {
  const { data } = await api.get<ClinicBillingProfile>('/clinic/billing-profile')
  return data
}

export async function updateClinicBillingProfile(
  input: UpdateClinicBillingProfileInput,
): Promise<ClinicBillingProfile> {
  const { data } = await api.put<ClinicBillingProfile>('/clinic/billing-profile', input)
  return data
}
