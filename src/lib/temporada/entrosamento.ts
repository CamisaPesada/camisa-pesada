// Entrosamento do clube (revisao de 2026-12-25, pedido do dono depois da auditoria: antes ficava em 30
// para sempre). O banco repete as contas em `mercado_fechar`, `concluir_rodada` e no gatilho
// `jogadores_chegada`.
//  * Clube de tecnico: comeca em 40 quando o Mercado Inicial fecha (time recem-montado no leilao).
//  * Cada rodada em que o clube joga: +4 (teto 90).
//  * Cada jogador que chega com a temporada andando (compra, multa, troca, Leilao da Divida): -3 na
//    rodada seguinte; no maximo 4 chegadas contam por rodada (-12). Nunca abaixo de 20.
//  * Clube da IA: fixo em 60 (elenco ja conhecido e estavel).
// Em campo: (entrosamento - 50) / 10 pontos em tudo (BALANCEAMENTO_MOTOR.entrosamento).

export const ENTROSAMENTO = {
  inicioTecnico: 40,
  ia: 60,
  porJogo: 4,
  porChegada: 3,
  chegadasQueContam: 4,
  piso: 20,
  teto: 90,
} as const

/** Entrosamento do clube de tecnico depois que a rodada fecha. */
export function entrosamentoDepoisDaRodada(atual: number, jogou: boolean, chegadas: number): number {
  const E = ENTROSAMENTO
  const perda = E.porChegada * Math.min(Math.max(0, Math.trunc(chegadas)), E.chegadasQueContam)
  return Math.max(E.piso, Math.min(E.teto, atual + (jogou ? E.porJogo : 0) - perda))
}

/** Entrosamento com que o clube entra em campo (a IA joga com o valor fixo). */
export function entrosamentoEmCampo(clube: { donoId: string | null; entrosamento: number }): number {
  return clube.donoId ? clube.entrosamento : ENTROSAMENTO.ia
}

/** Modo local: conta a chegada de um jogador ao clube de tecnico (o banco faz no gatilho `jogadores_chegada`). */
export function contarChegada(clube: { donoId: string | null; chegadasJanela?: number }): void {
  if (clube.donoId) clube.chegadasJanela = Math.min((clube.chegadasJanela ?? 0) + 1, 100)
}
