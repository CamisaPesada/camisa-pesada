// Vista C "Cartao-postal" dos 7 estadios especiais (decisao do dono em 2026-12-15): a fachada propria
// de cada um, vista da rua. Inspiradas nos estadios reais, desenhadas do zero em pixel art.
//  * Maracana: anel oval com pilares inclinados e a cobertura branca de lona;
//  * Mineirao: anel de pilares de concreto que alargam em cima;
//  * Morumbis: concreto aparente com nervuras, aberto, com rampas em espiral e torres no anel;
//  * Neo Quimica Arena: fachada de vidro com a cobertura branca flutuando por cima;
//  * Arena MRV: pele de triangulos pretos e brancos com a cobertura escura;
//  * Sao Januario: fachada neocolonial com arcos, torres e a cruz vermelha;
//  * OBA: muro listrado nas cores do clube, letreiro gigante e arquibancada coberta atras.
import { ajustarCor } from '../paleta'
import type { Rng } from '../prng'
import type { Regiao } from './cenario'
import type { EstadioEspecial } from './clubesReais'
import { PELES_TORCIDA, corTorcedor } from './comum'
import { CHAO, CENTRO, L, letreiroCentral, vaoDoPortao, type Fachada } from './postalComum'
import type { Tela } from './tela'

interface Contexto {
  t: Tela
  rng: Rng
  nome: string
  cores: readonly string[]
  nGram: number
  regiao: Regiao
}

// ---------------------------------------------------------------------------------------------
// Anel oval (Maracana, Mineirao, Morumbis): parede da frente curva, borda de tras e o miolo
// ---------------------------------------------------------------------------------------------

interface Oval {
  meia: number
  /** Altura da parede da frente no meio. */
  alto: number
  /** Quanto as pontas sobem (perspectiva do anel). */
  curva: number
  /** Quanto a borda de tras aparece acima da parede da frente. */
  fundo: number
}

interface ColunaOval {
  u: number
  yRim: number
  yTopo: number
  yBase: number
}

function colunasOval(o: Oval): ColunaOval[] {
  const lista: ColunaOval[] = []
  for (let x = Math.round(CENTRO - o.meia); x <= CENTRO + o.meia; x++) {
    const u = (x - CENTRO) / o.meia
    const s = Math.sqrt(Math.max(0, 1 - u * u))
    const sobe = o.curva * (1 - s)
    const yBase = Math.round(CHAO - sobe)
    const yTopo = Math.round(CHAO - o.alto - sobe)
    const yRim = Math.round(CHAO - o.alto - o.curva - o.fundo * s)
    lista[x] = { u, yRim, yTopo, yBase }
  }
  return lista
}

/** Miolo do anel: a arquibancada do outro lado, vista por cima da parede da frente. */
function mioloOval(c: Contexto, col: ColunaOval[], assento: (x: number, fileira: number) => string) {
  for (const [x, k] of col.entries()) {
    if (!k) continue
    for (let y = k.yRim; y < k.yTopo; y++) {
      const fileira = Math.floor((y - k.yRim) / 2)
      c.t.px(x, y, (y - k.yRim) % 2 === 0 ? assento(x, fileira) : ajustarCor(assento(x, fileira), -0.25))
      if ((y - k.yRim) % 2 === 1 && (x + y) % 3 === 0 && c.rng.chance(0.55)) c.t.px(x, y - 1, corTorcedor(c.rng, c.cores))
    }
  }
}

/** Parede curva da frente, com a sombra do cilindro (luz vindo da esquerda, Regra R1.8). */
function paredeOval(c: Contexto, col: ColunaOval[], cor: (x: number, y: number, rel: number, k: ColunaOval) => string) {
  for (const [x, k] of col.entries()) {
    if (!k) continue
    for (let y = k.yTopo; y <= k.yBase; y++) {
      const base = cor(x, y, (y - k.yTopo) / Math.max(1, k.yBase - k.yTopo), k)
      c.t.px(x, y, ajustarCor(base, k.u > 0.55 ? -0.18 * k.u : k.u < -0.6 ? 0.05 : 0))
    }
  }
}

