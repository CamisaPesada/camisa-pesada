// Escalacao automatica (IA, "Auto-escalar" da Prancheta e time padrao de quem ainda nao escalou):
// escolhe a formacao e os 11 que mais rendem, respeitando familiaridade, energia, lesao e suspensao.
import type { Posicao } from '../../tipos/dominio'
import { FORMACOES, LISTA_FORMACOES, type Formacao, type VagaFormacao } from '../prancheta'
import { forcaNaVaga } from './partida'
import { fatorDoLado } from './jogador'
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
      const r = rendimento(j, v.posicao) * fatorDoLado(j, v)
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

/**
 * Poupar cansados (revisao de 2026-12-25, pedido do dono depois da auditoria: antes a IA nunca cansava e o
 * tecnico entrava numa espiral de energia). Abaixo de 70 de energia o titular sai para o reserva descansado
 * mais forte da MESMA posicao da vaga; sem reserva descansado na posicao, ele joga. A IA usa sempre; o
 * Auxiliar usa no "Deixar o Auxiliar jogar"; na Prancheta e o botao "Poupar cansados" (o tecnico decide).
 */
export const ENERGIA_PARA_POUPAR = 70

export function trocasParaPoupar(
  titulares: readonly JogadorPartida[],
  formacao: Formacao,
  candidatos: readonly JogadorDisponivel[],
): Array<{ vaga: number; sai: JogadorPartida; entra: JogadorPartida }> {
  const vagas = FORMACOES[formacao]
  const naVaga = new Set(titulares.map((j) => j.id))
  const usados = new Set<string>()
  const trocas: Array<{ vaga: number; sai: JogadorPartida; entra: JogadorPartida }> = []
  titulares.forEach((t, i) => {
    const pos = vagas[i]?.posicao
    if (!pos || t.energia >= ENERGIA_PARA_POUPAR) return
    let melhor: JogadorPartida | null = null
    let valor = -1
    for (const c of candidatos) {
      if (naVaga.has(c.id) || usados.has(c.id) || c.indisponivel || c.energia < ENERGIA_PARA_POUPAR || c.posicao !== pos) continue
      const r = rendimento(c, pos)
      if (r > valor || (r === valor && melhor !== null && c.id < melhor.id)) {
        valor = r
        melhor = c
      }
    }
    if (!melhor) return
    usados.add(melhor.id)
    trocas.push({ vaga: i, sai: t, entra: melhor })
  })
  return trocas
}

/** Escalacao da IA poupando os cansados (os poupados vao para o banco). */
export function escalarPoupando(elenco: readonly JogadorDisponivel[], formacao: Formacao): { titulares: JogadorPartida[]; reservas: JogadorPartida[]; total: number } {
  const esc = escalarNaFormacao(elenco, formacao)
  if (esc.titulares.length !== FORMACOES[formacao].length) return esc
  const trocas = trocasParaPoupar(esc.titulares, formacao, elenco)
  if (trocas.length === 0) return esc
  const titulares = esc.titulares.map((j, i) => trocas.find((t) => t.vaga === i)?.entra ?? j)
  const emCampo = new Set(titulares.map((j) => j.id))
  const reservas = [...esc.reservas.filter((j) => !emCampo.has(j.id)), ...trocas.map((t) => t.sai)].slice(0, RESERVAS_NO_BANCO)
  const vagas = FORMACOES[formacao]
  return { titulares, reservas, total: titulares.reduce((s, j, i) => s + rendimento(j, vagas[i].posicao), 0) }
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
  const soma = titulares.reduce((s, j, i) => s + rendimento(j, vagas[i]?.posicao ?? j.posicao) * fatorDoLado(j, vagas[i]), 0)
  // Faltando gente, o time perde forca de verdade
  return soma / 11
}
