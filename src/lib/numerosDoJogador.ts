// Numeros de um jogador na temporada por competicao (Ficha do clube, item 38) e o ranking de
// assistencias por competicao (item 41). So leitura dos placares e dos contadores de cartoes.
import { COMPETICOES } from './competicoes'
import type { DivisaoDoClube, DivisaoDoJogo, Jogador, Partida } from '../tipos/dominio'

export interface LinhaCompeticao {
  competicao: DivisaoDoJogo
  gols: number
  assistencias: number
  amarelos: number
  suspenso: number
}

/** Gols e assistencias do jogador por competicao e os cartoes que valem agora em cada uma. */
export function numerosPorCompeticao(j: Jogador, divisaoDoClube: DivisaoDoClube, partidas: readonly Partida[]): LinhaCompeticao[] {
  const linhas = new Map<DivisaoDoJogo, LinhaCompeticao>()
  const linha = (d: DivisaoDoJogo) => {
    let l = linhas.get(d)
    if (!l) {
      l = { competicao: d, gols: 0, assistencias: 0, amarelos: 0, suspenso: 0 }
      linhas.set(d, l)
    }
    return l
  }
  for (const p of partidas) {
    if (p.status !== 'encerrada') continue
    for (const g of p.gols) {
      if (g.jogadorId === j.id) linha(p.divisao).gols++
      if (g.assistenciaId === j.id) linha(p.divisao).assistencias++
    }
  }
  if (divisaoDoClube !== 'X' && ((j.amarelosAcumulados ?? 0) > 0 || (j.suspensoRodadas ?? 0) > 0)) {
    const l = linha(divisaoDoClube)
    l.amarelos = j.amarelosAcumulados ?? 0
    l.suspenso = j.suspensoRodadas ?? 0
  }
  for (const c of COMPETICOES) {
    const k = j.cartoesCopas?.[c]
    if (k && (k.amarelos > 0 || k.suspenso > 0)) {
      const l = linha(c)
      l.amarelos = k.amarelos
      l.suspenso = k.suspenso
    }
  }
  // Series primeiro, depois as copas na ordem do calendario
  const ordem = (d: DivisaoDoJogo) => (COMPETICOES as readonly string[]).indexOf(d)
  return [...linhas.values()].sort((a, b) => ordem(a.competicao) - ordem(b.competicao))
}


export interface Assistente {
  jogadorId: string
  nome: string
  clubeId: string
  assistencias: number
}

/** Quem mais deu passe para gol nos jogos encerrados (o clube e o do jogo do passe). */
export function assistencias(partidas: readonly Partida[], nomeDe: (id: string) => string | undefined, limite = 10): Assistente[] {
  const porJogador = new Map<string, Assistente>()
  for (const p of partidas) {
    if (p.status !== 'encerrada') continue
    for (const g of p.gols) {
      if (!g.assistenciaId) continue
      const atual = porJogador.get(g.assistenciaId) ?? { jogadorId: g.assistenciaId, nome: nomeDe(g.assistenciaId) ?? '?', clubeId: g.time === 0 ? p.mandanteId : p.visitanteId, assistencias: 0 }
      atual.assistencias++
      porJogador.set(g.assistenciaId, atual)
    }
  }
  return [...porJogador.values()].sort((a, b) => b.assistencias - a.assistencias || a.nome.localeCompare(b.nome)).slice(0, limite)
}