/** Cobertura de lona do anel: faixa da frente por cima da parede e faixa de tras na borda. */
function coberturaOval(c: Contexto, col: ColunaOval[], cor: string, borda: string, frente: number, tras: number) {
  for (const [x, k] of col.entries()) {
    if (!k) continue
    c.t.ret(x, k.yRim, 1, tras, cor)
    c.t.px(x, k.yRim + tras, borda)
    c.t.ret(x, k.yTopo - frente, 1, frente, cor)
    c.t.px(x, k.yTopo - frente, ajustarCor(cor, 0.06))
    c.t.px(x, k.yTopo, borda)
    if (x % 6 === 0) c.t.px(x, k.yTopo - 1, '#fff8c0') // luzes na beira da cobertura
  }
}

function entradaDeVidro(c: Contexto, x: number, w: number, h: number) {
  const y = CHAO - h
  c.t.ret(x - 1, y - 1, w + 2, h + 1, '#3a3e50')
  c.t.ret(x, y, w, h, '#76b4e0')
  for (let xx = x; xx < x + w; xx += 6) c.t.ret(xx, y, 1, h, '#3a5a7a')
  for (let k = 0; k < Math.floor(w / 12); k++) c.t.linha(x + 3 + k * 12, CHAO - 3, x + 7 + k * 12, y + 2, '#c8e8f8')
  vaoDoPortao(c.t, x + Math.round(w / 2) - 7, CHAO - Math.min(h, 12), 14, Math.min(h, 12), c.nGram, c.regiao)
}

/** Estatua de um jogador erguendo a taca no pedestal (praca do Maracana). */
function estatuaDaTaca(t: Tela, x: number) {
  t.ret(x - 4, CHAO - 6, 9, 6, '#c8c4bc')
  t.ret(x - 4, CHAO - 6, 9, 1, '#e8e4dc')
  const bronze = '#a8743c'
  const sombra = '#6a4420'
  t.ret(x - 1, CHAO - 16, 3, 6, bronze) // corpo
  t.px(x - 1, CHAO - 10, sombra)
  t.ret(x - 1, CHAO - 10, 1, 4, bronze) // pernas
  t.ret(x + 1, CHAO - 10, 1, 4, sombra)
  t.ret(x, CHAO - 18, 1, 2, bronze) // cabeca
  t.ret(x - 2, CHAO - 23, 1, 7, bronze) // bracos para cima
  t.ret(x + 2, CHAO - 23, 1, 7, sombra)
  t.ret(x - 2, CHAO - 26, 5, 3, '#e8c040') // taca
  t.px(x, CHAO - 27, '#f8e070')
}

function maracana(c: Contexto): Fachada {
  const o: Oval = { meia: 150, alto: 52, curva: 12, fundo: 12 }
  const col = colunasOval(o)
  const mosaico = ['#2a5ab8', '#f0c830', '#f4f4f4', '#3a9a48']
  mioloOval(c, col, (x) => mosaico[Math.floor(x / 22) % mosaico.length])
  paredeOval(c, col, (x, _y, rel) => {
    // pilares inclinados (os "pes de galinha") e a rampa no meio da altura
    const inclinado = Math.round(x + rel * 8) % 14
    if (inclinado < 2) return inclinado === 0 ? '#f0f2f6' : '#9aa0ae'
    if (Math.abs(rel - 0.42) < 0.05) return '#b8bcc8'
    return rel < 0.42 ? '#d8dce4' : '#c8ccd6'
  })
  coberturaOval(c, col, '#f4f6fa', '#a8b0c0', 7, 6)
  entradaDeVidro(c, CENTRO - 30, 60, 20)
  letreiroCentral(c.t, c.nome, CENTRO, CHAO - 34, '#f4f4f4', 120, 2, '#1a3a8a')
  estatuaDaTaca(c.t, 26)
  return { x0: CENTRO - o.meia, x1: CENTRO + o.meia, topo: CHAO - o.alto - o.curva - o.fundo }
}

