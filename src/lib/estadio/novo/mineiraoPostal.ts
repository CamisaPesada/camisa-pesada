// Motor novo: Mineirão, vista C (Cartão-postal), 480x270. Da esplanada norte olhando para o sul:
// a fachada de 88 pilares iluminada pelo sol do norte, o centro de BH e a Serra do Curral atrás.
import { H, W, ceu, corCamisa, escurecer, ipe, nuvem, PELES, ru, serraDoCurral, skyline, arvore } from './arte'
import { Cena, estadio, normalizar, type V3 } from './mineiraoEstrutura'

const F = 440
const XC = 14
const YC = 7
const ZC = 305
const YH = 166

const PROJ = {
  tela: (P: V3): [number, number, number] => {
    const D = ZC - P[2]
    return [240 - (F * (P[0] - XC)) / D, YH - (F * (P[1] - YC)) / D, D]
  },
  paraCamera: (P: V3): V3 => normalizar([XC - P[0], YC - P[1], ZC - P[2]]),
  luz: normalizar([-0.35, 0.7, 0.6]),
}

export function desenharPostalMineirao(cores: readonly string[]): Uint8ClampedArray<ArrayBuffer> {
  const c = new Cena(PROJ)
  const t = c.t
  ceu(t, YH, ['#3a72c2', '#4780c9', '#578ecf', '#689cd5', '#7caad9', '#90b9df', '#a6c8e6', '#bcd6ec'])
  nuvem(t, 70, 30, 50)
  nuvem(t, 350, 20, 40)
  nuvem(t, 430, 52, 24)
  serraDoCurral(t, YH, 104)
  skyline(t, YH, 0, W, 22, 11)
  // morro verde e copas ao pé do horizonte
  for (let x = 0; x < W; x++) for (let y = YH - 6 + Math.round(2 * Math.sin(x * 0.07)); y < YH; y++) t.px(x, y, (x + y) % 3 ? '#5f8f52' : '#557f4a')
  // céu atrás não entra na profundidade: o estádio pinta por cima
  esplanada(c)
  estadio(c, cores)
  primeiroPlano(c, cores)
  return t.dados
}

function esplanada(c: Cena) {
  for (let y = YH; y < H; y++) {
    const D = (F * YC) / (y + 0.5 - YH)
    const Z = ZC - D
    for (let x = 0; x < W; x++) {
      const X = XC - ((x + 0.5 - 240) * D) / F
      let cor: string
      if (Z > 150) {
        // piso da esplanada em placas, com faixas escuras que levam aos portões
        const placa = (Math.floor(X / 6) + Math.floor(Z / 6)) % 2 === 0
        cor = placa ? '#ddd6c5' : '#d2cbb9'
        if (Math.abs(((X + 1000) % 40) - 20) < 1.4) cor = '#b3ac9c'
      } else if (Z > 118) cor = (x + y) % 2 ? '#d2cbb9' : '#cfc8b6'
      else cor = '#c9c2b0'
      c.pintar(x, y, D + 0.5, cor)
    }
  }
}

function pessoa(c: Cena, X: number, Z: number, cores: readonly string[], i: number) {
  const [x, y, D] = PROJ.tela([X, 0, Z])
  const alt = Math.max(2, Math.round((F * 1.7) / D))
  const camisa = corCamisa(cores, ru(i, 7))
  const pele = PELES[Math.floor(ru(i, 8) * 5)]!
  for (let k = 0; k < alt; k++) {
    const cor = k === alt - 1 ? pele : k < Math.ceil(alt * 0.45) ? '#2c3444' : camisa
    c.pintar(x, y - k - 1, D - 0.2, cor)
    if (alt > 5) c.pintar(x + 1, y - k - 1, D - 0.2, k === alt - 1 ? pele : escurecer(cor, 0.2))
  }
  c.pintar(x, y, D - 0.1, '#a9a290') // sombra no chão
}

function poste(c: Cena, X: number, Z: number) {
  const [x, y, D] = PROJ.tela([X, 0, Z])
  const h = Math.round((F * 9) / D)
  for (let k = 0; k < h; k++) c.pintar(x, y - k, D - 0.3, k % 7 === 0 ? '#5a5e64' : '#3e4248')
  for (let dx = -2; dx <= 2; dx++) c.pintar(x + dx, y - h, D - 0.3, '#3e4248')
  c.pintar(x - 2, y - h + 1, D - 0.3, '#fff2b0')
  c.pintar(x + 2, y - h + 1, D - 0.3, '#fff2b0')
}

