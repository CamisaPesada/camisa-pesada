// Uniformes: padroes de camisa, sorteio para clubes IA e desenho da camisa 32x32.
// A funcao corDoPadrao() e a mesma usada no Palette Swap dos sprites (Marcos 2 e 5).
import type { Gola, Manga, PadraoUniforme, Uniforme } from '../tipos/dominio'
import { PALETA_RETRO, ajustarCor, hexParaRgb, luminancia } from './paleta'
import type { Rng } from './prng'

export const NOME_PADRAO: Record<PadraoUniforme, string> = {
  liso: 'Liso',
  listras_verticais: 'Listras Verticais',
  faixa_diagonal: 'Faixa Diagonal',
  listras_horizontais: 'Listras Horizontais',
  dividido: 'Dividido',
  tricolor: 'Tricolor',
  faixa_peito: 'Faixa no Peito',
  v_peito: 'V no Peito',
  listras_finas: 'Listras Finas',
  quadriculado: 'Quadriculado',
  degrade: 'Degradê',
  mangas_contrastantes: 'Mangas e Ombros',
  listras_diagonais: 'Listras Diagonais',
  bolinhas: 'Bolinhas',
  faixa_vertical: 'Faixa Vertical',
  metade_diagonal: 'Metade Diagonal',
  cruz_peito: 'Cruz no Peito',
  listras_tricolores: 'Listras Tricolores',
}
export const LISTA_PADROES: readonly PadraoUniforme[] = [
  'liso', 'listras_verticais', 'listras_finas', 'listras_horizontais', 'faixa_diagonal', 'listras_diagonais',
  'faixa_vertical', 'faixa_peito', 'v_peito', 'cruz_peito', 'dividido', 'metade_diagonal', 'tricolor',
  'quadriculado', 'bolinhas', 'degrade', 'mangas_contrastantes', 'listras_tricolores',
]
/** Sorteio dos clubes provisorios: so os 6 padroes originais, para os uniformes ja sorteados nao mudarem (Regra R2). */
const PADROES_DO_SORTEIO: readonly PadraoUniforme[] = [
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

const mod = (n: number, m: number) => ((n % m) + m) % m

/** Matriz de Bayer 4x4 (degrade em pixel art sem cores novas). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/**
 * Cor de um pixel do tronco/mangas conforme o padrao.
 * (x, y) em coordenadas locais do tronco; largura e altura = tamanho do tronco;
 * passo = espessura das listras em pixels (2 nos sprites, 3 na camisa 32x32);
 * manga = o pixel e de manga (padrao "Mangas e Ombros").
 */
export function corDoPadrao(uniforme: Uniforme, x: number, y: number, largura: number, passo = 2, altura = largura, manga = false): string {
  const [p, s, d] = uniforme.cores
  const centro = (largura - 1) / 2
  switch (uniforme.padrao) {
    case 'liso':
      return p
    case 'listras_verticais':
      return mod(Math.floor(x / passo), 2) === 0 ? p : s
    case 'listras_horizontais':
      return mod(Math.floor(y / passo), 2) === 0 ? p : s
    case 'listras_tricolores': {
      const faixa = mod(Math.floor(y / passo), 3)
      return faixa === 0 ? p : faixa === 1 ? s : d
    }
    case 'faixa_diagonal': {
      const diag = x + y - Math.floor(largura * 0.75)
      return Math.abs(diag) <= passo - 1 ? s : p
    }
    case 'dividido':
      return x < largura / 2 ? p : s
    case 'tricolor': {
      const faixa = mod(Math.floor(x / passo), 3)
      return faixa === 0 ? p : faixa === 1 ? s : d
    }
    case 'faixa_peito':
      return Math.abs(y + 0.5 - altura * 0.3) < Math.max(1, altura * 0.09) ? s : p
    case 'v_peito': {
      const linha = (largura / 2 - Math.abs(x - centro)) * 0.6
      return y >= linha && y < linha + passo ? s : p
    }
    case 'listras_finas':
      return mod(x, 2) === 0 ? p : s
    case 'quadriculado':
      return mod(Math.floor(x / passo) + Math.floor(y / passo), 2) === 0 ? p : s
    case 'degrade': {
      // Topo e barra lisos; a transicao pontilhada fica so no meio da camisa
      const t = Math.min(1, Math.max(0, ((y + 0.5) / altura - 0.3) / 0.45))
      return t > (BAYER[mod(y, 4) * 4 + mod(x, 4)] + 0.5) / 16 ? s : p
    }
    case 'mangas_contrastantes':
      return manga || (y < passo && Math.abs(x - centro) > largura * 0.22) ? s : p
    case 'listras_diagonais':
      return mod(Math.floor((x + y) / passo), 2) === 0 ? p : s
    case 'bolinhas': {
      const celula = passo * 2
      const cx = mod(x + (mod(Math.floor(y / celula), 2) === 1 ? passo : 0), celula)
      const cy = mod(y, celula)
      const tamanho = Math.max(1, passo - 1)
      return cx >= 1 && cx < 1 + tamanho && cy >= 1 && cy < 1 + tamanho ? s : p
    }
    case 'faixa_vertical':
      return Math.abs(x - centro) < largura / 7 ? s : p
    case 'metade_diagonal':
      return (x + 0.5) / largura + (y + 0.5) / altura > 1 ? s : p
    case 'cruz_peito':
      return Math.abs(x - centro) < Math.max(1, largura / 12) || Math.abs(y + 0.5 - altura * 0.3) < Math.max(1, altura / 14) ? s : p
  }
}

/** Tronco da camisa 32x32 (colunas 8 a 23, linhas 3 a 28): a regua dos padroes de posicao fixa. */
export const TRONCO_CAMISA = { x: 8, y: 3, largura: 16, altura: 26 } as const

/**
 * Cor do padrao num ponto do tronco da camisa grande (x 0..15, y 0..25; fora disso = mangas).
 * O boneco usa a mesma funcao nos padroes de posicao fixa, para a faixa cair no mesmo lugar.
 */
export function corNaCamisa(uniforme: Uniforme, x: number, y: number, manga: boolean): string {
  return corDoPadrao(uniforme, x, y, 24, 3, TRONCO_CAMISA.altura, manga)
}

// ---------------------------------------------------------------------
// Camisa 32x32 desenhada por geometria (tronco, mangas anguladas, gola,
// punhos, dobras de tecido, escudinho e patrocinio no peito).
// ---------------------------------------------------------------------
export const TAMANHO_CAMISA = 32
type Ponto = readonly [number, number]

function dentroPoligono(px: number, py: number, poligono: readonly Ponto[]): boolean {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i]
    const [xj, yj] = poligono[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

function distanciaReta(px: number, py: number, [ax, ay]: Ponto, [bx, by]: Ponto): number {
  return Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / Math.hypot(bx - ax, by - ay)
}

// Manga esquerda (a direita e espelhada); coordenadas continuas do canvas
const MANGA_CURTA: readonly Ponto[] = [[11, 3], [1, 10.5], [5, 15], [9, 11.5]]
const MANGA_LONGA: readonly Ponto[] = [[1, 10.5], [5, 15], [5.2, 24], [1, 24]]
const PUNHO_A: Ponto = [1, 10.5]
const PUNHO_B: Ponto = [5, 15]
const espelhar = (pts: readonly Ponto[]): Ponto[] => pts.map(([x, y]) => [TAMANHO_CAMISA - x, y] as const)

// Regioes: 0 vazio, 1 tronco, 2 manga esq, 3 manga dir
const LARGURA_TRONCO = (y: number) => (y < 3 ? -1 : y === 3 ? 6 : y === 4 ? 7 : y <= 28 ? 8 : -1)

/** Desenha a camisa 32x32 (com contorno) e retorna RGBA para putImageData. */
export function camisaParaRgba(uniforme: Uniforme): Uint8ClampedArray<ArrayBuffer> {
  const N = TAMANHO_CAMISA
  const [primaria, , detalhe] = uniforme.cores
  const longa = uniforme.manga === 'longa'
  const cores: Array<string | null> = new Array(N * N).fill(null)
  const regiao = new Array<number>(N * N).fill(0)
  const mangaDir = espelhar(MANGA_CURTA)
  const longaDir = espelhar(MANGA_LONGA)
  const cx = N / 2

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const px = x + 0.5
      const py = y + 0.5
      const meia = LARGURA_TRONCO(y)
      if (meia > 0 && Math.abs(px - cx) <= meia) regiao[y * N + x] = 1
      else if (dentroPoligono(px, py, MANGA_CURTA) || (longa && dentroPoligono(px, py, MANGA_LONGA))) regiao[y * N + x] = 2
      else if (dentroPoligono(px, py, mangaDir) || (longa && dentroPoligono(px, py, longaDir))) regiao[y * N + x] = 3
    }
  }

  // Cor base pelo padrao + sombreado de tecido (luz vinda da esquerda)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const r = regiao[y * N + x]
      if (!r) continue
      let cor = corNaCamisa(uniforme, x - TRONCO_CAMISA.x, y - TRONCO_CAMISA.y, r !== 1)
      let luz = 0
      if (r === 1) {
        if (x >= 21) luz -= 0.2
        else if (x === 8) luz -= 0.1
        else if (x >= 10 && x <= 11 && y >= 5 && y <= 22) luz += 0.12
        if (y >= 27) luz -= 0.18
        // dobras: axilas e cintura
        if ((y === 12 && (x === 9 || x === 22)) || (y === 13 && (x === 10 || x === 21))) luz -= 0.28
        if ((y === 22 && x >= 13 && x <= 15) || (y === 23 && x >= 15 && x <= 17)) luz -= 0.14
      } else {
        const xs = r === 2 ? x : N - 1 - x
        const ponta = longa && y >= 22
        const punhoCurto = !longa && distanciaReta(xs + 0.5, y + 0.5, PUNHO_A, PUNHO_B) < 1.7
        if (ponta || punhoCurto) cor = detalhe
        if (r === 3) luz -= 0.16
        // costura da manga com o tronco
        const vizinhoTronco = [x - 1, x + 1].some((vx) => regiao[y * N + vx] === 1)
        if (vizinhoTronco && y >= 8) luz -= 0.3
        // parte de baixo da manga mais escura
        if (distanciaReta(xs + 0.5, y + 0.5, [5, 15], [9, 11.5]) < 1.2) luz -= 0.15
      }
      cores[y * N + x] = luz === 0 ? cor : ajustarCor(cor, luz)
    }
  }

  // Gola
  const interior = ajustarCor(primaria, -0.5)
  const pintar = (x: number, y: number, cor: string) => {
    if (x >= 0 && y >= 0 && x < N && y < N) cores[y * N + x] = cor
  }
  for (let y = 0; y <= 10; y++) {
    for (let x = 9; x <= 22; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5
      if (uniforme.gola === 'v') {
        const abertura = (8.5 - dy) * 0.55
        if (dy >= 1 && Math.abs(dx) <= abertura) pintar(x, y, interior)
        else if (dy >= 1 && Math.abs(dx) <= abertura + 1.4 && dy <= 9) pintar(x, y, detalhe)
      } else {
        const interno = (dx / 3.4) ** 2 + ((dy - 1.5) / 3) ** 2 <= 1
        const externo = (dx / 4.9) ** 2 + ((dy - 1.5) / 4.3) ** 2 <= 1
        if (interno && dy >= 1) pintar(x, y, interior)
        else if (externo && dy >= 1) pintar(x, y, detalhe)
      }
    }
  }
  if (uniforme.gola === 'polo') {
    // abas da gola e carcela com botoes
    for (const [x, y] of [[12, 3], [12, 4], [13, 4], [13, 5], [19, 3], [19, 4], [18, 4], [18, 5]] as const) pintar(x, y, detalhe)
    for (let y = 5; y <= 9; y++) {
      pintar(15, y, detalhe)
      pintar(16, y, detalhe)
    }
    pintar(15, 6, interior)
    pintar(16, 8, interior)
  }

  // Escudinho no peito (lado esquerdo do atleta) e marca do fornecedor
  const contraste = luminancia(primaria) > 0.55 ? PALETA_RETRO[0] : PALETA_RETRO[1]
  pintar(19, 7, detalhe)
  pintar(20, 7, detalhe)
  pintar(19, 8, detalhe)
  pintar(20, 8, ajustarCor(detalhe, -0.3))
  pintar(11, 7, contraste)
  pintar(12, 8, contraste)

  // Patrocinio: placa no peito com "letras" deterministicas pelo nome
  const nome = uniforme.patrocinio || 'Camisa Pesada'
  let h = 0
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0
  const corTexto = luminancia(contraste) > 0.5 ? PALETA_RETRO[16] : PALETA_RETRO[8]
  for (let y = 14; y <= 17; y++) {
    for (let x = 10; x <= 21; x++) pintar(x, y, contraste)
  }
  for (let x = 11; x <= 20; x++) {
    if ((x - 11) % 3 === 2) continue // espaco entre "letras"
    const bits = (h >>> ((x - 11) * 3)) & 7
    if (bits & 1 || x === 11) pintar(x, 15, corTexto)
    if (bits & 2 || (x - 11) % 3 === 0) pintar(x, 16, corTexto)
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
    padrao: rng.escolher(PADROES_DO_SORTEIO),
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

const HEX = /^#[0-9a-f]{6}$/i
export const MAX_PATROCINIO = 24

/** Uniforme vindo de fora (banco ou navegador): null se algo nao bate. */
export function lerUniforme(x: unknown): Uniforme | null {
  if (!x || typeof x !== 'object') return null
  const u = x as Record<string, unknown>
  if (!LISTA_PADROES.includes(u.padrao as PadraoUniforme)) return null
  if (!Array.isArray(u.cores) || u.cores.length !== 3 || !u.cores.every((c) => typeof c === 'string' && HEX.test(c))) return null
  if (!LISTA_GOLAS.includes(u.gola as Gola) || !LISTA_MANGAS.includes(u.manga as Manga)) return null
  if (typeof u.patrocinio !== 'string' || u.patrocinio.length > MAX_PATROCINIO) return null
  const indice = (v: unknown) => v === undefined || v === 0 || v === 1 || v === 2
  if (!indice(u.calcao) || !indice(u.meiao)) return null
  const lido: Uniforme = {
    padrao: u.padrao as PadraoUniforme,
    cores: [...u.cores] as [string, string, string],
    gola: u.gola as Gola,
    manga: u.manga as Manga,
    patrocinio: u.patrocinio,
  }
  if (u.calcao !== undefined) lido.calcao = u.calcao as 0 | 1 | 2
  if (u.meiao !== undefined) lido.meiao = u.meiao as 0 | 1 | 2
  return lido
}

const distanciaCor = (a: string, b: string) => {
  const [r1, g1, b1] = hexParaRgb(a)
  const [r2, g2, b2] = hexParaRgb(b)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2)
}