function mineirao(c: Contexto): Fachada {
  const o: Oval = { meia: 150, alto: 50, curva: 10, fundo: 12 }
  const col = colunasOval(o)
  mioloOval(c, col, (x) => (Math.floor(x / 26) % 2 === 0 ? '#a0a6b2' : '#e8c838'))
  paredeOval(c, col, (x, _y, rel) => {
    // os pilares: estreitos embaixo e largos em cima, com o vao escuro entre eles
    const larg = 3 + Math.round(rel < 0.3 ? 6 * (1 - rel / 0.3) : 0)
    const m = (x + 300) % 18
    if (m < larg) return m === 0 ? '#c8c8ce' : '#9a9aa2'
    if (m === larg) return '#5a5a62'
    return Math.round(rel * 40) % 8 === 0 ? '#7a7a82' : '#4a4a54'
  })
  coberturaOval(c, col, '#e4e8ee', '#8a909c', 4, 5)
  entradaDeVidro(c, CENTRO - 24, 48, 16)
  letreiroCentral(c.t, c.nome, CENTRO, CHAO - 30, '#f4f4f4', 110, 2, '#14121a')
  return { x0: CENTRO - o.meia, x1: CENTRO + o.meia, topo: CHAO - o.alto - o.curva - o.fundo }
}

function morumbis(c: Contexto): Fachada {
  const o: Oval = { meia: 140, alto: 54, curva: 12, fundo: 14 }
  const col = colunasOval(o)
  const setores = ['#c82020', '#f4f4f4', '#2a2a30', '#a8a8ae']
  mioloOval(c, col, (x) => setores[Math.floor(x / 18) % setores.length])
  paredeOval(c, col, (x, _y, rel) => {
    if (Math.abs(rel - 0.33) < 0.04 || Math.abs(rel - 0.66) < 0.04) return '#7a7a82' // os dois aneis
    if (x % 4 === 0) return '#8a8a90' // nervuras
    return rel < 0.04 ? '#c8c8cc' : '#adadb2'
  })
  // beira de concreto do anel aberto (sem cobertura) e as torres de luz em cima dele
  for (const [x, k] of col.entries()) {
    if (!k) continue
    c.t.px(x, k.yTopo, '#d8d8dc')
    c.t.px(x, k.yRim, '#8a8a90')
  }
  for (const u of [-0.85, -0.45, 0.45, 0.85]) {
    const x = Math.round(CENTRO + u * o.meia)
    const k = col[x]
    if (!k) continue
    const topo = k.yRim - 26
    for (let y = topo + 5; y < k.yRim; y++) {
      c.t.px(x - 1, y, '#6a6e80')
      c.t.px(x + 1, y, '#4a4e60')
      if ((y - topo) % 3 === 0) c.t.px(x, y, '#5a5e70')
    }
    c.t.ret(x - 5, topo, 11, 5, '#2a2d3a')
    for (let lx = 0; lx < 10; lx += 2) {
      c.t.px(x - 4 + lx, topo + 1, '#fff8c0')
      c.t.px(x - 4 + lx, topo + 3, '#fff8c0')
    }
  }
  // rampas em espiral nas duas pontas
  for (const x0 of [CENTRO - o.meia - 6, CENTRO + o.meia - 22]) {
    c.t.ret(x0, CHAO - 44, 28, 44, '#b8b8bc')
    c.t.ret(x0 + 22, CHAO - 44, 6, 44, '#8a8a90')
    for (let k = 0; k < 6; k++) c.t.linha(x0, CHAO - 4 - k * 7, x0 + 27, CHAO - 9 - k * 7, '#6a6a72')
  }
  entradaDeVidro(c, CENTRO - 22, 44, 14)
  letreiroCentral(c.t, c.nome, CENTRO, CHAO - 28, '#f4f4f4', 100, 2, '#c82020')
  return { x0: CENTRO - o.meia, x1: CENTRO + o.meia, topo: CHAO - o.alto - o.curva - o.fundo - 26 }
}

