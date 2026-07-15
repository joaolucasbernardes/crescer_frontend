// Tipos dos payloads da API (espelham os DTOs do backend). Compartilhados entre o painel do
// médico e o app da família.

export type BiologicalSex = 'MALE' | 'FEMALE'

export type Role = 'ADMIN' | 'MEDICO' | 'SECRETARIA'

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
  archived: boolean
  archivedAt: string | null
  archivedReason: string | null
  createdAt: string
  updatedAt: string
}

export type MeasurementType = 'WEIGHT' | 'HEIGHT' | 'HEAD_CIRCUMFERENCE' | 'BMI'

export type GrowthClassification =
  'NORMAL' | 'ATTENTION_LOW' | 'ATTENTION_HIGH' | 'ALERT_LOW' | 'ALERT_HIGH'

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

export type MeasurementOrigin = 'CLINIC' | 'REPORTED_BY_GUARDIAN'

export interface CreateMeasurementInput {
  type: MeasurementType
  value: number
  measuredOn: string
  origin?: MeasurementOrigin
}

export interface GrowthCurvePoint {
  ageDays: number
  value: number
}

export interface GrowthPercentileLine {
  percentile: number
  points: GrowthCurvePoint[]
}

export interface GrowthCurve {
  type: MeasurementType
  sex: BiologicalSex
  lines: GrowthPercentileLine[]
}

export type MedicationRoute =
  | 'ORAL'
  | 'TOPICAL'
  | 'INHALATION'
  | 'INTRAVENOUS'
  | 'INTRAMUSCULAR'
  | 'SUBCUTANEOUS'
  | 'RECTAL'
  | 'OPHTHALMIC'
  | 'OTHER'

export interface PrescriptionItem {
  id: string
  medicationName: string
  dosage: string
  route: MedicationRoute
  frequency: string
  durationDays: number | null
  instructions: string | null
}

export interface Prescription {
  id: string
  prescribedById: string
  prescribedByName: string | null
  notes: string | null
  createdAt: string
  items: PrescriptionItem[]
}

