// Vista C "Cartao-postal": a fachada do estadio vista da rua, com a cidade da regiao ao fundo.
// Arquibancada = tamanho e estilo da fachada; Iluminacao = torres atras dela; CT = predio anexo
// a direita; Gramado = o campo que aparece pelo portao aberto.
import { ajustarCor } from '../paleta'
import { criarRng, hashSeed, type Rng } from '../prng'
import { CENARIOS, desenharArvore, desenharCeuLimpo, desenharHorizonte, fileiraDeArvores, type Regiao } from './cenario'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, PELES_TORCIDA, corTorcedor, desenharAndaime, nivelSeguro, type ParametrosEstadio } from './comum'
import { Tela, larguraLetreiro, textoParaLetreiro } from './tela'

const L = LARGURA_ESTADIO
const A = ALTURA_ESTADIO
const HORIZONTE = 98
/** Linha do chao da fachada (pe do muro). */
const CHAO = 150
const CENTRO = 128
const LARGURA_FACHADA = [0, 150, 170, 192, 212, 232]
const ALTURA_FACHADA = [0, 26, 36, 50, 62, 72]

interface Fachada {
  x0: number
  x1: number
  topo: number
}

function desenharCeu(t: Tela, regiao: Regiao) {
  desenharCeuLimpo(t, regiao, HORIZONTE)
  for (const [cx, cy, w] of [[30, 12, 34], [150, 8, 24], [236, 18, 40]] as const) {
    t.ret(cx, cy + 2, w, 4, '#f4f4f4')
    t.ret(cx + 4, cy, w - 10, 2, '#f4f4f4')
    t.ret(cx + 2, cy + 6, w - 4, 1, '#c8d8e8')
  }
}

/** Chao entre o horizonte e a fachada (praca, terreno) e a calcada + rua na frente. */
function desenharChao(t: Tela, rng: Rng, regiao: Regiao) {
  const c = CENARIOS[regiao]
  t.ret(0, HORIZONTE, L, CHAO - HORIZONTE, c.chao[0])
  t.pontilhado(0, HORIZONTE, L, 2, c.chao[0], c.chao[1])
  for (let y = HORIZONTE + 5; y < CHAO; y += 6) t.ret(0, y, L, 1, c.chao[2])
  // calcada com o desenho de cada regiao
  const calcada = regiao === 'Nordeste' ? c.terra[0] : regiao === 'Sul' ? '#a86a4a' : '#c8c4bc'
  t.ret(0, CHAO, L, 11, calcada)
  for (let x = 0; x < L; x++) {
    for (let y = CHAO; y < CHAO + 11; y++) {
      if (regiao === 'Sudeste' && (x + Math.round(Math.sin((y - CHAO) / 1.6) * 2) + 100) % 10 < 3) t.px(x, y, '#5a5a64') // ondas do calcadao
      else if (regiao === 'Sul' && (y - CHAO) % 4 === 0) t.px(x, y, '#7a4a32')
      else if (regiao === 'Sul' && x % 8 === ((y - CHAO) >> 2) % 2 * 4) t.px(x, y, '#7a4a32')
    }
  }
  t.ret(0, CHAO + 11, L, 1, '#8a8a90') // meio-fio
  t.ret(0, CHAO + 12, L, A - CHAO - 12, '#4a4a54')
  for (let x = 6; x < L; x += 28) t.ret(x, CHAO + 21, 14, 2, '#e8e8e8')
  for (let i = 0; i < 30; i++) t.px(rng.inteiro(0, L - 1), rng.inteiro(CHAO + 13, A - 1), '#3a3a44')
}