// ---------------------------------------------------------------------------------------------
// Arenas e estadios de fachada reta
// ---------------------------------------------------------------------------------------------

function neoQuimica(c: Contexto): Fachada {
  const x0 = 18
  const x1 = 302
  const topo = CHAO - 66
  // vidro levemente inclinado, refletindo o ceu (mais claro em cima)
  for (let y = topo; y < CHAO; y++) {
    const rel = (y - topo) / (CHAO - topo)
    const recuo = Math.round(rel * 4)
    for (let x = x0 + recuo; x < x1 - recuo; x++) {
      const caixilho = (x - x0) % 12 === 0 || (y - topo) % 11 === 0
      const reflexo = (x - y * 0.6) % 37 < 3
      c.t.px(x, y, caixilho ? '#f4f6fa' : reflexo ? '#c8e8f8' : rel < 0.5 ? '#86c4ec' : '#5a9ad0')
    }
  }
  // cobertura branca flutuando por cima, passando das pontas
  c.t.ret(x0 - 8, topo - 8, x1 - x0 + 16, 5, '#f4f6fa')
  c.t.ret(x0 - 8, topo - 3, x1 - x0 + 16, 1, '#a8b0c0')
  for (let x = x0; x < x1; x += 24) c.t.ret(x, topo - 3, 1, 3, '#8a909c')
  // faixa de LED com as cores do clube
  const forte = c.cores[0] ?? '#f4f4f4'
  const outra = c.cores[1] ?? '#14121a'
  c.t.ret(x0 + 6, topo + 4, x1 - x0 - 12, 14, '#101018')
  for (let x = x0 + 6; x < x1 - 6; x += 2) {
    for (let y = topo + 5; y < topo + 17; y += 2) c.t.px(x, y, Math.sin((x - x0) / 11 + y / 5) > 0 ? forte : outra)
  }
  letreiroCentral(c.t, c.nome, CENTRO + 32, topo + 7, '#f4f4f4', 180, 2, undefined, '#14121a')
  entradaDeVidro(c, CENTRO - 6, 76, 18)
  return { x0, x1, topo: topo - 8 }
}

function arenaMrv(c: Contexto): Fachada {
  const x0 = 20
  const x1 = 300
  const topo = CHAO - 62
  // pele de triangulos pretos, brancos e cinzas
  const tam = 10
  for (let y = topo; y < CHAO; y++) {
    for (let x = x0; x < x1; x++) {
      const cx = Math.floor((x - x0) / tam)
      const cy = Math.floor((y - topo) / tam)
      const lx = (x - x0) % tam
      const ly = (y - topo) % tam
      const metade = (cx + cy) % 2 === 0 ? lx > ly : lx + ly < tam
      const tom = (cx * 3 + cy * 5) % 4
      const cor = metade ? (tom === 0 ? '#3a3a42' : '#14141a') : tom === 1 ? '#c8c8d0' : '#f4f4f4'
      c.t.px(x, y, lx === 0 || ly === 0 ? '#2a2a30' : cor)
    }
  }
  // cobertura escura inclinada com a borda branca
  for (let x = x0 - 10; x < x1 + 10; x++) {
    const y = topo - 10 + Math.round(((x - x0) / (x1 - x0)) * 4)
    c.t.ret(x, y, 1, 7, '#2a2a32')
    c.t.px(x, y, '#f4f4f4')
    c.t.px(x, y + 7, '#14121a')
  }
  c.t.ret(CENTRO - 70, topo + 6, 140, 16, '#14121a')
  letreiroCentral(c.t, c.nome, CENTRO, topo + 9, '#f4f4f4', 130, 2)
  entradaDeVidro(c, CENTRO - 36, 72, 20)
  return { x0, x1, topo: topo - 10 }
}

