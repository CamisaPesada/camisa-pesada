// Logo "Camisa Pesada": camisa listrada suja de barro com o titulo em arco.
// Desenhado 100% por codigo na resolucao nativa (124x130) e ampliado so por CSS em escala inteira.
// As letras vem da fonte gratuita Jersey 10 (Google Fonts, licenca OFL), ja rasterizadas aqui
// como mascaras de pixels: o logo nao depende de baixar fonte e sai identico em qualquer navegador.
// Para trocar a fonte: rasterizar as palavras na nova fonte e substituir MASCARA_CAMISA / MASCARA_PESADA.
import { ajustarCor, hexParaRgb } from './paleta'
import { criarRng } from './prng'

export const LARGURA_LOGO = 124
export const ALTURA_LOGO = 130
const W = LARGURA_LOGO
const H = ALTURA_LOGO

export interface CoresLogo {
  primaria: string
  secundaria: string
  gola: string
}

/** Cores oficiais do logo: listras verticais vermelhas e brancas com gola escura. */
export const CORES_LOGO: CoresLogo = { primaria: '#b01818', secundaria: '#f4f4f4', gola: '#26262e' }

const CONTORNO = '#101018'
const CREME = '#f4e8c8'
const BARRO = { escuro: '#3e220e', medio: '#6a4020', claro: '#8a5a30', brilho: '#c8a070' } as const
const LETRA = { luz: '#ffffff', base: '#f4f4f4', sombra: '#d8d8e0', bordaClara: '#e83838', borda: '#b01818' } as const

const MASCARA_CAMISA: readonly string[] = [
  '...#########.............#...........###............###..............##########............#.......',
  '..###########............##.........#####..........#####...####.....###########............##......',
  '..###########...........###.........#####..........#####...####.....###########...........###......',
  '###############.......#######.......#######......#######...####...###############.......#######....',
  '###############.......#######.......#######......#######...####...###############.......#######....',
  '######.....####.....###########.....#########..#########...####...#####......####.....###########..',
  '######.....####.....###########.....#########..#########...####...#####......####.....###########..',
  '####..............#######..######...####################...####...#####.............#######..######',
  '####..............#######..######...####################...####...#####.............#######..######',
  '####..............#####......####...#####.#######..#####...####...#############.....#####......####',
  '####..............#####......####...#####..######..#####...####...#############.....#####......####',
  '####..............#####......####...#####....##....#####...####.....#############...#####......####',
  '####..............#####......####...#####....##....#####...####.....#############...#####......####',
  '####..............###############...#####....##....#####...####......############...###############',
  '####..............###############...#####..........#####...####..............####...###############',
  '######.....####...###############...#####..........#####...####....###.......####...###############',
  '######.....####...###############...#####..........#####...####...#####......####...###############',
  '#######...#####...###############...#####..........#####...####...#####......####...###############',
  '###############...#####......####...#####..........#####...####...###############...#####......####',
  '###############...#####......####...#####..........#####...####...###############...#####......####',
  '..###########.....#####......####...#####..........#####...####.....###########.....#####......####',
  '..###########.....#####......####...#####..........#####...####.....###########.....#####......####',
]

const MASCARA_PESADA: readonly string[] = [
  '############.......############......##########............#...........############............##.......',
  '#############.....#############.....###########............##.........#############............##.......',
  '#############.....#############.....###########...........###.........##############...........##.......',
  '###############...#############...###############.......#######.......################.......######.....',
  '###############...#############...###############.......#######.......################.......######.....',
  '####.......####...#####...........#####......####.....###########.....#####....#######.....##########...',
  '####.......####...#####...........#####......####.....###########.....#####....#######.....##########...',
  '####.......####...#####...........#####.............#######..######...#####......#####..#######..#######',
  '####.......####...#####...........#####.............#######..######...#####......#####..#######..#######',
  '####.......####...###########.....#############.....#####......####...#####......#####..#####......#####',
  '####.......####...###########.....#############.....#####......####...#####......#####..#####......#####',
  '###############...###########.......#############...#####......####...#####......#####..#####......#####',
  '###############...###########.......#############...#####......####...#####......#####..#####......#####',
  '###############...###########........############...###############...#####......#####..################',
  '#############.....#####......................####...###############...#####......#####..################',
  '############......#####............###.......####...###############...#####....#######..################',
  '####..............#####...........#####......####...###############...#####....#######..################',
  '####..............#####...........#####......####...###############...#####....#######..################',
  '####..............#############...###############...#####......####...################..#####......#####',
  '####..............#############...###############...#####......####...###############...#####......#####',
  '####..............#############.....###########.....#####......####...#############.....#####......#####',
  '####..............#############.....###########.....#####......####...#############.....#####......#####',
]

