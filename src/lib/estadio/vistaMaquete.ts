// Vista B "Maquete": o complexo inteiro visto de cima em 3/4 (isometrico 2:1), com as
// arquibancadas em volta do campo, as torres de luz nos cantos e o CT ao lado.
// As arquibancadas do lado de quem olha sao "cortadas" (baixas) para o campo continuar visivel.
import { ajustarCor } from '../paleta'
import { criarRng, hashSeed, type Rng } from '../prng'
import { CENARIOS, desenharArvore, type Regiao } from './cenario'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, PELES_TORCIDA, corTorcedor, desenharAndaime, nivelSeguro, type ParametrosEstadio } from './comum'
import { Tela, type Ponto } from './tela'

// Campo no mundo: wx = comprimento (0..CX), wy = largura (0..CY), wz = altura.
const CX = 100
const CY = 64
const OX = 146
const OY = 62
/** Faixa entre o campo e a arquibancada (pista / beira do campo). */
const PISTA = 5

const proj = (wx: number, wy: number, wz = 0): Ponto => [OX + (wx - wy), OY + (wx + wy) / 2 - wz]

/** Ponto da tela (no chao, z = 0) de volta para o mundo. */
const mundo = (x: number, y: number): [number, number] => {
  const a = x + 0.5 - OX
  const b = 2 * (y + 0.5 - OY)
  return [(a + b) / 2, (b - a) / 2]
}

interface CoresCaixa {
  topo: string
  esq: string
  dir: string
}

/** Caixa isometrica: desenha so as 3 faces que quem olha enxerga (topo, frente-esquerda, frente-direita). */
function caixa(t: Tela, wx: number, wy: number, wz: number, dx: number, dy: number, dz: number, c: CoresCaixa) {
  const x1 = wx + dx
  const y1 = wy + dy
  const z1 = wz + dz
  t.poligono([proj(wx, y1, wz), proj(x1, y1, wz), proj(x1, y1, z1), proj(wx, y1, z1)], c.esq)
  t.poligono([proj(x1, wy, wz), proj(x1, y1, wz), proj(x1, y1, z1), proj(x1, wy, z1)], c.dir)
  t.poligono([proj(wx, wy, z1), proj(x1, wy, z1), proj(x1, y1, z1), proj(wx, y1, z1)], c.topo)
}

const coresDe = (base: string): CoresCaixa => ({ topo: ajustarCor(base, 0.18), esq: base, dir: ajustarCor(base, -0.28) })

/** Chao da regiao com textura leve e caminhos de terra. */
function desenharChao(t: Tela, rng: Rng, regiao: Regiao) {
  const [base, varia, escuro] = CENARIOS[regiao].chao
  for (let y = 0; y < ALTURA_ESTADIO; y++) {
    for (let x = 0; x < LARGURA_ESTADIO; x++) {
      const h = (x * 7 + y * 13 + ((x * y) % 5)) % 11
      t.px(x, y, h === 0 ? escuro : h < 3 ? varia : base)
    }
  }
  // tufos
  for (let i = 0; i < 140; i++) t.px(rng.inteiro(0, LARGURA_ESTADIO - 1), rng.inteiro(0, ALTURA_ESTADIO - 1), escuro)
}

