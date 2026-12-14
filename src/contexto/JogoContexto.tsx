// Estado global leve: repositorio, perfil logado, som, dicas do tutor, manual e avisos.
// A fonte da verdade e o banco; aqui fica so o que e da sessao do navegador (Regra R3.1).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { criarRepositorio, type Repositorio } from '../dados'
import { definirMudo, estaMudo, som } from '../lib/som'
import type { Perfil } from '../tipos/dominio'
import type { TelaDica } from './dicas'

export type TipoAviso = 'sucesso' | 'erro' | 'info'
export interface Aviso {
  id: number
  texto: string
  tipo: TipoAviso
}

interface ValorJogo {
  repo: Repositorio
  perfil: Perfil | null
  carregandoSessao: boolean
  entrar: (apelido: string, pin: string) => Promise<void>
  sair: () => Promise<void>
  mudo: boolean
  alternarMudo: () => void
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

const JogoContexto = createContext<ValorJogo | null>(null)

const CHAVE_DICAS_OFF = 'camisapesada_dicas_off'
const CHAVE_DICAS_VISTAS = 'camisapesada_dicas_vistas'

function lerVistas(): TelaDica[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_DICAS_VISTAS) ?? '[]') as TelaDica[]
  } catch {
    return []
  }
}

export function JogoProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => criarRepositorio(), [])
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [carregandoSessao, setCarregandoSessao] = useState(true)
  const [mudo, setMudo] = useState(estaMudo())
  const [dicasAtivas, setDicasAtivas] = useState(() => localStorage.getItem(CHAVE_DICAS_OFF) !== '1')
  const [vistas, setVistas] = useState<TelaDica[]>(lerVistas)
  const [manualAberto, setManualAberto] = useState(false)
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const proximoAviso = useRef(1)

  useEffect(() => {
    let ativo = true
    repo
      .sessaoAtual()
      .then((p) => {
        if (ativo) setPerfil(p)
      })
      .catch(() => {
        if (ativo) setPerfil(null)
      })
      .finally(() => {
        if (ativo) setCarregandoSessao(false)
      })
    return () => {
      ativo = false
    }
  }, [repo])

  const avisar = useCallback((texto: string, tipo: TipoAviso = 'info') => {
    const id = proximoAviso.current++
    setAvisos((lista) => [...lista.slice(-3), { id, texto, tipo }])
    if (tipo === 'erro') som.erro()
    else if (tipo === 'sucesso') som.confirmar()
    setTimeout(() => setAvisos((lista) => lista.filter((a) => a.id !== id)), tipo === 'erro' ? 6500 : 3500)
  }, [])

  const entrar = useCallback(
    async (apelido: string, pin: string) => {
      const p = await repo.entrar(apelido, pin)
      setPerfil(p)
    },
    [repo],
  )

  const sair = useCallback(async () => {
    await repo.sair()
    setPerfil(null)
  }, [repo])

  const alternarMudo = useCallback(() => {
    setMudo((atual) => {
      definirMudo(!atual)
      return !atual
    })
  }, [])

  const marcarDicaVista = useCallback((tela: TelaDica) => {
    setVistas((lista) => {
      if (lista.includes(tela)) return lista
      const nova = [...lista, tela]
      localStorage.setItem(CHAVE_DICAS_VISTAS, JSON.stringify(nova))
      return nova
    })
  }, [])

  const dispensarDicas = useCallback(() => {
    localStorage.setItem(CHAVE_DICAS_OFF, '1')
    setDicasAtivas(false)
  }, [])

  const reativarDicas = useCallback(() => {
    localStorage.removeItem(CHAVE_DICAS_OFF)
    localStorage.removeItem(CHAVE_DICAS_VISTAS)
    setVistas([])
    setDicasAtivas(true)
  }, [])

  const valor: ValorJogo = {
    repo,
    perfil,
    carregandoSessao,
    entrar,
    sair,
    mudo,
    alternarMudo,
    dicasAtivas,
    dicaJaVista: (tela) => vistas.includes(tela),
    marcarDicaVista,
    dispensarDicas,
    reativarDicas,
    manualAberto,
    abrirManual: () => setManualAberto(true),
    fecharManual: () => setManualAberto(false),
    avisos,
    avisar,
  }

  return <JogoContexto.Provider value={valor}>{children}</JogoContexto.Provider>
}

export function useJogo(): ValorJogo {
  const valor = useContext(JogoContexto)
  if (!valor) throw new Error('useJogo precisa estar dentro de <JogoProvider>')
  return valor
}