/** Cruz vermelha de pontas largas (patee), heraldica classica. */
function cruzPatee(t: Tela, cx: number, cy: number) {
  t.ret(cx - 5, cy - 5, 11, 11, '#f4f4f4')
  const cruz = '#c81818'
  t.ret(cx - 1, cy - 4, 3, 9, cruz)
  t.ret(cx - 4, cy - 1, 9, 3, cruz)
  for (const [dx, dy] of [[-2, -4], [2, -4], [-2, 4], [2, 4], [-4, -2], [-4, 2], [4, -2], [4, 2]] as const) t.px(cx + dx, cy + dy, cruz)
}

function arco(t: Tela, x: number, y: number, w: number, h: number, cor: string, moldura: string) {
  t.ret(x, y + Math.ceil(w / 2), w, h - Math.ceil(w / 2), cor)
  for (let dx = 0; dx < w; dx++) {
    const u = (dx + 0.5 - w / 2) / (w / 2)
    const topo = Math.round((w / 2) * (1 - Math.sqrt(Math.max(0, 1 - u * u))))
    t.ret(x + dx, y + topo, 1, Math.ceil(w / 2) - topo, cor)
    t.px(x + dx, y + topo - 1, moldura)
  }
}

function telhado(t: Tela, x: number, w: number, y: number) {
  for (let i = 0; i < 5; i++) t.ret(x - 2 + i, y - 5 + i, w + 4 - i * 2, 1, i % 2 === 0 ? '#b84a2a' : '#9a3a20')
}

function saoJanuario(c: Contexto): Fachada {
  const parede = '#f0e8d4'
  const sombra = '#d4c8a8'
  const moldura = '#a89878'
  // fachada simetrica no meio da tela: as alas encostam nas torres do bloco central (sem vao)
  const M = L / 2
  // a arquibancada aparece por tras, acima dos telhados
  for (let y = CHAO - 70; y < CHAO - 52; y += 3) {
    c.t.ret(30, y, 260, 2, '#b4b4ba')
    c.t.ret(30, y + 2, 260, 1, '#7a7a82')
    for (let x = 31; x < 289; x += 2) if (c.rng.chance(0.6)) c.t.px(x, y, corTorcedor(c.rng, c.cores))
  }
  // alas laterais
  for (const [x, w] of [[M - 136, 96], [M + 40, 96]] as const) {
    c.t.ret(x, CHAO - 44, w, 44, parede)
    c.t.ret(x + w - 3, CHAO - 44, 3, 44, sombra)
    c.t.ret(x, CHAO - 44, w, 2, '#fbf6ea')
    c.t.ret(x, CHAO - 24, w, 2, moldura) // cornija entre os andares
    for (let ax = x + 6; ax < x + w - 10; ax += 14) {
      arco(c.t, ax, CHAO - 40, 8, 13, '#3a3a44', moldura)
      arco(c.t, ax, CHAO - 19, 8, 15, '#5a4a3a', moldura)
    }
    telhado(c.t, x, w, CHAO - 44)
  }
  // bloco central mais alto, com fronton, a cruz e as duas torres
  const cx0 = M - 40
  const cw = 80
  c.t.ret(cx0, CHAO - 62, cw, 62, parede)
  c.t.ret(cx0 + cw - 3, CHAO - 62, 3, 62, sombra)
  for (let i = 0; i < 12; i++) c.t.ret(M - 22 + i * 2, CHAO - 74 + i, 44 - i * 4 > 0 ? 44 - i * 4 : 1, 1, i === 0 ? moldura : parede)
  cruzPatee(c.t, M, CHAO - 66)
  for (const tx of [cx0 - 6, cx0 + cw - 6]) {
    c.t.ret(tx, CHAO - 74, 12, 74, parede)
    c.t.ret(tx + 9, CHAO - 74, 3, 74, sombra)
    arco(c.t, tx + 3, CHAO - 68, 6, 10, '#3a3a44', moldura)
    for (let i = 0; i < 4; i++) c.t.ret(tx - 1 + i, CHAO - 78 + i, 14 - i * 2, 1, '#b84a2a')
  }
  c.t.ret(cx0, CHAO - 52, cw, 9, '#f8f2e2')
  letreiroCentral(c.t, c.nome, M, CHAO - 50, '#14121a', cw - 6, 1)
  // portao em arco, com o campo ao fundo
  arco(c.t, M - 13, CHAO - 34, 26, 34, '#5a4a3a', moldura)
  vaoDoPortao(c.t, M - 10, CHAO - 20, 20, 20, c.nGram, c.regiao)
  for (let ax = cx0 + 6; ax < cx0 + cw - 8; ax += 56) arco(c.t, ax, CHAO - 38, 8, 14, '#3a3a44', moldura)
  return { x0: 18, x1: 302, topo: CHAO - 78 }
}