/** O campo visto pelo portao: cor do gramado conforme o nivel. */
function vaoDoPortao(t: Tela, x: number, y: number, w: number, h: number, nivelGramado: number, regiao: Regiao) {
  const ruim = nivelGramado <= 2
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const rel = (yy - y) / h
      if (rel < 0.35) {
        t.px(xx, yy, '#5a5e70') // arquibancada do outro lado, ao longe
        if ((xx + yy) % 3 === 0) t.px(xx, yy, '#8a8e9e')
        continue
      }
      const faixa = Math.floor((xx - x) / 4) % 2 === 0
      let cor = ruim ? (faixa ? '#6aa040' : '#5a8e36') : nivelGramado === 5 ? (faixa ? '#48c058' : '#36aa48') : faixa ? '#44ac4a' : '#389a40'
      if (ruim && (xx * 7 + yy * 5) % (nivelGramado === 1 ? 5 : 9) === 0) cor = CENARIOS[regiao].terra[0]
      t.px(xx, yy, cor)
    }
  }
  t.ret(x, y + Math.round(h * 0.35), w, 1, '#f4f4f4')
}

function portao(t: Tela, x: number, y: number, w: number, h: number, nivelGramado: number, regiao: Regiao, cor: string) {
  vaoDoPortao(t, x, y, w, h, nivelGramado, regiao)
  // grade aberta para os lados
  for (let xx = x; xx < x + 3; xx++) for (let yy = y; yy < y + h; yy += 1) if (xx % 2 === 0) t.px(xx, yy, cor)
  for (let xx = x + w - 3; xx < x + w; xx++) for (let yy = y; yy < y + h; yy += 1) if (xx % 2 === 0) t.px(xx, yy, cor)
  t.ret(x - 1, y - 1, w + 2, 1, cor)
}

/** Torres de luz atras da fachada. */
function torres(t: Tela, n: number, f: Fachada) {
  if (n <= 1) return
  const acima = [0, 0, 16, 26, 36, 42][n]
  const xs = n === 2 ? [f.x0 + 14, f.x1 - 14] : [f.x0 + 6, f.x0 + 40, f.x1 - 40, f.x1 - 6]
  for (const x of xs) {
    const topo = f.topo - acima
    if (n === 2) {
      t.ret(x, topo, 1, f.topo - topo + 2, '#6a4a2a')
      t.ret(x - 2, topo, 5, 2, '#3a3a44')
      t.px(x - 1, topo + 1, '#f8e070')
      t.px(x + 1, topo + 1, '#f8e070')
      continue
    }
    if (n === 3) t.ret(x, topo + 4, 2, f.topo - topo, '#7a7e90')
    else {
      for (let y = topo + 4; y < f.topo + 2; y++) {
        const abre = Math.round(((y - topo) / acima) * 2)
        t.px(x - abre, y, '#6a6e80')
        t.px(x + 1 + abre, y, '#4a4e60')
        if ((y - topo) % 4 === 0) t.linha(x - abre, y, x + 1 + abre, y + 3, '#5a5e70')
      }
    }
    const larg = n >= 4 ? 12 : 8
    t.ret(x - larg / 2, topo - 2, larg + 2, 7, '#2a2d3a')
    for (let ly = 0; ly < 2; ly++) for (let lx = 0; lx < larg; lx += 2) t.px(x - larg / 2 + 1 + lx, topo - 1 + ly * 3, n >= 4 ? '#fffbd0' : '#f8e070')
    if (n === 5) {
      for (let yy = topo - 10; yy < topo + 10; yy++) {
        for (let xx = x - 12; xx < x + 14; xx++) if ((xx + yy) % 3 === 0 && Math.hypot(xx - x, yy - topo) < 11) t.tingir(xx, yy, '#fff4b0', 0.5)
      }
    }
  }
}

