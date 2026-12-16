// Vista A "Panorama": o estadio visto de lado, da beira do campo, com a paisagem da regiao ao fundo.
// (Desenho original do Marco 1, agora com cenario regional, andaimes de obra e cores por parametro.)
import { ajustarCor } from '../paleta'
import { criarRng, hashSeed, type Rng } from '../prng'
import { CENARIOS, desenharCeuLimpo, desenharHorizonte, fileiraDeArvores, type Regiao } from './cenario'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, PELES_TORCIDA, corTorcedor, desenharAndaime, nivelSeguro, type ParametrosEstadio } from './comum'
import { desenharArquibancadaEspecial } from './especialPanorama'
import { Tela } from './tela'

const L = LARGURA_ESTADIO
const A = ALTURA_ESTADIO
const HORIZONTE = 44
const BASE_ARQ = 92 // linha onde a arquibancada encosta nas placas
const CAMPO_TOPO = 98
const CAMPO_BASE = 176

function desenharCeu(t: Tela, regiao: Regiao) {
  desenharCeuLimpo(t, regiao, HORIZONTE)
  // nuvens com sombra embaixo
  for (const [cx, cy, w] of [[46, 10, 30], [196, 6, 22], [270, 16, 36], [120, 20, 18]] as const) {
    t.ret(cx, cy + 2, w, 4, '#f4f4f4')
    t.ret(cx + 4, cy, w - 10, 2, '#f4f4f4')
    t.ret(cx + 8, cy - 2, w / 3, 2, '#f4f4f4')
    t.ret(cx + 2, cy + 6, w - 4, 1, '#c8d8e8')
  }
  t.ret(292, 4, 10, 10, '#f8e070')
  t.ret(290, 6, 14, 6, '#f8e070')
  t.ret(294, 5, 4, 3, '#fff8c0')
}

function desenharFundo(t: Tela, rng: Rng, regiao: Regiao) {
  desenharHorizonte(t, rng, regiao, HORIZONTE)
  const [base, varia, escuro] = CENARIOS[regiao].chao
  t.ret(0, HORIZONTE, L, BASE_ARQ - HORIZONTE, base)
  t.pontilhado(0, HORIZONTE, L, 2, base, varia)
  for (let y = HORIZONTE + 6; y < BASE_ARQ; y += 7) t.ret(0, y, L, 1, escuro)
  fileiraDeArvores(t, rng, regiao, 0, L, HORIZONTE + 14, 1, 16)
  fileiraDeArvores(t, rng, regiao, 0, L, HORIZONTE + 30, 2, 24)
}

// Perspectiva do campo: (u = comprimento 0..1, v = profundidade 0..1) -> pixel
const projetar = (u: number, v: number): [number, number] => {
  const y = CAMPO_TOPO + 2 + (CAMPO_BASE - CAMPO_TOPO - 6) * v
  const esq = 42 - 34 * v
  const dir = 278 + 34 * v
  return [esq + (dir - esq) * u, y]
}

function linhaCampo(t: Tela, u0: number, v0: number, u1: number, v1: number, cor: string) {
  const [x0, y0] = projetar(u0, v0)
  const [x1, y1] = projetar(u1, v1)
  const passos = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1
  for (let i = 0; i <= passos; i++) {
    const k = i / passos
    const [x, y] = projetar(u0 + (u1 - u0) * k, v0 + (v1 - v0) * k)
    t.px(Math.floor(x), Math.floor(y), cor)
  }
}