function oba(c: Contexto): Fachada {
  const forte = c.cores[0] ?? '#c81818'
  const claro = c.cores[1] ?? '#f4f4f4'
  const x0 = 26
  const x1 = 294
  const topo = CHAO - 30
  // arquibancada coberta atras do muro, com a torcida
  c.t.ret(60, topo - 30, 200, 4, '#c8ccd4')
  c.t.ret(60, topo - 26, 200, 1, '#8a909c')
  for (let x = 66; x < 260; x += 32) c.t.ret(x, topo - 26, 1, 26, '#6a6e80')
  for (let y = topo - 22; y < topo; y += 3) {
    c.t.ret(56, y, 208, 2, y % 2 === 0 ? forte : ajustarCor(forte, -0.15))
    for (let x = 57; x < 263; x += 2) if (c.rng.chance(0.55)) c.t.px(x, y - 1, c.rng.escolher(PELES_TORCIDA))
  }
  // postes de luz
  for (const x of [34, 110, 210, 286]) {
    c.t.ret(x, topo - 46, 1, 46, '#5a5e70')
    c.t.ret(x - 4, topo - 50, 9, 5, '#2a2d3a')
    for (let lx = 0; lx < 8; lx += 2) c.t.px(x - 3 + lx, topo - 48, '#f8e070')
  }
  // muro listrado
  for (let x = x0; x < x1; x++) c.t.ret(x, topo, 1, CHAO - topo, Math.floor((x - x0) / 10) % 2 === 0 ? forte : claro)
  c.t.ret(x0, topo, x1 - x0, 2, ajustarCor(forte, -0.3))
  c.t.ret(x0, CHAO - 3, x1 - x0, 3, ajustarCor(forte, -0.4))
  // placa gigante com a sigla do estadio
  const sigla = c.nome.length <= 5 ? c.nome : 'OBA'
  c.t.ret(CENTRO - 34, topo - 14, 68, 22, '#f4f4f4')
  c.t.ret(CENTRO - 34, topo - 14, 68, 1, '#14121a')
  c.t.ret(CENTRO - 34, topo + 7, 68, 1, '#14121a')
  letreiroCentral(c.t, sigla, CENTRO, topo - 10, forte, 62, 3, undefined, ajustarCor(forte, -0.5))
  // bilheterias e portao
  for (const bx of [CENTRO - 72, CENTRO + 52]) {
    c.t.ret(bx, CHAO - 16, 20, 13, '#f4f4f4')
    c.t.ret(bx + 3, CHAO - 13, 14, 6, '#14121a')
  }
  c.t.ret(CENTRO - 13, CHAO - 16, 26, 16, '#3a3a44')
  vaoDoPortao(c.t, CENTRO - 11, CHAO - 15, 22, 15, c.nGram, c.regiao)
  return { x0, x1, topo: topo - 50 }
}

const FACHADAS: Record<EstadioEspecial, (c: Contexto) => Fachada> = { maracana, mineirao, morumbis, neoQuimica, arenaMrv, saoJanuario, oba }

/** Desenha a fachada do estadio especial e devolve a caixa ocupada (para obras e torcedores). */
export function desenharFachadaEspecial(esp: EstadioEspecial, c: Contexto): Fachada {
  const f = FACHADAS[esp](c)
  return { x0: Math.max(0, f.x0), x1: Math.min(L, f.x1), topo: f.topo }
}
