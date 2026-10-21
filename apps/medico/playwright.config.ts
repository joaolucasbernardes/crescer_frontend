import { defineConfig, devices } from '@playwright/test'

// E2E dos fluxos críticos da SPA. A API é interceptada nos testes (sem backend real); o servidor
// web apenas serve o build de produção.
//
// E2E_BASE_URL aponta os testes para um artefato já servido — no CI, a imagem Nginx que vai para
// o ar — em vez do `vite preview`. Assim o teste cobre também o que só o servidor de produção
// decide (tipos MIME, cache, rotas do SPA).
const externalBaseURL = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: externalBaseURL ?? 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: externalBaseURL
    ? undefined
    : {
        command: 'npm run preview',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
})
