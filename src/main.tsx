import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { TelaDeErro } from './componentes/TelaDeErro'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TelaDeErro>
      <App />
    </TelaDeErro>
  </StrictMode>,
)
