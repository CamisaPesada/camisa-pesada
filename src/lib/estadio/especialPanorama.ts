// Vista A "Panorama" dos 7 estadios especiais: a arquibancada do outro lado do campo, vista da beira,
// com a cobertura e os detalhes de cada um (decisao do dono em 2026-12-15).
import { ajustarCor } from '../paleta'
import type { Rng } from '../prng'
import type { EstadioEspecial } from './clubesReais'
import { PELES_TORCIDA, corTorcedor } from './comum'
import type { Tela } from './tela'

interface Contexto {
  t: Tela
  rng: Rng
  cores: readonly string[]
  /** Linha onde a arquibancada encosta nas placas. */
  base: number
  largura: number
}

export interface ArquibancadaEspecial {
  topo: number
  x0: number
  x1: number
}

/** Uma fileira de cadeiras com a torcida; a cor de cada cadeira vem de `assento(x)`. */
function fileira(c: Contexto, y: number, x0: number, x1: number, assento: (x: number) => string, degrau: string, densidade: number) {
  for (let x = x0; x < x1; x++) {
    const cor = assento(x)
    c.t.px(x, y, cor)
    c.t.px(x, y + 1, degrau)
    c.t.px(x, y + 2, ajustarCor(degrau, -0.25))
  }
  for (let x = x0 + 1; x < x1 - 1; x += 3) {
    if ((x - x0) % 46 < 3) {
      c.t.ret(x, y, 2, 3, '#d0d0d8') // escadaria
      continue
    }
    if (!c.rng.chance(densidade)) continue
    const corpo = corTorcedor(c.rng, c.cores)
    c.t.px(x, y - 1, c.rng.escolher(PELES_TORCIDA))
    c.t.ret(x, y, 2, 2, corpo)
    if (c.rng.chance(0.12)) c.t.px(x + 1, y - 2, corpo)
  }
}

/** Varias fileiras subindo a partir de y; devolve o novo topo. */
function anel(c: Contexto, y: number, n: number, x0: number, x1: number, assento: (x: number, f: number) => string, degrau: string, densidade = 0.5): number {
  let yy = y
  for (let f = 0; f < n; f++) {
    yy -= 3
    fileira(c, yy, x0, x1, (x) => assento(x, f), degrau, densidade)
  }
  return yy
}

/** Faixa de camarotes envidracados. */
function camarotes(c: Contexto, y: number, x0: number, x1: number): number {
  c.t.ret(x0, y - 5, x1 - x0, 5, '#2a2d44')
  for (let x = x0 + 3; x < x1 - 3; x += 7) c.t.ret(x, y - 4, 5, 3, x % 14 < 7 ? '#98d0f8' : '#70b8f0')
  return y - 5
}

/** Refletores em postes (estadios sem luz na cobertura). */
function postesDeLuz(c: Contexto, xs: readonly number[], topo: number, chao: number) {
  for (const x of xs) {
    c.t.ret(x + 2, topo + 6, 2, chao - topo - 6, '#5a5f80')
    c.t.ret(x - 2, topo, 10, 7, '#2a2d44')
    for (let ly = 0; ly < 2; ly++) for (let lx = 0; lx < 3; lx++) c.t.ret(x - 1 + lx * 3, topo + 1 + ly * 3, 2, 2, '#fff8c0')
  }
}

const MOSAICO = ['#2a5ab8', '#f0c830', '#f4f4f4', '#3a9a48']

function maracana(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  const cad = (x: number, f: number) => ajustarCor(MOSAICO[Math.floor(x / 30) % MOSAICO.length], f % 2 ? -0.1 : 0)
  let y = anel(c, c.base, 8, 0, L, cad, '#7a7e8e')
  y = camarotes(c, y, 0, L)
  y = anel(c, y, 9, 0, L, cad, '#7a7e8e')
  // cobertura de lona branca: grossa, com as nervuras e a fileira de luzes embaixo
  for (let x = 0; x < L; x++) {
    const sobe = Math.round(Math.sin((x / L) * Math.PI) * 2)
    const yt = y - 10 - sobe
    c.t.ret(x, yt, 1, 8, '#f4f6fa')
    c.t.px(x, yt, '#ffffff')
    c.t.px(x, yt + 8, '#a8b0c0')
    if (x % 16 === 0) c.t.ret(x, yt + 1, 1, 7, '#d8dce8')
    if (x % 8 === 4) c.t.px(x, yt + 9, '#fff8c0')
  }
  return { topo: y - 12, x0: 0, x1: L }
}

