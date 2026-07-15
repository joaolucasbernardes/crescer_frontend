import { expect, test } from '@playwright/test'
import { PATIENT_ID, json, loginAs, mockPatientBase } from './support'

// Fluxo crítico: registrar uma dose aplicada (RN-08/10). Busca a vacina no catálogo, salva com a
// rastreabilidade (lote) e espera a situação vacinal recalculada.
test('registrar dose atualiza a situação vacinal', async ({ page }) => {
  await loginAs(page)
  await mockPatientBase(page)

  const catalog = [
    {
      id: 'v1',
      code: 'BCG',
      name: 'BCG',
      manufacturer: 'Fiocruz',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
  ]
  const statusLine = {
    vaccineCode: 'BCG',
    vaccineName: 'BCG',
    doseNumber: 1,
    dueDate: '2022-01-11',
    status: 'OVERDUE',
    appliedOn: null as string | null,
  }
  type StoredDose = {
    id: string
    vaccineCode: string
    doseNumber: number
    appliedOn: string
    lot: string | null
    manufacturer: string | null
    applicator: string | null
    createdAt: string
  }
  const applied: StoredDose[] = []
  let createPayload: Record<string, unknown> | null = null

  await page.route('**/api/v1/vaccines/catalog', (route) => route.fulfill(json(catalog)))
  await page.route(`**/api/v1/patients/${PATIENT_ID}/vaccines/status`, (route) =>
    route.fulfill(json([statusLine])),
  )
  await page.route(`**/api/v1/patients/${PATIENT_ID}/vaccines`, (route) => {
    if (route.request().method() === 'POST') {
      createPayload = route.request().postDataJSON() as Record<string, unknown>
      const dose: StoredDose = {
        id: 'd1',
        vaccineCode: String(createPayload.vaccineCode),
        doseNumber: Number(createPayload.doseNumber),
        appliedOn: String(createPayload.appliedOn),
        lot: (createPayload.lot as string) ?? null,
        manufacturer: (createPayload.manufacturer as string) ?? null,
        applicator: null,
        createdAt: new Date().toISOString(),
      }
      applied.push(dose)
      // A dose aplicada recalcula a situação (RN-08): a linha em atraso vira aplicada.
      statusLine.status = 'APPLIED'
      statusLine.appliedOn = dose.appliedOn
      return route.fulfill(json(dose, 201))
    }
    return route.fulfill(json(applied))
  })

  await page.goto(`/patients/${PATIENT_ID}?tab=vaccines`)

  // Situação inicial: BCG em atraso.
  await expect(page.getByText('Atrasada').first()).toBeVisible()

  // Registra a dose: escolhe no catálogo e salva com lote.
  await page.getByRole('button', { name: 'Registrar dose' }).click()
  await page.fill('#vac-search', 'BCG')
  await page.getByRole('button', { name: /BCG/ }).first().click()
  await page.fill('#vac-lot', 'L123')
  await page.getByRole('button', { name: 'Salvar dose' }).click()

  // A dose aparece com rastreabilidade e a situação recalculada.
  await expect(page.getByText('1ª dose')).toBeVisible()
  await expect(page.getByText('Lote L123')).toBeVisible()
  await expect(page.getByText('Aplicada', { exact: true }).first()).toBeVisible()
  expect(createPayload).not.toBeNull()
  expect(createPayload!.vaccineCode).toBe('BCG')
  expect(createPayload!.doseNumber).toBe(1)
  expect(createPayload!.lot).toBe('L123')
})