function desenharCT(t: Tela, nivel: number, cores: readonly string[], regiao: Regiao) {
  const [paredeReg, , telhadoReg, janelaReg] = CENARIOS[regiao].construcao
  const base = HORIZONTE + 1
  const larg = [0, 14, 22, 30, 38, 46][nivel]
  const alt = [0, 7, 10, 13, 16, 20][nivel]
  const x = 10
  const parede = nivel <= 2 ? paredeReg : nivel === 5 ? '#e8ecf4' : ajustarCor(paredeReg, 0.1)
  t.ret(x, base - alt, larg, alt, parede)
  t.ret(x + larg - 4, base - alt, 4, alt, ajustarCor(parede, -0.2))
  // Telhado
  if (nivel <= 2) {
    for (let i = 0; i < 3; i++) t.ret(x - 1 + i, base - alt - 3 + i, larg + 2 - i * 2, 1, telhadoReg)
  } else {
    t.ret(x - 1, base - alt - 2, larg + 2, 2, '#3a3f5a')
    t.ret(x, base - alt + 2, larg, 2, cores[0])
  }
  // Janelas
  for (let wy = base - alt + (nivel <= 2 ? 2 : 5); wy < base - 3; wy += 4) {
    for (let wx = x + 2; wx < x + larg - 4; wx += 4) t.ret(wx, wy, 2, 2, nivel >= 4 ? '#98d0f8' : janelaReg)
  }
  t.ret(x + 3, base - 4, 3, 4, '#6a4020') // porta
  if (nivel >= 3) {
    // mastro com bandeira do clube
    t.ret(x + larg + 3, base - alt - 10, 1, alt + 10, '#c8c8d0')
    t.ret(x + larg + 4, base - alt - 10, 6, 2, cores[0])
    t.ret(x + larg + 4, base - alt - 8, 6, 2, cores[1])
  }
  if (nivel >= 4) {
    // campo de treino ao lado
    t.ret(x + larg + 12, base - 5, 26, 5, '#38b048')
    t.ret(x + larg + 12, base - 5, 26, 1, '#f4f4f4')
    t.ret(x + larg + 24, base - 5, 1, 5, '#f4f4f4')
  }
}


function fileira(
  t: Tela,
  rng: Rng,
  y: number,
  x0: number,
  x1: number,
  madeira: boolean,
  densidade: number,
  cores: readonly string[],
) {
  const assento = madeira ? '#9a6a38' : '#b8b8c4'
  const degrau = madeira ? '#6a4020' : '#8a8a9a'
  const sombra = madeira ? '#4a2a14' : '#6a6a7a'
  t.ret(x0, y, x1 - x0, 1, assento)
  t.ret(x0, y + 1, x1 - x0, 1, degrau)
  t.ret(x0, y + 2, x1 - x0, 1, sombra)
  for (let x = x0 + 1; x < x1 - 1; x += 3) {
    if ((x - x0) % 40 < 3) {
      t.ret(x, y, 2, 3, madeira ? '#b07a44' : '#d0d0d8') // escadaria
      continue
    }
    if (!rng.chance(densidade)) continue
    const corpo = corTorcedor(rng, cores)
    t.px(x, y - 1, rng.escolher(PELES_TORCIDA))
    t.ret(x, y, 2, 2, corpo)
    if (rng.chance(0.12)) t.px(x + 1, y - 2, corpo) // braco levantado
  }
}

function desenharArquibancada(t: Tela, rng: Rng, nivel: number, cores: readonly string[]): { topo: number; x0: number; x1: number } {
  const madeira = nivel === 1
  const [x0, x1] = nivel === 1 ? [96, 224] : nivel === 2 ? [48, 272] : [0, L]
  const fileirasBaixo = [0, 5, 7, 10, 9, 9][nivel]
  const densidade = [0, 0.35, 0.5, 0.65, 0.8, 0.93][nivel]
  if (nivel <= 2) {
    // campo municipal: muro de alvenaria com alambrado em volta
    for (let x = 0; x < L; x += 2) {
      for (let yy = BASE_ARQ - 16; yy < BASE_ARQ - 6; yy++) if ((x + yy) % 4 === 0) t.px(x + ((yy >> 1) % 2), yy, '#9aa0b0')
    }
    for (let x = 0; x < L; x += 16) t.ret(x, BASE_ARQ - 17, 1, 11, '#5a5f80')
    t.ret(0, BASE_ARQ - 17, L, 1, '#5a5f80')
    t.ret(0, BASE_ARQ - 6, L, 6, '#b8b0a0')
    t.ret(0, BASE_ARQ - 6, L, 1, '#d8d0c0')
    for (let i = 0; i < 18; i++) t.ret(rng.inteiro(0, L - 6), rng.inteiro(BASE_ARQ - 5, BASE_ARQ - 2), rng.inteiro(2, 6), 1, '#8a8a7a')
  }
  let y = BASE_ARQ
  for (let f = 0; f < fileirasBaixo; f++) {
    y -= 3
    fileira(t, rng, y, x0, x1, madeira, densidade, cores)
  }
  if (madeira) {
    // estrutura de madeira aparente nas laterais
    for (let yy = y; yy < BASE_ARQ; yy += 2) {
      t.px(x0 - 1, yy, '#4a2a14')
      t.px(x1, yy, '#4a2a14')
    }
  }
  if (nivel === 3) {
    // muro do fundo
    t.ret(x0, y - 3, x1 - x0, 3, '#7a7a8a')
    y -= 3
  }
  if (nivel >= 4) {
    // camarotes envidracados
    y -= 4
    t.ret(x0, y, x1 - x0, 4, '#2a2d44')
    for (let x = 4; x < L - 4; x += 8) t.ret(x, y + 1, 5, 2, x % 16 === 4 ? '#98d0f8' : '#70b8f0')
    // anel superior
    for (let f = 0; f < 6; f++) {
      y -= 3
      fileira(t, rng, y, x0, x1, false, densidade, cores)
    }
    // cobertura com vigas
    y -= 5
    t.ret(x0, y, x1 - x0, 3, '#4a4f6a')
    t.ret(x0, y + 3, x1 - x0, 2, '#2a2d44')
    for (let x = 10; x < L; x += 40) t.ret(x, y + 5, 2, 4, '#2a2d44')
    if (nivel === 5) {
      t.ret(x0, y - 1, x1 - x0, 1, cores[0])
      t.ret(x0, y + 2, x1 - x0, 1, cores[1])
    }
  }
  return { topo: y, x0, x1 }
}

