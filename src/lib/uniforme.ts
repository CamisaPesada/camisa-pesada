// Uniformes: padroes de camisa, sorteio para clubes IA e desenho da camisa 16x16.
// A funcao corDoPadrao() e a mesma usada no Palette Swap dos sprites (Marcos 2 e 5).
import type { Gola, Manga, PadraoUniforme, Uniforme } from '../tipos/dominio'
import { PALETA_RETRO, hexParaRgb } from './paleta'
import type { Rng } from './prng'

export const NOME_PADRAO: Record<PadraoUniforme, string> = {
  liso: 'Liso',
  listras_verticais: 'Listras Verticais',
  faixa_diagonal: 'Faixa Diagonal',
  listras_horizontais: 'Listras Horizontais',
  dividido: 'Dividido',
  tricolor: 'Tricolor',
}
export const LISTA_PADROES: readonly PadraoUniforme[] = [
  'liso', 'listras_verticais', 'faixa_diagonal', 'listras_horizontais', 'dividido', 'tricolor',
]
export const LISTA_GOLAS: readonly Gola[] = ['redonda', 'v', 'polo']
export const LISTA_MANGAS: readonly Manga[] = ['curta', 'longa']

export const PATROCINIOS_FICTICIOS: readonly string[] = [
  'Padaria Pão Quente', 'Auto Peças Boa Vista', 'Farmácia Saúde Já', 'Mercadinho Bom Preço',
  'Construtora Alicerce', 'Rádio Bola 98 FM', 'Sorveteria Polo Sul', 'Móveis Cupim Feliz',
  'Oficina do Tião', 'Café Serra Azul', 'Agropecuária Boi Gordo', 'Posto Rota 101',
  'Ótica Olho Vivo', 'Pastelaria Pasteu', 'Lava-Jato Brilho', 'Açougue Boi na Brasa',
  'Ferragens Prego Firme', 'Transportes Estradao', 'Pizzaria Forno a Lenha', 'Calçados Passo Certo',
]

/**
 * Cor de um pixel do tronco/mangas conforme o padrao.
 * (x, y) em coordenadas locais da peca; largura = largura da peca.
 */
export function corDoPadrao(uniforme: Uniforme, x: number, y: number, largura: number): string {
  const [p, s, d] = uniforme.cores
  switch (uniforme.padrao) {
    case 'liso':
      return p
    case 'listras_verticais':
      return Math.floor(x / 2) % 2 === 0 ? p : s
    case 'listras_horizontais':
      return Math.floor(y / 2) % 2 === 0 ? p : s
    case 'faixa_diagonal': {
      const diag = x + y - Math.floor(largura * 0.75)
      return diag >= -1 && diag <= 1 ? s : p
    }
    case 'dividido':
      return x < largura / 2 ? p : s
    case 'tricolor': {
      const faixa = Math.floor(x / 2) % 3
      return faixa === 0 ? p : faixa === 1 ? s : d
    }
  }
}

// Camisa 16x16: '#' tronco, 'm' manga, 'g' gola, 'l' manga longa (so se longa)
const MOLDE_CAMISA: readonly string[] = [
  '................',
  '.....gg..gg.....',
  '..mmm#gggg#mmm..',
  '.mmmm######mmmm.',
  '.mmmm######mmmm.',
  '.mmmm######mmmm.',
  '.lll.######.lll.',
  '.lll.######.lll.',
  '.....######.....',
  '.....######.....',
  '.....######.....',
  '.....######.....',
  '.....######.....',
  '.....######.....',
  '................',
  '................',
]

/** Desenha a camisa 16x16 (com contorno) e retorna RGBA para putImageData. */
export function camisaParaRgba(uniforme: Uniforme): Uint8ClampedArray<ArrayBuffer> {
  const N = 16
  const cores: Array<string | null> = new Array(N * N).fill(null)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const c = MOLDE_CAMISA[y][x]
      if (c === '#' || c === 'm' || (c === 'l' && uniforme.manga === 'longa')) {
        cores[y * N + x] = corDoPadrao(uniforme, x - 1, y, 14)
      } else if (c === 'g') {
        cores[y * N + x] = uniforme.cores[2]
      }
    }
  }
  // Gola em V: abre um "V" no peito; Polo: gola mais alta
  if (uniforme.gola === 'v') {
    cores[3 * N + 7] = uniforme.cores[2]
    cores[3 * N + 8] = uniforme.cores[2]
  } else if (uniforme.gola === 'polo') {
    cores[6] = uniforme.cores[2]
    cores[9] = uniforme.cores[2]
    cores[3 * N + 7] = uniforme.cores[2]
  }
  // Contorno escuro de 1px em volta de tudo
  const contorno = PALETA_RETRO[0]
  const final = [...cores]
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (cores[y * N + x]) continue
      const vizinho = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < N && vy < N && cores[vy * N + vx])
      if (vizinho) final[y * N + x] = contorno
    }
  }
  const dados = new Uint8ClampedArray(new ArrayBuffer(N * N * 4))
  final.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados[i * 4] = r
    dados[i * 4 + 1] = g
    dados[i * 4 + 2] = b
    dados[i * 4 + 3] = 255
  })
  return dados
}

/** Uniforme titular a partir das cores do clube. */
export function sortearUniformeTitular(rng: Rng, cores: [string, string, string]): Uniforme {
  return {
    padrao: rng.escolher(LISTA_PADROES),
    cores,
    gola: rng.escolher(LISTA_GOLAS),
    manga: rng.chance(0.25) ? 'longa' : 'curta',
    patrocinio: rng.escolher(PATROCINIOS_FICTICIOS),
  }
}

/** Uniforme reserva: normalmente branco/claro com detalhes da cor principal (contraste garantido). */
export function sortearUniformeReserva(rng: Rng, titular: Uniforme): Uniforme {
  const [p, s] = titular.cores
  const branco = PALETA_RETRO[1]
  const base = p.toLowerCase() === branco ? PALETA_RETRO[0] : branco
  return {
    padrao: rng.escolher(['liso', 'faixa_diagonal', 'listras_verticais', 'dividido'] as const),
    cores: [base, p, s.toLowerCase() === base ? p : s],
    gola: titular.gola,
    manga: titular.manga,
    patrocinio: titular.patrocinio,
  }
}
