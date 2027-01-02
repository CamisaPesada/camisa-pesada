// Motor novo: Mineirão, vista B (Maquete), 480x270. Foto de drone com perspectiva de verdade (câmera a sudoeste,
// 40 graus para baixo): o anel inteiro, o teto, os 88 pilares e os arredores reais da Pampulha. As ruas formam
// uma malha ligada: toda rua termina em outra rua ou sai pela borda da foto.
import { H, W, corCamisa, escurecer, misturar, ru } from './arte'
import { Cena, estadio, mineirinho, normalizar, type V3 } from './mineiraoEstrutura'

// ---------- Câmera ----------
const ALVO: V3 = [10, 0, -6]
const RUMO = (25 * Math.PI) / 180 // a câmera olha para o nor-nordeste
const INCL = (40 * Math.PI) / 180
const DIST = 740
const F = 620
const CY = 135
const fH: V3 = [Math.sin(RUMO), 0, Math.cos(RUMO)]
const CAM: V3 = [ALVO[0] - DIST * Math.cos(INCL) * fH[0], DIST * Math.sin(INCL), ALVO[2] - DIST * Math.cos(INCL) * fH[2]]
const FR = normalizar([ALVO[0] - CAM[0], ALVO[1] - CAM[1], ALVO[2] - CAM[2]])
const DIR = normalizar([FR[2], 0, -FR[0]]) // cima x frente
const CIMA: V3 = [FR[1] * DIR[2] - FR[2] * DIR[1], FR[2] * DIR[0] - FR[0] * DIR[2], FR[0] * DIR[1] - FR[1] * DIR[0]]
const ponto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const LUZ = normalizar([-0.5, 0.8, 0.35]) // sol a oés-noroeste

const PROJ = {
  tela: (P: V3): [number, number, number] => {
    const d: V3 = [P[0] - CAM[0], P[1] - CAM[1], P[2] - CAM[2]]
    const z = ponto(d, FR)
    return [240 + (F * ponto(d, DIR)) / z, CY - (F * ponto(d, CIMA)) / z, z]
  },
  paraCamera: (P: V3): V3 => normalizar([CAM[0] - P[0], CAM[1] - P[1], CAM[2] - P[2]]),
  luz: LUZ,
}
/** Deslocamento da sombra no chão de algo a h metros de altura. */
const sombra = (h: number): [number, number] => [(-LUZ[0] / LUZ[1]) * h, (-LUZ[2] / LUZ[1]) * h]

export function desenharMaqueteMineirao(cores: readonly string[]): Uint8ClampedArray<ArrayBuffer> {
  const c = new Cena(PROJ)
  chao(c, cores)
  estadio(c, cores)
  mineirinho(c)
  bairros(c)
  arborizar(c)
  carros(c)
  return c.t.dados
}

// ---------- Traçado (em metros; X leste, Z norte) ----------
// Av. Abrahão Caram (leste-oeste, pista dupla com canteiro), de borda a borda
const AV_SUL = { z0: -176, z1: -150, canteiro: [-165, -161] as const }
// Orla da Lagoa da Pampulha (noroeste): a margem corre na diagonal e a avenida da orla a acompanha até a borda
const margem = (X: number) => 166 + 0.95 * Math.max(0, X + 120) + 7 * Math.sin(X * 0.035)
const faixaDaOrla = (X: number, Z: number) => margem(X) - Z // 0 na água
// Av. Cel. Oscar Paschoal (oeste, norte-sul): da Abrahão Caram até a orla
const AV_OESTE = { x0: -214, x1: -200 }
// Rua do Mineirinho (leste, norte-sul): da Abrahão Caram até a borda norte da foto
const RUA_LESTE = { x0: 152, x1: 164 }
// Rua do campus (leste-oeste): da Rua do Mineirinho até a borda leste
const RUA_CAMPUS = { z0: 122, z1: 130 }
const naEsplanada = (X: number, Z: number) => (X / 165) ** 2 + ((Z + 6) / 140) ** 2 <= 1
const ESTACIONAMENTO = { x0: -198, x1: -168, z0: -120, z1: 110 }

const mod = (a: number, m: number) => ((a % m) + m) % m