/** Detalhes fixos da regiao nos cantos de cima da tela (atras do estadio). */
function desenharFundoRegional(t: Tela, rng: Rng, regiao: Regiao) {
  const c = CENARIOS[regiao]
  switch (regiao) {
    case 'Norte': {
      // rio largo atravessando o canto de cima a direita
      t.poligono([[196, 0], [320, 0], [320, 44], [238, 0]], '#4a90b8')
      t.poligono([[214, 0], [232, 0], [320, 40], [320, 50]], '#3a7aa8')
      for (let i = 0; i < 14; i++) {
        const x = rng.inteiro(230, 318)
        t.ret(x, Math.round((x - 230) * 0.4) + rng.inteiro(-4, 2), 3, 1, '#8ac4e0')
      }
      break
    }
    case 'Nordeste': {
      // estrada de terra batida e casinhas coloridas
      t.poligono([[0, 26], [70, 0], [84, 0], [0, 34]], c.terra[0])
      break
    }
    case 'Centro-Oeste': {
      t.poligono([[0, 30], [80, 0], [92, 0], [0, 38]], c.terra[0])
      t.poligono([[240, 0], [320, 0], [320, 30]], c.terra[1])
      break
    }
    case 'Sudeste': {
      // quadra de predios atras do estadio
      for (const [wx, wy] of [[-60, -40], [-40, -58], [-20, -66], [10, -70], [-70, -10], [40, -72]] as const) {
        const alt = rng.inteiro(18, 34)
        caixa(t, wx, wy, 0, 12, 12, alt, coresDe(rng.escolher(['#a8acb8', '#b8b4a8', '#9aa0ae'])))
        for (let z = 4; z < alt - 2; z += 4) {
          const [jx, jy] = proj(wx + 2, wy + 12, z)
          t.ret(jx, jy - 1, 8, 1, '#6a8ab0')
        }
      }
      break
    }
    case 'Sul': {
      // casinhas de tijolinho atras
      for (const [wx, wy] of [[-50, -34], [-34, -50], [70, -60], [-62, 6]] as const) {
        caixa(t, wx, wy, 0, 10, 8, 7, coresDe(c.construcao[0]))
        caixa(t, wx, wy, 7, 10, 8, 2, coresDe(c.construcao[2]))
      }
      break
    }
  }
  // arvores tipicas nos 4 cantos da tela
  const pontos: ReadonlyArray<readonly [number, number]> = [
    [8, 30], [22, 18], [40, 8], [12, 56], [272, 12], [292, 30], [306, 50], [254, 4],
    [300, 150], [284, 168], [306, 120], [262, 176],
  ]
  for (const [x, y] of pontos) desenharArvore(t, rng.escolher(c.arvores), x + rng.inteiro(-3, 3), y + 8, rng.chance(0.5) ? 2 : 1)
}

/** Textura do gramado em funcao do nivel: listras, falhas de terra (1-2) e xadrez de tapete (5). */
function corGramado(nivel: number, regiao: Regiao): (x: number, y: number) => string {
  const ruim = nivel <= 2
  const claro = ruim ? '#6aa040' : nivel === 3 ? '#4aac4a' : '#3eb64e'
  const escuro = ruim ? '#5a8e36' : nivel === 3 ? '#3e9a40' : '#32a244'
  const [terra, terraEsc] = CENARIOS[regiao].terra
  return (x, y) => {
    const [wx, wy] = mundo(x, y)
    const faixa = Math.floor(wx / 10) % 2 === 0
    if (nivel === 5) {
      const xadrez = (Math.floor(wx / 10) + Math.floor(wy / 8)) % 2 === 0
      return xadrez ? '#44bc54' : '#34a646'
    }
    if (ruim) {
      // falhas: perto dos gols e no meio, mais no nivel 1
      const nasAreas = (wx < 14 || wx > CX - 14) && Math.abs(wy - CY / 2) < 12
      const ruido = (Math.floor(wx * 0.7) * 31 + Math.floor(wy * 0.9) * 17) % 13
      if (nasAreas && ruido < (nivel === 1 ? 9 : 5)) return ruido < 3 ? terraEsc : terra
      if (nivel === 1 && ruido === 0) return terra
    }
    return faixa ? claro : escuro
  }
}

