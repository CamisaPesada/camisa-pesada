// Amistoso (jogo-treino) e Prancheta: liga os dados da liga (clubes, jogadores, fichas) ao motor.
// Regras puras e deterministicas; a tela so carrega as fichas e guarda a prancheta no navegador.
import { POSICOES, type Clube, type DivisaoDoJogo, type Jogador, type Posicao, type Uniforme } from '../../tipos/dominio'
import { MINIMO_POSICAO } from '../mercado'
import type { FichaAtributos } from '../atributos'
import { regiaoDaUf } from '../cidades'
import { lerRegiao } from '../estadio/cenario'
import { bonusMandante, efeitoDaArquibancada, sortearClima, type Clima } from '../estadio/clima'
import { FORMACOES, type Formacao } from '../prancheta'
import { escalarNaFormacao, escalarPoupando, melhorFormacao, rendimento, trocasParaPoupar, type JogadorDisponivel } from './escalacao'
import { fichaEvoluida, fichaSintetica } from './jogador'
import { ladoNoMotor } from '../ladoNatural'
import { TATICA_PADRAO, lerTatica, type Tatica } from './tatica'
import { lerTreino } from './planoDeJogo'
import { uniformesParecidos } from '../uniforme'
import { condicaoDe, condicaoNaCompeticao, disponivelParaJogo } from '../temporada/condicao'
import { jogosNoClubeAtual } from '../tracos'
import { entrosamentoEmCampo } from '../temporada/entrosamento'
import { AUXILIAR_PADRAO, type Auxiliar, type Batedores, type ContextoPartida, type JogadorPartida, type RegraTroca, type TimePartida } from './tipos'

// ---------------------------------------------------------------- prancheta salva

export const PLANOS_NA_PRANCHETA = 3
export const NOME_PLANO = ['Plano A', 'Plano B', 'Plano C'] as const

/** O que o tecnico monta na Prancheta (3 planos, os 11 do plano A, batedores e o Auxiliar). */
export interface Prancheta {
  planos: [Tatica, Tatica, Tatica]
  /** Ids dos 11 titulares na ordem das vagas do plano A (null = escalacao automatica). */
  titulares: string[] | null
  /** Planos B e C (pedido do dono em 2026-12-30): os mesmos 11 na ordem das vagas da formacao do plano (null = arrumacao automatica). */
  vagasDosPlanos?: (string[] | null)[]
  /** Os relacionados no banco, escolhidos pelo tecnico (null = automatico). */
  banco?: string[] | null
  batedores: Batedores
  auxiliar: Auxiliar
}

export const PRANCHETA_PADRAO: Prancheta = {
  planos: [
    TATICA_PADRAO,
    { ...TATICA_PADRAO, postura: 'ofensivo', marcacao: 'pressao_alta' },
    { ...TATICA_PADRAO, postura: 'defensivo', linha: 'baixa', estilo: 'contra_ataque' },
  ],
  titulares: null,
  batedores: { capitao: null, penalti: null, falta: null, escanteio: null },
  auxiliar: AUXILIAR_PADRAO,
}

export const chavePrancheta = (clubeId: string) => `camisapesada_prancheta_${clubeId}`