/** Arquibancada aparecendo por cima do muro (niveis 1-2) com a torcida. */
function arquibancadaPorCima(t: Tela, rng: Rng, n: number, f: Fachada, cores: readonly string[]) {
  const fileiras = n === 1 ? 3 : 5
  const madeira = n === 1
  const x0 = n === 1 ? CENTRO - 44 : f.x0 + 8
  const x1 = n === 1 ? CENTRO + 44 : f.x1 - 8
  for (let fi = 0; fi < fileiras; fi++) {
    const y = f.topo - 3 - fi * 3
    const recuo = fi * 2
    t.ret(x0 + recuo, y, x1 - x0 - recuo * 2, 3, madeira ? (fi % 2 ? '#94642e' : '#a8743c') : fi % 2 ? '#a8a8b2' : '#b8b8c0')
    t.ret(x0 + recuo, y + 2, x1 - x0 - recuo * 2, 1, madeira ? '#5a3a1a' : '#7a7a88')
    for (let x = x0 + recuo + 1; x < x1 - recuo - 1; x += 2) {
      if (!rng.chance(n === 1 ? 0.45 : 0.6)) continue
      t.px(x, y - 1, rng.escolher(PELES_TORCIDA))
      t.px(x, y, corTorcedor(rng, cores))
    }
  }
  if (madeira) {
    for (let y = f.topo - fileiras * 3 - 2; y < f.topo; y += 2) {
      t.px(x0 - 1, y, '#4a2a14')
      t.px(x1, y, '#4a2a14')
    }
  }
}

/** Nome do estadio cabendo na largura (corta com reticencias se precisar). */
function nomeQueCabe(nome: string, larguraMax: number, escala: number): string {
  let t = textoParaLetreiro(nome)
  while (t.length > 1 && larguraLetreiro(t) * escala > larguraMax) t = t.slice(0, -1).trimEnd()
  return t
}

/**
 * Nome centralizado. Se nao couber na escala pedida, tenta a escala menor antes de cortar letras.
 * Com `fundo`, desenha uma placa do tamanho do texto. Devolve a largura usada.
 */
function letreiroCentral(t: Tela, nome: string, cx: number, y: number, cor: string, larguraMax: number, escala: number, fundo?: string, sombra?: string): number {
  let k = escala
  while (k > 1 && larguraLetreiro(nome) * k > larguraMax) k--
  const texto = nomeQueCabe(nome, larguraMax, k)
  const w = larguraLetreiro(texto) * k
  const x = Math.round(cx - w / 2)
  const yy = y + (escala - k) * 2
  if (fundo) t.ret(x - 3, yy - 2, w + 6, 5 * k + 4, fundo)
  if (sombra) t.letreiro(texto, x + 1, yy + 1, sombra, k)
  t.letreiro(texto, x, yy, cor, k)
  return w
}

