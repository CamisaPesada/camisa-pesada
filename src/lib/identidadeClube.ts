// Regras da identidade do clube (Forja do Clube, Marco 2): nome, sigla, cidade, fundacao, lema,
// nome do estadio, escudo e uniformes. As MESMAS regras e mensagens estao em `salvar_identidade_clube`
// (supabase_schema.sql): o modo local e as telas usam este arquivo, o modo online usa o banco.
import type { Clube, DadosIdentidade, Escudo, StatusLiga } from '../tipos/dominio'
import { lerUniforme, MAX_PATROCINIO } from './uniforme'

export const LIMITES_IDENTIDADE = {
  nomeMin: 3,
  nomeMax: 28,
  lemaMax: 40,
  estadioMin: 3,
  estadioMax: 32,
  fundacaoMin: 1850,
} as const

const LETRAS_ESCUDO = /^[a-x.]+$/

/** Escudo no formato leve da Regra R1.7 (o banco confere o mesmo em `escudo_valido`). */
export function escudoValido(escudo: Escudo | null | undefined): boolean {
  if (!escudo || typeof escudo !== 'object' || Object.keys(escudo).length !== 2) return false
  const tamanho = escudo.versao === 2 ? 1024 : escudo.versao === 1 ? 576 : -1
  return typeof escudo.pixels === 'string' && escudo.pixels.length === tamanho && LETRAS_ESCUDO.test(escudo.pixels)
}

/** Normaliza o que o usuario digitou (espacos nas pontas, sigla e UF em maiusculas). */
export function normalizarIdentidade(d: DadosIdentidade): DadosIdentidade {
  return {
    ...d,
    nome: d.nome.trim(),
    sigla: d.sigla.trim().toUpperCase(),
    estado: d.estado.trim().toUpperCase(),
    cidade: d.cidade.trim(),
    lema: d.lema.trim(),
    nomeEstadio: d.nomeEstadio.trim(),
    uniformeTitular: { ...d.uniformeTitular, patrocinio: d.uniformeTitular.patrocinio.trim() },
    uniformeReserva: { ...d.uniformeReserva, patrocinio: d.uniformeReserva.patrocinio.trim() },
  }
}

/**
 * Primeiro problema encontrado (mensagem para o jogador) ou null se esta tudo certo.
 * `siglasUsadas`: siglas dos OUTROS clubes da liga.
 */
export function problemaNaIdentidade(dados: DadosIdentidade, siglasUsadas: ReadonlySet<string>, anoAtual: number): string | null {
  const d = normalizarIdentidade(dados)
  const L = LIMITES_IDENTIDADE
  if (d.nome.length < L.nomeMin || d.nome.length > L.nomeMax) return `O nome do clube precisa ter entre ${L.nomeMin} e ${L.nomeMax} caracteres.`
  if (!/^[A-Z]{3}$/.test(d.sigla)) return 'A sigla precisa ter 3 letras (A-Z).'
  if (siglasUsadas.has(d.sigla)) return `A sigla ${d.sigla} já existe nesta liga.`
  if (
    !/^[A-Z]{2}$/.test(d.estado) ||
    d.cidade.length < 2 ||
    d.cidade.length > 40 ||
    !(d.lat >= -34 && d.lat <= 6) ||
    !(d.lng >= -74 && d.lng <= -34)
  ) {
    return 'Escolha um estado e uma cidade da lista.'
  }
  if (!Number.isInteger(d.fundacao) || d.fundacao < L.fundacaoMin || d.fundacao > anoAtual) {
    return `O ano de fundação precisa ser entre ${L.fundacaoMin} e ${anoAtual}.`
  }
  if (d.lema.length > L.lemaMax) return `O lema pode ter no máximo ${L.lemaMax} caracteres.`
  if (d.nomeEstadio.length < L.estadioMin || d.nomeEstadio.length > L.estadioMax) {
    return `O nome do estádio precisa ter entre ${L.estadioMin} e ${L.estadioMax} caracteres.`
  }
  if (!escudoValido(d.escudo)) return 'Escudo inválido: refaça o desenho.'
  if (!lerUniforme(d.uniformeTitular) || !lerUniforme(d.uniformeReserva)) {
    return `Uniforme inválido: confira as cores e o patrocínio (até ${MAX_PATROCINIO} letras).`
  }
  return null
}

/** Edicao livre ate a 1a rodada do campeonato: lobby, Mercado Inicial e pre-temporada (rodada 0). */
export function edicaoLivre(liga: { status: StatusLiga; rodadaAtual: number }): boolean {
  return liga.status === 'lobby' || liga.status === 'mercado' || (liga.status === 'temporada' && liga.rodadaAtual === 0)
}

export type SituacaoEdicao =
  | { pode: true; livre: boolean }
  | { pode: false; motivo: string }

/** Se o tecnico pode mudar a identidade agora (com o campeonato rolando: 1 vez por temporada). */
export function situacaoEdicao(
  clube: Pick<Clube, 'identidadeEditadaTemporada'>,
  liga: { status: StatusLiga; temporadaAtual: number; rodadaAtual: number },
): SituacaoEdicao {
  if (edicaoLivre(liga)) return { pode: true, livre: true }
  if (clube.identidadeEditadaTemporada === liga.temporadaAtual) {
    return { pode: false, motivo: 'Você já mudou a identidade nesta temporada. A próxima mudança libera na temporada que vem.' }
  }
  return { pode: true, livre: false }
}

/** Com o campeonato rolando a cidade fica fixa (mapa, viagens e cenario do estadio). */
export function mudouDeCidade(clube: Pick<Clube, 'estado' | 'cidade'>, dados: Pick<DadosIdentidade, 'estado' | 'cidade'>): boolean {
  return clube.estado !== dados.estado.trim().toUpperCase() || clube.cidade !== dados.cidade.trim()
}
