// Caminho depois do apito (proposta aprovada pelo dono em 2026-12-29, depois do teste com os amigos:
// "acabava o jogo e os proximos passos nao eram intuitivos"). Regras puras: quais jogos de tecnico a
// rodada tem, quais ainda faltam e em que etapa o tecnico esta (Seu jogo -> Amigos jogando ->
// Resultado da rodada -> Proximo jogo). So informa: nada aqui muda placar, ordem nem fechamento.

import type { Partida } from '../tipos/dominio'

export type EtapaDaRodada = 'meu_jogo' | 'amigos' | 'resultado' | 'proximo'

export const ETAPAS_DA_RODADA: ReadonlyArray<{ id: EtapaDaRodada; rotulo: string }> = [
  { id: 'meu_jogo', rotulo: 'Seu jogo' },
  { id: 'amigos', rotulo: 'Amigos jogando' },
  { id: 'resultado', rotulo: 'Resultado da rodada' },
  { id: 'proximo', rotulo: 'Próximo jogo' },
]

export interface JogoDeTecnico {
  partida: Partida
  /** Terminou (gravado no banco) ou e o jogo que o proprio tecnico acabou de jogar. */
  terminou: boolean
  /** Jogo do clube do tecnico que esta olhando. */
  meu: boolean
}

export interface RodadaDosTecnicos {
  jogos: JogoDeTecnico[]
  /** Jogos de tecnico que ainda nao terminaram (fora o proprio). */
  faltam: number
  /** IA x IA da rodada: calculados quando a rodada fecha. */
  daIA: number
}

const ehDoClube = (p: Partida, clubeId: string | null) => clubeId !== null && (p.mandanteId === clubeId || p.visitanteId === clubeId)

/**
 * Os jogos com tecnico de uma rodada: o do proprio clube primeiro, depois os que faltam e por fim os que
 * terminaram. `meuJogoTerminou` vale para o pos-jogo, antes de o banco gravar o placar.
 */
export function rodadaDosTecnicos(
  partidas: readonly Partida[],
  rodada: number,
  humanos: ReadonlySet<string>,
  meuClubeId: string | null,
  meuJogoTerminou = false,
): RodadaDosTecnicos {
  const daRodada = partidas.filter((p) => p.rodada === rodada)
  const comTecnico = daRodada.filter((p) => humanos.has(p.mandanteId) || humanos.has(p.visitanteId))
  const jogos = comTecnico.map((p) => {
    const meu = ehDoClube(p, meuClubeId)
    return { partida: p, meu, terminou: p.status === 'encerrada' || (meu && meuJogoTerminou) }
  })
  const ordem = (j: JogoDeTecnico) => (j.meu ? 0 : j.terminou ? 2 : 1)
  jogos.sort((a, b) => ordem(a) - ordem(b) || a.partida.id.localeCompare(b.partida.id))
  return {
    jogos,
    faltam: jogos.filter((j) => !j.terminou && !j.meu).length,
    daIA: daRodada.length - comTecnico.length,
  }
}

/** Em que etapa o tecnico esta enquanto a rodada nao fecha (a etapa 3 e o card do resultado). */
export function etapaEnquantoEspera(r: RodadaDosTecnicos): EtapaDaRodada {
  const meu = r.jogos.find((j) => j.meu)
  if (meu && !meu.terminou) return 'meu_jogo'
  return r.faltam > 0 ? 'amigos' : 'resultado'
}

/** "falta 1 jogo de técnico" / "faltam 2 jogos de técnico". */
export function textoDosQueFaltam(faltam: number): string {
  return faltam === 1 ? 'falta 1 jogo de técnico' : `faltam ${faltam} jogos de técnico`
}
