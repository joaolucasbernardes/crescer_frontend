import { expect, test } from '@playwright/test'
import { PATIENT_ID, json, loginAs, mockPatientBase } from './support'

// Fluxo crítico do RN-15: o preparo (triagem) que a família preencheu no app aparece para o médico
// junto do agendamento — com a origem explícita, pois é relato não validado.
test('preparo da família aparece no agendamento para o médico', async ({ page }) => {
  await loginAs(page)
  await mockPatientBase(page)

  const appointment = {
    id: 'a1',
    patientId: PATIENT_ID,
    patientName: 'Ana Lima',
    scheduledAt: '2026-07-20T14:00:00Z',
    reason: 'Retorno',
    status: 'SCHEDULED',
    modality: 'IN_PERSON',
    professionalId: null,
    professionalName: null,
    serviceTypeId: null,
    serviceName: null,
    servicePrice: null,
    telemedicineStatus: null,
    createdAt: '2026-07-01T00:00:00Z',
  }
  const triage = {
    id: 't1',
    appointmentId: 'a1',
    mainComplaint: 'Tosse seca à noite',
    symptoms: 'Piora ao deitar; sem febre.',
    startedDaysAgo: 3,
    medications: 'Soro fisiológico nasal',
    questions: 'Pode dar mel?',
    guardianName: 'Maria Souza',
    updatedAt: '2026-07-18T21:00:00Z',
  }

  await page.route(`**/api/v1/patients/${PATIENT_ID}/appointments`, (route) =>
    route.fulfill(json([appointment])),
  )
  await page.route('**/api/v1/billing/service-types*', (route) => route.fulfill(json([])))
  await page.route(`**/api/v1/patients/${PATIENT_ID}/doctors`, (route) => route.fulfill(json([])))
  await page.route(
    `**/api/v1/patients/${PATIENT_ID}/appointments/${appointment.id}/triage`,
    (route) => route.fulfill(json(triage)),
  )

  await page.goto(`/patients/${PATIENT_ID}?tab=appointments`)
  await expect(page.getByText('Retorno')).toBeVisible()

  await page.getByRole('button', { name: 'Preparo da família' }).click()

  // O preparo aparece completo, com a autoria e o aviso de relato não validado (RN-15).
  await expect(page.getByText('Tosse seca à noite')).toBeVisible()
  await expect(page.getByText('há 3 dias')).toBeVisible()
  await expect(page.getByText('Pode dar mel?')).toBeVisible()
  await expect(page.getByText(/Informado por Maria Souza/)).toBeVisible()
})
