// Testes de unidade (logica pura do jogo). Rode com: npm run test:unidade
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