function desenharCampo(t: Tela, nivelGramado: number, regiao: Regiao) {
  // beira do campo
  const beira = nivelGramado >= 3 ? '#3a8e3c' : CENARIOS[regiao].chao[2]
  t.poligono([proj(-PISTA, -PISTA), proj(CX + PISTA, -PISTA), proj(CX + PISTA, CY + PISTA), proj(-PISTA, CY + PISTA)], beira)
  t.poligono([proj(0, 0), proj(CX, 0), proj(CX, CY), proj(0, CY)], corGramado(nivelGramado, regiao))
  // linhas (no nivel 1 ficam apagadas em alguns trechos)
  const branco = '#f4f4f4'
  const falha = (i: number) => nivelGramado === 1 && i % 5 === 0
  const seg = (ax: number, ay: number, bx: number, by: number) => {
    const passos = Math.ceil(Math.hypot(bx - ax, by - ay))
    for (let i = 0; i <= passos; i++) {
      if (falha(i)) continue
      const k = i / passos
      const [x, y] = proj(ax + (bx - ax) * k, ay + (by - ay) * k)
      t.px(x, y, branco)
    }
  }
  seg(0, 0, CX, 0)
  seg(CX, 0, CX, CY)
  seg(CX, CY, 0, CY)
  seg(0, CY, 0, 0)
  seg(CX / 2, 0, CX / 2, CY)
  for (let a = 0; a < 360; a += 4) {
    const r = (a * Math.PI) / 180
    const [x, y] = proj(CX / 2 + Math.cos(r) * 8.7, CY / 2 + Math.sin(r) * 8.7)
    t.px(x, y, branco)
  }
  for (const lado of [0, 1] as const) {
    const s = lado === 0 ? 1 : -1
    const x0 = lado === 0 ? 0 : CX
    const ga = 15.7
    const gb = (20.16 * CY) / 68
    seg(x0, CY / 2 - gb, x0 + s * ga, CY / 2 - gb)
    seg(x0 + s * ga, CY / 2 - gb, x0 + s * ga, CY / 2 + gb)
    seg(x0 + s * ga, CY / 2 + gb, x0, CY / 2 + gb)
    const pb = (9.16 * CY) / 68
    seg(x0, CY / 2 - pb, x0 + s * 5.2, CY / 2 - pb)
    seg(x0 + s * 5.2, CY / 2 - pb, x0 + s * 5.2, CY / 2 + pb)
    seg(x0 + s * 5.2, CY / 2 + pb, x0, CY / 2 + pb)
  }
}

function desenharTraves(t: Tela) {
  const meia = (3.66 * CY) / 68
  for (const x0 of [0, CX]) {
    const s = x0 === 0 ? -1 : 1
    const a = proj(x0, CY / 2 - meia)
    const b = proj(x0, CY / 2 + meia)
    const at = proj(x0, CY / 2 - meia, 4)
    const bt = proj(x0, CY / 2 + meia, 4)
    // rede
    for (let k = 0; k <= 8; k++) {
      const [rx, ry] = proj(x0 + s * 3, CY / 2 - meia + (2 * meia * k) / 8, 2)
      const [qx, qy] = proj(x0, CY / 2 - meia + (2 * meia * k) / 8, 4)
      if (k % 2 === 0) t.linha(rx, ry, qx, qy, '#d0d4dc')
    }
    t.linha(a[0], a[1], at[0], at[1], '#f4f4f4')
    t.linha(b[0], b[1], bt[0], bt[1], '#f4f4f4')
    t.linha(at[0], at[1], bt[0], bt[1], '#f4f4f4')
  }
}

/** Assentos: madeira no nivel 1, concreto no 2-3, cadeiras na cor do clube no 4-5. */
function corAssento(nivel: number, cores: readonly string[], fileira: number): string {
  if (nivel === 1) return fileira % 2 === 0 ? '#a8743c' : '#94642e'
  if (nivel <= 3) return fileira % 2 === 0 ? '#b8b8c0' : '#a8a8b2'
  const c = fileira % 4 < 2 ? cores[0] : (cores[1] ?? cores[0])
  return ajustarCor(c, fileira % 2 === 0 ? 0 : -0.12)
}

const corDegrau = (nivel: number) => (nivel === 1 ? '#6a4420' : '#7a7a88')

interface Lance {
  /** Comprimento ocupado ao longo do lado (de, ate). */
  de: number
  ate: number
  fileiras: number
}