type Ponto = readonly [number, number]
type Grade = Array<string | null>

function dentroPoligono(px: number, py: number, p: readonly Ponto[]): boolean {
  let dentro = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]
    const [xj, yj] = p[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

/** Distancia de um ponto ao segmento AB. */
function distSegmento(px: number, py: number, [ax, ay]: Ponto, [bx, by]: Ponto): number {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
  return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)))
}

/** Adiciona um anel de 1px de cor em volta de tudo que ja esta pintado. */
function anel(grade: Grade, cor: string): Grade {
  const nova = [...grade]
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grade[y * W + x]) continue
      const vizinho = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < W && vy < H && grade[vy * W + vx])
      if (vizinho) nova[y * W + x] = cor
    }
  }
  return nova
}

/** Camisa 64x64 (listras verticais, gola de cordao, escudinho, dobras e barro). */
function desenharCamisa(cores: CoresLogo, rnd: () => number): Grade {
  const { primaria, secundaria, gola } = cores
  const N = 64
  const camisa: Grade = new Array(N * N).fill(null)
  const tipo = new Array<number>(N * N).fill(0) // 1 tronco, 2 manga esq, 3 manga dir
  const corpo: readonly Ponto[] = [
    [25, 4], [39, 4], [52, 9], [61, 18], [54, 28], [47, 22], [49, 58], [32, 60], [15, 58], [17, 22], [10, 28], [3, 18], [12, 9],
  ]
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const px = x + 0.5
      if (!dentroPoligono(px, y + 0.5, corpo)) continue
      const costura = y < 8 ? 19 : 17 + (22 - y) * (2 / 14)
      tipo[y * N + x] = y < 28 && px < costura ? 2 : y < 28 && px > N - costura ? 3 : 1
    }
  }
  // listras verticais, punhos e sombreado de desenho animado (luz pela esquerda)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = tipo[y * N + x]
      if (!t) continue
      let cor = ((Math.floor((x - 30) / 4) % 2) + 2) % 2 === 0 ? primaria : secundaria
      let luz = 0
      if (t === 1) {
        if (x <= 20) luz += 0.16
        if (x >= 42) luz -= 0.22
        if (x >= 46) luz -= 0.18
        if (y >= 56) luz -= 0.15
      } else {
        const xs = t === 2 ? x : N - 1 - x
        if (distSegmento(xs + 0.5, y + 0.5, [3, 18], [10, 28]) < 2.4) cor = gola
        if (t === 3) luz -= 0.22
        if (distSegmento(xs + 0.5, y + 0.5, [10, 28], [17, 22]) < 1.3) luz -= 0.25
        if (xs <= 8 && y <= 18) luz += 0.12
      }
      camisa[y * N + x] = luz ? ajustarCor(cor, luz) : cor
    }
  }
  // dobras de tecido pesado: vincos curvos pendendo entre as axilas
  const vinco = (x: number, y: number, f: number) => {
    const i = y * N + x
    const atual = camisa[i]
    if (atual && tipo[i] === 1) camisa[i] = ajustarCor(atual, f)
  }
  for (let x = 20; x <= 44; x++) {
    const k = 1 - ((x - 32) / 13) ** 2
    vinco(x, Math.round(27 + 5 * k), -0.3)
    if (x % 2 === 0) vinco(x, Math.round(27 + 5 * k) - 1, 0.12)
    if (x >= 23 && x <= 41) vinco(x, Math.round(39 + 4 * k), -0.25)
  }
  for (let i = 0; i < 9; i++) {
    vinco(19 + Math.round(i * 0.5), 23 + i, -0.3)
    vinco(45 - Math.round(i * 0.5), 23 + i, -0.3)
  }
  // gola redonda com abertura de cordao (estilo retro)
  const interior = ajustarCor(primaria, -0.55)
  for (let y = 0; y < 18; y++) {
    for (let x = 20; x < 44; x++) {
      if (!tipo[y * N + x]) continue
      const dx = x + 0.5 - 32
      const dy = y + 0.5 - 3.5
      if ((dx / 7.5) ** 2 + (dy / 5) ** 2 <= 1) camisa[y * N + x] = interior
      else if ((dx / 9.6) ** 2 + (dy / 7) ** 2 <= 1) camisa[y * N + x] = x >= 36 ? ajustarCor(gola, -0.2) : gola
    }
  }
  for (let y = 10; y <= 16; y++) {
    camisa[y * N + 31] = CONTORNO
    camisa[y * N + 32] = interior
  }
  for (const [x, y] of [[30, 11], [33, 11], [31, 12], [32, 12], [30, 14], [33, 14], [31, 15], [32, 15]] as const) camisa[y * N + x] = gola
  // escudinho no peito
  const escudinho = ['.ooooo.', 'owwwwwo', 'owwpwwo', 'owpppwo', 'owwpwwo', '.owwwo.', '..owo..', '...o...']
  escudinho.forEach((linha, yy) => {
    for (let xx = 0; xx < linha.length; xx++) {
      const c = linha[xx]
      if (c !== '.') camisa[(15 + yy) * N + 39 + xx] = c === 'o' ? CONTORNO : c === 'w' ? '#f4f4f4' : primaria
    }
  })

  // barro: faixa na barra, manchas com respingos e rastro de carrinho
  const barro = new Array<number>(N * N).fill(0)
  const marcar = (x: number, y: number, v: number) => {
    if (x >= 0 && y >= 0 && x < N && y < N) barro[y * N + x] = Math.max(barro[y * N + x], v)
  }
  const fase = rnd() * 6
  for (let x = 0; x < N; x++) {
    const topo = 58 - (6 + 2.5 * Math.sin(x * 0.55 + fase) + 2 * Math.sin(x * 1.7 + fase * 2) + rnd() * 2.5)
    for (let y = Math.floor(topo) - 3; y < N; y++) marcar(x, y, y >= topo ? 1 : 0.5)
  }
  const manchas: Array<[number, number, number]> = [
    [24 + rnd() * 6, 36 + rnd() * 6, 3.5], [40 + rnd() * 4, 30 + rnd() * 6, 2.5], [14 + rnd() * 3, 41 + rnd() * 4, 2],
    [6 + rnd() * 3, 20 + rnd() * 3, 2], [53 + rnd() * 3, 21 + rnd() * 3, 1.6], [34 + rnd() * 4, 45 + rnd() * 3, 3],
  ]
  for (const [cx, cy, r] of manchas) {
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) {
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
        marcar(x, y, d <= r ? 1 : d <= r + 1.4 ? 0.5 : 0)
      }
    }
    for (let s = 0; s < 5; s++) {
      const a = rnd() * Math.PI * 2
      const dist = r + 2 + rnd() * 4
      marcar(Math.round(cx + Math.cos(a) * dist), Math.round(cy + Math.sin(a) * dist), 1)
    }
  }
  for (let y = 30; y < 58; y++) {
    for (let x = 14; x < 34; x++) {
      const d = distSegmento(x + 0.5, y + 0.5, [17, 31], [27, 55])
      marcar(x, y, d < 1.6 ? 1 : d < 2.8 ? 0.5 : 0)
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      const m = barro[i]
      if (!camisa[i] || !m || (y < 12 && tipo[i] === 1)) continue
      if (m < 1 && (x + y) % 2 !== 0) continue // borda pontilhada do barro
      const cima = y > 0 && barro[i - N] >= 1
      const baixo = y < N - 1 && barro[i + N] >= 1
      let cor: string = x >= 44 ? BARRO.escuro : BARRO.medio
      if (m >= 1 && !cima) cor = BARRO.claro
      else if (m >= 1 && !baixo) cor = BARRO.escuro
      if (m >= 1 && !cima && rnd() < 0.25) cor = BARRO.brilho // brilho molhado
      camisa[i] = cor
    }
  }
  return camisa
}