const texto = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length < 80 ? v : null)
const numero = (v: unknown, min: number, max: number, padrao: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : padrao

/** Le a prancheta salva no navegador; qualquer campo estranho volta ao padrao (Regra R3). */
export function lerPrancheta(valor: unknown): Prancheta {
  const o = (typeof valor === 'object' && valor !== null ? valor : {}) as Record<string, unknown>
  const planos = Array.isArray(o.planos) ? o.planos : []
  const b = (typeof o.batedores === 'object' && o.batedores !== null ? o.batedores : {}) as Record<string, unknown>
  const a = (typeof o.auxiliar === 'object' && o.auxiliar !== null ? o.auxiliar : {}) as Record<string, unknown>
  const trocas: RegraTroca[] = (Array.isArray(a.trocas) ? a.trocas : []).slice(0, 3).flatMap((r: unknown) => {
    const x = (typeof r === 'object' && r !== null ? r : {}) as Record<string, unknown>
    const condicao = x.condicao === 'perdendo' || x.condicao === 'empatando' || x.condicao === 'vencendo' ? x.condicao : null
    if (!condicao) return []
    return [{ minuto: numero(x.minuto, 1, 89, 60), condicao, plano: numero(x.plano, 0, PLANOS_NA_PRANCHETA - 1, 1) }]
  })
  const titulares = Array.isArray(o.titulares) && o.titulares.length === 11 && o.titulares.every((id) => texto(id)) ? (o.titulares as string[]) : null
  const listaDeIds = (x: unknown, max: number): string[] | null =>
    Array.isArray(x) && x.length > 0 && x.length <= max && x.every((id) => texto(id)) && new Set(x).size === x.length ? (x as string[]) : null
  const vp = Array.isArray(o.vagasDosPlanos) ? o.vagasDosPlanos : null
  const vagasDosPlanos = vp ? [null, listaDeIds(vp[1], 11), listaDeIds(vp[2], 11)] : null
  const banco = listaDeIds(o.banco, 9)
  return {
    planos: [0, 1, 2].map((i) => (planos[i] ? lerTatica(planos[i]) : PRANCHETA_PADRAO.planos[i])) as Prancheta['planos'],
    titulares: titulares && new Set(titulares).size === 11 ? titulares : null,
    ...(vagasDosPlanos && (vagasDosPlanos[1] || vagasDosPlanos[2]) ? { vagasDosPlanos } : {}),
    ...(banco ? { banco } : {}),
    batedores: { capitao: texto(b.capitao), penalti: texto(b.penalti), falta: texto(b.falta), escanteio: texto(b.escanteio) },
    auxiliar: {
      substituirCansados: typeof a.substituirCansados === 'boolean' ? a.substituirCansados : AUXILIAR_PADRAO.substituirCansados,
      limiteEnergia: numero(a.limiteEnergia, 40, 70, AUXILIAR_PADRAO.limiteEnergia),
      pouparAmarelados: typeof a.pouparAmarelados === 'boolean' ? a.pouparAmarelados : AUXILIAR_PADRAO.pouparAmarelados,
      maxSubstituicoes: numero(a.maxSubstituicoes, 0, 5, AUXILIAR_PADRAO.maxSubstituicoes),
      trocas,
    },
  }
}

// ---------------------------------------------------------------- elenco do jogo

/** Jogador da liga pronto para o motor (fichas reais congeladas; os outros ganham ficha sintetica). */
/**
 * Jogador pronto para o motor. Jogo oficial: com a energia de agora e fora se lesionado ou suspenso.
 * Amistoso: energia cheia e so os lesionados ficam fora (suspensao nao vale em amistoso).
 * `competicao`: a suspensao que vale e a daquela competicao (Series ou a copa; item 41).
 */
export function jogadorParaPartida(j: Jogador, fichasReais: ReadonlyMap<string, FichaAtributos>, jogo: 'oficial' | 'amistoso' = 'amistoso', competicao?: DivisaoDoJogo): JogadorDisponivel {
  const real = j.realId ? fichasReais.get(j.realId) : undefined
  // Real: a ficha congelada, andando o que o OVR mudou nas viradas de temporada
  const ficha = real ? fichaEvoluida(real, j.posicao, j.overall) : fichaSintetica(j.id, j.posicao, j.overall)
  const ladoV2 = ladoNoMotor(j.realId)
  const oficial = jogo === 'oficial'
  const c = oficial ? condicaoNaCompeticao(j, competicao) : condicaoDe(j)
  const indisponivel = oficial ? !disponivelParaJogo(c) : c.lesaoRodadas > 0
  return { id: j.id, nome: j.nome, posicao: j.posicao, ficha, tracos: j.tracos, energia: oficial ? c.energia : 100, realId: j.realId, ...(ladoV2 ? { lado: ladoV2 } : {}), jogosNoClube: jogosNoClubeAtual(j), idade: j.idade, jogosTemporada: j.jogosTemporada ?? 0, ...(indisponivel ? { indisponivel } : {}) }
}

/** O minimo para montar 11 e um banco em qualquer formacao (5-4-1 pede 3 ZAG e 2 LAT, 3-5-2 pede 3 MEI). */
export const OVR_GAROTO_DA_BASE = 50
/** Gente disponivel para um jogo: os 11 e 5 no banco. */
export const DISPONIVEIS_PARA_JOGAR = 16

/**
 * Elenco curto (antes do Mercado, ou com muitos lesionados e suspensos) completa com Garotos da Base:
 * assim o amistoso sempre acontece, e o tecnico ve na hora o buraco que precisa tapar no Mercado.
 * So entra garoto quando falta gente de verdade (sem goleiro, ou menos de 16 disponiveis), na posicao
 * mais abaixo do minimo do Mercado (teste dos amigos em 2026-12-29: antes exigia 4 zagueiros, 3
 * laterais... e o garoto aparecia num elenco completo).
 */
export function completarComABase(clubeId: string, elenco: readonly JogadorDisponivel[]): JogadorDisponivel[] {
  const lista = [...elenco]
  let n = 1
  const disponiveis = (posicao?: Posicao) => lista.filter((j) => !j.indisponivel && (!posicao || j.posicao === posicao)).length
  const subir = (posicao: Posicao) => {
    const id = `base-${clubeId}-${posicao}-${n}`
    lista.push({ id, nome: `Garoto da Base ${n}`, posicao, ficha: fichaSintetica(id, posicao, OVR_GAROTO_DA_BASE), tracos: [], energia: 100 })
    n++
  }
  if (disponiveis('GOL') === 0) subir('GOL')
  while (disponiveis() < DISPONIVEIS_PARA_JOGAR) {
    let posicao: Posicao = POSICOES[0]
    let falta = -Infinity
    for (const p of POSICOES) {
      const f = MINIMO_POSICAO[p] - disponiveis(p)
      if (f > falta) [posicao, falta] = [p, f]
    }
    subir(posicao)
  }
  return lista
}

/** Garotos da Base que o jogo poe para completar o elenco (para a Prancheta avisar). */
export function garotosDaBase(elenco: readonly { id: string }[]): number {
  return elenco.filter((j) => j.id.startsWith('base-')).length
}

/** Medias do elenco que a leitura do plano usa (passe, velocidade, jogo aereo e resistencia). */
export function perfilDoElenco(jogadores: readonly JogadorPartida[]) {
  const linha = jogadores.filter((j) => j.posicao !== 'GOL')
  const media = (f: (x: FichaAtributos) => number) => (linha.length ? Math.round(linha.reduce((s, j) => s + f(j.ficha), 0) / linha.length) : 0)
  return {
    passe: media((x) => (x.passeCurto + x.visaoDeJogo + x.dominio) / 3),
    velocidade: media((x) => (x.velocidade + x.aceleracao) / 2),
    aereo: media((x) => (x.cabeceio + x.impulsao + x.forcaFisica) / 3),
    resistencia: media((x) => x.resistencia),
  }
}

/** A IA le o proprio elenco e escolhe o estilo que ele sabe jogar (e a melhor formacao). */
export function taticaDaIA(elenco: readonly JogadorPartida[], forcaPropria: number, forcaRival: number): Tatica {
  const p = perfilDoElenco(elenco)
  const formacao = melhorFormacao(elenco)
  const melhor = Math.max(p.passe, p.velocidade, p.aereo)
  const estilo: Tatica['estilo'] = melhor === p.passe ? 'posse' : melhor === p.velocidade ? 'contra_ataque' : 'pelas_pontas'
  const dif = forcaPropria - forcaRival
  const postura: Tatica['postura'] = dif >= 6 ? 'ofensivo' : dif <= -6 ? 'defensivo' : 'equilibrado'
  return {
    formacao,
    postura,
    estilo,
    marcacao: p.resistencia >= 66 && dif >= -3 ? 'pressao_alta' : 'normal',
    linha: estilo === 'contra_ataque' || postura === 'defensivo' ? 'baixa' : 'media',
    foco: estilo === 'pelas_pontas' ? 'pontas' : 'equilibrado',
  }
}

/** Os 11 do plano A: a escalacao salva quando ainda vale (todos no elenco), senao a automatica. */
export function titularesDaPrancheta(elenco: readonly JogadorDisponivel[], prancheta: Prancheta): { titulares: JogadorPartida[]; reservas: JogadorPartida[] } {
  const formacao: Formacao = prancheta.planos[0].formacao
  const vagas = FORMACOES[formacao]
  const porId = new Map(elenco.filter((j) => !j.indisponivel).map((j) => [j.id, j]))
  const salvos = prancheta.titulares?.length === vagas.length ? prancheta.titulares.map((id) => porId.get(id) ?? null) : null
  // Sem os 11 salvos (ou so com 1 ou 2 que sobraram): escalacao automatica
  if (!salvos || salvos.filter((j) => j !== null).length < 6) return escalarNaFormacao(elenco, formacao)
  // Lesionado ou suspenso fica fora: a vaga dele vai para o melhor disponivel naquela posicao
  const usados = new Set(salvos.filter((j): j is JogadorDisponivel => j !== null).map((j) => j.id))
  const titulares = salvos.map((j, i) => {
    if (j) return j
    const melhor = [...porId.values()].filter((x) => !usados.has(x.id)).sort((a, b) => rendimento(b, vagas[i].posicao) - rendimento(a, vagas[i].posicao) || (a.id < b.id ? -1 : 1))[0]
    if (melhor) usados.add(melhor.id)
    return melhor ?? null
  })
  const escalados = titulares.filter((j): j is JogadorDisponivel => j !== null)
  const resto = escalarNaFormacao(elenco.filter((j) => !usados.has(j.id)), formacao)
  // O banco: os que sobraram, com um goleiro reserva primeiro
  const reservas = [...resto.titulares, ...resto.reservas]
  const gol = reservas.find((j) => j.posicao === 'GOL')
  const banco = gol ? [gol, ...reservas.filter((j) => j !== gol)] : reservas
  return { titulares: escalados, reservas: bancoEscolhido(prancheta, banco) }
}

/** O banco de 9: primeiro os escolhidos pelo tecnico que estao disponiveis, depois o automatico. */
function bancoEscolhido<T extends { id: string }>(prancheta: Prancheta, automatico: readonly T[]): T[] {
  if (!prancheta.banco) return automatico.slice(0, 9)
  const porId = new Map(automatico.map((j) => [j.id, j]))
  const escolhidos = prancheta.banco.map((id) => porId.get(id)).filter((j): j is T => j !== undefined)
  const resto = automatico.filter((j) => !escolhidos.includes(j))
  return [...escolhidos, ...resto].slice(0, 9)
}

/**
 * "Poupar cansados" na Prancheta: cada titular abaixo de 70 de energia troca pelo reserva descansado mais
 * forte da posicao da vaga (`trocasParaPoupar`). Devolve a Prancheta nova e quem saiu/entrou.
 */
export function pouparNaPrancheta(clubeId: string, elenco: readonly JogadorDisponivel[], prancheta: Prancheta): { prancheta: Prancheta; trocas: Array<{ sai: JogadorPartida; entra: JogadorPartida }> } {
  const completo = completarComABase(clubeId, elenco)
  const formacao: Formacao = prancheta.planos[0].formacao
  const { titulares } = titularesDaPrancheta(completo, prancheta)
  if (titulares.length !== FORMACOES[formacao].length) return { prancheta, trocas: [] }
  const trocas = trocasParaPoupar(titulares, formacao, completo)
  if (trocas.length === 0) return { prancheta, trocas: [] }
  const ids = titulares.map((j, i) => trocas.find((t) => t.vaga === i)?.entra.id ?? j.id)
  return { prancheta: { ...prancheta, titulares: ids }, trocas: trocas.map(({ sai, entra }) => ({ sai, entra })) }
}

// ---------------------------------------------------------------- cores e contexto

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0)
/** Distancia entre duas cores (0 a ~441). Abaixo de 110 as camisas se confundem em campo. */
export function distanciaCor(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a)
  const [r2, g2, b2] = rgb(b)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2)
}
export const DISTANCIA_MINIMA_CAMISAS = 110