/** Malhas dos bairros: ruas de 7 m a cada 56 m (norte-sul) e 44 m (leste-oeste); cada rua encosta em avenida. */
interface Malha { x0: number; x1: number; z0: number; z1: number; ox: number; oz: number }
const MALHAS: Malha[] = [
  { x0: -2000, x1: 2000, z0: -2000, z1: AV_SUL.z0, ox: -4, oz: AV_SUL.z0 - 44 }, // sul
  { x0: -2000, x1: AV_OESTE.x0, z0: AV_SUL.z1, z1: 2000, ox: -270, oz: AV_SUL.z1 + 40 }, // oeste (até a orla)
  { x0: 280, x1: 2000, z0: AV_SUL.z1, z1: RUA_CAMPUS.z0, ox: 280, oz: AV_SUL.z1 + 44 }, // leste
]
const PASSO_X = 56
const PASSO_Z = 44
const LARG = 7
const CALCADA = 1.4
const dentro = (m: Malha, X: number, Z: number) => X >= m.x0 && X < m.x1 && Z >= m.z0 && Z < m.z1

type Piso = 'asfalto' | 'calcada' | 'lote' | null
function pisoDaMalha(X: number, Z: number): Piso {
  for (const m of MALHAS) {
    if (!dentro(m, X, Z)) continue
    const a = mod(X - m.ox, PASSO_X)
    const b = mod(Z - m.oz, PASSO_Z)
    if (a < LARG || b < LARG) return 'asfalto'
    if (a < LARG + CALCADA || a > PASSO_X - CALCADA || b < LARG + CALCADA || b > PASSO_Z - CALCADA) return 'calcada'
    return 'lote'
  }
  return null
}

// ---------- Chão ----------
function chao(c: Cena, cores: readonly string[]) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = (x + 0.5 - 240) / F
      const py = (y + 0.5 - CY) / F
      const dir: V3 = [FR[0] + px * DIR[0] - py * CIMA[0], FR[1] + px * DIR[1] - py * CIMA[1], FR[2] + px * DIR[2] - py * CIMA[2]]
      const t = -CAM[1] / dir[1]
      const X = CAM[0] + t * dir[0]
      const Z = CAM[2] + t * dir[2]
      c.pintar(x, y, t + 5, corDoChao(X, Z, cores))
    }
  }
}

const ASFALTO = ['#585c62', '#5c6066', '#54585e']
function asfalto(X: number, Z: number) {
  return ASFALTO[Math.floor(ru(Math.floor(X * 0.8), Math.floor(Z * 0.8), 5) * 3)]!
}
/** Pista com faixa tracejada no eixo: `t` = posição transversal ao eixo, `l` = ao longo. */
function pista(X: number, Z: number, t: number, l: number, cor = '#e8e4d0') {
  if (Math.abs(t) < 0.35 && mod(l, 9) < 4.5) return cor
  return asfalto(X, Z)
}
const GRAMA = ['#6fa255', '#7aae5e', '#82b565']
const grama = (X: number, Z: number) => GRAMA[Math.floor(ru(Math.floor(X / 2), Math.floor(Z / 2), 3) * 3)]!