/** Padroes em que a 1a e a 2a cor ocupam areas parecidas: de longe, trocar as duas nao muda a camisa. */
const PADROES_MEIO_A_MEIO: ReadonlySet<PadraoUniforme> = new Set<PadraoUniforme>([
  'listras_verticais', 'listras_finas', 'listras_horizontais', 'listras_diagonais', 'dividido', 'metade_diagonal', 'quadriculado',
])

/**
 * Titular e reserva parecidos demais: em campo, quando as camisas dos dois times se confundem,
 * o visitante joga de reserva; um reserva igual ao titular nao resolve o choque.
 * Cores trocadas (vermelho e branco x branco e vermelho) so confundem nos padroes meio a meio.
 */
/** Padroes meio a meio: com as cores trocadas, titular e reserva se confundem em campo. */
export const ehPadraoMeioAMeio = (padrao: PadraoUniforme): boolean => PADROES_MEIO_A_MEIO.has(padrao)

export function uniformesParecidos(titular: Uniforme, reserva: Uniforme): boolean {
  const [p1, s1] = titular.cores
  const [p2, s2] = reserva.cores
  if (distanciaCor(p1, p2) < 90) return true
  const meioAMeio = PADROES_MEIO_A_MEIO.has(titular.padrao) || PADROES_MEIO_A_MEIO.has(reserva.padrao)
  return meioAMeio && distanciaCor(p1, s2) < 60 && distanciaCor(s1, p2) < 60
}
