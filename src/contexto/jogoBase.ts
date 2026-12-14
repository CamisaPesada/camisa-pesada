// Tipos e objeto de contexto do jogo, separados do Provider para o React Fast Refresh
// funcionar (um arquivo .tsx so deve exportar componentes - regra only-export-components).
import { createContext } from 'react'
import type { Repositorio } from '../dados'
import type { Tema } from '../lib/tema'
import type { Perfil } from '../tipos/dominio'
import type { TelaDica } from './dicas'

export type TipoAviso = 'sucesso' | 'erro' | 'info'
export interface Aviso {
  id: number
  texto: string
  tipo: TipoAviso
}

export interface ValorJogo {
  repo: Repositorio
  perfil: Perfil | null
  carregandoSessao: boolean
  entrar: (apelido: string, pin: string) => Promise<void>
  sair: () => Promise<void>
  mudo: boolean
  alternarMudo: () => void
  tema: Tema
  alternarTema: () => void
  dicasAtivas: boolean
  dicaJaVista: (tela: TelaDica) => boolean
  marcarDicaVista: (tela: TelaDica) => void
  dispensarDicas: () => void
  reativarDicas: () => void
  manualAberto: boolean
  abrirManual: () => void
  fecharManual: () => void
  avisos: Aviso[]
  avisar: (texto: string, tipo?: TipoAviso) => void
}

export const JogoContexto = createContext<ValorJogo | null>(null)