/** Mandante joga de titular; o visitante troca para o reserva se as camisas se confundirem. */
export function uniformesDoJogo(mandante: Clube, visitante: Clube) {
  const casa = mandante.uniformeTitular
  // Choque: cor principal parecida, ou as mesmas duas cores trocadas num padrao meio a meio (listras azul e branco x branco e azul)
  const choca = (u: Uniforme) => distanciaCor(casa.cores[0], u.cores[0]) < DISTANCIA_MINIMA_CAMISAS || uniformesParecidos(casa, u)
  let fora = visitante.uniformeTitular
  if (choca(fora)) {
    const reserva = visitante.uniformeReserva
    // Se o reserva tambem choca, fica o que mais se distingue pela cor principal
    fora = !choca(reserva) || distanciaCor(casa.cores[0], reserva.cores[0]) >= distanciaCor(casa.cores[0], fora.cores[0]) ? reserva : fora
  }
  return [casa, fora] as const
}

/** Contexto do jogo no estadio do mandante: clima sorteado pela regiao e gramado do estadio. */
export function contextoDoAmistoso(seed: number, mandante: Clube, penaltisSeEmpatar: boolean, soPenaltis = false): ContextoPartida {
  const regiao = lerRegiao(regiaoDaUf(mandante.estado))
  return {
    seed,
    clima: sortearClima(seed, regiao, mandante.estadio.iluminacao),
    gramado: mandante.estadio.gramado,
    bonusMandante: bonusMandante([efeitoDaArquibancada(mandante.estadio.arquibancada)]),
    importancia: 'normal',
    naZonaDeRebaixamento: [false, false],
    decisao: penaltisSeEmpatar || soPenaltis ? { prorrogacao: false, penaltis: true, agregado: [0, 0] } : null,
    soPenaltis,
  }
}