/** Quanto de arquibancada existe em cada lado, por nivel (lados de tras sao os altos). */
function lancesDoNivel(n: number): { fundoLongo: Lance | null; fundoCurto: Lance | null; frenteLonga: Lance | null; frenteCurta: Lance | null } {
  switch (n) {
    case 1:
      return { fundoLongo: { de: 32, ate: 68, fileiras: 3 }, fundoCurto: null, frenteLonga: null, frenteCurta: null }
    case 2:
      return { fundoLongo: { de: 6, ate: CX - 6, fileiras: 5 }, fundoCurto: null, frenteLonga: { de: 26, ate: 74, fileiras: 2 }, frenteCurta: null }
    case 3:
      return {
        fundoLongo: { de: -2, ate: CX + 2, fileiras: 7 },
        fundoCurto: { de: 4, ate: CY - 4, fileiras: 5 },
        frenteLonga: { de: 4, ate: CX - 4, fileiras: 3 },
        frenteCurta: { de: 8, ate: CY - 8, fileiras: 2 },
      }
    case 4:
      return {
        fundoLongo: { de: -6, ate: CX + 6, fileiras: 9 },
        fundoCurto: { de: -6, ate: CY + 6, fileiras: 8 },
        frenteLonga: { de: -2, ate: CX + 2, fileiras: 4 },
        frenteCurta: { de: 0, ate: CY, fileiras: 3 },
      }
    default:
      return {
        fundoLongo: { de: -12, ate: CX + 12, fileiras: 11 },
        fundoCurto: { de: -12, ate: CY + 12, fileiras: 11 },
        frenteLonga: { de: -8, ate: CX + 8, fileiras: 5 },
        frenteCurta: { de: -8, ate: CY + 8, fileiras: 5 },
      }
  }
}

const PROF_FILEIRA = 2
const SUBIDA = 2.4
const SUBIDA_FRENTE = 1.4

function torcida(t: Tela, rng: Rng, x: number, y: number, cores: readonly string[], densidade: number) {
  if (!rng.chance(densidade)) return
  const corpo = corTorcedor(rng, cores)
  t.px(x, y, corpo)
  t.px(x, y - 1, rng.escolher(PELES_TORCIDA))
  if (rng.chance(0.1)) t.px(x, y - 2, corpo)
}

const DENSIDADE = [0, 0.4, 0.55, 0.7, 0.82, 0.94]

/** Lado de tras comprido (wy < 0): fileiras sobem para longe do campo; vemos assentos e degraus. */
function fundoLongo(t: Tela, rng: Rng, lance: Lance, n: number, cores: readonly string[]) {
  for (let f = lance.fileiras - 1; f >= 0; f--) {
    const yIn = -PISTA - f * PROF_FILEIRA
    const yOut = yIn - PROF_FILEIRA
    const z = (f + 1) * SUBIDA
    const zBase = f * SUBIDA
    t.poligono([proj(lance.de, yIn, zBase), proj(lance.ate, yIn, zBase), proj(lance.ate, yIn, z), proj(lance.de, yIn, z)], corDegrau(n))
    t.poligono([proj(lance.de, yOut, z), proj(lance.ate, yOut, z), proj(lance.ate, yIn, z), proj(lance.de, yIn, z)], corAssento(n, cores, f))
    for (let wx = lance.de + 1; wx < lance.ate - 1; wx += 1.5) {
      const [x, y] = proj(wx, yIn - 1, z)
      if (Math.round(wx * 2) % 3 === 0) torcida(t, rng, x, y, cores, DENSIDADE[n])
    }
  }
  // parede lateral visivel na ponta direita
  const topo = lance.fileiras * SUBIDA
  const fundo = -PISTA - lance.fileiras * PROF_FILEIRA
  t.poligono([proj(lance.ate, -PISTA, 0), proj(lance.ate, fundo, 0), proj(lance.ate, fundo, topo), proj(lance.ate, -PISTA, SUBIDA)], ajustarCor(corDegrau(n), -0.25))
}

