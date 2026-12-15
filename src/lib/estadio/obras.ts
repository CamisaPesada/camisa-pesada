// Regras das obras do estadio (decisoes do dono em 2026-12-15, Secao 3 item 4 do CLAUDE.md):
// so com o campeonato em andamento (o caixa inicial e do Leilao), uma obra por vez por clube,
// cada obra leva 2 rodadas e, durante a obra da arquibancada, o publico cai 25%.
// O custo de cada nivel entra junto com a economia geral do jogo, depois do Mercado.
import { CAPACIDADE_ARQUIBANCADA } from '../economia'
import type { NivelEstadio, StatusLiga } from '../../tipos/dominio'
import { nivelSeguro, type SetorEstadio } from './comum'

export const NIVEL_MAXIMO_ESTADIO = 5
export const DURACAO_OBRA_RODADAS = 2
/** Fracao do publico que continua cabendo com a arquibancada em obra. */
export const FATOR_PUBLICO_EM_OBRA = 0.75

export interface ObraEmAndamento {
  setor: SetorEstadio
  rodadasRestantes: number
}

export const MSG_OBRA_CAMPEONATO = 'Obras liberadas quando o campeonato começar: o caixa de agora é do Leilão.'
export const MSG_OBRA_MAXIMO = 'Este setor já está no nível máximo.'
export const MSG_OBRA_OUTRA = 'Já existe uma obra em andamento: é uma obra por vez.'

export const NOME_SETOR: Record<SetorEstadio, string> = {
  arquibancada: 'Arquibancadas',
  gramado: 'Gramado',
  ct: 'CT & DM',
  iluminacao: 'Iluminação',
}

export function campeonatoEmAndamento(status: StatusLiga): boolean {
  return status === 'temporada' || status === 'mata_mata'
}

/** Motivo para NAO poder comecar a obra agora (null = pode). */
export function problemaNaObra(status: StatusLiga, niveis: NivelEstadio, obra: ObraEmAndamento | null, setor: SetorEstadio): string | null {
  if (!campeonatoEmAndamento(status)) return MSG_OBRA_CAMPEONATO
  if (obra) return MSG_OBRA_OUTRA
  if (nivelSeguro(niveis[setor]) >= NIVEL_MAXIMO_ESTADIO) return MSG_OBRA_MAXIMO
  return null
}

/** Publico maximo do estadio, ja com a reducao da obra na arquibancada. */
export function publicoMaximo(nivelArquibancada: number, obra: ObraEmAndamento | null): number {
  const capacidade = CAPACIDADE_ARQUIBANCADA[nivelSeguro(nivelArquibancada)]
  return obra?.setor === 'arquibancada' ? Math.round(capacidade * FATOR_PUBLICO_EM_OBRA) : capacidade
}

/** Passa uma rodada: a obra anda e, quando acaba, o setor sobe 1 nivel. */
export function avancarObra(niveis: NivelEstadio, obra: ObraEmAndamento | null): { niveis: NivelEstadio; obra: ObraEmAndamento | null } {
  if (!obra) return { niveis, obra: null }
  const restantes = obra.rodadasRestantes - 1
  if (restantes > 0) return { niveis, obra: { ...obra, rodadasRestantes: restantes } }
  const novoNivel = Math.min(NIVEL_MAXIMO_ESTADIO, nivelSeguro(niveis[obra.setor]) + 1)
  return { niveis: { ...niveis, [obra.setor]: novoNivel }, obra: null }
}

/** Niveis com um setor subindo 1 nivel (para o "Ver como fica"). */
export function niveisComProximo(niveis: NivelEstadio, setor: SetorEstadio): NivelEstadio {
  return { ...niveis, [setor]: Math.min(NIVEL_MAXIMO_ESTADIO, nivelSeguro(niveis[setor]) + 1) }
}
