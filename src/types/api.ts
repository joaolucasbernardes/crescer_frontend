// Tipos dos payloads da API (espelham os DTOs do backend).

export type BiologicalSex = 'MALE' | 'FEMALE'

export interface TokenResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
}

export type LoginStatus = 'AUTHENTICATED' | 'MFA_REQUIRED' | 'MFA_SETUP_REQUIRED'

export interface LoginResponse {
  status: LoginStatus
  tokens?: TokenResponse
  mfaSecret?: string
  otpauthUri?: string
}

export interface ApiError {
  message: string
  errors?: Record<string, string>
}

export interface PagedResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Patient {
  id: string
  fullName: string
  birthDate: string
  sex: BiologicalSex
  createdAt: string
  updatedAt: string
}

export type MeasurementType = 'WEIGHT' | 'HEIGHT' | 'HEAD_CIRCUMFERENCE'

export type GrowthClassification =
  | 'NORMAL'
  | 'ATTENTION_LOW'
  | 'ATTENTION_HIGH'
  | 'ALERT_LOW'
  | 'ALERT_HIGH'

export interface Measurement {
  id: string
  type: MeasurementType
  value: number
  measuredOn: string
  ageDays: number
  zScore: number | null
  percentile: number | null
  classification: GrowthClassification | null
  origin: 'CLINIC' | 'REPORTED_BY_GUARDIAN'
  createdAt: string
}

export type DoseStatus = 'APPLIED' | 'SCHEDULED' | 'DUE' | 'OVERDUE'

export interface DoseStatusLine {
  vaccineCode: string
  vaccineName: string
  doseNumber: number
  dueDate: string
  status: DoseStatus
  appliedOn: string | null
}
