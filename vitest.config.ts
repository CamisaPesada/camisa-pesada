// Testes de unidade (logica pura do jogo). Rode com: npm run test:unidade
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Varios testes simulam centenas de jogos: a maquina do GitHub e mais lenta que a local
    testTimeout: 60_000,
    // Por padrao o Vitest entrega CSS vazio; o teste de contraste (src/lib/tema.test.ts)
    // precisa ler o texto real do index.css via "?raw".
    css: { include: [/index\.css/] },
  },
})