function mineirao(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  const cad = (x: number, f: number) => (Math.floor(x / 40) % 2 === 0 ? (f % 2 ? '#a0a6b2' : '#b0b6c2') : ajustarCor('#e8c838', f % 2 ? -0.1 : 0))
  // os pilares do anel aparecem por tras, mais altos que a arquibancada
  for (let x = 6; x < L; x += 26) {
    for (let y = c.base - 74; y < c.base - 20; y++) {
      const larg = y < c.base - 66 ? 7 : 4
      c.t.ret(x - (larg >> 1), y, larg, 1, '#9a9aa2')
      c.t.px(x - (larg >> 1) + larg, y, '#6a6a72')
    }
    c.t.ret(x - 3, c.base - 75, 8, 1, '#c8c8ce')
  }
  let y = anel(c, c.base, 9, 0, L, cad, '#7a7e8a')
  y = camarotes(c, y, 0, L)
  y = anel(c, y, 7, 0, L, cad, '#7a7e8a')
  for (let x = 0; x < L; x++) {
    c.t.ret(x, y - 6, 1, 4, '#e4e8ee')
    c.t.px(x, y - 2, '#8a909c')
    if (x % 8 === 0) c.t.px(x, y - 1, '#fff8c0')
  }
  return { topo: y - 8, x0: 0, x1: L }
}

function morumbis(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  const setores = ['#c82020', '#f4f4f4', '#2a2a30', '#a8a8ae']
  const cad = (x: number, f: number) => ajustarCor(setores[Math.floor(x / 36) % setores.length], f % 2 ? -0.12 : 0)
  let y = anel(c, c.base, 10, 0, L, cad, '#6a6a74')
  // anel do meio de concreto aparente
  c.t.ret(0, y - 6, L, 6, '#a8a8ae')
  for (let x = 0; x < L; x += 4) c.t.ret(x, y - 6, 1, 6, '#8a8a90')
  y = anel(c, y - 6, 9, 0, L, cad, '#6a6a74')
  c.t.ret(0, y - 3, L, 3, '#b8b8bc') // beira do anel, sem cobertura
  postesDeLuz(c, [20, 96, 214, 290], y - 34, y - 3)
  return { topo: y - 3, x0: 0, x1: L }
}

function neoQuimica(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  const cad = (_x: number, f: number) => (f % 3 === 0 ? '#e8eaee' : f % 3 === 1 ? '#c8ccd4' : '#5a5e6a')
  let y = anel(c, c.base, 7, 0, L, cad, '#5a5e6a')
  y = camarotes(c, y, 0, L)
  y = anel(c, y, 11, 0, L, cad, '#5a5e6a')
  // cobertura branca com a faixa de LED nas cores do clube
  const forte = c.cores[0] ?? '#f4f4f4'
  const outra = c.cores[1] ?? '#14121a'
  c.t.ret(0, y - 16, L, 6, '#f4f6fa')
  c.t.ret(0, y - 16, L, 1, '#ffffff')
  c.t.ret(0, y - 10, L, 8, '#101018')
  for (let x = 0; x < L; x += 2) for (let yy = y - 9; yy < y - 3; yy += 2) c.t.px(x, yy, Math.sin(x / 9 + yy / 4) > 0 ? forte : outra)
  for (let x = 6; x < L; x += 10) c.t.px(x, y - 2, '#fff8c0')
  return { topo: y - 16, x0: 0, x1: L }
}

