// Cidades da Forja do Clube: as capitais e algumas cidades medias de cada estado (decisao do dono
// em 2026-12-15). A cidade define o estado, a regiao (cenario do estadio e chances de clima) e o
// ponto no Mapa do Brasil. Lista gerada por ferramentas/montarCidades.ts (nunca editar a mao).
import dados from '../dados/cidades.json'
import { UF_POR_SIGLA, type Cidade, type UF } from './geografia'

export interface CidadeForja extends Cidade {
  capital: boolean
}

export const CIDADES_FORJA: readonly CidadeForja[] = (dados.cidades as Array<[string, string, number, number, number]>).map(
  ([nome, uf, lat, lng, capital]) => ({ nome, uf, lat, lng, capital: capital === 1 }),
)

/** Cidades de um estado: a capital primeiro, depois em ordem alfabetica. */
export function cidadesDoEstado(uf: string): CidadeForja[] {
  return CIDADES_FORJA.filter((c) => c.uf === uf).sort((a, b) => Number(b.capital) - Number(a.capital) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

export function acharCidade(uf: string, nome: string): CidadeForja | null {
  return CIDADES_FORJA.find((c) => c.uf === uf && c.nome === nome) ?? null
}

export function regiaoDaUf(uf: string): UF['regiao'] | null {
  return UF_POR_SIGLA[uf]?.regiao ?? null
}