function fachada(t: Tela, rng: Rng, n: number, p: ParametrosEstadio, nGram: number, cores: readonly string[]): Fachada {
  const w = LARGURA_FACHADA[n]
  const h = ALTURA_FACHADA[n]
  const f: Fachada = { x0: Math.round(CENTRO - w / 2), x1: Math.round(CENTRO + w / 2), topo: CHAO - h }
  const c = CENARIOS[p.regiao]
  const forte = cores[0]
  const claro = cores[1] ?? '#f4f4f4'
  if (n <= 2) arquibancadaPorCima(t, rng, n, f, cores)
  switch (n) {
    case 1: {
      // muro caiado com manchas e o nome pintado a mao
      t.ret(f.x0, f.topo, w, h, '#ece6d8')
      t.ret(f.x0, f.topo, w, 1, '#f8f4ec')
      t.ret(f.x0, CHAO - 4, w, 4, forte)
      t.ret(f.x0, CHAO - 5, w, 1, ajustarCor(forte, -0.3))
      for (let i = 0; i < 16; i++) t.ret(rng.inteiro(f.x0, f.x1 - 6), rng.inteiro(f.topo + 2, CHAO - 7), rng.inteiro(2, 6), 1, '#c8c0a8')
      for (let x = f.x0; x < f.x1; x += 20) t.ret(x, f.topo, 2, h, '#d8d0bc')
      portao(t, CENTRO - 10, CHAO - 15, 20, 15, nGram, p.regiao, '#2a5a3a')
      letreiroCentral(t, p.nome, CENTRO - 44, f.topo + 6, ajustarCor(forte, -0.1), 60, 1)
      // bilheteria
      t.ret(f.x1 - 32, f.topo + 5, 18, 8, '#3a3a44')
      t.ret(f.x1 - 31, f.topo + 6, 16, 6, '#14121a')
      t.letreiro('BILHETE', f.x1 - 38, f.topo + 14, '#5a4a3a')
      break
    }
    case 2: {
      const parede = c.construcao[0]
      t.ret(f.x0, f.topo, w, h, parede)
      t.ret(f.x0, f.topo, w, 2, ajustarCor(parede, 0.2))
      t.ret(f.x0, CHAO - 5, w, 5, ajustarCor(parede, -0.25))
      for (let x = f.x0 + 10; x < f.x1; x += 30) t.ret(x, f.topo + 2, 3, h - 2, ajustarCor(parede, -0.12))
      portao(t, f.x0 + 30, CHAO - 18, 22, 18, nGram, p.regiao, '#3a3a44')
      portao(t, f.x1 - 52, CHAO - 18, 22, 18, nGram, p.regiao, '#3a3a44')
      // placa com o nome
      t.ret(CENTRO - 40, f.topo + 4, 80, 11, '#14121a')
      t.ret(CENTRO - 39, f.topo + 5, 78, 9, forte)
      letreiroCentral(t, p.nome, CENTRO, f.topo + 7, claro, 74, 1)
      // bandeirolas
      for (let x = f.x0 + 4; x < f.x1; x += 12) {
        t.ret(x, f.topo - 8, 1, 8, '#c8c8d0')
        t.ret(x + 1, f.topo - 8, 4, 3, x % 24 < 12 ? forte : claro)
      }
      break
    }
    case 3: {
      // concreto aparente com rampas em zigue-zague entre os pilares
      t.ret(f.x0, f.topo, w, h, '#a8a8b0')
      t.ret(f.x0, f.topo, w, 7, forte)
      t.ret(f.x0, f.topo + 7, w, 1, ajustarCor(forte, -0.35))
      letreiroCentral(t, p.nome, CENTRO, f.topo + 1, claro, w - 10, 1)
      for (let x = f.x0; x < f.x1; x += 24) {
        t.ret(x, f.topo + 8, 4, h - 8, '#c8c8d0')
        t.ret(x + 3, f.topo + 8, 1, h - 8, '#7a7a88')
        for (let k = 0; k < 3; k++) {
          const ya = f.topo + 12 + k * 10
          t.linha(x + 4, ya + (k % 2 === 0 ? 8 : 0), x + 23, ya + (k % 2 === 0 ? 0 : 8), '#6a6a78')
          t.linha(x + 4, ya + (k % 2 === 0 ? 9 : 1), x + 23, ya + (k % 2 === 0 ? 1 : 9), '#d0d0d8')
        }
      }
      portao(t, CENTRO - 14, CHAO - 20, 28, 20, nGram, p.regiao, '#3a3a44')
      break
    }
    case 4: {
      // arena: colunas brancas, paineis na cor do clube e entrada de vidro
      t.ret(f.x0 - 4, f.topo - 4, w + 8, 5, '#3a3e50') // beiral da cobertura
      t.ret(f.x0 - 4, f.topo, w + 8, 1, '#14121a')
      for (let x = f.x0; x < f.x1; x += 16) {
        t.ret(x, f.topo + 1, 12, h - 1, x % 32 < 16 ? forte : ajustarCor(forte, -0.15))
        t.ret(x + 12, f.topo + 1, 4, h - 1, '#e8ecf4')
        t.ret(x + 15, f.topo + 1, 1, h - 1, '#a8acb8')
        for (let y = f.topo + 6; y < CHAO - 10; y += 8) t.ret(x + 2, y, 8, 3, ajustarCor(forte, 0.25))
      }
      // hall de vidro
      t.ret(CENTRO - 30, CHAO - 26, 60, 26, '#70b8e8')
      for (let x = CENTRO - 30; x < CENTRO + 30; x += 10) t.ret(x, CHAO - 26, 1, 26, '#3a5a7a')
      t.ret(CENTRO - 30, CHAO - 14, 60, 1, '#3a5a7a')
      for (let k = 0; k < 4; k++) t.linha(CENTRO - 26 + k * 14, CHAO - 24, CENTRO - 20 + k * 14, CHAO - 18, '#c8e8f8')
      vaoDoPortao(t, CENTRO - 9, CHAO - 13, 18, 13, nGram, p.regiao)
      letreiroCentral(t, p.nome, CENTRO, f.topo + 8, '#f4f4f4', w - 24, 2, '#14121a')
      break
    }
    default: {
      // templo: arco da cobertura, faixa de LED na cor do clube e nome gigante
      for (let x = f.x0 - 8; x <= f.x1 + 8; x++) {
        const u = (x - CENTRO) / (w / 2 + 8)
        const y = Math.round(f.topo - 16 * (1 - u * u))
        t.ret(x, y, 1, 4, '#e8ecf4')
        t.px(x, y + 4, '#8a8e9e')
        if (x % 10 === 0) t.linha(x, y + 4, x, f.topo, '#a8acb8')
      }
      t.ret(f.x0, f.topo, w, h, '#dfe4ee')
      // LED
      t.ret(f.x0, f.topo + 4, w, 20, '#101018')
      for (let x = f.x0; x < f.x1; x++) {
        for (let y = f.topo + 5; y < f.topo + 23; y += 2) {
          const onda = Math.sin((x - f.x0) / 9 + (y - f.topo) / 6) > 0.2
          if (x % 2 === 0) t.px(x, y, onda ? forte : ajustarCor(forte, -0.45))
        }
      }
      letreiroCentral(t, p.nome, CENTRO, f.topo + 9, '#ffffff', w - 12, 2, undefined, '#14121a')
      // vidro com colunas finas
      for (let x = f.x0; x < f.x1; x += 12) {
        t.ret(x, f.topo + 25, 11, h - 25, x % 24 === 0 ? '#86c4ec' : '#76b4e0')
        t.ret(x + 11, f.topo + 25, 1, h - 25, '#e8ecf4')
      }
      t.ret(f.x0, f.topo + 25, w, 1, claro)
      for (let k = 0; k < 8; k++) t.linha(f.x0 + 6 + k * 28, CHAO - 4, f.x0 + 16 + k * 28, f.topo + 30, '#c8e8f8')
      vaoDoPortao(t, CENTRO - 14, CHAO - 18, 28, 18, nGram, p.regiao)
      // bandeiras no topo
      for (const x of [f.x0 + 10, f.x1 - 14]) {
        t.ret(x, f.topo - 30, 1, 14, '#c8c8d0')
        t.ret(x + 1, f.topo - 30, 7, 3, forte)
        t.ret(x + 1, f.topo - 27, 7, 2, claro)
      }
      break
    }
  }
  return f
}