function desenharTelao(t: Tela, topo: number, cores: readonly string[]) {
  const x = 134
  const y = topo - 22
  t.ret(x + 24, y + 18, 4, 4, '#2a2d44') // suporte
  t.ret(x - 2, y - 2, 56, 22, '#2a2d44')
  t.ret(x, y, 52, 18, '#101018')
  t.ret(x + 2, y + 2, 48, 4, cores[0])
  // placar pixelado "2 x 0"
  const branco = '#f4f4f4'
  const amarelo = '#f8d030'
  for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [0, 3], [0, 4], [1, 4], [2, 4]] as const) t.px(x + 14 + dx, y + 8 + dy, amarelo)
  t.px(x + 24, y + 9, branco)
  t.px(x + 26, y + 9, branco)
  t.px(x + 25, y + 10, branco)
  t.px(x + 24, y + 11, branco)
  t.px(x + 26, y + 11, branco)
  for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2], [0, 3], [2, 3], [0, 4], [1, 4], [2, 4]] as const) t.px(x + 34 + dx, y + 8 + dy, amarelo)
  // bandeirinhas no teto
  for (let fx = 8; fx < L; fx += 32) {
    t.ret(fx, topo - 6, 1, 6, '#c8c8d0')
    t.ret(fx + 1, topo - 6, 4, 2, fx % 64 === 8 ? cores[0] : cores[1])
  }
}

function desenharRefletores(t: Tela, nivel: number, alturaChao: (x: number) => number) {
  if (nivel <= 1) return
  const posicoes = nivel <= 3 ? [12, 300] : [12, 300, 76, 236]
  const topoLuz = nivel === 2 ? 50 : nivel === 3 ? 30 : nivel === 4 ? 22 : 14
  for (const x of posicoes) {
    const chao = alturaChao(x)
    t.ret(x + 3, topoLuz + 6, 2, chao - topoLuz - 6, '#5a5f80')
    t.ret(x + 5, topoLuz + 6, 1, chao - topoLuz - 6, '#3a3f5a')
    if (nivel === 5) {
      // halo de luz pontilhado
      for (let yy = topoLuz - 4; yy < topoLuz + 11; yy++) {
        for (let xx = x - 5; xx < x + 13; xx++) if ((xx + yy) % 2 === 0) t.px(xx, yy, '#fff4b0')
      }
    }
    t.ret(x - 2, topoLuz, 12, 7, '#2a2d44')
    for (let ly = 0; ly < 2; ly++) {
      for (let lx = 0; lx < 3; lx++) t.ret(x - 1 + lx * 4, topoLuz + 1 + ly * 3, 2, 2, nivel >= 4 ? '#fff8c0' : '#f8d030')
    }
  }
}

