import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Configuracao do Vite: React + Tailwind CSS v4 (plugin oficial gratuito)
// Ambiente da publicacao: a Verificacao do GitHub exporta AMBIENTE (preview/production) antes do
// `vercel build`; na maquina e nos testes fica 'local'. Usado so para liberar ferramentas de teste
// na Previa (Laboratorio do Estadio), nunca para regra de jogo.
const ambiente = process.env.AMBIENTE ?? process.env.VERCEL_ENV ?? 'local'
// Versao do jogo (commit publicado): no jogo ao vivo entre amigos os dois navegadores precisam rodar
// o MESMO motor; versoes diferentes geram um aviso para recarregar a pagina.
const versaoJogo = process.env.GITHUB_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? 'local'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __AMBIENTE__: JSON.stringify(ambiente), __VERSAO_JOGO__: JSON.stringify(versaoJogo) },
  build: {
    // Three.js entra nos proximos marcos em pedaco separado (carregamento sob demanda).
    // A base real (baseReal.json, 1,5 MB; ~160 kB compactada) e um pedaco de DADOS carregado so
    // quando o Banco de Dados abre (src/dados/bancoReal.ts): o limite cobre esse arquivo.
    chunkSizeWarningLimit: 1600,
  },
})
