// Troca de lado no 2o tempo (item 12 do teste dos amigos, 2026-12-29; antes, decisao de 2026-12-19, o mandante
// atacava sempre para a direita). O motor nao muda nada: so a imagem do campo e espelhada da esquerda para a
// direita no 2o tempo e no 2o tempo da prorrogacao (TV, Visao Tatica, radar do canto e campo 2D de reserva).
// O espelho e so no eixo do comprimento: o banco e a placa continuam do lado da camera. Os penaltis da disputa
// nao espelham (a camera atras do batedor tem o gol fixo). O Radar das Stats (posicao media) fica sem espelho.
import type { Fase } from '../motor/partida'
import type { Lado } from '../motor/tipos'
import type { QuadroTransmissao } from './coreografia'
import { COMPRIMENTO } from './geometria'

/** Fases em que os times jogam com os lados trocados na tela. */
export function ladosTrocados(fase: Fase): boolean {
  return fase === 'segundo_tempo' || fase === 'fim_tempo_normal' || fase === 'prorrogacao_2'
}

/** Para que lado da tela o time ataca agora. */
export function sentidoNaTela(time: Lado, trocado: boolean): 'DIREITA' | 'ESQUERDA' {
  return (time === 0) !== trocado ? 'DIREITA' : 'ESQUERDA'
}

const x = (v: number) => COMPRIMENTO - v

/** O quadro visto com os lados trocados (copia; o original nao muda). */
export function espelharQuadro(q: QuadroTransmissao): QuadroTransmissao {
  return {
    ...q,
    trocado: true,
    jogadores: q.jogadores.map((j) => ({ ...j, x: x(j.x), dir: j.dir === 1 ? -1 : 1 })),
    bola: { ...q.bola, x: x(q.bola.x) },
    arbitro: { ...q.arbitro, x: x(q.arbitro.x), dir: q.arbitro.dir === 1 ? -1 : 1 },
    balao: q.balao && { ...q.balao, x: x(q.balao.x) },
    cartao: q.cartao && { ...q.cartao, x: x(q.cartao.x) },
    placa: q.placa && { ...q.placa, x: x(q.placa.x) },
    foco: { ...q.foco, x: x(q.foco.x) },
    penalti: q.penalti && { marca: x(q.penalti.marca), gol: x(q.penalti.gol) },
  }
}