/** Monta o time para o motor. */
export function montarTime(clube: Clube, elenco: readonly JogadorPartida[], opcoes: { prancheta: Prancheta | null; controle: 'humano' | 'ia'; forcaRival: number; uniforme: { cores: readonly string[] } }): TimePartida {
  const completo = completarComABase(clube.id, elenco)
  let planos: Tatica[]
  let titulares: JogadorPartida[]
  let reservas: JogadorPartida[]
  if (opcoes.prancheta) {
    planos = [...opcoes.prancheta.planos]
    ;({ titulares, reservas } = titularesDaPrancheta(completo, opcoes.prancheta))
  } else {
    const formacao = melhorFormacao(completo)
    const escalados = escalarNaFormacao(completo, formacao)
    const forca = escalados.total / 11
    const tatica = taticaDaIA(completo, forca, opcoes.forcaRival)
    // A IA poupa quem esta cansado quando tem reserva descansado na posicao
    ;({ titulares, reservas } = escalarPoupando(completo, tatica.formacao))
    planos = [tatica, { ...tatica, postura: 'ofensivo' }, { ...tatica, postura: 'defensivo' }]
  }
  return {
    clubeId: clube.id,
    nome: clube.nome,
    sigla: clube.sigla,
    cor: opcoes.uniforme.cores[0],
    corSecundaria: opcoes.uniforme.cores[1],
    arquetipo: clube.arquetipo,
    moral: clube.moral,
    entrosamento: entrosamentoEmCampo(clube),
    treino: clube.treino ? lerTreino(clube.treino) : null,
    planos,
    titulares,
    reservas,
    ...(opcoes.prancheta?.vagasDosPlanos ? { vagasDosPlanos: opcoes.prancheta.vagasDosPlanos } : {}),
    batedores: opcoes.prancheta?.batedores ?? PRANCHETA_PADRAO.batedores,
    auxiliar: opcoes.prancheta?.auxiliar ?? AUXILIAR_PADRAO,
    controle: opcoes.controle,
  }
}

