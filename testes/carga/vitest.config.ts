// Teste de carga com 6 tecnicos (pedido do dono em 2026-12-28): so roda pela automacao
// .github/workflows/carga.yml, que baixa da Vercel o endereco e a chave publica do banco de TESTE.
// Fora dela (sem as chaves) o teste e pulado. Nao entra no `npm run verificar`.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['testes/carga/**/*.test.ts'],
    environment: 'node',
    testTimeout: 160 * 60_000,
    hookTimeout: 120_000,
  },
})