function arenaMrv(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  const cad = (x: number, f: number) => ((Math.floor(x / 24) + f) % 3 === 0 ? '#f4f4f4' : f % 2 ? '#2a2a30' : '#3a3a42')
  const y = anel(c, c.base, 17, 0, L, cad, '#4a4a52')
  // cobertura escura inclinada com a borda branca e a luz embaixo
  for (let x = 0; x < L; x++) {
    const yt = y - 12 + Math.round((x / L) * 3)
    c.t.ret(x, yt, 1, 8, '#2a2a32')
    c.t.px(x, yt, '#f4f4f4')
    if (x % 8 === 0) c.t.px(x, yt + 8, '#fff8c0')
  }
  return { topo: y - 12, x0: 0, x1: L }
}

function saoJanuario(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  // o predio social aparece por tras da arquibancada: telhado de barro, arcos e as duas torres
  const topoPredio = c.base - 62
  c.t.ret(40, topoPredio, 240, 30, '#f0e8d4')
  for (let i = 0; i < 4; i++) c.t.ret(38 + i, topoPredio - 4 + i, 244 - i * 2, 1, i % 2 ? '#9a3a20' : '#b84a2a')
  for (let x = 48; x < 272; x += 12) {
    c.t.ret(x, topoPredio + 8, 6, 10, '#5a4a3a')
    c.t.ret(x + 1, topoPredio + 7, 4, 1, '#5a4a3a')
  }
  for (const tx of [118, 190]) {
    c.t.ret(tx, topoPredio - 16, 12, 18, '#f0e8d4')
    c.t.ret(tx + 9, topoPredio - 16, 3, 18, '#d4c8a8')
    for (let i = 0; i < 4; i++) c.t.ret(tx - 1 + i, topoPredio - 20 + i, 14 - i * 2, 1, '#b84a2a')
  }
  // cruz vermelha no meio
  c.t.ret(155, topoPredio + 1, 11, 11, '#f4f4f4')
  c.t.ret(159, topoPredio + 2, 3, 9, '#c81818')
  c.t.ret(156, topoPredio + 5, 9, 3, '#c81818')
  const cad = (_x: number, f: number) => (f % 2 ? '#b4b4ba' : '#c8c8cc')
  const y = anel(c, c.base, 10, 0, L, cad, '#7a7a82')
  postesDeLuz(c, [14, 300], 26, c.base)
  return { topo: Math.min(y, topoPredio - 20), x0: 0, x1: L }
}

function oba(c: Contexto): ArquibancadaEspecial {
  const L = c.largura
  const forte = c.cores[0] ?? '#c81818'
  const claro = c.cores[1] ?? '#f4f4f4'
  // muro baixo com alambrado nas pontas
  for (let x = 0; x < L; x += 2) {
    for (let yy = c.base - 16; yy < c.base - 6; yy++) if ((x + yy) % 4 === 0) c.t.px(x + ((yy >> 1) % 2), yy, '#9aa0b0')
  }
  c.t.ret(0, c.base - 6, L, 6, forte)
  for (let x = 0; x < L; x += 20) c.t.ret(x, c.base - 6, 10, 6, claro)
  const x0 = 60
  const x1 = 260
  const cad = (_x: number, f: number) => ajustarCor(f % 2 ? claro : forte, f % 2 ? -0.08 : 0)
  const y = anel(c, c.base, 9, x0, x1, cad, '#7a7a82', 0.6)
  // cobertura metalica em pilares
  c.t.ret(x0 - 6, y - 10, x1 - x0 + 12, 4, '#c8ccd4')
  c.t.ret(x0 - 6, y - 6, x1 - x0 + 12, 1, '#8a909c')
  for (let x = x0; x <= x1; x += 40) c.t.ret(x, y - 6, 2, c.base - y + 6, '#6a6e80')
  c.t.ret(x0 - 6, y - 11, x1 - x0 + 12, 1, forte)
  postesDeLuz(c, [12, 300], 34, c.base)
  return { topo: y - 11, x0, x1 }
}

const ARQUIBANCADAS: Record<EstadioEspecial, (c: Contexto) => ArquibancadaEspecial> = { maracana, mineirao, morumbis, neoQuimica, arenaMrv, saoJanuario, oba }

/** Desenha a arquibancada do estadio especial (com cobertura e luzes) e devolve onde ela ficou. */
export function desenharArquibancadaEspecial(esp: EstadioEspecial, c: Contexto): ArquibancadaEspecial {
  return ARQUIBANCADAS[esp](c)
}