/** Lado de tras curto (wx < 0). */
function fundoCurto(t: Tela, rng: Rng, lance: Lance, n: number, cores: readonly string[]) {
  for (let f = lance.fileiras - 1; f >= 0; f--) {
    const xIn = -PISTA - f * PROF_FILEIRA
    const xOut = xIn - PROF_FILEIRA
    const z = (f + 1) * SUBIDA
    const zBase = f * SUBIDA
    t.poligono([proj(xIn, lance.de, zBase), proj(xIn, lance.ate, zBase), proj(xIn, lance.ate, z), proj(xIn, lance.de, z)], ajustarCor(corDegrau(n), -0.15))
    t.poligono([proj(xOut, lance.de, z), proj(xIn, lance.de, z), proj(xIn, lance.ate, z), proj(xOut, lance.ate, z)], ajustarCor(corAssento(n, cores, f), -0.08))
    for (let wy = lance.de + 1; wy < lance.ate - 1; wy += 1.5) {
      const [x, y] = proj(xIn - 1, wy, z)
      if (Math.round(wy * 2) % 3 === 0) torcida(t, rng, x, y, cores, DENSIDADE[n])
    }
  }
  const topo = lance.fileiras * SUBIDA
  const fundo = -PISTA - lance.fileiras * PROF_FILEIRA
  t.poligono([proj(-PISTA, lance.ate, 0), proj(fundo, lance.ate, 0), proj(fundo, lance.ate, topo), proj(-PISTA, lance.ate, SUBIDA)], ajustarCor(corDegrau(n), -0.05))
}

/** Lado da frente comprido (wy > CY): baixo, visto pelas costas, com o muro de fora. */
function frenteLonga(t: Tela, rng: Rng, lance: Lance, n: number, cores: readonly string[]) {
  for (let f = 0; f < lance.fileiras; f++) {
    const yIn = CY + PISTA + f * PROF_FILEIRA
    const yOut = yIn + PROF_FILEIRA
    const z = (f + 1) * SUBIDA_FRENTE
    t.poligono([proj(lance.de, yIn, z), proj(lance.ate, yIn, z), proj(lance.ate, yOut, z), proj(lance.de, yOut, z)], corAssento(n, cores, f))
    for (let wx = lance.de + 1; wx < lance.ate - 1; wx += 1.5) {
      const [x, y] = proj(wx, yIn + 1, z)
      if (Math.round(wx * 2) % 3 === 1) torcida(t, rng, x, y, cores, DENSIDADE[n] * 0.8)
    }
  }
  const yFora = CY + PISTA + lance.fileiras * PROF_FILEIRA
  const topo = lance.fileiras * SUBIDA_FRENTE
  t.poligono([proj(lance.de, yFora, 0), proj(lance.ate, yFora, 0), proj(lance.ate, yFora, topo), proj(lance.de, yFora, topo)], n === 1 ? '#7a5028' : '#9a9aa8')
  t.linha(...proj(lance.de, yFora, topo), ...proj(lance.ate, yFora, topo), n >= 4 ? cores[0] : '#c8c8d0')
}

/** Lado da frente curto (wx > CX). */
function frenteCurta(t: Tela, rng: Rng, lance: Lance, n: number, cores: readonly string[]) {
  for (let f = 0; f < lance.fileiras; f++) {
    const xIn = CX + PISTA + f * PROF_FILEIRA
    const xOut = xIn + PROF_FILEIRA
    const z = (f + 1) * SUBIDA_FRENTE
    t.poligono([proj(xIn, lance.de, z), proj(xOut, lance.de, z), proj(xOut, lance.ate, z), proj(xIn, lance.ate, z)], ajustarCor(corAssento(n, cores, f), -0.1))
    for (let wy = lance.de + 1; wy < lance.ate - 1; wy += 1.5) {
      const [x, y] = proj(xIn + 1, wy, z)
      if (Math.round(wy * 2) % 3 === 1) torcida(t, rng, x, y, cores, DENSIDADE[n] * 0.8)
    }
  }
  const xFora = CX + PISTA + lance.fileiras * PROF_FILEIRA
  const topo = lance.fileiras * SUBIDA_FRENTE
  t.poligono([proj(xFora, lance.de, 0), proj(xFora, lance.ate, 0), proj(xFora, lance.ate, topo), proj(xFora, lance.de, topo)], n === 1 ? '#5a3a1a' : '#7a7a88')
}

