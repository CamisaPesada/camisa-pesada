import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Configuracao do Vite: React + Tailwind CSS v4 (plugin oficial gratuito)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Three.js entra nos proximos marcos em pedaco separado (carregamento sob demanda).
    // A base real (baseReal.json, 1,5 MB; ~160 kB compactada) e um pedaco de DADOS carregado so
    // quando o Banco de Dados abre (src/dados/bancoReal.ts): o limite cobre esse arquivo.
    chunkSizeWarningLimit: 1600,
  },
})
