import { expect, test } from '@playwright/test'
import { PATIENT_ID, json, loginAs, mockPatientBase } from './support'

// Fluxo crítico: plotar a curva de crescimento (RN-05/06). O resumo do paciente carrega as séries
// e as referências OMS, desenha o gráfico e, ao registrar uma medida nova, replota com ela.
test('registrar medida replota a curva de peso', async ({ page }) => {
  await loginAs(page)
  await mockPatientBase(page)

  type StoredMeasurement = {
    id: string
    type: string
    value: number
    measuredOn: string
    ageDays: number
    zScore: number | null
    percentile: number | null
    classification: string | null
    origin: string
  }
  const weightSeries: StoredMeasurement[] = [
    {
      id: 'm1',
      type: 'WEIGHT',
      value: 6.1,
      measuredOn: '2022-07-10',
      ageDays: 181,
      zScore: 0.1,
      percentile: 54,
      classification: 'NORMAL',
      origin: 'CLINIC',
    },
  ]
  let createPayload: Record<string, unknown> | null = null

  const weightReference = {
    type: 'WEIGHT',
    sex: 'FEMALE',
    lines: [3, 50, 97].map((percentile) => ({
      percentile,
      points: [
        { ageDays: 0, value: 2.4 + percentile / 50 },
        { ageDays: 730, value: 9 + percentile / 20 },
      ],
    })),
  }
  const emptyReference = (type: string) => ({ type, sex: 'FEMALE', lines: [] })

  // Um handler para tudo de /measurements: séries por tipo, referência OMS, lista e criação.
  await page.route(`**/api/v1/patients/${PATIENT_ID}/measurements**`, (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const type = url.searchParams.get('type')

    if (request.method() === 'POST') {
      createPayload = request.postDataJSON() as Record<string, unknown>
      weightSeries.push({
        id: 'm2',
        type: 'WEIGHT',
        value: Number(createPayload.value),
        measuredOn: String(createPayload.measuredOn),
        ageDays: 360,
        zScore: 0.4,
        percentile: 62,
        classification: 'NORMAL',
        origin: 'CLINIC',
      })
      return route.fulfill(json(weightSeries[weightSeries.length - 1], 201))
    }
    if (url.pathname.endsWith('/reference')) {
      return route.fulfill(json(type === 'WEIGHT' ? weightReference : emptyReference(type ?? '')))
    }
    if (type) {
      return route.fulfill(json(type === 'WEIGHT' ? weightSeries : []))
    }
    return route.fulfill(json(weightSeries))
  })

  await page.goto(`/patients/${PATIENT_ID}`)

  // A curva de peso desenhou (canvas) e o tile mostra a última medida com percentil.
  await expect(page.getByText('6.1 kg').first()).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(1)
  await expect(page.getByText('Sem medidas registradas para esta curva.')).toHaveCount(3)

  // Registra uma medida nova e espera a curva/tile replotarem com ela.
  await page.getByRole('button', { name: 'Registrar medida' }).click()
  await page.fill('#mvalue', '7.2')
  await page.getByRole('button', { name: 'Salvar medida' }).click()

  await expect(page.getByText('7.2 kg').first()).toBeVisible()
  expect(createPayload).not.toBeNull()
  expect(createPayload!.type).toBe('WEIGHT')
  expect(createPayload!.value).toBe(7.2)
})
