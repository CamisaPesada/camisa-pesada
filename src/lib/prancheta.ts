// Prancheta do Mercado: o campinho que mostra o time que o tecnico esta montando enquanto compra.
// Regras puras (sem React e sem navegador): formacoes, escalacao automatica e comparacao com o titular.
import { POSICOES, type Posicao } from '../tipos/dominio'

export type Formacao = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-4-1'

/** Uma vaga do campinho: posicao e lugar em % (x da esquerda para a direita, y do ataque, 0, para o gol, 100). */
export interface VagaFormacao {
  posicao: Posicao
  x: number
  y: number
}

const GOL: VagaFormacao = { posicao: 'GOL', x: 50, y: 92 }

export const FORMACOES: Readonly<Record<Formacao, readonly VagaFormacao[]>> = {
  '4-4-2': [
    GOL,
    { posicao: 'LAT', x: 12, y: 72 },
    { posicao: 'ZAG', x: 36, y: 76 },
    { posicao: 'ZAG', x: 64, y: 76 },
    { posicao: 'LAT', x: 88, y: 72 },
    { posicao: 'VOL', x: 36, y: 54 },
    { posicao: 'VOL', x: 64, y: 54 },
    { posicao: 'MEI', x: 16, y: 38 },
    { posicao: 'MEI', x: 84, y: 38 },
    { posicao: 'ATA', x: 36, y: 16 },
    { posicao: 'ATA', x: 64, y: 16 },
  ],
  '4-3-3': [
    GOL,
    { posicao: 'LAT', x: 12, y: 72 },
    { posicao: 'ZAG', x: 36, y: 76 },
    { posicao: 'ZAG', x: 64, y: 76 },
    { posicao: 'LAT', x: 88, y: 72 },
    { posicao: 'VOL', x: 50, y: 56 },
    { posicao: 'MEI', x: 28, y: 40 },
    { posicao: 'MEI', x: 72, y: 40 },
    { posicao: 'ATA', x: 16, y: 18 },
    { posicao: 'ATA', x: 50, y: 12 },
    { posicao: 'ATA', x: 84, y: 18 },
  ],
  '3-5-2': [
    GOL,
    { posicao: 'ZAG', x: 25, y: 76 },
    { posicao: 'ZAG', x: 50, y: 78 },
    { posicao: 'ZAG', x: 75, y: 76 },
    { posicao: 'LAT', x: 10, y: 50 },
    { posicao: 'LAT', x: 90, y: 50 },
    { posicao: 'VOL', x: 50, y: 58 },
    { posicao: 'MEI', x: 32, y: 38 },
    { posicao: 'MEI', x: 68, y: 38 },
    { posicao: 'ATA', x: 36, y: 16 },
    { posicao: 'ATA', x: 64, y: 16 },
  ],
  '4-2-3-1': [
    GOL,
    { posicao: 'LAT', x: 12, y: 72 },
    { posicao: 'ZAG', x: 36, y: 76 },
    { posicao: 'ZAG', x: 64, y: 76 },
    { posicao: 'LAT', x: 88, y: 72 },
    { posicao: 'VOL', x: 36, y: 58 },
    { posicao: 'VOL', x: 64, y: 58 },
    { posicao: 'MEI', x: 16, y: 36 },
    { posicao: 'MEI', x: 50, y: 36 },
    { posicao: 'MEI', x: 84, y: 36 },
    { posicao: 'ATA', x: 50, y: 14 },
  ],
  '5-4-1': [
    GOL,
    { posicao: 'LAT', x: 8, y: 66 },
    { posicao: 'ZAG', x: 28, y: 76 },
    { posicao: 'ZAG', x: 50, y: 78 },
    { posicao: 'ZAG', x: 72, y: 76 },
    { posicao: 'LAT', x: 92, y: 66 },
    { posicao: 'VOL', x: 36, y: 52 },
    { posicao: 'VOL', x: 64, y: 52 },
    { posicao: 'MEI', x: 16, y: 34 },
    { posicao: 'MEI', x: 84, y: 34 },
    { posicao: 'ATA', x: 50, y: 14 },
  ],
}

export const LISTA_FORMACOES = Object.keys(FORMACOES) as Formacao[]
export const FORMACAO_PADRAO: Formacao = '4-4-2'

export interface JogadorPrancheta {
  id: string
  nome: string
  posicao: Posicao
  overall: number
  /** Jogador real: id na base real (a tela mostra o lado de campo). */
  realId?: string | null
}

/** Vaga escalada: o titular do elenco, um alvo marcado (pontilhado, "se vier") ou vazia. */
export interface VagaEscalada extends VagaFormacao {
  jogador: JogadorPrancheta | null
  alvo: boolean
}

export interface Escalacao {
  formacao: Formacao
  vagas: VagaEscalada[]
  /** Quem sobrou: os do elenco primeiro (melhor OVR), depois os alvos que nao viraram titulares. */
  banco: Array<{ jogador: JogadorPrancheta; alvo: boolean }>
}

const porOvr = (a: JogadorPrancheta, b: JogadorPrancheta) => b.overall - a.overall || (a.id < b.id ? -1 : 1)

/**
 * Escala o time na formacao: cada vaga recebe o melhor OVR da posicao no elenco; vaga que sobrar
 * vazia recebe o melhor alvo marcado da posicao (pontilhado). Ninguem joga fora da posicao.
 */