function corDoChao(X: number, Z: number, cores: readonly string[]): string {
  // Lagoa e orla
  const o = faixaDaOrla(X, Z)
  if (o < 0) return ru(Math.floor(X / 3), Math.floor(Z / 1.5), 7) < 0.04 ? '#a8d4ea' : ru(Math.floor(X / 5), Math.floor(Z / 5), 8) < 0.3 ? '#4f8eb5' : '#4a88b0'
  if (o < 1.2) return '#b9b29c' // mureta
  if (o < 7) return mod(Math.floor(X / 2) + Math.floor(Z / 2), 2) ? '#ddd6c0' : '#d5cdb6' // calçadão
  if (o < 8.4 || (o > 20.6 && o < 22)) return '#c9c2b0'
  if (o <= 20.6) return pista(X, Z, o - 14.3, X, '#e8c84a')
  // Av. Abrahão Caram (de borda a borda, canteiro central arborizado)
  if (Z >= AV_SUL.z0 - CALCADA && Z < AV_SUL.z1 + CALCADA) {
    if (Z < AV_SUL.z0 || Z >= AV_SUL.z1) return '#c9c2b0'
    if (Z >= AV_SUL.canteiro[0] && Z < AV_SUL.canteiro[1]) return grama(X, Z)
    return Z > -163 ? pista(X, Z, Z - (-155.5), X) : pista(X, Z, Z - (-170.5), X)
  }
  // Av. Oscar Paschoal (oeste) e Rua do Mineirinho (leste)
  for (const [r, z1] of [[AV_OESTE, 2000], [RUA_LESTE, 2000]] as const) {
    if (Z > AV_SUL.z1 && Z < z1 && X >= r.x0 - CALCADA && X < r.x1 + CALCADA) {
      if (X < r.x0 || X >= r.x1) return '#c9c2b0'
      return pista(X, Z, X - (r.x0 + r.x1) / 2, Z, r === AV_OESTE ? '#e8c84a' : '#e8e4d0')
    }
  }
  // Rua do campus
  if (X > RUA_LESTE.x1 && Z >= RUA_CAMPUS.z0 - CALCADA && Z < RUA_CAMPUS.z1 + CALCADA) {
    if (Z < RUA_CAMPUS.z0 || Z >= RUA_CAMPUS.z1) return '#c9c2b0'
    return asfalto(X, Z)
  }
  // Bairros
  const piso = pisoDaMalha(X, Z)
  if (piso === 'asfalto') return asfalto(X, Z)
  if (piso === 'calcada') return '#cdc6b4'
  if (piso === 'lote') return ru(Math.floor(X / 3), Math.floor(Z / 3), 13) < 0.5 ? '#8db46a' : '#a9b07a'
  // Estacionamento (encostado na Av. Oscar Paschoal, que é a entrada)
  const e = ESTACIONAMENTO
  if (X >= e.x0 && X < e.x1 && Z >= e.z0 && Z < e.z1) {
    const coluna = mod(X - e.x0, 15)
    if (coluna > 6 && coluna < 9) return asfalto(X, Z) // corredor de circulação
    if (mod(Z - e.z0, 2.6) < 0.25 && coluna <= 6) return '#e8e4d8'
    if (mod(Z - e.z0, 2.6) < 0.25 && coluna >= 9) return '#e8e4d8'
    return mod(Math.floor(X) + Math.floor(Z), 2) ? '#6f7377' : '#73777b'
  }
  // Esplanada
  if (naEsplanada(X, Z)) {
    const raio = Math.hypot(X / 165, (Z + 6) / 140)
    let cor: string
    if (raio > 0.985) cor = '#b9b2a2'
    else {
      const ang = Math.atan2(Z + 6, X)
      const portao = Math.abs(mod((ang / (Math.PI * 2)) * 16, 1) - 0.5) < 0.06 && raio > 0.74
      cor = portao ? '#aaa394' : mod(Math.floor(X / 6) + Math.floor(Z / 6), 2) ? '#dcd5c4' : '#d5cebc'
      // torcida chegando: grupinhos perto dos portões
      if (raio > 0.8 && ru(Math.floor(X / 1.5), Math.floor(Z / 1.5), 11) < 0.03) cor = corCamisa(cores, ru(Math.floor(Z), Math.floor(X), 12))
    }
    const [sx, sz] = sombra(39)
    if (((X - sx) / 128) ** 2 + ((Z - sz) / 108) ** 2 <= 1) cor = misturar(cor, '#4a4a48', 0.38)
    return cor
  }
  // Sombra do Mineirinho no gramado
  const [mx, mz] = sombra(18)
  const g = grama(X, Z)
  if (Math.hypot(X - 222 - mx, Z - 60 - mz) < 47) return misturar(g, '#2f3f2a', 0.35)
  return g
}

// ---------- Casas e prédios nas quadras (só as que aparecem na foto) ----------
function naFoto(X: number, Z: number, margemPx = 30) {
  const [x, y, d] = PROJ.tela([X, 0, Z])
  return d > 0 && x > -margemPx && x < W + margemPx && y > -margemPx && y < H + margemPx * 2
}