/** Palavra em arco: cada coluna sobe/desce seguindo um circulo (sem girar pixels, Regra R1.5). */
function palavraEmArco(linhas: readonly string[], cx: number, yTopo: number, raio: number, paraCima: boolean, suja: boolean, rnd: () => number): Grade {
  const larg = linhas[0].length
  const alt = linhas.length
  const x0 = Math.round(cx - larg / 2)
  const g: Grade = new Array(W * H).fill(null)
  for (let gy = 0; gy < alt; gy++) {
    for (let gx = 0; gx < larg; gx++) {
      if (linhas[gy][gx] !== '#') continue
      const px = x0 + gx
      const dx = px + 0.5 - cx
      const desvio = Math.round(raio - Math.sqrt(Math.max(0, raio * raio - dx * dx)))
      const py = yTopo + gy + (paraCima ? desvio : -desvio)
      if (px < 0 || py < 0 || px >= W || py >= H) continue
      const linha = Math.round((gy / (alt - 1)) * 17)
      let cor: string = linha <= 1 ? LETRA.luz : linha >= 16 ? LETRA.sombra : LETRA.base
      // "PESADA" com respingos de barro na base das letras
      if (suja && linha >= 13 && ((py * W + px) * 7 + linha) % 5 === 0) cor = linha >= 16 ? BARRO.medio : BARRO.claro
      else if (suja && linha >= 13 && rnd() < 0.18) cor = linha >= 16 ? BARRO.medio : BARRO.claro
      g[py * W + px] = cor
    }
  }
  return anel(anel(anel(g, LETRA.bordaClara), LETRA.borda), CONTORNO)
}

