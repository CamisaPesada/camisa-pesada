// Cenario fixo de cada regiao (decisao do dono em 2026-12-15, Secao 3 item 4 do CLAUDE.md):
// so paisagem e construcao. O clima NAO mora aqui: e uma camada sorteada a cada jogo (clima.ts).
//   Norte: floresta, rio e acaizeiros.            Nordeste: coqueiros, mandacaru e terra batida.
//   Centro-Oeste: cerrado, ipes e terra vermelha.  Sudeste: morros, predios e concreto.
//   Sul: araucarias, pampa e tijolinho.
import type { Rng } from '../prng'
import type { Tela } from './tela'

export type Regiao = 'Norte' | 'Nordeste' | 'Centro-Oeste' | 'Sudeste' | 'Sul'
export const REGIOES: readonly Regiao[] = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul']

export type TipoArvore = 'acaizeiro' | 'mata' | 'coqueiro' | 'mandacaru' | 'ipeAmarelo' | 'ipeRoxo' | 'cerrado' | 'araucaria' | 'copa'

export interface Cenario {
  /** Faixas do ceu de dia limpo, de cima para o horizonte. */
  ceu: readonly string[]
  /** Chao de fora do estadio: base, variacao e sombra. */
  chao: readonly [string, string, string]
  /** Terra exposta (caminhos, falhas do gramado ruim, canteiros). */
  terra: readonly [string, string]
  /** Arvores que aparecem na regiao (o sorteio escolhe desta lista). */
  arvores: readonly TipoArvore[]
  /** Construcoes da cidade: parede, sombra da parede, telhado, destaque (janelas/portas). */
  construcao: readonly [string, string, string, string]
}

export const CENARIOS: Record<Regiao, Cenario> = {
  Norte: {
    ceu: ['#3a7ac8', '#4a8ed4', '#5ea4dc', '#78bae6', '#9ccfee'],
    chao: ['#2e7a38', '#3a8a40', '#22602c'],
    terra: ['#8a5a30', '#6a4220'],
    arvores: ['acaizeiro', 'mata', 'mata', 'acaizeiro', 'mata'],
    construcao: ['#e8d8b0', '#c0ac80', '#4a7a9a', '#2a4a5a'],
  },
  Nordeste: {
    ceu: ['#2a80d8', '#3c94e0', '#52a8ea', '#6ec0f2', '#98d6f8'],
    chao: ['#c8a868', '#d4b878', '#a88a50'],
    terra: ['#b8864a', '#94683a'],
    arvores: ['coqueiro', 'coqueiro', 'mandacaru', 'coqueiro', 'mandacaru'],
    construcao: ['#f0c848', '#c8a030', '#d86a3a', '#3a8ac8'],
  },
  'Centro-Oeste': {
    ceu: ['#3e86d8', '#4e98e0', '#64acea', '#80c2f0', '#a8d8f6'],
    chao: ['#8aa048', '#98ac54', '#6e8438'],
    terra: ['#b8502e', '#8e3a20'],
    arvores: ['cerrado', 'ipeAmarelo', 'cerrado', 'ipeRoxo', 'cerrado', 'ipeAmarelo'],
    construcao: ['#e8d0b8', '#c0a888', '#a8442a', '#5a3a2a'],
  },
  Sudeste: {
    ceu: ['#4a82cc', '#5a94d4', '#6ea8dc', '#88bce4', '#acd0ec'],
    chao: ['#4a8a44', '#56984e', '#3a7036'],
    terra: ['#9a7a50', '#7a5a38'],
    arvores: ['copa', 'copa', 'ipeAmarelo', 'copa'],
    construcao: ['#b8bcc8', '#8a8e9e', '#5a5e70', '#98c8e8'],
  },
  Sul: {
    ceu: ['#5a86c0', '#6a98c8', '#7eaad0', '#96bcd8', '#b4d0e2'],
    chao: ['#6a9a50', '#7aaa5c', '#557e40'],
    terra: ['#8a6a48', '#6a4e34'],
    arvores: ['araucaria', 'araucaria', 'copa', 'araucaria'],
    construcao: ['#b8583a', '#8e4028', '#5a4a44', '#e8d8b0'],
  },
}