function desenharPlacas(t: Tela, cores: readonly string[]) {
  const placas = [cores[0], '#101848', '#b01818', cores[1] ?? '#f4f4f4', '#186c30', '#f08020']
  for (let i = 0; i * 34 < L; i++) {
    const x = i * 34
    const fundo = placas[i % placas.length]
    t.ret(x, BASE_ARQ, 34, 6, fundo)
    t.ret(x, BASE_ARQ, 34, 1, ajustarCor(fundo, 0.3))
    t.ret(x, BASE_ARQ + 5, 34, 1, ajustarCor(fundo, -0.4))
    const letra = ajustarCor(fundo, 0).toLowerCase() === '#f4f4f4' ? '#101018' : '#f4f4f4'
    for (let lx = x + 5; lx < x + 29; lx += 4) {
      t.ret(lx, BASE_ARQ + 2, 3, 1, letra)
      if ((lx + i) % 3 !== 0) t.ret(lx, BASE_ARQ + 3, 2, 1, letra)
    }
  }
}

function desenharGramado(t: Tela, rng: Rng, nivel: number) {
  const ruim = nivel <= 2
  const claro = ruim ? '#5a9a3a' : '#40ac4a'
  const escuro = ruim ? '#4a8a34' : '#33963e'
  for (let y = CAMPO_TOPO; y < A; y++) {
    const v = (y - CAMPO_TOPO - 2) / (CAMPO_BASE - CAMPO_TOPO - 6)
    const esq = 42 - 34 * v
    const dir = 278 + 34 * v
    for (let x = 0; x < L; x++) {
      const u = (x + 0.5 - esq) / (dir - esq)
      const faixa = Math.floor(u * 14 + 100) % 2 === 0
      let cor = faixa ? claro : escuro
      if (nivel === 5 && Math.floor(v * 8 + 100) % 2 === 0) cor = faixa ? '#4ab854' : '#3aa446' // xadrez de tapete
      t.px(x, y, cor)
    }
  }
  if (ruim) {
    // terrao: manchas de terra e falhas
    const manchas = nivel === 1 ? 34 : 14
    for (let i = 0; i < manchas; i++) {
      const x = rng.inteiro(10, L - 20)
      const y = rng.inteiro(CAMPO_TOPO + 4, A - 6)
      const w = rng.inteiro(3, 9)
      t.ret(x, y, w, 2, '#8a6a30')
      t.ret(x + 1, y + 2, w - 2, 1, '#6a4a20')
      t.ret(x + 1, y - 1, Math.max(1, w - 3), 1, '#a8844a')
    }
    // area do goleiro carecada
    t.ret(30, 130, 18, 8, '#8a6a30')
    t.ret(274, 130, 18, 8, '#8a6a30')
  } else if (nivel >= 4) {
    // brilho do gramado bem cuidado
    for (let i = 0; i < 40; i++) t.px(rng.inteiro(0, L - 1), rng.inteiro(CAMPO_TOPO + 2, A - 1), '#6ad070')
  }
}

function desenharLinhas(t: Tela) {
  const b = '#f4f4f4'
  linhaCampo(t, 0, 0, 1, 0, b)
  linhaCampo(t, 0, 1, 1, 1, b)
  linhaCampo(t, 0, 0, 0, 1, b)
  linhaCampo(t, 1, 0, 1, 1, b)
  linhaCampo(t, 0.5, 0, 0.5, 1, b)
  // circulo central (campo 105 x 68 m, raio 9,15 m)
  for (let a = 0; a < 360; a += 3) {
    const r = (a * Math.PI) / 180
    const [x, y] = projetar(0.5 + (Math.cos(r) * 9.15) / 105, 0.5 + (Math.sin(r) * 9.15) / 68)
    t.px(Math.floor(x), Math.floor(y), b)
  }
  const [cx, cy] = projetar(0.5, 0.5)
  t.ret(Math.floor(cx) - 1, Math.floor(cy), 2, 1, b)
  // grandes areas e pequenas areas
  const ga = 16.5 / 105
  const gv0 = (34 - 20.16) / 68
  const gv1 = (34 + 20.16) / 68
  const pa = 5.5 / 105
  const pv0 = (34 - 9.16) / 68
  const pv1 = (34 + 9.16) / 68
  for (const [lado, s] of [[0, 1], [1, -1]] as const) {
    linhaCampo(t, lado, gv0, lado + s * ga, gv0, b)
    linhaCampo(t, lado, gv1, lado + s * ga, gv1, b)
    linhaCampo(t, lado + s * ga, gv0, lado + s * ga, gv1, b)
    linhaCampo(t, lado, pv0, lado + s * pa, pv0, b)
    linhaCampo(t, lado, pv1, lado + s * pa, pv1, b)
    linhaCampo(t, lado + s * pa, pv0, lado + s * pa, pv1, b)
    const [px, py] = projetar(lado + (s * 11) / 105, 0.5)
    t.px(Math.floor(px), Math.floor(py), b)
  }
}