export interface Attachment {
  id: string
  fileName: string
  contentType: string
  sizeBytes: number
  uploadedById: string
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

export interface AppliedVaccine {
  id: string
  vaccineCode: string
  doseNumber: number
  appliedOn: string
  lot: string | null
  manufacturer: string | null
  applicator: string | null
  createdAt: string
}

export interface RecordVaccineInput {
  vaccineCode: string
  doseNumber: number
  appliedOn: string
  lot?: string
  manufacturer?: string
  applicator?: string
}

export interface VaccineCatalogEntry {
  id: string
  code: string
  name: string
  manufacturer: string | null
  createdAt: string
  updatedAt: string
}

export interface VaccineCatalogInput {
  code: string
  name: string
  manufacturer?: string
}

export type ConsultationType = 'PUERICULTURA' | 'ACUTE'

export interface Consultation {
  id: string
  type: ConsultationType
  occurredAt: string
  chiefComplaint: string | null
  createdAt: string
}

export interface CreateConsultationInput {
  type: ConsultationType
  occurredAt: string
  chiefComplaint?: string
}

export interface Addendum {
  id: string
  content: string
  authoredById: string
  createdAt: string
}

export interface Evolution {
  id: string
  content: string
  signed: boolean
  signedById: string | null
  signedAt: string | null
  createdAt: string
  addenda: Addendum[]
}

export type AllergySeverity = 'MILD' | 'MODERATE' | 'SEVERE'

export interface Allergy {
  id: string
  substance: string
  reaction: string | null
  severity: AllergySeverity
  recordedOn: string
  createdAt: string
}

export interface CreateAllergyInput {
  substance: string
  reaction?: string
  severity: AllergySeverity
  recordedOn: string
}

export interface DoseCalculationInput {
  medicationName: string
  mgPerKg: number
  maxSingleDoseMg: number
}

export interface DoseCalculation {
  medicationName: string
  weightKg: number
  weightMeasuredOn: string
  mgPerKg: number
  maxSingleDoseMg: number
  recommendedDoseMg: number
  ceilingApplied: boolean
  allergies: Allergy[]
}

export type MilestoneDomain = 'MOTOR' | 'LANGUAGE' | 'SOCIAL' | 'COGNITIVE'

export type MilestoneStatus = 'ACHIEVED' | 'ON_TRACK' | 'ATTENTION'

export interface MilestoneStatusLine {
  code: string
  domain: MilestoneDomain
  description: string
  limitAgeDays: number
  status: MilestoneStatus
  achievedOn: string | null
}

export interface RecordMilestoneInput {
  milestoneCode: string
  achievedOn: string
}

export type AppointmentStatus = 'SCHEDULED' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'

// Como a consulta acontece: presencial no consultório ou por telemedicina (vídeo).
export type AppointmentModality = 'IN_PERSON' | 'TELEMEDICINE'

// Situação da sala de teleconsulta (nula/ausente quando presencial).
export type TelemedicineStatus = 'WAITING' | 'LIVE' | 'ENDED' | 'CANCELLED'

export interface Appointment {
  id: string
  patientId: string
  patientName: string
  scheduledAt: string
  reason: string | null
  status: AppointmentStatus
  modality: AppointmentModality
  professionalId: string | null
  professionalName: string | null
  // Tipo de atendimento (tabela de preços) — nulo quando não informado.
  serviceTypeId: string | null
  serviceName: string | null
  servicePrice: number | null
  telemedicineStatus: TelemedicineStatus | null
  createdAt: string
}

export interface ScheduleAppointmentInput {
  scheduledAt: string
  reason?: string
  modality: AppointmentModality
  // Médico responsável (obrigatório) — precisa estar vinculado ao paciente.
  professionalId: string
  serviceTypeId?: string
}

// Médico da clínica, para os seletores da equipe (cadastro de paciente, agenda).
export interface Doctor {
  id: string
  name: string
}

// Médico vinculado a um paciente (painel de médicos do prontuário).
export interface PatientDoctor {
  doctorId: string
  doctorName: string
  assignedAt: string
}

// Situação da sala — o que a tela de espera do responsável consulta em polling.
export interface TelemedicineSessionInfo {
  status: TelemedicineStatus
  scheduledAt: string
  startedAt: string | null
  endedAt: string | null
}

// Credenciais para o cliente entrar na sala de vídeo (LiveKit).
export interface TelemedicineJoin {
  serverUrl: string
  token: string
  roomName: string
  identity: string
}

// Quem escreveu: a equipe da clínica ou o responsável pelo app da família (RN-16).
export type SenderKind = 'CLINIC' | 'GUARDIAN'

export interface Message {
  id: string
  // Nulo quando a mensagem é só imagem (sem legenda).
  content: string | null
  senderKind: SenderKind
  authorId: string
  authorName: string
  // Quando true, o binário é buscado no endpoint de imagem da própria mensagem.
  hasImage: boolean
  imageContentType: string | null
  imageSizeBytes: number | null
  // Preenchido quando a mensagem foi trocada durante uma teleconsulta ao vivo (§8): agrupa o trecho.
  telemedicineSessionId: string | null
  createdAt: string
  readByClinicAt: string | null
  readByGuardianAt: string | null
}

export interface UnreadCount {
  count: number
}

// --- Notificações do painel do médico (feed agregado da clínica) ---

// Mensagem do responsável ainda não lida pela equipe, resumida para o balão do dock.
export interface UnreadMessageNotification {
  messageId: string
  patientId: string
  patientName: string
  authorName: string
  snippet: string
  createdAt: string
}

// Teleconsulta na janela de entrada (ou já no ar): lembrete persistente no dock.
export interface TelemedicineNotification {
  appointmentId: string
  patientId: string
  patientName: string
  scheduledAt: string
  status: TelemedicineStatus
}

export interface NotificationsResponse {
  unreadMessages: UnreadMessageNotification[]
  telemedicineToday: TelemedicineNotification[]
}

export interface EducationalContent {
  code: string
  title: string
  body: string
  minAgeDays: number
  maxAgeDays: number
}

export type Relationship = 'MOTHER' | 'FATHER' | 'GRANDPARENT' | 'LEGAL_GUARDIAN' | 'OTHER'

export interface Address {
  postalCode: string | null
  street: string | null
  number: string | null
  complement: string | null
  neighborhood: string | null
  city: string | null
  state: string | null
}

export interface AddressInput {
  postalCode?: string
  street?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
}

export interface Guardian {
  id: string
  fullName: string
  cpf: string | null
  email: string | null
  phone: string | null
  address: Address | null
  createdAt: string
  updatedAt: string
}

export interface GuardianInput {
  fullName: string
  cpf?: string
  email?: string
  phone?: string
  address?: AddressInput
}

// Responsável obrigatório no cadastro do paciente: relação + consentimento, além do contato.
export interface PrimaryGuardianInput {
  fullName: string
  cpf?: string
  email?: string
  phone: string
  address?: AddressInput
  relationship: Relationship
  consentTermVersion: string
}

export interface GuardianLink {
  id: string
  guardianId: string
  guardianName: string
  relationship: Relationship
  consentTermVersion: string
  consentGrantedAt: string
}

export interface CreateGuardianLinkInput {
  guardianId: string
  relationship: Relationship
  consentTermVersion: string
}

// --- Administração (ADMIN) ---

export interface AdminUser {
  id: string
  name: string
  email: string
  roles: Role[]
  active: boolean
  mfaEnabled: boolean
  createdAt: string
}

export interface CreateUserInput {
  name: string
  email: string
  password: string
  roles: Role[]
}

// --- Financeiro (billing) ---

// Categoria do tipo de atendimento — dá cor/rótulo e agrupa relatórios.
export type ServiceTypeKind =
  | 'CONSULTATION'
  | 'URGENT'
  | 'RETURN'
  | 'PROCEDURE'
  | 'TELEMEDICINE'
  | 'OTHER'

// Item da tabela de preços da clínica. Valores monetários em número (reais), nunca string.
export interface ServiceType {
  id: string
  name: string
  description: string | null
  price: number
  kind: ServiceTypeKind
  active: boolean
}

export interface CreateServiceTypeInput {
  name: string
  description?: string
  price: number
  kind: ServiceTypeKind
}

export type UpdateServiceTypeInput = CreateServiceTypeInput

export type ChargeStatus = 'PENDING' | 'PAID' | 'CANCELLED'

export type PaymentMethod =
  | 'PIX'
  | 'CREDIT_CARD'
  | 'DEBIT_CARD'
  | 'CASH'
  | 'BANK_TRANSFER'
  | 'HEALTH_INSURANCE'

// Conta a receber. receiptId/receiptNumber vêm preenchidos quando já há recibo (cobrança paga).
export interface Charge {
  id: string
  patientId: string
  patientName: string
  appointmentId: string | null
  serviceTypeId: string | null
  description: string
  amount: number
  status: ChargeStatus
  paymentMethod: PaymentMethod | null
  installments: number | null
  paidAt: string | null
  payerName: string | null
  payerDocument: string | null
  notes: string | null
  receiptId: string | null
  receiptNumber: number | null
  createdAt: string
}

export interface CreateChargeInput {
  patientId: string
  serviceTypeId?: string
  description: string
  amount: number
  notes?: string
}

export interface RegisterPaymentInput {
  method: PaymentMethod
  paidAt?: string
  payerName?: string
  payerDocument?: string
  // Parcelas no cartão de crédito (1 = à vista, até 12x). Ignorado nas demais formas.
  installments?: number
}

// Números do painel numa janela de tempo.
export interface BillingSummary {
  from: string
  to: string
  received: number
  pending: number
  receivedCount: number
  averageTicket: number
}

// Recibo fiscal (snapshots do momento da emissão). voidedAt preenchido quando estornado.
export interface Receipt {
  id: string
  number: number
  issuedAt: string
  amount: number
  description: string
  patientName: string
  payerName: string | null
  payerDocument: string | null
  paymentMethod: PaymentMethod | null
  installments: number | null
  clinicName: string
  clinicCnpj: string | null
  clinicAddress: string | null
  clinicPhone: string | null
  issuerName: string | null
  issuerRegistration: string | null
  voidedAt: string | null
}

// Dados fiscais da clínica exibidos no recibo (nome obrigatório; o resto opcional).
export interface ClinicBillingProfile {
  name: string
  cnpj: string | null
  address: string | null
  phone: string | null
  issuerName: string | null
  issuerRegistration: string | null
}

export interface UpdateClinicBillingProfileInput {
  cnpj?: string
  address?: string
  phone?: string
  issuerName?: string
  issuerRegistration?: string
}

export interface AuditEntry {
  id: string
  seq: number
  occurredAt: string
  actorEmail: string | null
  action: string
  httpMethod: string | null
  path: string | null
  statusCode: number | null
  ip: string | null
}

// --- Fase E: a família registra em casa (RN-15) ---

// WEIGHT/FEVER/SLEEP carregam valor numérico (kg, °C, horas); os demais são relato em texto.
export type DailyRecordType =
  | 'WEIGHT'
  | 'FEVER'
  | 'SYMPTOM'
  | 'SLEEP'
  | 'FEEDING'
  | 'DIAPER'
  | 'NOTE'

// Registro do diário de casa. Sempre atribuído ao responsável; o médico apenas revisa.
export interface DailyRecord {
  id: string
  type: DailyRecordType
  value: number | null
  note: string | null
  recordedAt: string
  guardianName: string
  reviewedAt: string | null
  reviewedByName: string | null
  createdAt: string
}

export interface CreateDailyRecordInput {
  type: DailyRecordType
  value?: number
  note?: string
  recordedAt: string
}

// Triagem pré-consulta: motivo + questionário curto que pré-preenche a consulta.
export interface Triage {
  id: string
  appointmentId: string
  mainComplaint: string
  symptoms: string | null
  startedDaysAgo: number | null
  medications: string | null
  questions: string | null
  guardianName: string
  updatedAt: string
}

export interface SaveTriageInput {
  mainComplaint: string
  symptoms?: string
  startedDaysAgo?: number
  medications?: string
  questions?: string
}

// --- Web Push do app da família (lembretes no celular) ---

// Chave pública VAPID do servidor (applicationServerKey do PushManager.subscribe).
export interface PushPublicKey {
  publicKey: string
}

// Inscrição gerada pelo navegador: endpoint do serviço de push + chaves de cifra (RFC 8291).
export interface CreatePushSubscriptionInput {
  endpoint: string
  p256dh: string
  auth: string
}
