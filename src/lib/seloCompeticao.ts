// Selo da competicao (item 40 do teste dos amigos em 2026-12-29: "nao dava para saber se o jogo era da Serie C
// ou da Copa do Brasil"): cada torneio com a sua cor fixa, igual no Modo Dia e no Modo Noite, como o selo
// de canto de uma transmissao de TV. Le o rotulo do jogo (`rotuloDoJogo`) e diz o formato do confronto.
import { ehMataMataCopa } from './copa'
import type { Partida } from '../tipos/dominio'

export interface EstiloDoSelo {
  /** Nome curto do torneio, em maiusculas. */
  nome: string
  fundo: string
  tinta: string
  borda: string
}

// Contraste da tinta sobre o fundo acima de 4,5:1 (conferido em seloCompeticao.test.ts)
const ESTILOS: ReadonlyArray<readonly [prefixo: string, estilo: EstiloDoSelo]> = [
  ['Série A', { nome: 'SÉRIE A', fundo: '#145c34', tinta: '#ffffff', borda: '#0a2e1a' }],
  ['Série B', { nome: 'SÉRIE B', fundo: '#2c3f8f', tinta: '#ffffff', borda: '#151f47' }],
  ['Série C', { nome: 'SÉRIE C', fundo: '#8a4a12', tinta: '#ffffff', borda: '#45250a' }],
  ['Copa do Brasil', { nome: 'COPA DO BRASIL', fundo: '#f2c230', tinta: '#123a1f', borda: '#1b6b35' }],
  ['Libertadores', { nome: 'LIBERTADORES', fundo: '#1c1a17', tinta: '#f0c75e', borda: '#b88a2a' }],
  ['Sul-Americana', { nome: 'SUL-AMERICANA', fundo: '#0e5f96', tinta: '#ffffff', borda: '#07304c' }],
  ['Recopa', { nome: 'RECOPA', fundo: '#7a1f2b', tinta: '#ffffff', borda: '#3d0f15' }],
  ['Mundial', { nome: 'MUNDIAL', fundo: '#4f2580', tinta: '#ffffff', borda: '#271240' }],
  ['Copa', { nome: 'COPA', fundo: '#b33a1e', tinta: '#ffffff', borda: '#5a1d0f' }],
]
const AMISTOSO: EstiloDoSelo = { nome: 'AMISTOSO', fundo: '#5b6470', tinta: '#ffffff', borda: '#2d3238' }

/** Estilo e o resto do rotulo ("Rodada 7", "2ª fase"), sem o nome do torneio. */
export function seloDoRotulo(rotulo: string): { estilo: EstiloDoSelo; detalhe: string } {
  const achado = ESTILOS.find(([p]) => rotulo === p || rotulo.startsWith(`${p} `))
  if (!achado) return { estilo: AMISTOSO, detalhe: rotulo === 'Amistoso' ? '' : rotulo }
  const [prefixo, estilo] = achado
  const resto = rotulo.slice(prefixo.length).replace(/^( de Clubes)?\s*•\s*/, '').trim()
  return { estilo, detalhe: resto }
}

/** "jogo unico" nos mata-matas de jogo unico (copas e Copa Relampago); ida e volta ja vem no rotulo da Serie. */
export function formatoDoJogo(p: Pick<Partida, 'divisao' | 'fase'>): string | null {
  if (p.fase === 'grupos' || p.fase === 'pontos_corridos' || p.fase === 'segunda_fase') return null
  if (ehMataMataCopa(p.fase) || ['CB', 'LIB', 'SUL', 'REC', 'MUN'].includes(p.divisao)) return 'jogo único'
  return null
}
