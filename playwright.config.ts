// Testes de tela (ponta a ponta): sobem o jogo ja compilado e jogam como um usuario real.
// Rode com: npm run test:telas
import { defineConfig, devices } from '@playwright/test'

const PORTA = 4173
const noCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: 'testes/e2e',
  fullyParallel: true,
  forbidOnly: noCI,
  retries: noCI ? 1 : 0,
  reporter: noCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORTA}`,
    trace: noCI ? 'retain-on-failure' : 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 } }, testIgnore: /celular/ },
    { name: 'celular', use: { ...devices['iPhone 13'], browserName: 'chromium' }, testMatch: /celular/ },
  ],
  webServer: {
    // Testa o build de producao em Modo Local (sem Supabase): nunca toca no banco real
    command: `npm run build && npx vite preview --port ${PORTA} --strictPort`,
    url: `http://localhost:${PORTA}`,
    reuseExistingServer: !noCI,
    timeout: 180_000,
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
})
