import { expect, test } from '@playwright/test'
import { PATIENT_ID, json, loginAs, mockPatientBase } from './support'

// Fluxo crítico do RN-15: o que a família registrou em casa chega ao prontuário como "informado
// pelo responsável" e o médico carimba a revisão (sem editar o relato).
test('diário de casa: médico revisa um registro informado pela família', async ({ page }) => {
  await loginAs(page)
  await mockPatientBase(page)

  const entry = {
    id: 'r1',
    type: 'WEIGHT',
    value: 8.4,
    note: null as string | null,
    recordedAt: '2026-07-14T09:00:00Z',
    guardianName: 'Maria Souza',
    reviewedAt: null as string | null,
    reviewedByName: null as string | null,
    createdAt: '2026-07-14T09:00:00Z',
  }

  await page.route(`**/api/v1/patients/${PATIENT_ID}/diary`, (route) =>
    route.fulfill(json([entry])),
  )
  await page.route(`**/api/v1/patients/${PATIENT_ID}/diary/${entry.id}/review`, (route) => {
    entry.reviewedAt = new Date().toISOString()
    entry.reviewedByName = 'Dra. Camila'
    return route.fulfill(json(entry))
  })

  await page.goto(`/patients/${PATIENT_ID}?tab=diary`)

  // O registro chega com a autoria da família e pendente de revisão.
  await expect(page.getByText('informado por Maria Souza')).toBeVisible()
  await expect(page.getByText('1 sem revisão')).toBeVisible()

  await page.getByRole('button', { name: 'Marcar como revisado' }).click()

  // O carimbo de revisão substitui a pendência.
  await expect(page.getByText('Revisado', { exact: true })).toBeVisible()
  await expect(page.getByText('1 sem revisão')).toHaveCount(0)
})