function bairros(c: Cena) {
  const telhas = ['#b4553a', '#c2643f', '#a94b33', '#c8734a', '#9e5a40']
  const paredes = ['#eee6d6', '#e6d9bf', '#f2efe8', '#d9cdb2', '#e8d8c8', '#dfe3e6']
  const lotes: Array<[number, number, number, number, number, string, string, boolean]> = []
  for (const m of MALHAS) {
    for (let bx = m.ox - PASSO_X * 20; bx < m.ox + PASSO_X * 20; bx += PASSO_X) {
      for (let bz = m.oz - PASSO_Z * 20; bz < m.oz + PASSO_Z * 20; bz += PASSO_Z) {
        const qx0 = bx + LARG + CALCADA + 0.6
        const qx1 = bx + PASSO_X - CALCADA - 0.6
        const qz0 = bz + LARG + CALCADA + 0.6
        const qz1 = bz + PASSO_Z - CALCADA - 0.6
        if (!dentro(m, qx0, qz0) || !dentro(m, qx1, qz1)) continue
        if (!naFoto((qx0 + qx1) / 2, (qz0 + qz1) / 2, 60)) continue
        if (faixaDaOrla(qx0, qz1) < 24 || faixaDaOrla(qx1, qz1) < 24) continue
        const fundo = (qz1 - qz0) / 2 - 1.5
        for (const frenteNorte of [true, false]) {
          for (let x0 = qx0; x0 + 7 <= qx1; ) {
            const r = ru(Math.floor(x0), Math.floor(bz), frenteNorte ? 1 : 2)
            if (r < 0.07) {
              // prédio
              const w = Math.min(16, qx1 - x0)
              const h = 12 + Math.floor(ru(Math.floor(x0), 3, Math.floor(bz)) * 30)
              lotes.push([x0, frenteNorte ? qz1 - 13 : qz0, w, 13, h, paredes[Math.floor(r * 80) % 6]!, '#9a9c9a', false])
              x0 += w + 1
            } else if (r < 0.13) {
              x0 += 8 // lote com quintal e árvore (arborizar planta)
            } else {
              const w = 6.6 + Math.floor(ru(3, Math.floor(x0), Math.floor(bz)) * 3)
              const d = Math.min(fundo, 9 + Math.floor(r * 30) % 4)
              const z0 = frenteNorte ? qz1 - 1 - d : qz0 + 1
              lotes.push([x0, z0, w, d, r > 0.85 ? 6 : 3.4, paredes[Math.floor(r * 97) % 6]!, telhas[Math.floor(r * 53) % 5]!, r <= 0.85])
              x0 += w + 1.2
            }
          }
        }
      }
    }
  }
  // Campus ao norte da Rua do campus, a leste da Rua do Mineirinho
  for (const [x0, z0, w, d, h] of [[180, 146, 70, 18, 10], [270, 140, 22, 46, 14], [190, 190, 40, 16, 8], [250, 205, 60, 14, 12]] as const) {
    if (naFoto(x0 + w / 2, z0 + d / 2, 80)) lotes.push([x0, z0, w, d, h, '#e2ddd2', '#a7a9a8', false])
  }
  for (const l of lotes) c.caixa(...l)
}

// ---------- Árvores ----------
function podePlantar(X: number, Z: number) {
  if (faixaDaOrla(X, Z) < 22 && faixaDaOrla(X, Z) > 0) return faixaDaOrla(X, Z) > 2 && faixaDaOrla(X, Z) < 6.5
  if (faixaDaOrla(X, Z) <= 0) return false
  if (naEsplanada(X, Z)) return false
  if (Z > AV_SUL.z0 - 3 && Z < AV_SUL.z1 + 3) return Z > AV_SUL.canteiro[0] + 0.5 && Z < AV_SUL.canteiro[1] - 0.5
  for (const r of [AV_OESTE, RUA_LESTE]) if (Z > AV_SUL.z1 && X > r.x0 - 3 && X < r.x1 + 3) return false
  if (X > RUA_LESTE.x1 && Z > RUA_CAMPUS.z0 - 3 && Z < RUA_CAMPUS.z1 + 3) return false
  const e = ESTACIONAMENTO
  if (X > e.x0 - 2 && X < e.x1 + 2 && Z > e.z0 - 2 && Z < e.z1 + 2) return false
  if (Math.hypot(X - 222, Z - 60) < 52) return false
  const piso = pisoDaMalha(X, Z)
  if (piso === 'asfalto' || piso === 'calcada') return false
  return true
}

function arborizar(c: Cena) {
  const verdes = ['#3f7d3a', '#4b8a3f', '#356f34', '#5a9a46']
  const lugares: Array<[number, number, number]> = []
  // parque em volta do estádio e quintais (nos lotes só poucas, as casas já ocupam)
  for (let i = 0; i < 5200; i++) {
    const X = -700 + ru(i, 1, 21) * 1400
    const Z = -600 + ru(i, 2, 21) * 1100
    if (!naFoto(X, Z) || !podePlantar(X, Z)) continue
    const lote = pisoDaMalha(X, Z) === 'lote'
    if (lote && ru(i, 7) > 0.18) continue
    lugares.push([X, Z, 2.5 + ru(i, 9) * 2.5])
  }
  // canteiro da Abrahão Caram e calçadão da orla, em fila
  for (let X = -700; X < 700; X += 8) if (naFoto(X, -163)) lugares.push([X + ru(Math.floor(X), 3) * 2, -163, 3])
  for (let X = -700; X < 400; X += 7) {
    const Z = margem(X) - 4.5
    if (naFoto(X, Z)) lugares.push([X, Z, 2.8])
  }
  // do fundo para a frente (a profundidade resolve, mas assim as sombras ficam certas)
  lugares.sort((a, b) => PROJ.tela([b[0], 0, b[1]])[2] - PROJ.tela([a[0], 0, a[1]])[2])
  for (const [X, Z, r] of lugares) {
    const ipe = ru(Math.floor(X), Math.floor(Z), 8) < 0.06
    c.arvore(X, Z, r, ipe ? '#e9b822' : verdes[Math.floor(ru(Math.floor(X), 5, Math.floor(Z)) * 4)]!)
  }
}