function desenharTraves(t: Tela) {
  const v0 = (34 - 3.66) / 68
  const v1 = (34 + 3.66) / 68
  for (const [lado, s] of [[0, -1], [1, 1]] as const) {
    const [xa, ya] = projetar(lado, v0)
    const [xb, yb] = projetar(lado, v1)
    const alt = 7
    // rede pontilhada atras do gol
    for (let y = Math.floor(ya) - alt; y <= Math.floor(yb); y++) {
      const k = (y - (ya - alt)) / (yb - ya + alt)
      const xBase = xa + (xb - xa) * Math.max(0, Math.min(1, k))
      for (let d = 1; d <= 6; d++) {
        const x = Math.floor(xBase + s * d)
        if ((x + y) % 2 === 0) t.px(x, y, '#d8d8e0')
      }
    }
    // postes e travessao
    for (let y = 0; y <= alt; y++) {
      t.px(Math.floor(xa), Math.floor(ya) - y, '#f4f4f4')
      t.px(Math.floor(xb), Math.floor(yb) - y, '#f4f4f4')
    }
    const passos = Math.ceil(Math.hypot(xb - xa, yb - ya))
    for (let i = 0; i <= passos; i++) {
      const k = i / passos
      t.px(Math.floor(xa + (xb - xa) * k), Math.floor(ya + (yb - ya) * k) - alt, '#f4f4f4')
    }
    t.px(Math.floor(xb) + s, Math.floor(yb) - alt + 1, '#7f7f8a') // sombra
  }
}

function desenharBancos(t: Tela, cores: readonly string[]) {
  // banco de reservas coberto na beira do campo (primeiro plano)
  for (const x of [112, 178]) {
    t.ret(x, 166, 30, 2, '#98d0f8')
    t.ret(x, 168, 30, 8, '#c8d8e8')
    t.ret(x, 174, 30, 6, '#3a3f5a')
    for (let i = 3; i < 28; i += 4) {
      t.px(x + i, 172, '#e8c898')
      t.ret(x + i, 173, 2, 2, x === 112 ? cores[0] : '#b01818')
    }
    t.ret(x - 1, 166, 1, 14, '#101018')
    t.ret(x + 30, 166, 1, 14, '#101018')
  }
}

export function desenharPanorama(p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const t = new Tela(L, A)
  const nArq = nivelSeguro(p.niveis.arquibancada)
  const nGram = nivelSeguro(p.niveis.gramado)
  const nCt = nivelSeguro(p.niveis.ct)
  const nLuz = nivelSeguro(p.niveis.iluminacao)
  const cores = p.cores.length > 0 ? p.cores : ['#d82020', '#f4f4f4', '#202020']
  const rng = criarRng(hashSeed('panorama', p.regiao, nArq, nGram, nCt, nLuz, cores.join()))
  desenharCeu(t, p.regiao)
  desenharFundo(t, rng, p.regiao)
  desenharCT(t, nCt, cores, p.regiao)
  let arq: { topo: number; x0: number; x1: number }
  if (p.especial) {
    // estadio com desenho proprio: a arquibancada ja vem com a cobertura e as luzes dele
    arq = desenharArquibancadaEspecial(p.especial, { t, rng, cores, base: BASE_ARQ, largura: L })
  } else {
    arq = desenharArquibancada(t, rng, nArq, cores)
    if (nArq === 5) desenharTelao(t, arq.topo, cores)
    desenharRefletores(t, nLuz, (x) => (x >= arq.x0 && x < arq.x1 ? arq.topo : BASE_ARQ))
  }
  desenharPlacas(t, cores)
  desenharGramado(t, rng, nGram)
  desenharLinhas(t)
  desenharTraves(t)
  desenharBancos(t, cores)
  if (p.obra) {
    const area: Record<string, readonly [number, number, number, number]> = {
      arquibancada: [arq.x0 + Math.round((arq.x1 - arq.x0) / 2) - 50, arq.topo, 100, BASE_ARQ - arq.topo],
      gramado: [100, 112, 120, 40],
      ct: [6, HORIZONTE - 26, 52, 28],
      iluminacao: [290, 10, 26, 70],
    }
    const [ax, ay, aw, ah] = area[p.obra]
    desenharAndaime(t, ax, ay, aw, ah)
  }
  return t.dados
}
