// Escalacao automatica (IA, "Auto-escalar" da Prancheta e time padrao de quem ainda nao escalou):
// escolhe a formacao e os 11 que mais rendem, respeitando familiaridade, energia, lesao e suspensao.
import type { Posicao } from '../../tipos/dominio'
import { FORMACOES, LISTA_FORMACOES, type Formacao, type VagaFormacao } from '../prancheta'
import { forcaNaVaga } from './partida'
import type { JogadorPartida } from './tipos'

export const RESERVAS_NO_BANCO = 9

export interface JogadorDisponivel extends JogadorPartida {
  /** Lesionado ou suspenso: fica fora da lista. */
  indisponivel?: boolean
}

/** Rendimento esperado na vaga hoje: forca na posicao x familiaridade x folego. */
export function rendimento(j: JogadorPartida, posicao: Posicao): number {
  return forcaNaVaga(j, posicao) * (0.75 + 0.25 * Math.min(100, Math.max(0, j.energia)) / 100)
}

/**
 * Escala na formacao: as vagas sao preenchidas das posicoes com menos candidatos naturais para as
 * com mais (assim o unico lateral nao vira volante e deixa a lateral para um improvisado).
 */
export function escalarNaFormacao(elenco: readonly JogadorDisponivel[], formacao: Formacao): { titulares: JogadorPartida[]; reservas: JogadorPartida[]; total: number } {
  const livres = elenco.filter((j) => !j.indisponivel)
  const vagas = FORMACOES[formacao]
  const candidatos = (v: VagaFormacao) => livres.filter((j) => j.posicao === v.posicao).length
  const ordem = vagas.map((v, i) => ({ v, i })).sort((a, b) => candidatos(a.v) - candidatos(b.v) || a.i - b.i)
  const titulares: Array<JogadorPartida | null> = vagas.map(() => null)
  const usados = new Set<string>()
  let total = 0
  for (const { v, i } of ordem) {
    let melhor: JogadorPartida | null = null
    let valor = -1
    for (const j of livres) {
      if (usados.has(j.id)) continue
      const r = rendimento(j, v.posicao)
      if (r > valor || (r === valor && melhor !== null && j.id < melhor.id)) {
        valor = r
        melhor = j
      }
    }
    if (!melhor) continue
    usados.add(melhor.id)
    titulares[i] = melhor
    total += valor
  }
  const escalados = titulares.filter((j): j is JogadorPartida => j !== null)
  const sobra = livres.filter((j) => !usados.has(j.id))
  // Banco: um goleiro reserva e depois os melhores de cada setor
  const reservas: JogadorPartida[] = []
  const gol = sobra.filter((j) => j.posicao === 'GOL').sort((a, b) => rendimento(b, 'GOL') - rendimento(a, 'GOL'))[0]
  if (gol) reservas.push(gol)
  const resto = sobra.filter((j) => j !== gol).sort((a, b) => rendimento(b, b.posicao) - rendimento(a, a.posicao) || (a.id < b.id ? -1 : 1))
  for (const j of resto) if (reservas.length < RESERVAS_NO_BANCO) reservas.push(j)
  return { titulares: escalados, reservas, total }
}

/** Melhor formacao para o elenco (IA): a que soma mais rendimento nos 11. */
export function melhorFormacao(elenco: readonly JogadorDisponivel[]): Formacao {
  let melhor: Formacao = LISTA_FORMACOES[0]
  let valor = -1
  for (const f of LISTA_FORMACOES) {
    const { total } = escalarNaFormacao(elenco, f)
    if (total > valor + 0.5) {
      valor = total
      melhor = f
    }
  }
  return melhor
}

/** Forca do time escalado (media do rendimento dos 11), usada na formula rapida IA x IA. */
export function forcaDoTime(titulares: readonly JogadorPartida[], formacao: Formacao): number {
  const vagas = FORMACOES[formacao]
  if (titulares.length === 0) return 0
  const soma = titulares.reduce((s, j, i) => s + rendimento(j, vagas[i]?.posicao ?? j.posicao), 0)
  // Faltando gente, o time perde forca de verdade
  return soma / 11
}
