import { expect, test } from '@playwright/test'
import { PATIENT_ID, json, loginAs, mockPatientBase } from './support'

// Fluxo crítico: registrar uma consulta no prontuário (aba Prontuário). Verifica o formulário,
// o payload enviado e a linha do tempo atualizada após salvar.
test('registrar consulta adiciona à linha do tempo do prontuário', async ({ page }) => {
  await loginAs(page)
  await mockPatientBase(page)

  type StoredConsultation = {
    id: string
    type: string
    occurredAt: string
    chiefComplaint: string | null
    createdAt: string
  }
  const consultations: StoredConsultation[] = []
  let createPayload: Record<string, unknown> | null = null

  await page.route(`**/api/v1/patients/${PATIENT_ID}/consultations*`, (route) => {
    if (route.request().method() === 'POST') {
      createPayload = route.request().postDataJSON() as Record<string, unknown>
      const created: StoredConsultation = {
        id: 'c1',
        type: String(createPayload.type),
        occurredAt: String(createPayload.occurredAt),
        chiefComplaint: (createPayload.chiefComplaint as string) ?? null,
        createdAt: new Date().toISOString(),
      }
      consultations.unshift(created)
      return route.fulfill(json(created, 201))
    }
    return route.fulfill(
      json({
        content: consultations,
        page: 0,
        size: 20,
        totalElements: consultations.length,
        totalPages: 1,
      }),
    )
  })

  await page.goto(`/patients/${PATIENT_ID}?tab=records`)
  await expect(page.getByText('Nenhuma consulta registrada ainda.')).toBeVisible()

  await page.getByRole('button', { name: 'Nova consulta' }).click()
  await page.fill('#complaint', 'Febre há 2 dias')
  await page.getByRole('button', { name: 'Salvar consulta' }).click()

  // A consulta aparece na linha do tempo e o payload respeitou o formulário.
  await expect(page.getByText('Febre há 2 dias')).toBeVisible()
  await expect(page.getByText('Puericultura').first()).toBeVisible()
  expect(createPayload).not.toBeNull()
  expect(createPayload!.type).toBe('PUERICULTURA')
  expect(createPayload!.chiefComplaint).toBe('Febre há 2 dias')
})