/** Cobertura sobre as fileiras de cima dos lados de tras (niveis 4 e 5), com a faixa do clube. */
function cobertura(t: Tela, n: number, longo: Lance | null, curto: Lance | null, cores: readonly string[]) {
  if (n < 4) return
  const altura = (n === 4 ? 9 : 11) * SUBIDA + 5
  const prof = n === 4 ? 10 : 14
  const telha = '#d8dce4'
  if (curto && n === 5) {
    const fora = -PISTA - curto.fileiras * PROF_FILEIRA - 1
    const dentro = fora + prof
    t.poligono([proj(fora, curto.de, altura), proj(dentro, curto.de, altura), proj(dentro, curto.ate, altura), proj(fora, curto.ate, altura)], ajustarCor(telha, -0.06))
    t.poligono([proj(dentro, curto.de, altura), proj(dentro, curto.ate, altura), proj(dentro, curto.ate, altura - 2), proj(dentro, curto.de, altura - 2)], cores[0])
  }
  if (longo) {
    const fora = -PISTA - longo.fileiras * PROF_FILEIRA - 1
    const dentro = fora + prof
    t.poligono([proj(longo.de, fora, altura), proj(longo.ate, fora, altura), proj(longo.ate, dentro, altura), proj(longo.de, dentro, altura)], telha)
    t.poligono([proj(longo.de, dentro, altura), proj(longo.ate, dentro, altura), proj(longo.ate, dentro, altura - 2), proj(longo.de, dentro, altura - 2)], cores[0])
    t.linha(...proj(longo.de, dentro, altura - 2), ...proj(longo.ate, dentro, altura - 2), cores[1] ?? cores[0])
    // pilares
    for (let wx = longo.de + 8; wx < longo.ate; wx += 18) {
      const [x, ya] = proj(wx, dentro, altura - 2)
      const [, yb] = proj(wx, dentro, longo.fileiras * SUBIDA - prof * 0.5)
      t.linha(x, ya, x, yb, '#5a5e70')
    }
    if (n === 5) {
      // luzes da cobertura
      for (let wx = longo.de + 3; wx < longo.ate; wx += 6) {
        const [x, y] = proj(wx, dentro, altura - 3)
        t.px(x, y, '#fff8c0')
      }
    }
  }
}

/** Torres de luz nos cantos: postes de madeira (2), postes de ferro (3), torres treliçadas (4-5). */
function torreDeLuz(t: Tela, wx: number, wy: number, n: number) {
  if (n <= 1) return
  const altura = [0, 0, 26, 36, 46, 52][n]
  const [x, yChao] = proj(wx, wy, 0)
  const yTopo = yChao - altura
  if (n === 2) {
    t.ret(x, yTopo, 1, altura, '#6a4a2a')
    t.ret(x - 2, yTopo, 5, 2, '#3a3a44')
    t.px(x - 1, yTopo + 1, '#f8e070')
    t.px(x + 1, yTopo + 1, '#f8e070')
    return
  }
  if (n === 3) {
    t.ret(x, yTopo, 2, altura, '#7a7e90')
    t.ret(x + 1, yTopo, 1, altura, '#5a5e70')
  } else {
    // trelica
    for (let y = yTopo + 4; y < yChao; y++) {
      const abre = Math.round(((y - yTopo) / altura) * 3)
      t.px(x - abre, y, '#6a6e80')
      t.px(x + 1 + abre, y, '#4a4e60')
      if ((y - yTopo) % 4 === 0) t.linha(x - abre, y, x + 1 + abre, y + 3, '#5a5e70')
    }
  }
  const larg = n >= 4 ? 9 : 6
  t.ret(x - Math.floor(larg / 2), yTopo - 4, larg + 1, 5, '#2a2d3a')
  for (let ly = 0; ly < 2; ly++) for (let lx = 0; lx < larg - 1; lx += 2) t.px(x - Math.floor(larg / 2) + 1 + lx, yTopo - 3 + ly * 2, n >= 4 ? '#fffbd0' : '#f8e070')
  if (n === 5) {
    for (let yy = yTopo - 8; yy < yTopo + 5; yy++) {
      for (let xx = x - 8; xx < x + 10; xx++) if ((xx + yy) % 3 === 0 && Math.hypot(xx - x, yy - yTopo + 2) < 8) t.tingir(xx, yy, '#fff4b0', 0.55)
    }
  }
}