/** Camisa do logo com os pingos de barro e o contorno de adesivo (sem o titulo). */
function montarCamisa(cores: CoresLogo, rnd: () => number): Grade {
  const g: Grade = new Array(W * H).fill(null)
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = c
  }
  const OX = Math.round(W / 2) - 32
  const OY = 30
  const camisa = desenharCamisa(cores, rnd)
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const c = camisa[y * 64 + x]
      if (c) set(OX + x, OY + y, c)
    }
  }
  // pingos de barro escorrendo da barra
  for (const dxp of [19, 26, 35, 43]) {
    const x = OX + dxp
    const y = OY + (Math.abs(dxp - 32) < 6 ? 60 : 59)
    const comp = 3 + Math.floor(rnd() * 4)
    for (let k = 0; k < comp; k++) {
      set(x, y + k, BARRO.medio)
      if (k < comp - 1) set(x + 1, y + k, BARRO.escuro)
    }
    if (rnd() < 0.7) set(x, y + comp + 2, BARRO.medio)
  }
  // contorno escuro + borda creme de adesivo
  return anel(anel(g, CONTORNO), CREME)
}

function paraRgba(grade: Grade): Uint8ClampedArray<ArrayBuffer> {
  const dados = new Uint8ClampedArray(new ArrayBuffer(grade.length * 4))
  grade.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados[i * 4] = r
    dados[i * 4 + 1] = g
    dados[i * 4 + 2] = b
    dados[i * 4 + 3] = 255
  })
  return dados
}

/** Desenha o logo completo e devolve RGBA (124x130) para putImageData. Fundo transparente. */
export function desenharLogo(cores: CoresLogo = CORES_LOGO): Uint8ClampedArray<ArrayBuffer> {
  const rng = criarRng(7)
  const rnd = () => rng.proximo()
  const final = montarCamisa(cores, rnd)
  // titulo em arco: CAMISA por cima, PESADA por baixo
  const raio = 128
  const cima = palavraEmArco(MASCARA_CAMISA, W / 2, 7 + Math.max(0, 18 - MASCARA_CAMISA.length), raio, true, false, rnd)
  const baixo = palavraEmArco(MASCARA_PESADA, W / 2, 104, raio, false, true, rnd)
  for (let i = 0; i < W * H; i++) {
    const c = baixo[i] ?? cima[i]
    if (c) final[i] = c
  }
  return paraRgba(final)
}

