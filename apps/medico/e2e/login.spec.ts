import { expect, test } from '@playwright/test'

// Fluxo crítico: login sem MFA leva o médico à lista de pacientes. A API é simulada via route,
// então o teste cobre o comportamento da SPA (estado, guarda de rota e navegação) isoladamente.
test('login leva à lista de pacientes', async ({ page }) => {
  await page.route('**/api/v1/auth/login', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'AUTHENTICATED',
        tokens: {
          accessToken: 'fake-access',
          refreshToken: 'fake-refresh',
          tokenType: 'Bearer',
          expiresIn: 900,
        },
      }),
    }),
  )

  await page.route('**/api/v1/patients*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        content: [
          {
            id: '11111111-1111-1111-1111-111111111111',
            fullName: 'Ana Lima',
            birthDate: '2022-01-10',
            sex: 'FEMALE',
            createdAt: '2024-01-01T00:00:00Z',
            updatedAt: '2024-01-01T00:00:00Z',
          },
        ],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      }),
    }),
  )

  await page.goto('/login')
  await page.fill('#email', 'medico@crescer.local')
  await page.fill('#password', 'senha-de-teste')
  await page.click('button[type="submit"]')

  await expect(page).toHaveURL(/\/patients$/)
  await expect(page.getByText('Ana Lima')).toBeVisible()
})