/** CT & DM no canto de baixo a esquerda: barracao (1) ate o centro moderno com 2 campos (5). */
function desenharCT(t: Tela, n: number, regiao: Regiao, cores: readonly string[]) {
  const [parede, , telhado, janela] = CENARIOS[regiao].construcao
  const bx = -18
  const by = 104
  // campos de treino
  const campos = n <= 1 ? 1 : n <= 3 ? 1 : 2
  for (let c = 0; c < campos; c++) {
    const cx = bx + 22 + c * 32
    const cy = by + 2
    const w = n === 1 ? 20 : 28
    const h = n === 1 ? 14 : 18
    const grama = n === 1 ? CENARIOS[regiao].terra[0] : n === 2 ? '#5a9a3a' : '#3eac4a'
    t.poligono([proj(cx, cy), proj(cx + w, cy), proj(cx + w, cy + h), proj(cx, cy + h)], grama)
    if (n >= 2) {
      t.contorno([proj(cx + 1, cy + 1), proj(cx + w - 1, cy + 1), proj(cx + w - 1, cy + h - 1), proj(cx + 1, cy + h - 1)], '#e8e8e8')
      t.linha(...proj(cx + w / 2, cy + 1), ...proj(cx + w / 2, cy + h - 1), '#e8e8e8')
    }
    // golzinhos
    for (const gx of [cx + 1, cx + w - 1]) {
      const [x, y] = proj(gx, cy + h / 2)
      t.ret(x, y - 3, 1, 3, '#f4f4f4')
    }
  }
  // predio
  const dims: ReadonlyArray<readonly [number, number, number]> = [[0, 0, 0], [8, 6, 5], [12, 8, 7], [16, 10, 11], [18, 12, 14], [22, 14, 16]]
  const [dx, dy, dz] = dims[n]
  const corParede = n <= 2 ? parede : n === 5 ? '#e8ecf4' : ajustarCor(parede, 0.08)
  caixa(t, bx, by, 0, dx, dy, dz, coresDe(corParede))
  // telhado
  if (n <= 2) caixa(t, bx - 1, by - 1, dz, dx + 2, dy + 2, 2, coresDe(telhado))
  else caixa(t, bx, by, dz, dx, dy, 1, coresDe(n === 5 ? cores[0] : '#5a5e70'))
  // janelas nas duas faces
  for (let z = 2; z < dz - 1; z += n >= 4 ? 3 : 4) {
    for (let k = 2; k < dx - 1; k += 3) {
      const [x, y] = proj(bx + k, by + dy, z)
      t.ret(x, y - 1, 2, 1, n === 5 ? '#98d0f8' : janela)
    }
    for (let k = 2; k < dy - 1; k += 3) {
      const [x, y] = proj(bx + dx, by + k, z)
      t.ret(x, y - 1, 1, 1, n === 5 ? '#70b8f0' : ajustarCor(janela, -0.2))
    }
  }
  if (n >= 3) {
    // bandeira do clube
    const [x, y] = proj(bx + dx - 1, by + 1, dz + 1)
    t.ret(x, y - 9, 1, 9, '#c8c8d0')
    t.ret(x + 1, y - 9, 5, 2, cores[0])
    t.ret(x + 1, y - 7, 5, 2, cores[1] ?? cores[0])
  }
  if (n === 5) {
    // piscina de recuperacao do DM
    t.poligono([proj(bx + 2, by + dy + 4), proj(bx + 12, by + dy + 4), proj(bx + 12, by + dy + 9), proj(bx + 2, by + dy + 9)], '#4aa8e0')
    t.linha(...proj(bx + 3, by + dy + 6), ...proj(bx + 8, by + dy + 6), '#a8e0f8')
  }
  return { bx, by, dx, dy, dz }
}

