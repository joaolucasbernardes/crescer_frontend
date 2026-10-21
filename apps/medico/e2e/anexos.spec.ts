import type { Page, Route } from '@playwright/test'
import { PATIENT_ID, expect, json, loginAs, mockPatientBase, test } from './support'

// =============================================================================================
// Visualizador de anexos — E2E no navegador real (Chromium), com o pdf.js de verdade. A API é
// simulada por rota; o resto (build, worker do PDF, decodificadores, teclado, foco) é o real.
// Com E2E_BASE_URL apontando para a imagem Nginx, a mesma suíte valida o artefato de produção.
// =============================================================================================

const MB = 1024 * 1024
const ATTACHMENTS = `**/api/v1/patients/${PATIENT_ID}/attachments`

// PNG 1×1 válido.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

/** PDF mínimo válido com N páginas (um retângulo por página) e a tabela xref calculada. */
function pdfWithPages(pages: number): Buffer {
  const content = '0.2 0.4 0.8 rg 20 20 160 160 re f'
  const pageIds = Array.from({ length: pages }, (_, i) => 3 + i * 2)
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages} >>`,
  ]
  for (const id of pageIds) {
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents ${id + 1} 0 R >>`)
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  }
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

type FileSpec = { id: string; fileName: string; contentType: string; body: Buffer }

function meta(file: FileSpec) {
  return {
    id: file.id,
    fileName: file.fileName,
    contentType: file.contentType,
    sizeBytes: file.body.length,
    uploadedById: 'u1',
    createdAt: '2026-07-09T12:59:00Z',
  }
}

const laudo: FileSpec = {
  id: 'f1',
  fileName: 'laudo.pdf',
  contentType: 'application/pdf',
  body: pdfWithPages(2),
}
const foto: FileSpec = { id: 'f2', fileName: 'raio-x.png', contentType: 'image/png', body: PNG }
const video: FileSpec = {
  id: 'f3',
  fileName: 'crise.mp4',
  contentType: 'video/mp4',
  body: Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]), // só o cabeçalho: não reproduz
}
const pacote: FileSpec = {
  id: 'f4',
  fileName: 'exames.zip',
  contentType: 'application/zip',
  body: Buffer.from('PK'),
}

/**
 * Abre a aba Anexos com a lista dada. `content` permite trocar a resposta de um arquivo (erro,
 * atraso, conteúdo corrompido) para os cenários de resiliência.
 */
async function openAttachments(
  page: Page,
  files: FileSpec[],
  content?: (file: FileSpec, route: Route) => Promise<void> | void,
) {
  await loginAs(page)
  await mockPatientBase(page)
  await page.route(ATTACHMENTS, (route) => route.fulfill(json(files.map(meta))))
  await page.route(`${ATTACHMENTS}/*/content`, async (route) => {
    const id = route.request().url().split('/attachments/')[1]!.split('/')[0]!
    const file = files.find((f) => f.id === id)!
    if (content) return content(file, route)
    return route.fulfill({ status: 200, contentType: file.contentType, body: file.body })
  })
  await page.goto(`/patients/${PATIENT_ID}?tab=attachments`)
}

function verButtons(page: Page) {
  return page.getByRole('button', { name: 'Ver', exact: true })
}

