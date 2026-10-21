import { PATIENT_ID, expect, json, loginAs, mockPatientBase, test } from './support'

// PNG 1×1 válido.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

/** PDF mínimo de uma página (um retângulo), com a tabela xref calculada. */
function minimalPdf(): Buffer {
  const content = '0.2 0.4 0.8 rg 20 20 160 160 re f'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ]
  let body = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = body.length
    body += `${i + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  body += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(body, 'latin1')
}

// Visualizador de anexos: abre a imagem, avança para o PDF (renderizado pelo pdf.js no navegador)
// e fecha pelo teclado.
test('visualizador abre imagem e PDF e navega entre os anexos', async ({ page }) => {
  await loginAs(page)
  await mockPatientBase(page)

  const files = [
    {
      id: 'f1',
      fileName: 'raio-x.png',
      contentType: 'image/png',
      sizeBytes: PNG.length,
      uploadedById: 'u1',
      createdAt: '2026-07-09T12:59:00Z',
    },
    {
      id: 'f2',
      fileName: 'laudo.pdf',
      contentType: 'application/pdf',
      sizeBytes: 0,
      uploadedById: 'u1',
      createdAt: '2026-07-10T09:00:00Z',
    },
  ]
  const contents: Record<string, Buffer> = { f1: PNG, f2: minimalPdf() }

  await page.route(`**/api/v1/patients/${PATIENT_ID}/attachments`, (route) =>
    route.fulfill(json(files)),
  )
  await page.route(`**/api/v1/patients/${PATIENT_ID}/attachments/*/content`, (route) => {
    const id = route.request().url().split('/attachments/')[1]!.split('/')[0]!
    const file = files.find((f) => f.id === id)!
    return route.fulfill({ status: 200, contentType: file.contentType, body: contents[id] })
  })

  await page.goto(`/patients/${PATIENT_ID}?tab=attachments`)
  await page.getByRole('button', { name: 'Ver', exact: true }).first().click()

  const viewer = page.getByRole('dialog', { name: 'raio-x.png' })
  await expect(viewer).toBeVisible()
  await expect(viewer.getByRole('img', { name: 'raio-x.png' })).toBeVisible()
  await expect(viewer.getByText('1 de 2')).toBeVisible()

  // Seta → próximo anexo: o PDF é desenhado num canvas pelo pdf.js.
  await page.keyboard.press('ArrowRight')
  const pdfViewer = page.getByRole('dialog', { name: 'laudo.pdf' })
  await expect(pdfViewer.getByRole('img', { name: 'Página 1 de 1' })).toBeVisible()
  await expect
    .poll(() => pdfViewer.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).width))
    .toBeGreaterThan(0)
  await expect(pdfViewer.getByText('1 / 1')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