/** Regiao do cenario; sem regiao conhecida (clube antigo), usa o Sudeste. */
export function lerRegiao(valor: string | null | undefined): Regiao {
  return REGIOES.find((r) => r === valor) ?? 'Sudeste'
}

/**
 * Arvore tipica, com o pe em (x, yBase). `tam` de 1 (pequena, ao fundo) a 3 (grande, na frente).
 * Luz do canto superior esquerdo (Regra R1.8).
 */
export function desenharArvore(t: Tela, tipo: TipoArvore, x: number, yBase: number, tam: 1 | 2 | 3) {
  const k = tam
  switch (tipo) {
    case 'acaizeiro': {
      const alt = 10 + k * 5
      for (let i = 0; i < alt; i++) t.px(x + (i > alt * 0.6 ? 1 : 0), yBase - i, i % 3 === 0 ? '#6a5a40' : '#8a7a5a')
      const tx = x + 1
      const ty = yBase - alt
      for (const [dx, dy] of [[-4, 1], [-3, 0], [-2, -1], [-1, -1], [1, -1], [2, -1], [3, 0], [4, 1], [-5, 2], [5, 2]] as const) {
        for (let s = 0; s < k; s++) t.px(tx + dx * (1 + s * 0.3), ty + dy + s, s === 0 ? '#3a9a3a' : '#2a7a2e')
      }
      t.px(tx, ty - 1, '#4aaa44')
      t.ret(tx - 1, ty + 2, 2, 2, '#5a2a5a') // cacho de acai
      return
    }
    case 'mata': {
      const r = 3 + k * 2
      t.ret(x, yBase - r, 2, r, '#5a3a20')
      t.elipse(x + 1, yBase - r - r * 0.6, r + 1, r, '#1e5a26')
      t.elipse(x - 1, yBase - r - r * 0.8, r * 0.7, r * 0.6, '#2a7030')
      t.elipse(x - 2, yBase - r - r, r * 0.35, r * 0.3, '#3a8a3a')
      return
    }
    case 'coqueiro': {
      const alt = 12 + k * 6
      for (let i = 0; i < alt; i++) {
        const curva = Math.round(Math.sin((i / alt) * 1.6) * (2 + k))
        t.px(x + curva, yBase - i, i % 2 === 0 ? '#9a7a4a' : '#7a5a34')
        if (k >= 2) t.px(x + curva + 1, yBase - i, '#6a4a2a')
      }
      const tx = x + Math.round(Math.sin(1.6) * (2 + k))
      const ty = yBase - alt
      const folhas: ReadonlyArray<readonly [number, number]> = [[-1, 0.5], [1, 0.5], [-1, -0.4], [1, -0.4], [0, -1], [-0.6, 1], [0.6, 1]]
      for (const [fx, fy] of folhas) {
        for (let s = 1; s <= 3 + k * 2; s++) {
          const queda = s * s * 0.06
          t.px(tx + fx * s, ty + fy * s * 0.5 + queda, s % 2 === 0 ? '#2a8a3a' : '#3aa046')
        }
      }
      t.ret(tx - 1, ty + 1, 2, 2, '#7a5a24') // cocos
      return
    }
    case 'mandacaru': {
      const alt = 8 + k * 4
      t.ret(x, yBase - alt, 3, alt, '#3a8a4a')
      t.ret(x, yBase - alt, 1, alt, '#5aaa64')
      t.ret(x + 2, yBase - alt, 1, alt, '#2a6a38')
      const braco = Math.round(alt * 0.45)
      t.ret(x - 3, yBase - braco, 3, 2, '#3a8a4a')
      t.ret(x - 3, yBase - braco - 4 - k, 2, 4 + k, '#3a8a4a')
      t.ret(x + 3, yBase - braco - 2, 3, 2, '#2a6a38')
      t.ret(x + 4, yBase - braco - 6 - k, 2, 4 + k, '#3a8a4a')
      t.px(x + 1, yBase - alt - 1, '#f0e070') // flor
      return
    }
    case 'ipeAmarelo':
    case 'ipeRoxo': {
      const flor = tipo === 'ipeAmarelo' ? ['#f8d030', '#e0a820', '#fff080'] : ['#c060b0', '#9a4090', '#e090d8']
      const alt = 4 + k * 3
      t.linha(x, yBase, x, yBase - alt, '#5a3a24')
      t.linha(x, yBase - alt + 2, x - 2 - k, yBase - alt - 1, '#5a3a24')
      t.linha(x, yBase - alt + 2, x + 2 + k, yBase - alt - 1, '#5a3a24')
      const r = 2 + k * 1.5
      t.elipse(x, yBase - alt - r * 0.7, r + 1, r * 0.8, flor[1])
      t.elipse(x - 1, yBase - alt - r, r * 0.8, r * 0.6, flor[0])
      t.px(x - 2, yBase - alt - r - 1, flor[2])
      t.px(x + 1, yBase - alt - r * 0.4, flor[2])
      return
    }
    case 'cerrado': {
      const alt = 3 + k * 2
      t.linha(x, yBase, x + 1, yBase - alt, '#6a4a2a')
      t.linha(x + 1, yBase - alt, x - 2, yBase - alt - 2, '#6a4a2a')
      t.linha(x + 1, yBase - alt, x + 3, yBase - alt - 1, '#6a4a2a')
      t.elipse(x - 2, yBase - alt - 3, 2 + k * 0.6, 1.5 + k * 0.4, '#5a7a30')
      t.elipse(x + 3, yBase - alt - 2, 2 + k * 0.5, 1.2 + k * 0.4, '#6a8a38')
      t.px(x - 3, yBase - alt - 4, '#8aa048')
      return
    }
    case 'araucaria': {
      const alt = 12 + k * 6
      t.ret(x, yBase - alt, 2, alt, '#5a3a24')
      t.ret(x + 1, yBase - alt, 1, alt, '#3e2816')
      // copa em taca: andares de galhos mais largos em cima
      const andares = 2 + k
      for (let a = 0; a < andares; a++) {
        const y = yBase - alt + a * 3
        const meia = 3 + k * 2 - a
        t.ret(x - meia, y - 1, meia * 2 + 2, 2, '#1e4a2a')
        t.ret(x - meia + 1, y - 2, meia * 2, 1, '#2e6038')
        t.px(x - meia, y - 2, '#2e6038')
        t.px(x + meia + 1, y - 2, '#2e6038')
      }
      return
    }
    case 'copa': {
      const r = 2 + k * 1.6
      t.ret(x, yBase - r - 1, 2, r + 1, '#6a4428')
      t.elipse(x + 1, yBase - r * 2, r + 1, r, '#2e7034')
      t.elipse(x, yBase - r * 2 - 1, r * 0.7, r * 0.6, '#40883e')
      t.px(x - 1, yBase - r * 2.6, '#5aa048')
      return
    }
  }
}