// ---------------------------------------------------------------------------------------------
// 1. Cada tipo de arquivo abre no palco certo.
// ---------------------------------------------------------------------------------------------
test.describe('abre cada tipo de arquivo', () => {
  test('PDF de 2 páginas: desenhado pelo pdf.js, com navegação de página', async ({ page }) => {
    await openAttachments(page, [laudo])
    await verButtons(page).first().click()

    const viewer = page.getByRole('dialog', { name: 'laudo.pdf' })
    await expect(viewer.getByRole('img', { name: 'Página 1 de 2' })).toBeVisible()
    // O canvas só ganha largura quando o pdf.js realmente desenhou a página.
    await expect
      .poll(() =>
        viewer
          .locator('canvas')
          .first()
          .evaluate((c) => (c as HTMLCanvasElement).width),
      )
      .toBeGreaterThan(0)
    await expect(viewer.getByText('1 / 2')).toBeVisible()

    await viewer.getByRole('button', { name: /Próxima página/ }).click()
    await expect(viewer.getByText('2 / 2')).toBeVisible()
    await expect(viewer.getByRole('button', { name: /Próxima página/ })).toBeDisabled()
  })

  test('imagem: zoom pelos botões e pelo teclado', async ({ page }) => {
    await openAttachments(page, [foto])
    await verButtons(page).first().click()

    const viewer = page.getByRole('dialog', { name: 'raio-x.png' })
    await expect(viewer.getByRole('img', { name: 'raio-x.png' })).toBeVisible()
    await expect(viewer.getByText('100%')).toBeVisible()

    await viewer.getByRole('button', { name: /Aumentar zoom/ }).click()
    await expect(viewer.getByText('125%')).toBeVisible()
    await page.keyboard.press('0')
    await expect(viewer.getByText('100%')).toBeVisible()
  })

  test('vídeo que o navegador não reproduz: orienta a baixar', async ({ page }) => {
    await openAttachments(page, [video])
    await verButtons(page).first().click()

    const viewer = page.getByRole('dialog', { name: 'crise.mp4' })
    await expect(viewer.getByText(/não consegue reproduzir o arquivo/)).toBeVisible()
    await expect(viewer.getByRole('button', { name: 'Baixar arquivo' })).toBeVisible()
  })

  test('tipo sem pré-visualização: não baixa o binário e oferece o download', async ({ page }) => {
    let fetched = false
    await openAttachments(page, [pacote], (file, route) => {
      fetched = true
      return route.fulfill({ status: 200, contentType: file.contentType, body: file.body })
    })
    await verButtons(page).first().click()

    await expect(page.getByText('Não há pré-visualização para este tipo de arquivo')).toBeVisible()
    expect(fetched).toBe(false)
  })
})

// ---------------------------------------------------------------------------------------------
// 2. Teclado e foco (acessibilidade): foco preso no diálogo, setas entre arquivos, Esc fecha e
//    o foco volta ao botão que abriu.
// ---------------------------------------------------------------------------------------------
test.describe('teclado e foco', () => {
  test('Tab não sai do diálogo', async ({ page }) => {
    await openAttachments(page, [foto, laudo])
    await verButtons(page).first().click()
    const viewer = page.getByRole('dialog')
    await expect(viewer.getByRole('button', { name: /Fechar/ })).toBeFocused()

    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      expect(await viewer.evaluate((d) => d.contains(document.activeElement))).toBe(true)
    }
  })

  test('setas navegam entre os arquivos com volta ao início', async ({ page }) => {
    await openAttachments(page, [foto, laudo])
    await verButtons(page).first().click()

    await expect(page.getByRole('dialog', { name: 'raio-x.png' })).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('dialog', { name: 'laudo.pdf' })).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('dialog', { name: 'raio-x.png' })).toBeVisible()
  })

  test('Esc fecha e devolve o foco ao "Ver" que abriu', async ({ page }) => {
    await openAttachments(page, [foto, laudo])
    const second = verButtons(page).nth(1)
    await second.click()

    await page.keyboard.press('Escape')

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(second).toBeFocused()
  })
})

// ---------------------------------------------------------------------------------------------
// 3. Resiliência: erro de rede com recuperação, PDF corrompido e carregamento lento.
// ---------------------------------------------------------------------------------------------
test.describe('resiliência', () => {
  test('falha no download → "Tentar de novo" recupera', async ({ page }) => {
    let attempts = 0
    await openAttachments(page, [foto], (file, route) => {
      attempts += 1
      return attempts === 1
        ? route.fulfill({ status: 500, body: '' })
        : route.fulfill({ status: 200, contentType: file.contentType, body: file.body })
    })
    await verButtons(page).first().click()

    const viewer = page.getByRole('dialog')
    await expect(viewer.getByText(/Não foi possível carregar o arquivo/)).toBeVisible()
    await viewer.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(viewer.getByRole('img', { name: 'raio-x.png' })).toBeVisible()
  })

  test('PDF corrompido → mensagem clara, com download como alternativa', async ({ page }) => {
    const corrompido = { ...laudo, body: Buffer.from('isto não é um pdf') }
    await openAttachments(page, [corrompido])
    await verButtons(page).first().click()

    const viewer = page.getByRole('dialog')
    await expect(viewer.getByText('Não foi possível abrir este PDF.')).toBeVisible()
    await expect(viewer.getByRole('button', { name: 'Baixar', exact: true }).last()).toBeVisible()
  })

  test('resposta lenta mostra o carregamento até o arquivo chegar', async ({ page }) => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    await openAttachments(page, [laudo], async (file, route) => {
      await gate
      await route.fulfill({ status: 200, contentType: file.contentType, body: file.body })
    })
    await verButtons(page).first().click()

    await expect(page.getByText('Carregando o PDF…')).toBeVisible()
    release()
    await expect(page.getByRole('img', { name: 'Página 1 de 2' })).toBeVisible()
  })
})

