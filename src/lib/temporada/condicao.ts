// Condicao dos jogadores entre as rodadas (Marco 6, proposta de Claude para o dono conferir):
// energia, lesoes e suspensoes passam de uma rodada para a outra.
//  * Energia: o jogador termina o jogo com a energia do motor e recupera entre as rodadas pelo nivel
//    do CT & DM (+35 no nivel 1 ate +50 no nivel 5; revisao de 2026-12-25, antes +30 e o titular entrava
//    numa espiral). Quem nao jogou recupera igual. IA x IA (formula rapida) gasta a energia de
//    `GASTO_RAPIDO`, medida no motor completo.
//  * Lesao: o motor sorteia quantas rodadas o lesionado fica fora; o CT & DM corta 1 rodada no nivel
//    3 e 4 e 2 no nivel 5 (nunca abaixo de 1) e o Paizao recupera lesoes leves (ate 2 rodadas) 1
//    rodada antes. Cada rodada que passa tira 1.
//  * Suspensao: 3 amarelos acumulados = 1 jogo fora; vermelho = 1 jogo fora (os amarelos do jogo
//    do vermelho nao contam). A suspensao so diminui nas rodadas em que o clube joga.
//  * Virada de temporada: energia cheia, lesoes curadas, cartoes e suspensoes zerados.
// O banco repete a MESMA conta em `condicao_depois_da_rodada` (supabase_schema.sql, secao 11k).
import { jogosNoClubeAtual } from '../tracos'
import type { ResultadoRapido } from '../motor/rapido'
import type { JogadorPartida, ResultadoPartida } from '../motor/tipos'
import type { Arquetipo, Clube, Jogador, Partida } from '../../tipos/dominio'

export const REGRAS_CONDICAO = {
  /** Energia recuperada entre as rodadas por nivel do CT & DM (indice = nivel). */
  recuperacaoPorCT: [35, 35, 38, 42, 46, 50] as readonly number[],
  /** Rodadas a menos de lesao por nivel do CT & DM (indice = nivel). */
  lesaoMenosPorCT: [0, 0, 0, 1, 1, 2] as readonly number[],
  /** Lesao leve (Paizao recupera 1 rodada antes). */
  lesaoLeve: 2,
  amarelosParaSuspensao: 3,
  jogosPorVermelho: 1,
  /** Abaixo disso o jogador aparece como cansado na Prancheta. */
  energiaCansado: 70,
} as const

/** O que cada jogador levou de um jogo (vai no registro do resultado). */
export interface CondicaoNoJogo {
  id: string
  energia: number
  amarelos: number
  vermelho: boolean
  /** Rodadas fora pela lesao do jogo (0 = nao se machucou). */
  lesao: number
}

export interface CondicaoJogador {
  energia: number
  lesaoRodadas: number
  suspensoRodadas: number
  amarelosAcumulados: number
}

export const CONDICAO_INICIAL: CondicaoJogador = { energia: 100, lesaoRodadas: 0, suspensoRodadas: 0, amarelosAcumulados: 0 }

export function condicaoDe(j: Partial<Pick<Jogador, 'energia' | 'lesaoRodadas' | 'suspensoRodadas' | 'amarelosAcumulados'>>): CondicaoJogador {
  return {
    energia: j.energia ?? 100,
    lesaoRodadas: j.lesaoRodadas ?? 0,
    suspensoRodadas: j.suspensoRodadas ?? 0,
    amarelosAcumulados: j.amarelosAcumulados ?? 0,
  }
}

export function disponivelParaJogo(c: CondicaoJogador): boolean {
  return c.lesaoRodadas === 0 && c.suspensoRodadas === 0
}

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(v)))

/** A condicao de cada jogador que entrou em campo, tirada do resultado do motor. */
export function condicaoDoMotor(r: ResultadoPartida): CondicaoNoJogo[] {
  const lesoes = new Map(r.lesoes.map((l) => [l.jogadorId, l.rodadas]))
  return r.desempenhos
    .filter((d) => d.minutos > 0 || lesoes.has(d.id))
    .map((d) => ({ id: d.id, energia: limitar(r.energias[d.id] ?? d.energiaFinal, 0, 100), amarelos: d.vermelho ? 0 : Math.min(2, d.amarelos), vermelho: d.vermelho, lesao: limitar(lesoes.get(d.id) ?? 0, 0, 10) }))
}

/**
 * Energia que um titular gasta nos 90 minutos da formula rapida (IA x IA). Medido no motor completo em
 * 2026-12-25: goleiro ~15; linha ~44 com Resistencia 60 e meio ponto a menos por ponto de Resistencia.
 */
export const GASTO_RAPIDO = { goleiro: 15, linha: 44, resistenciaBase: 60, porResistencia: 0.5, minimo: 30, maximo: 55 } as const

export function gastoNoJogoRapido(j: Pick<JogadorPartida, 'posicao' | 'ficha'>): number {
  const G = GASTO_RAPIDO
  if (j.posicao === 'GOL') return G.goleiro
  return limitar(G.linha - (j.ficha.resistencia - G.resistenciaBase) * G.porResistencia, G.minimo, G.maximo)
}

/** A condicao dos titulares de um IA x IA (energia, cartoes e lesoes da formula rapida). */
export function condicaoDoRapido(r: Pick<ResultadoRapido, 'cartoes' | 'lesoes'>, titulares: readonly JogadorPartida[]): CondicaoNoJogo[] {
  const lesoes = new Map(r.lesoes.map((l) => [l.jogadorId, l.rodadas]))
  return titulares.map((j) => {
    const cartoes = r.cartoes.filter((c) => c.jogadorId === j.id)
    const vermelho = cartoes.some((c) => c.tipo === 'vermelho')
    return {
      id: j.id,
      energia: limitar(j.energia - gastoNoJogoRapido(j), 0, 100),
      amarelos: vermelho ? 0 : Math.min(2, cartoes.filter((c) => c.tipo === 'amarelo').length),
      vermelho,
      lesao: limitar(lesoes.get(j.id) ?? 0, 0, 10),
    }
  })
}

