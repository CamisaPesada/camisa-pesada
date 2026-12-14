// PALETA_RETRO fixa de 24 cores (escudos, editor da Forja e UI).
// O indice de cada cor e gravado no JSON do escudo: NUNCA reordene esta lista.

export const PALETA_RETRO: readonly string[] = [
  '#101018', // 0  preto
  '#f4f4f4', // 1  branco
  '#7f7f8a', // 2  cinza
  '#c8c8d0', // 3  cinza claro
  '#b01818', // 4  vermelho
  '#e83838', // 5  vermelho claro
  '#6a1028', // 6  grena / vinho
  '#f08020', // 7  laranja
  '#f8d030', // 8  amarelo
  '#c89028', // 9  dourado
  '#186c30', // 10 verde
  '#38b048', // 11 verde claro
  '#0c4020', // 12 verde escuro
  '#1838a8', // 13 azul
  '#3870e0', // 14 azul royal
  '#70b8f0', // 15 celeste
  '#101848', // 16 azul marinho
  '#6828a0', // 17 roxo
  '#b070e0', // 18 lilas
  '#e070a8', // 19 rosa
  '#6a4020', // 20 marrom
  '#e8c898', // 21 bege
  '#2a8a8a', // 22 petroleo
  '#a8e070', // 23 verde limao
]

export const NOME_CORES: readonly string[] = [
  'Preto', 'Branco', 'Cinza', 'Cinza claro', 'Vermelho', 'Vermelho claro', 'Grená', 'Laranja',
  'Amarelo', 'Dourado', 'Verde', 'Verde claro', 'Verde escuro', 'Azul', 'Azul royal', 'Celeste',
  'Azul marinho', 'Roxo', 'Lilás', 'Rosa', 'Marrom', 'Bege', 'Petróleo', 'Verde limão',
]

export const COR_CONTORNO = 0

/** Converte "#rrggbb" em [r, g, b]. */
export function hexParaRgb(hex: string): [number, number, number] {
  const limpo = hex.replace('#', '')
  const n = parseInt(limpo.length === 3 ? limpo.split('').map((c) => c + c).join('') : limpo, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Escurece/clareia uma cor hex (fator negativo escurece). */
export function ajustarCor(hex: string, fator: number): string {
  const [r, g, b] = hexParaRgb(hex)
  const ajustar = (c: number) =>
    Math.max(0, Math.min(255, Math.round(fator >= 0 ? c + (255 - c) * fator : c * (1 + fator))))
  return `#${[ajustar(r), ajustar(g), ajustar(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

/** Luminancia relativa simples (0 escuro .. 1 claro) para escolher texto legivel. */
export function luminancia(hex: string): number {
  const [r, g, b] = hexParaRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

/**
 * Sombreado 16-bit dentro da propria paleta: para cada indice, [sombra, luz].
 * Usado no bisel 3D dos escudos (luz vinda do canto superior esquerdo).
 */
export const SOMBRA_LUZ: ReadonlyArray<readonly [number, number]> = [
  [0, 16], // 0 preto
  [3, 1], // 1 branco
  [16, 3], // 2 cinza
  [2, 1], // 3 cinza claro
  [6, 5], // 4 vermelho
  [4, 19], // 5 vermelho claro
  [0, 4], // 6 grena
  [4, 8], // 7 laranja
  [9, 21], // 8 amarelo
  [20, 8], // 9 dourado
  [12, 11], // 10 verde
  [10, 23], // 11 verde claro
  [0, 10], // 12 verde escuro
  [16, 14], // 13 azul
  [13, 15], // 14 azul royal
  [14, 1], // 15 celeste
  [0, 13], // 16 azul marinho
  [16, 18], // 17 roxo
  [17, 1], // 18 lilas
  [6, 1], // 19 rosa
  [0, 9], // 20 marrom
  [9, 1], // 21 bege
  [16, 15], // 22 petroleo
  [11, 1], // 23 verde limao
]

export const sombraDe = (indice: number): number => SOMBRA_LUZ[indice]?.[0] ?? indice
export const luzDe = (indice: number): number => SOMBRA_LUZ[indice]?.[1] ?? indice