// ---------------------------------------------------------------------------------------------
// 4. Download pelo visualizador: o arquivo salvo tem o nome original.
// ---------------------------------------------------------------------------------------------
test('download pelo visualizador mantém o nome original', async ({ page }) => {
  await openAttachments(page, [laudo])
  await verButtons(page).first().click()
  const viewer = page.getByRole('dialog')
  await expect(viewer.getByRole('img', { name: 'Página 1 de 2' })).toBeVisible()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    viewer
      .getByRole('button', { name: /Baixar/ })
      .first()
      .click(),
  ])

  expect(download.suggestedFilename()).toBe('laudo.pdf')
})

// ---------------------------------------------------------------------------------------------
// 5. Upload: o teto por tipo é checado antes de enviar (nenhuma requisição sai); um envio válido
//    vai à API e a lista se atualiza.
// ---------------------------------------------------------------------------------------------
test.describe('upload', () => {
  test('arquivo acima do teto é recusado sem enviar nada', async ({ page }) => {
    const posts: string[] = []
    page.on('request', (r) => r.method() === 'POST' && posts.push(r.url()))
    await openAttachments(page, [laudo])

    await page.locator('input[type="file"]').setInputFiles({
      name: 'grande.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(10 * MB + 1),
    })

    await expect(page.getByText(/o máximo para este tipo é 10 MB/)).toBeVisible()
    expect(posts.filter((url) => url.includes('/attachments'))).toEqual([])
  })

  test('envio válido chega à API e o arquivo aparece na lista', async ({ page }) => {
    const files = [laudo]
    await openAttachments(page, files)
    await page.route(ATTACHMENTS, async (route) => {
      if (route.request().method() === 'POST') {
        files.push(foto)
        return route.fulfill(json(meta(foto), 201))
      }
      return route.fulfill(json(files.map(meta)))
    })

    await page.locator('input[type="file"]').setInputFiles({
      name: 'raio-x.png',
      mimeType: 'image/png',
      buffer: PNG,
    })

    await expect(page.getByText('raio-x.png')).toBeVisible()
  })
})

// ---------------------------------------------------------------------------------------------
// 6. Celular: o PDF cabe na largura da tela e os controles ficam visíveis.
// ---------------------------------------------------------------------------------------------
test('no celular, o PDF se ajusta à largura e os controles cabem na tela', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openAttachments(page, [laudo])
  await verButtons(page).first().click()

  const firstPage = page.getByRole('img', { name: 'Página 1 de 2' })
  await expect(firstPage).toBeVisible()
  const box = await firstPage.boundingBox()
  expect(box!.width).toBeLessThanOrEqual(390)
  await expect(page.getByRole('button', { name: /Aumentar zoom/ })).toBeInViewport()
})

// ---------------------------------------------------------------------------------------------
// 7. Regressão do artefato servido: o worker do pdf.js (.mjs) precisa sair como JavaScript e os
//    decodificadores como WebAssembly — foi o tipo errado do .mjs no Nginx que impediu todo PDF
//    de abrir em produção, sem nenhum teste perceber (o vite preview acertava o tipo).
// ---------------------------------------------------------------------------------------------
test('o servidor entrega o worker do PDF como JavaScript e os decodificadores como WASM', async ({
  page,
}) => {
  await openAttachments(page, [laudo])
  const worker = page.waitForResponse((r) => /pdf\.worker[^/]*\.mjs$/.test(r.url()))
  await verButtons(page).first().click()

  expect((await worker).headers()['content-type']).toMatch(/javascript/)
  const wasm = await page.request.get('/pdfjs/wasm/openjpeg.wasm')
  expect(wasm.status()).toBe(200)
  expect(wasm.headers()['content-type']).toBe('application/wasm')
})