/** A forma valida do que vem no registro (o banco confere igual em `condicao_valida`). */
export function condicaoValida(x: unknown): x is CondicaoNoJogo[] {
  if (!Array.isArray(x) || x.length > 40) return false
  return x.every((c) => {
    if (!c || typeof c !== 'object') return false
    const o = c as Record<string, unknown>
    const inteiro = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
    return typeof o.id === 'string' && o.id.length <= 60 && inteiro(o.energia, 0, 100) && inteiro(o.amarelos, 0, 2) && typeof o.vermelho === 'boolean' && inteiro(o.lesao, 0, 10)
  })
}

/** Rodadas de lesao depois do CT & DM e do Paizao. */
export function rodadasDeLesao(sorteadas: number, ct: number, arquetipo: Arquetipo | null): number {
  if (sorteadas <= 0) return 0
  let r = Math.max(1, sorteadas - (REGRAS_CONDICAO.lesaoMenosPorCT[ct] ?? 0))
  if (arquetipo === 'paizao' && r <= REGRAS_CONDICAO.lesaoLeve) r -= 1
  return Math.max(0, r)
}

/**
 * A condicao do jogador para a proxima rodada.
 * @param noJogo o que ele levou do jogo desta rodada (null = nao entrou em campo)
 * @param clubeJogou o clube teve jogo nesta rodada (a suspensao so e cumprida em jogo)
 */
export function condicaoDepoisDaRodada(atual: CondicaoJogador, noJogo: CondicaoNoJogo | null, clubeJogou: boolean, ct: number, arquetipo: Arquetipo | null): CondicaoJogador {
  const base = noJogo ? noJogo.energia : atual.energia
  const energia = limitar(base + (REGRAS_CONDICAO.recuperacaoPorCT[ct] ?? REGRAS_CONDICAO.recuperacaoPorCT[1]), 0, 100)
  const lesaoRodadas = noJogo && noJogo.lesao > 0 ? rodadasDeLesao(noJogo.lesao, ct, arquetipo) : Math.max(0, atual.lesaoRodadas - 1)
  let suspensoRodadas = clubeJogou && !noJogo ? Math.max(0, atual.suspensoRodadas - 1) : atual.suspensoRodadas
  let amarelosAcumulados = atual.amarelosAcumulados
  if (noJogo?.vermelho) suspensoRodadas += REGRAS_CONDICAO.jogosPorVermelho
  else if (noJogo && noJogo.amarelos > 0) {
    amarelosAcumulados += noJogo.amarelos
    if (amarelosAcumulados >= REGRAS_CONDICAO.amarelosParaSuspensao) {
      suspensoRodadas += 1
      amarelosAcumulados -= REGRAS_CONDICAO.amarelosParaSuspensao
    }
  }
  return { energia, lesaoRodadas, suspensoRodadas, amarelosAcumulados }
}

/** Por que o jogador esta fora (para a Prancheta e a Sede), ou null se pode jogar. */
export function motivoFora(c: CondicaoJogador): string | null {
  if (c.lesaoRodadas > 0) return c.lesaoRodadas === 1 ? 'Lesionado: volta depois da próxima rodada' : `Lesionado: fora por ${c.lesaoRodadas} rodadas`
  if (c.suspensoRodadas > 0) return c.suspensoRodadas === 1 ? 'Suspenso: cumpre 1 jogo' : `Suspenso: cumpre ${c.suspensoRodadas} jogos`
  return null
}

/** Os jogadores da liga depois da rodada (o banco faz o mesmo em `condicao_depois_da_rodada`). */
export function aplicarCondicaoDaRodada(
  jogadores: Jogador[],
  clubes: ReadonlyArray<Pick<Clube, 'id' | 'estadio' | 'arquetipo'>>,
  partidasDaRodada: ReadonlyArray<Pick<Partida, 'mandanteId' | 'visitanteId'> & { condicao?: CondicaoNoJogo[] }>,
): void {
  const jogaram = new Set(partidasDaRodada.flatMap((p) => [p.mandanteId, p.visitanteId]))
  const noJogo = new Map<string, CondicaoNoJogo>()
  const jogadorPorId = new Map(jogadores.map((x) => [x.id, x]))
  for (const p of partidasDaRodada) {
    const doJogo = new Set([p.mandanteId, p.visitanteId])
    for (const c of p.condicao ?? []) {
      // So vale para quem e mesmo de um dos dois clubes (Garoto da Base nao tem ficha na liga)
      const j = jogadorPorId.get(c.id)
      if (j?.clubeId && doJogo.has(j.clubeId)) noJogo.set(c.id, c)
    }
  }
  const porId = new Map(clubes.map((c) => [c.id, c]))
  for (const j of jogadores) {
    const clube = j.clubeId ? porId.get(j.clubeId) : undefined
    if (!clube) continue
    const doJogo = noJogo.get(j.id) ?? null
    Object.assign(j, condicaoDepoisDaRodada(condicaoDe(j), doJogo, jogaram.has(clube.id), clube.estadio.ct, clube.arquetipo))
    // Entrou em campo: +1 jogo pelo clube (com 3 o tecnico descobre os tracos; a contagem e do clube atual)
    if (doJogo) {
      j.jogosNoClube = jogosNoClubeAtual(j) + 1
      j.clubeDosJogos = clube.id
      j.jogosTemporada = (j.jogosTemporada ?? 0) + 1
    }
  }
}