/** Predio do CT & DM a direita da fachada. */
function anexoCT(t: Tela, n: number, regiao: Regiao, cores: readonly string[], fachadaX1: number) {
  const [parede, , telhado, janela] = CENARIOS[regiao].construcao
  const larg = [0, 22, 30, 38, 44, 50][n]
  const alt = [0, 12, 18, 26, 34, 40][n]
  const x = Math.max(fachadaX1 + 10, L - larg - 10)
  const topo = CHAO - alt
  const corParede = n === 5 ? '#e8ecf4' : n <= 2 ? parede : ajustarCor(parede, 0.1)
  t.ret(x, topo, larg, alt, corParede)
  t.ret(x + larg - 3, topo, 3, alt, ajustarCor(corParede, -0.25))
  if (n <= 2) {
    for (let i = 0; i < 4; i++) t.ret(x - 2 + i, topo - 4 + i, larg + 4 - i * 2, 1, telhado)
  } else {
    t.ret(x - 1, topo - 2, larg + 2, 2, n === 5 ? cores[0] : '#3a3e50')
  }
  for (let y = topo + 3; y < CHAO - 6; y += n >= 4 ? 5 : 6) {
    for (let wx = x + 3; wx < x + larg - 5; wx += 5) t.ret(wx, y, 3, 2, n >= 4 ? '#98d0f8' : janela)
  }
  t.ret(x + 3, CHAO - 6, 4, 6, '#5a3a20')
  // placa CT
  t.ret(x + larg - 20, topo + 2, 15, 7, '#14121a')
  t.letreiro('CT', x + larg - 17, topo + 3, '#f8d030')
  if (n >= 3) {
    t.ret(x + larg - 2, topo - 12, 1, 12, '#c8c8d0')
    t.ret(x + larg - 1, topo - 12, 6, 2, cores[0])
    t.ret(x + larg - 1, topo - 10, 6, 2, cores[1] ?? cores[0])
  }
  return { x, topo, larg, alt }
}