// ---------- Carros e ônibus (caixas de verdade, nas faixas certas) ----------
function carros(c: Cena) {
  const coresCarro = ['#e8e8e8', '#c0282c', '#2a2a2a', '#3a5a9a', '#b0b4b8', '#e8c020', '#f4f4f4']
  const carro = (X: number, Z: number, aoLongoX: boolean, cor: string, comp = 4.4, alt = 1.5) => {
    if (!naFoto(X, Z)) return
    if (aoLongoX) c.caixa(X, Z - 0.9, comp, 1.8, alt, cor, escurecer(cor, 0.15))
    else c.caixa(X - 0.9, Z, 1.8, comp, alt, cor, escurecer(cor, 0.15))
  }
  // Abrahão Caram: 2 faixas em cada pista
  for (let i = 0; i < 70; i++) {
    const X = -600 + ru(i, 31) * 1200
    const faixa = [-153, -158, -168, -173][Math.floor(ru(i, 32) * 4)]!
    carro(X, faixa, true, coresCarro[Math.floor(ru(i, 34) * 7)]!)
  }
  carro(-60, -158, true, '#e0a020', 12, 3.2) // ônibus
  carro(90, -168, true, '#2f7fbf', 12, 3.2)
  // avenidas norte-sul e orla
  for (let i = 0; i < 30; i++) {
    const r = ru(i, 51) < 0.5 ? AV_OESTE : RUA_LESTE
    const X = ru(i, 52) < 0.5 ? r.x0 + 2.5 : r.x1 - 2.5
    const Z = -140 + ru(i, 53) * 400
    if (faixaDaOrla(X, Z + 5) < 24) continue
    carro(X, Z, false, coresCarro[Math.floor(ru(i, 54) * 7)]!)
  }
  for (let i = 0; i < 26; i++) {
    const X = -600 + ru(i, 61) * 700
    carro(X, margem(X) - (ru(i, 62) < 0.5 ? 11 : 17.5), true, coresCarro[Math.floor(ru(i, 63) * 7)]!)
  }
  // estacionamento cheio (vagas a 90 graus dos dois lados de cada corredor)
  const e = ESTACIONAMENTO
  for (let col = e.x0; col < e.x1; col += 15) {
    for (let z = e.z0 + 0.3; z < e.z1 - 2.6; z += 2.6) {
      for (const lado of [0, 9.5]) {
        const k = Math.floor(col * 7 + z * 3 + lado)
        if (ru(k, 71) < 0.12 || col + lado + 5 > e.x1) continue
        c.caixa(col + lado + 0.5, z + 0.35, 4.4, 1.8, 1.4, coresCarro[Math.floor(ru(k, 72) * 7)]!, escurecer(coresCarro[Math.floor(ru(k, 72) * 7)]!, 0.15))
      }
    }
  }
  // ruas do bairro: alguns estacionados no meio-fio
  for (let i = 0; i < 120; i++) {
    const X = -600 + ru(i, 81) * 1200
    const Z = -600 + ru(i, 82) * 800
    if (pisoDaMalha(X, Z) !== 'asfalto') continue
    const m = MALHAS.find((mm) => dentro(mm, X, Z))!
    const aoLongoX = mod(Z - m.oz, PASSO_Z) < LARG
    if (aoLongoX) carro(X, m.oz + Math.floor((Z - m.oz) / PASSO_Z) * PASSO_Z + 1.2, true, coresCarro[Math.floor(ru(i, 83) * 7)]!)
    else carro(m.ox + Math.floor((X - m.ox) / PASSO_X) * PASSO_X + 1.2, Z, false, coresCarro[Math.floor(ru(i, 83) * 7)]!)
  }
}