/** Forca media dos 11 que a escalacao automatica poria em campo (para a IA calibrar a postura). */
export function forcaEstimada(clubeId: string, elenco: readonly JogadorPartida[]): number {
  const completo = completarComABase(clubeId, elenco)
  const f = melhorFormacao(completo)
  return escalarNaFormacao(completo, f).total / FORMACOES[f].length
}

/** Efeito do clima no jogo, para a dica do placar. */
export function efeitoDoClima(clima: Clima): string {
  const partes: string[] = []
  if (clima.tempo === 'chuva') partes.push('Chuva: passes -2, goleiros -1; o estilo de posse sofre.')
  if (clima.tempo === 'chuvaPesada') partes.push('Chuva pesada: passes -4, goleiros -3, posse muito prejudicada e pênaltis mais difíceis; o visitante cansa 10% mais.')
  if (clima.tempo === 'neblina') partes.push('Neblina: passes -1 e lançamentos longos -4; o visitante cansa 10% mais.')
  if (clima.tempo === 'sol' && clima.horario === 'dia') partes.push('Sol forte: todo mundo cansa 8% mais rápido.')
  if (clima.horario === 'noite') partes.push('Jogo sob refletores.')
  if (partes.length === 0) partes.push('Clima neutro: nada muda.')
  return partes.join(' ')
}