/** Torcedores na calcada indo para o jogo (mais gente nos estadios maiores). */
function torcedores(t: Tela, rng: Rng, n: number, cores: readonly string[]) {
  const quantos = [0, 6, 10, 16, 22, 30][n]
  for (let i = 0; i < quantos; i++) {
    const x = rng.inteiro(4, L - 6)
    const y = CHAO + rng.inteiro(1, 6)
    const corpo = corTorcedor(rng, cores)
    t.px(x, y, rng.escolher(PELES_TORCIDA))
    t.ret(x, y + 1, 2, 3, corpo)
    t.px(x, y + 4, '#3a3a54')
    t.px(x + 1, y + 4, '#3a3a54')
    if (rng.chance(0.25)) {
      // bandeira
      t.ret(x + 2, y - 4, 1, 6, '#c8c8d0')
      t.ret(x + 3, y - 4, 4, 3, rng.chance(0.5) ? cores[0] : (cores[1] ?? cores[0]))
    }
  }
}

export function desenharPostal(p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const t = new Tela(L, A)
  const nArq = nivelSeguro(p.niveis.arquibancada)
  const nGram = nivelSeguro(p.niveis.gramado)
  const nCt = nivelSeguro(p.niveis.ct)
  const nLuz = nivelSeguro(p.niveis.iluminacao)
  const cores = p.cores.length > 0 ? p.cores : ['#d82020', '#f4f4f4', '#202020']
  const rng = criarRng(hashSeed('postal', p.regiao, nArq, nGram, nCt, nLuz, cores.join(), p.nome))
  desenharCeu(t, p.regiao)
  desenharHorizonte(t, rng, p.regiao, HORIZONTE)
  desenharChao(t, rng, p.regiao)
  fileiraDeArvores(t, rng, p.regiao, 0, L, HORIZONTE + 12, 1, 18)
  fileiraDeArvores(t, rng, p.regiao, 0, L, HORIZONTE + 30, 2, 30)
  const caixaFachada: Fachada = {
    x0: Math.round(CENTRO - LARGURA_FACHADA[nArq] / 2),
    x1: Math.round(CENTRO + LARGURA_FACHADA[nArq] / 2),
    topo: CHAO - ALTURA_FACHADA[nArq],
  }
  torres(t, nLuz, caixaFachada)
  const f = fachada(t, rng, nArq, p, nGram, cores)
  const ct = anexoCT(t, nCt, p.regiao, cores, f.x1)
  // arvores da regiao na frente, nas pontas
  const arvores = CENARIOS[p.regiao].arvores
  desenharArvore(t, rng.escolher(arvores), 8, CHAO + 2, 3)
  desenharArvore(t, rng.escolher(arvores), f.x1 + 4, CHAO + 1, 2)
  torcedores(t, rng, nArq, cores)
  if (p.obra) {
    const area: Record<string, readonly [number, number, number, number]> = {
      arquibancada: [CENTRO - 50, f.topo - 4, 100, CHAO - f.topo + 2],
      gramado: [CENTRO - 22, CHAO - 26, 44, 26],
      ct: [ct.x - 4, ct.topo - 6, ct.larg + 8, ct.alt + 4],
      iluminacao: [f.x0, f.topo - 46, 46, 46],
    }
    const [ax, ay, aw, ah] = area[p.obra]
    desenharAndaime(t, ax, ay, aw, ah)
  }
  return t.dados
}
