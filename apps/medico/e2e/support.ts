import type { Page, Route } from '@playwright/test'

// Utilitários compartilhados dos E2E: sessão falsa (JWT sem assinatura, suficiente para a SPA ler
// os papéis) e as respostas base que o prontuário sempre carrega. A API é simulada via route — os
// testes cobrem o comportamento da SPA (formulários, estado, navegação), não o backend.

export const PATIENT_ID = '11111111-1111-1111-1111-111111111111'
export const DOCTOR_ID = '22222222-2222-2222-2222-222222222222'

export const patient = {
  id: PATIENT_ID,
  fullName: 'Ana Lima',
  birthDate: '2022-01-10',
  sex: 'FEMALE',
  archived: false,
  archivedAt: null,
  archivedReason: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

export function json(body: unknown, status = 200) {
  return { status, contentType: 'application/json', body: JSON.stringify(body) }
}

/** JWT de mentira (sem assinatura válida): a SPA só decodifica o payload para ler os papéis. */
export function fakeJwt(roles: string[]): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const header = encode({ alg: 'none', typ: 'JWT' })
  const payload = encode({
    sub: DOCTOR_ID,
    email: 'medico@crescer.local',
    roles,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })
  return `${header}.${payload}.assinatura`
}

/** Entra como usuário já autenticado (grava os tokens antes de a SPA carregar). */
export async function loginAs(page: Page, roles: string[] = ['MEDICO']) {
  const token = fakeJwt(roles)
  await page.addInitScript(
    ([accessToken]) => {
      localStorage.setItem('crescer.accessToken', accessToken)
      localStorage.setItem('crescer.refreshToken', 'fake-refresh')
    },
    [token],
  )
}

/** Chamadas que o prontuário do paciente sempre faz ao abrir (cabeçalho + alertas). */
export async function mockPatientBase(page: Page) {
  await page.route(`**/api/v1/patients/${PATIENT_ID}`, (route: Route) =>
    route.fulfill(json(patient)),
  )
  await page.route(`**/api/v1/patients/${PATIENT_ID}/allergies`, (route: Route) =>
    route.fulfill(json([])),
  )
  await page.route(`**/api/v1/patients/${PATIENT_ID}/messages/unread-count`, (route: Route) =>
    route.fulfill(json({ count: 0 })),
  )
}
