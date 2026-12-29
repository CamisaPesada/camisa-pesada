// Escalacao do proximo jogo pela Prancheta salva (a mesma conta do jogo oficial): forca do time titular
// contra a estimativa do rival, cansados, poupar, DM e cartoes. Usada no passo a passo do jogo (2026-12-29).
import { useMemo } from 'react'
import { usePrancheta } from './usePrancheta'
import type { FichaAtributos } from '../lib/atributos'
import { completarComABase, jogadorParaPartida, pouparNaPrancheta, titularesDaPrancheta, type Prancheta } from '../lib/motor/amistoso'
import { ENERGIA_PARA_POUPAR } from '../lib/motor/escalacao'
import { forcaDoTitular, forcaEstimadaDoRival } from '../lib/motor/forcaDoTime'
import type { JogadorPartida } from '../lib/motor/tipos'
import { condicaoNaCompeticao, motivoFora, REGRAS_CONDICAO } from '../lib/temporada/condicao'
import type { Clube, DivisaoDoJogo, Jogador } from '../tipos/dominio'

export interface EscalacaoNaTela {
  prancheta: Prancheta
  salvar: (p: Prancheta) => void
  /** A Prancheta da Sede esta travada (jogo contra amigo rolando). */
  travada: string | null
  titulares: JogadorPartida[]
  minhaForca: number
  forcaRival: number | null
  cansados: JogadorPartida[]
  poupar: ReturnType<typeof pouparNaPrancheta> | null
  fora: Array<{ id: string; nome: string; texto: string; fora: boolean }>
  daBase: number
  /** Algum titular salvo esta lesionado ou suspenso (a vaga vai para outro): vale conferir. */
  titularFora: boolean
}

/** A escalacao do proximo jogo, pela Prancheta salva (a mesma conta do jogo oficial). */
export function useEscalacaoDoJogo(
  clube: Clube,
  elenco: readonly Jogador[],
  elencoRival: readonly Jogador[],
  rivalId: string,
  fichas: ReadonlyMap<string, FichaAtributos> | null,
  competicao?: DivisaoDoJogo,
): EscalacaoNaTela | null {
  const [prancheta, salvar, travada] = usePrancheta(clube)
  return useMemo(() => {
    if (!fichas) return null
    const base = elenco.map((j) => jogadorParaPartida(j, fichas, 'oficial', competicao))
    const completo = completarComABase(clube.id, base)
    const { titulares } = titularesDaPrancheta(completo, prancheta)
    const formacao = prancheta.planos[0].formacao
    const cansados = titulares.filter((j) => j.energia < ENERGIA_PARA_POUPAR)
    const indisponiveis = new Set(base.filter((j) => j.indisponivel).map((j) => j.id))
    const fora = elenco.flatMap((j) => {
      const c = condicaoNaCompeticao(j, competicao)
      const motivo = motivoFora(c)
      if (motivo) return [{ id: j.id, nome: j.nome, texto: motivo, fora: true }]
      if (c.amarelosAcumulados === REGRAS_CONDICAO.amarelosParaSuspensao - 1) return [{ id: j.id, nome: j.nome, texto: 'Pendurado', fora: false }]
      return []
    })
    const rival = elencoRival.length > 0 ? forcaEstimadaDoRival(rivalId, elencoRival.map((j) => jogadorParaPartida(j, fichas, 'oficial', competicao))) : null
    return {
      prancheta,
      salvar,
      travada,
      titulares,
      minhaForca: forcaDoTitular(titulares, formacao),
      forcaRival: rival,
      cansados,
      poupar: cansados.length > 0 ? pouparNaPrancheta(clube.id, base, prancheta) : null,
      fora,
      daBase: completo.length - base.length,
      titularFora: (prancheta.titulares ?? []).some((id) => indisponiveis.has(id)),
    }
  }, [fichas, elenco, elencoRival, rivalId, clube.id, prancheta, salvar, travada, competicao])
}