/** Alambrado em volta do campo (niveis 1-2) ou placas de publicidade (3+). */
function desenharBeira(t: Tela, n: number, cores: readonly string[]) {
  if (n <= 2) {
    const cerca = '#9aa0b0'
    for (let wx = -PISTA; wx <= CX + PISTA; wx += 3) {
      const [x, y] = proj(wx, -PISTA)
      t.ret(x, y - 3, 1, 3, cerca)
    }
    for (let wy = -PISTA; wy <= CY + PISTA; wy += 3) {
      const [x, y] = proj(-PISTA, wy)
      t.ret(x, y - 3, 1, 3, cerca)
    }
    t.linha(...proj(-PISTA, -PISTA, 3), ...proj(CX + PISTA, -PISTA, 3), cerca)
    t.linha(...proj(-PISTA, -PISTA, 3), ...proj(-PISTA, CY + PISTA, 3), cerca)
    return
  }
  const placas = [cores[0], '#101848', '#b01818', cores[1] ?? '#f4f4f4', '#186c30', '#f08020']
  for (let i = 0; i < 10; i++) {
    const a = -1 + i * 10.2
    t.poligono([proj(a, -2, 0), proj(a + 10, -2, 0), proj(a + 10, -2, 2), proj(a, -2, 2)], placas[i % placas.length])
  }
}

export function desenharMaquete(p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const t = new Tela(LARGURA_ESTADIO, ALTURA_ESTADIO)
  const nArq = nivelSeguro(p.niveis.arquibancada)
  const nGram = nivelSeguro(p.niveis.gramado)
  const nCt = nivelSeguro(p.niveis.ct)
  const nLuz = nivelSeguro(p.niveis.iluminacao)
  const rng = criarRng(hashSeed('maquete', p.regiao, nArq, nGram, nCt, nLuz, p.cores.join()))
  const cores = p.cores.length > 0 ? p.cores : ['#d82020', '#f4f4f4', '#202020']

  desenharChao(t, rng, p.regiao)
  desenharFundoRegional(t, rng, p.regiao)

  const lances = lancesDoNivel(nArq)
  const prof = (l: Lance | null) => PISTA + (l?.fileiras ?? 0) * PROF_FILEIRA + 3
  // torre do canto de tras (fica atras de tudo)
  torreDeLuz(t, -prof(lances.fundoCurto), -prof(lances.fundoLongo), nLuz >= 3 ? nLuz : 1)
  if (lances.fundoCurto) fundoCurto(t, rng, lances.fundoCurto, nArq, cores)
  if (lances.fundoLongo) fundoLongo(t, rng, lances.fundoLongo, nArq, cores)
  cobertura(t, nArq, lances.fundoLongo, lances.fundoCurto, cores)
  // torres dos cantos laterais
  torreDeLuz(t, -prof(lances.fundoCurto), CY + prof(lances.frenteLonga), nLuz >= 3 ? nLuz : 1)
  torreDeLuz(t, CX + prof(lances.frenteCurta), -prof(lances.fundoLongo), nLuz)
  if (nLuz === 2) torreDeLuz(t, CX * 0.3, -prof(lances.fundoLongo), 2)

  desenharCampo(t, nGram, p.regiao)
  desenharBeira(t, nArq, cores)
  desenharTraves(t)
  if (lances.frenteCurta) frenteCurta(t, rng, lances.frenteCurta, nArq, cores)
  if (lances.frenteLonga) frenteLonga(t, rng, lances.frenteLonga, nArq, cores)
  torreDeLuz(t, CX + prof(lances.frenteCurta), CY + prof(lances.frenteLonga), nLuz >= 3 ? nLuz : 1)

  const ct = desenharCT(t, nCt, p.regiao, cores)

  if (p.obra) {
    const centro = (c: Ponto, w: number, h: number) => [c[0] - w / 2, c[1] - h / 2, w, h] as const
    const area: Record<string, readonly [number, number, number, number]> = {
      arquibancada: centro(proj(CX / 2, -prof(lances.fundoLongo) + 2, 8), 72, 30),
      gramado: centro(proj(CX / 2, CY / 2), 80, 26),
      ct: centro(proj(ct.bx + ct.dx / 2, ct.by + ct.dy / 2, ct.dz / 2), 34, 26),
      iluminacao: centro(proj(CX + prof(lances.frenteCurta), -prof(lances.fundoLongo), 24), 20, 40),
    }
    const [ax, ay, aw, ah] = area[p.obra]
    desenharAndaime(t, ax, ay, aw, ah)
  }
  // arvores da frente por cima de tudo (dao profundidade)
  for (const [x, y] of [[296, 176], [316, 160]] as const) desenharArvore(t, rng.escolher(CENARIOS[p.regiao].arvores), x, y, 3)
  return t.dados
}