/**
 * So a camisa do logo, recortada no menor retangulo (fonte do icone da aba: public/favicon.svg).
 * Devolve a grade de cores (null = transparente) com largura e altura.
 */
export function desenharIconeCamisa(cores: CoresLogo = CORES_LOGO): { grade: Array<string | null>; largura: number; altura: number } {
  const rng = criarRng(7)
  const grade = montarCamisa(cores, () => rng.proximo())
  let x0 = W, x1 = -1, y0 = H, y1 = -1
  grade.forEach((c, i) => {
    if (!c) return
    const x = i % W
    const y = Math.floor(i / W)
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  })
  const largura = x1 - x0 + 1
  const altura = y1 - y0 + 1
  const recorte: Array<string | null> = []
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) recorte.push(grade[y * W + x])
  return { grade: recorte, largura, altura }
}

type Recorte = { grade: Array<string | null>; largura: number; altura: number }

/** Recorta uma grade WxH no menor retangulo que tem pixels pintados. */
function recortar(grade: Grade): Recorte {
  let x0 = W, x1 = -1, y0 = H, y1 = -1
  grade.forEach((c, i) => {
    if (!c) return
    const x = i % W
    const y = Math.floor(i / W)
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  })
  const largura = x1 - x0 + 1
  const altura = y1 - y0 + 1
  const recorte: Array<string | null> = []
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) recorte.push(grade[y * W + x])
  return { grade: recorte, largura, altura }
}

/** Formatos do logo deitado: palavras empilhadas ou numa linha so, sempre com a camisa a direita. */
export type FormatoLogoDeitado = 'empilhado' | 'linha'

/** Espaco (px nativos) entre as pecas do logo deitado. */
const VAO_LOGO = 4

/**
 * Logo deitado para faixas largas (tela de entrada): "CAMISA PESADA" reto e grande a esquerda e a
 * camisa com barro a direita, na mesma densidade de pixels do logo original (nada e esticado).
 */
export function desenharLogoDeitado(formato: FormatoLogoDeitado = 'empilhado', cores: CoresLogo = CORES_LOGO): { pixels: Uint8ClampedArray<ArrayBuffer>; largura: number; altura: number } {
  const rng = criarRng(7)
  const rnd = () => rng.proximo()
  const camisa = recortar(montarCamisa(cores, rnd))
  const reto = 1e9 // raio "infinito": palavra sem arco
  const camisaPalavra = recortar(palavraEmArco(MASCARA_CAMISA, W / 2, 10, reto, true, false, rnd))
  const pesada = recortar(palavraEmArco(MASCARA_PESADA, W / 2, 10, reto, false, true, rnd))
  const pecas: Array<{ r: Recorte; x: number; y: number }> = []
  let larguraTexto: number
  let alturaTexto: number
  if (formato === 'empilhado') {
    larguraTexto = Math.max(camisaPalavra.largura, pesada.largura)
    alturaTexto = camisaPalavra.altura + VAO_LOGO + pesada.altura
    pecas.push({ r: camisaPalavra, x: 0, y: 0 }, { r: pesada, x: 0, y: camisaPalavra.altura + VAO_LOGO })
  } else {
    larguraTexto = camisaPalavra.largura + VAO_LOGO * 2 + pesada.largura
    alturaTexto = Math.max(camisaPalavra.altura, pesada.altura)
    pecas.push({ r: camisaPalavra, x: 0, y: 0 }, { r: pesada, x: camisaPalavra.largura + VAO_LOGO * 2, y: 0 })
  }
  const largura = larguraTexto + VAO_LOGO + camisa.largura
  const altura = Math.max(alturaTexto, camisa.altura)
  const dy = Math.round((altura - alturaTexto) / 2)
  for (const p of pecas) p.y += dy
  pecas.push({ r: camisa, x: larguraTexto + VAO_LOGO, y: Math.round((altura - camisa.altura) / 2) })
  const final: Grade = new Array(largura * altura).fill(null)
  for (const { r, x, y } of pecas) {
    r.grade.forEach((c, i) => {
      if (c) final[(y + Math.floor(i / r.largura)) * largura + x + (i % r.largura)] = c
    })
  }
  return { pixels: paraRgba(final), largura, altura }
}