/** Fileira de arvores tipicas entre x0 e x1, com o pe na linha y (sorteio deterministico). */
export function fileiraDeArvores(t: Tela, rng: Rng, regiao: Regiao, x0: number, x1: number, y: number, tam: 1 | 2 | 3, espaco: number) {
  const tipos = CENARIOS[regiao].arvores
  for (let x = x0 + rng.inteiro(0, espaco); x < x1; x += espaco + rng.inteiro(-2, 3)) {
    desenharArvore(t, rng.escolher(tipos), x, y + rng.inteiro(-1, 1), tam)
  }
}

/** Ceu limpo de dia com as faixas da regiao e pontilhado entre elas. */
export function desenharCeuLimpo(t: Tela, regiao: Regiao, alturaHorizonte: number) {
  const faixas = CENARIOS[regiao].ceu
  const h = Math.ceil(alturaHorizonte / faixas.length)
  faixas.forEach((cor, i) => {
    t.ret(0, i * h, t.largura, h, cor)
    if (i > 0) t.pontilhado(0, i * h, t.largura, 2, cor, faixas[i - 1])
  })
}

/**
 * Paisagem do fundo (do horizonte para cima), igual nas vistas de lado e de fachada.
 * `y` = linha do horizonte (chao do fundo).
 */
export function desenharHorizonte(t: Tela, rng: Rng, regiao: Regiao, y: number) {
  const L = t.largura
  switch (regiao) {
    case 'Norte': {
      // mata densa ao fundo, rio largo e acaizeiros na margem
      for (let x = 0; x < L; x++) {
        const h = Math.round(9 + Math.sin(x / 7) * 2 + Math.sin(x / 3.1) * 1.5)
        for (let yy = y - 6 - h; yy < y - 6; yy++) t.px(x, yy, yy < y - 6 - h + 2 ? '#3a8a44' : '#246a30')
      }
      t.ret(0, y - 6, L, 6, '#4a90b8')
      for (let x = 0; x < L; x += 5) t.ret(x + (x % 3), y - 4 + (x % 2), 3, 1, '#7ab8d8')
      t.ret(0, y - 1, L, 1, '#3a6a3a')
      for (let x = 8; x < L; x += 26 + rng.inteiro(0, 10)) desenharArvore(t, 'acaizeiro', x, y - 6, 1)
      return
    }
    case 'Nordeste': {
      // mar no horizonte, dunas e coqueiros
      t.ret(0, y - 12, L, 4, '#2a7ab8')
      t.ret(0, y - 12, L, 1, '#5aa8d8')
      for (let x = 0; x < L; x += 7) t.px(x + (x % 4), y - 10, '#9ad0f0')
      for (let x = 0; x < L; x++) {
        const h = Math.round(5 + Math.sin(x / 15) * 3)
        for (let yy = y - 8 - h + 4; yy < y; yy++) t.px(x, yy, yy < y - 8 - h + 6 ? '#f0d8a0' : '#e0c088')
      }
      for (let x = 6; x < L; x += 18 + rng.inteiro(0, 12)) desenharArvore(t, rng.chance(0.75) ? 'coqueiro' : 'mandacaru', x, y - 1, 1)
      return
    }
    case 'Centro-Oeste': {
      // chapada plana bem longe, ceu largo e cerrado baixo
      for (let x = 0; x < L; x++) {
        const plato = x > 40 && x < 150 ? 7 : x > 210 && x < 290 ? 5 : 2
        for (let yy = y - 6 - plato; yy < y - 4; yy++) t.px(x, yy, yy === y - 6 - plato ? '#a88a6a' : '#8a7a6a')
      }
      t.ret(0, y - 4, L, 4, '#9aa850')
      for (let x = 4; x < L; x += 14 + rng.inteiro(0, 8)) {
        desenharArvore(t, rng.escolher(['cerrado', 'cerrado', 'ipeAmarelo', 'ipeRoxo'] as const), x, y - 1, 1)
      }
      return
    }
    case 'Sudeste': {
      // morros arredondados e predios da cidade
      for (let x = 0; x < L; x++) {
        const h = Math.round(14 + Math.sin(x / 19) * 8 + Math.sin(x / 7) * 2)
        for (let yy = y - h; yy < y; yy++) t.px(x, yy, yy < y - h + 2 ? '#6a9a74' : '#4e8060')
      }
      let x = 4
      while (x < L - 4) {
        const w = rng.inteiro(6, 12)
        const h = rng.inteiro(8, 22)
        const cor = rng.escolher(['#a8acb8', '#b8bcc8', '#9a9eac', '#c8c0b0'])
        t.ret(x, y - h, w, h, cor)
        t.ret(x + w - 2, y - h, 2, h, '#7a7e8e')
        for (let wy = y - h + 2; wy < y - 2; wy += 3) for (let wx = x + 1; wx < x + w - 3; wx += 2) t.px(wx, wy, '#6a8ab0')
        x += w + rng.inteiro(1, 9)
      }
      return
    }
    case 'Sul': {
      // coxilhas do pampa e araucarias recortadas
      for (let x = 0; x < L; x++) {
        const h = Math.round(8 + Math.sin(x / 31) * 5 + Math.sin(x / 13) * 2)
        for (let yy = y - h; yy < y; yy++) t.px(x, yy, yy < y - h + 2 ? '#8ab87a' : '#6a9a60')
      }
      for (let x = 5; x < L; x += 16 + rng.inteiro(0, 14)) desenharArvore(t, 'araucaria', x, y - rng.inteiro(2, 6), 1)
      return
    }
  }
}