function primeiroPlano(c: Cena, cores: readonly string[]) {
  const t = c.t
  // Torcida chegando: mais gente perto dos portões
  const gente: Array<[number, number, number]> = []
  for (let i = 0; i < 320; i++) {
    const Z = 112 + ru(i, 1) ** 1.6 * 200
    const X = -150 + ru(i, 2) * 300
    gente.push([X, Z, i])
  }
  gente.sort((a, b) => a[1] - b[1])
  for (const [X, Z, i] of gente) pessoa(c, X, Z, cores, i)
  for (const [X, Z] of [[-70, 240], [-10, 270], [60, 250], [130, 215], [-130, 200]] as const) poste(c, X, Z)
  // Letreiro monumental na esplanada (MINEIRÃO em blocos com sombra)
  const x0 = 178
  const y0 = 238
  t.ret(x0 - 12, y0 - 16, 156, 36, '#4f4c45')
  t.ret(x0 - 12, y0 - 16, 156, 2, '#77736a')
  t.ret(x0 - 12, y0 + 18, 156, 2, '#34322d')
  letraGrande(t, 'MINEIRAO', x0 + 1, y0 - 3, escurecer(cores[0]!, 0.45))
  letraGrande(t, 'MINEIRAO', x0 - 1, y0 - 5, '#ffffff')
  // Barraca do feijão tropeiro (clássico do Mineirão) e canteiros com árvores
  barraca(c, -52, 160, cores)
  barraca(c, 74, 152, cores)
  for (const [X, Z] of [[-38, 150], [-38, 175], [-38, 205], [52, 150], [52, 175], [52, 205]] as const) {
    const [x, y, D] = PROJ.tela([X, 0, Z])
    const r = Math.max(2, Math.round((F * 2.4) / D))
    for (let dx = -r; dx <= r; dx++) c.pintar(x + dx, y, D - 0.5, '#8f887a')
    arvore(t, x, y - 1, r, '#4b8a3f')
  }
  // Ipês amarelos e árvores nas bordas, em primeiro plano
  ipe(t, 18, 262, 26)
  arvore(t, 456, 266, 24, '#3f7d3a')
  ipe(t, 470, 214, 12)
  arvore(t, 30, 200, 9, '#4b8a3f')
  // Bandeiras do clube nos mastros
  for (const [X, Z] of [[-46, 228], [86, 232]] as const) {
    const [x, y, D] = PROJ.tela([X, 0, Z])
    const h = Math.round((F * 12) / D)
    for (let k = 0; k < h; k++) c.pintar(x, y - k, D - 0.4, '#d8d8d8')
    for (let yy = 0; yy < 6; yy++) for (let xx = 1; xx < 10; xx++) t.px(x + xx, y - h + yy + Math.round(Math.sin(xx * 0.8) * 0.8), yy < 3 ? cores[0]! : cores[1]!)
  }
}

/** Letras 5x7 do letreiro monumental (só as de MINEIRÃO), ampliadas 2x. */
const LETRAS: Record<string, readonly string[]> = {
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
}
function letraGrande(t: Cena['t'], texto: string, x: number, y: number, cor: string) {
  let cx = x
  for (const ch of texto) {
    const g = LETRAS[ch]!
    g.forEach((l, dy) => { for (let dx = 0; dx < 5; dx++) if (l[dx] === '#') t.ret(cx + dx * 3, y + dy * 3, 3, 3, cor) })
    if (ch === 'A' && texto.indexOf('A') === texto.lastIndexOf('A')) {
      for (const [tx, ty] of [[0, -5], [3, -7], [6, -7], [9, -5], [12, -7]] as const) t.ret(cx + tx, y + ty, 3, 2, cor) // til
    }
    cx += 17
  }
}

function barraca(c: Cena, X: number, Z: number, cores: readonly string[]) {
  const [x, y, D] = PROJ.tela([X, 0, Z])
  const k = F / D
  const w = Math.round(6 * k)
  const h = Math.round(3 * k)
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) c.pintar(x + xx, y - yy, D - 1, yy === h - 1 ? '#f0e6d0' : xx % 4 === 0 ? '#8a5a2e' : '#a86e3a')
  for (let xx = -1; xx <= w; xx++) for (let yy = 0; yy < 3; yy++) c.pintar(x + xx, y - h - yy, D - 1, Math.floor((xx + 8) / 3) % 2 === 0 ? cores[0]! : '#f4f4f4')
  c.t.letreiro('TROPEIRO', x + Math.round(w / 2) - 15, y - h - 9, '#ffffff')
  for (let i = 0; i < 5; i++) pessoa(c, X - 2 + i * 1.6, Z - 2.5 - (i % 2), cores, 900 + i)
}
