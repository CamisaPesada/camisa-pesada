// Quanto o lance esta perigoso agora (0 a 1), pela posicao da bola: alimenta o som da arquibancada.
import type { QuadroTransmissao } from './coreografia'
import { COMPRIMENTO, MEIO_Z } from './geometria'

export function perigoDoQuadro(q: QuadroTransmissao): number {
  if (q.jogadores.some((j) => j.anim === 'comemora')) return 1
  const dGol = Math.min(q.bola.x, COMPRIMENTO - q.bola.x)
  const dCentro = Math.abs(q.bola.z - MEIO_Z)
  // Perto do gol e pelo meio: perigo; na lateral ou no meio-campo, murmurio
  const pelaDistancia = Math.min(1, Math.max(0, (32 - dGol) / 26))
  const pelaLargura = Math.min(1, Math.max(0.25, 1 - Math.max(0, dCentro - 9) / 20))
  return pelaDistancia * pelaLargura
}