export function escalar(elenco: readonly JogadorPrancheta[], formacao: Formacao, alvos: readonly JogadorPrancheta[] = []): Escalacao {
  const doElenco = new Set(elenco.map((j) => j.id))
  const filaElenco = new Map<Posicao, JogadorPrancheta[]>()
  const filaAlvos = new Map<Posicao, JogadorPrancheta[]>()
  for (const p of POSICOES) {
    filaElenco.set(p, elenco.filter((j) => j.posicao === p).sort(porOvr))
    filaAlvos.set(p, alvos.filter((j) => j.posicao === p && !doElenco.has(j.id)).sort(porOvr))
  }
  const vagas: VagaEscalada[] = FORMACOES[formacao].map((v) => {
    const titular = filaElenco.get(v.posicao)?.shift()
    if (titular) return { ...v, jogador: titular, alvo: false }
    const alvo = filaAlvos.get(v.posicao)?.shift()
    return { ...v, jogador: alvo ?? null, alvo: Boolean(alvo) }
  })
  const banco = [
    ...POSICOES.flatMap((p) => filaElenco.get(p) ?? []).sort(porOvr).map((jogador) => ({ jogador, alvo: false })),
    ...POSICOES.flatMap((p) => filaAlvos.get(p) ?? []).sort(porOvr).map((jogador) => ({ jogador, alvo: true })),
  ]
  return { formacao, vagas, banco }
}

export type Comparacao = { tipo: 'vaga' } | { tipo: 'melhora'; diferenca: number } | { tipo: 'reserva'; diferenca: number } | { tipo: 'fora' }

/**
 * Compara um jogador da vitrine com o seu time (so o elenco, sem os alvos): vaga aberta na posicao,
 * melhora o titular mais fraco dela ("+5 OVR sobre o seu titular") ou chega como reserva.
 */
export function comparacaoComTitular(jogador: Pick<JogadorPrancheta, 'posicao' | 'overall'>, escalacao: Escalacao): Comparacao {
  const daPosicao = escalacao.vagas.filter((v) => v.posicao === jogador.posicao)
  if (daPosicao.length === 0) return { tipo: 'fora' }
  const titulares = daPosicao.flatMap((v) => (v.jogador && !v.alvo ? [v.jogador] : []))
  if (titulares.length < daPosicao.length) return { tipo: 'vaga' }
  const maisFraco = Math.min(...titulares.map((t) => t.overall))
  const diferenca = jogador.overall - maisFraco
  return diferenca > 0 ? { tipo: 'melhora', diferenca } : { tipo: 'reserva', diferenca }
}

/** Comparacao com o pior titular da posicao nas cartas do Mercado Aberto e na Mesa de negociacao. */
export function textoGanho(jogador: Pick<JogadorPrancheta, 'posicao' | 'overall'>, escalacao: Escalacao): { texto: string; bom: boolean } {
  const c = comparacaoComTitular(jogador, escalacao)
  if (c.tipo === 'vaga') return { texto: 'vaga aberta no seu time', bom: true }
  if (c.tipo === 'fora') return { texto: 'posição fora da formação', bom: false }
  if (c.tipo === 'melhora') return { texto: `+${c.diferenca} sobre seu titular`, bom: true }
  return { texto: c.diferenca === 0 ? 'igual ao seu titular' : `${c.diferenca} do seu titular`, bom: false }
}

/** Texto curto da comparacao para o card da vitrine. */
export function textoComparacao(c: Comparacao): string | null {
  if (c.tipo === 'vaga') return 'Vaga aberta no seu time'
  if (c.tipo === 'melhora') return `+${c.diferenca} OVR sobre o seu titular`
  if (c.tipo === 'reserva') return c.diferenca === 0 ? 'Mesmo OVR do seu titular' : `Reserva (${c.diferenca} OVR do titular)`
  return null
}

/** Le a formacao salva no navegador (qualquer valor estranho volta para a padrao). */
export function lerFormacao(valor: string | null): Formacao {
  return valor !== null && (LISTA_FORMACOES as string[]).includes(valor) ? (valor as Formacao) : FORMACAO_PADRAO
}

/** Le a lista de observacao salva no navegador (ids de jogadores; lixo vira lista vazia). */
export function lerObservados(valor: string | null): string[] {
  if (!valor) return []
  try {
    const dado: unknown = JSON.parse(valor)
    if (!Array.isArray(dado)) return []
    return [...new Set(dado.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80))].slice(0, 200)
  } catch {
    return []
  }
}

export const chaveFormacao = (clubeId: string) => `camisa-pesada:formacao:${clubeId}`
export const chaveObservados = (ligaId: string, clubeId: string) => `camisa-pesada:observados:${ligaId}:${clubeId}`

const ORDEM_DA_LISTA: Readonly<Record<Posicao, number>> = { GOL: 0, ZAG: 1, LAT: 2, VOL: 3, MEI: 4, ATA: 5 }

/** Ordem das listas de quem esta em campo: goleiro, zagueiros, laterais, volantes, meias, atacantes (cada linha da esquerda para a direita). So tela. */
export function emOrdemDeCampo<T extends { vaga: VagaFormacao }>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => ORDEM_DA_LISTA[a.vaga.posicao] - ORDEM_DA_LISTA[b.vaga.posicao] || a.vaga.x - b.vaga.x)
}
