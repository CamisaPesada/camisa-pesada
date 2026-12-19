// Texturas em pixel art da transmissao (gramado, torcida, placas, rede, ceu, bola), desenhadas na
// folha de pixels do estadio (Tela). Sem DOM e sem sorteio solto (Regra R2.1): o mesmo estadio e o
// mesmo clima sempre saem iguais. A cena (cena.ts) transforma cada Tela em textura nitida (R1.4).
import { criarRng, hashSeed } from '../prng'
import { CENARIOS, desenharCeuLimpo, desenharHorizonte, type Regiao } from '../estadio/cenario'
import type { Clima } from '../estadio/clima'
import { PELES_TORCIDA, corTorcedor } from '../estadio/comum'
import { Tela, larguraLetreiro } from '../estadio/tela'
import { AREA, COMPRIMENTO, LARGURA, MARCA_PENALTI, MEIO_GOL, PEQUENA_AREA, RAIO_CIRCULO } from './geometria'

/** Pixels por metro do gramado (linhas de 1 pixel = 12,5 cm, quase a largura real da cal). */
export const PX_POR_METRO = 8
/** Gramado alem das linhas (metros) ate as placas e a pista. */
export const MARGEM_GRAMADO = 9

function mudarTom(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)))
  const r = c((n >> 16) & 255)
  const g = c((n >> 8) & 255)
  const b = c(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

/** Cores do gramado por nivel: 1 = pasto amarelado e falhado, 5 = tapete verde vivo. */
const TONS_GRAMADO: Record<number, readonly [string, string]> = {
  1: ['#7aa046', '#6e9240'],
  2: ['#5e9c44', '#56903e'],
  3: ['#4aa048', '#419442'],
  4: ['#40a84a', '#369a42'],
  5: ['#3cb04e', '#2f9f44'],
}

/**
 * Gramado inteiro (campo + margem) visto de cima: faixas de corte, falhas de terra no gramado ruim
 * (mais na pequena area e no meio, onde se pisa mais) e as linhas oficiais em escala real.
 */
export function texturaGramado(nivel: number, seed: number): Tela {
  const n = Math.max(1, Math.min(5, Math.round(nivel)))
  const m = MARGEM_GRAMADO
  const L = Math.round((COMPRIMENTO + 2 * m) * PX_POR_METRO)
  const A = Math.round((LARGURA + 2 * m) * PX_POR_METRO)
  const t = new Tela(L, A)
  const rng = criarRng(hashSeed(seed, 'gramado-transmissao', n))
  const [claro, escuro] = TONS_GRAMADO[n]
  const px = (metros: number) => Math.round((metros + m) * PX_POR_METRO)
  const faixa = (COMPRIMENTO / 18) * PX_POR_METRO
  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const fx = Math.floor((x - px(0)) / faixa)
      // nivel 5: corte xadrez; os outros, faixas na largura
      const fz = n === 5 ? Math.floor((y - px(0)) / faixa) : 0
      t.px(x, y, (fx + fz) % 2 === 0 ? claro : escuro)
    }
  }
  // Textura de grama: pontinhos mais claros e mais escuros (pixel art, nao ruido borrado)
  const pontos = Math.round(L * A * 0.06)
  for (let i = 0; i < pontos; i++) {
    const x = rng.inteiro(0, L - 1)
    const y = rng.inteiro(0, A - 1)
    t.tingir(x, y, rng.chance(0.5) ? '#ffffff' : '#0a3010', 0.12)
  }
  // Falhas de terra: gramado nivel 1 e 2 (efeito do estadio no motor: jogo fisico e mais lesoes)
  if (n <= 2) {
    const terra = n === 1 ? ['#9a7a4a', '#86683e'] : ['#8e7a4e', '#7a6a44']
    const manchas: Array<[number, number, number]> = []
    // pequena area, marca do penalti e circulo central (onde mais se pisa)
    for (const gx of [0, COMPRIMENTO]) {
      const d = gx === 0 ? 1 : -1
      manchas.push([gx + d * 2.2, LARGURA / 2, n === 1 ? 2.4 : 1.6], [gx + d * MARCA_PENALTI, LARGURA / 2, n === 1 ? 1.1 : 0.7])
    }
    manchas.push([COMPRIMENTO / 2, LARGURA / 2, n === 1 ? 1.6 : 0.9])
    const soltas = n === 1 ? 26 : 10
    for (let i = 0; i < soltas; i++) manchas.push([2 + rng.proximo() * (COMPRIMENTO - 4), 2 + rng.proximo() * (LARGURA - 4), 0.35 + rng.proximo() * (n === 1 ? 0.9 : 0.55)])
    for (const [cx, cz, r] of manchas) {
      const rx = r * PX_POR_METRO
      for (let y = -rx; y <= rx; y++) {
        for (let x = -rx * 1.3; x <= rx * 1.3; x++) {
          const k = (x / 1.3) ** 2 + y ** 2
          const borda = rx * rx * (0.55 + rng.proximo() * 0.45)
          if (k <= borda) t.px(px(cx) + x, px(cz) + y, rng.chance(0.3) ? terra[1] : terra[0])
        }
      }
    }
  }
  // Linhas oficiais
  const cal = n <= 2 ? '#e8ecd8' : '#f8fff8'
  const linhaH = (x0: number, x1: number, z: number) => t.ret(px(x0), px(z), Math.max(1, px(x1) - px(x0)), 1, cal)
  const linhaV = (x: number, z0: number, z1: number) => t.ret(px(x), px(z0), 1, Math.max(1, px(z1) - px(z0)) + 1, cal)
  const arco = (cx: number, cz: number, r: number, de: number, ate: number) => {
    const passos = Math.ceil(r * PX_POR_METRO * 8)
    for (let i = 0; i <= passos; i++) {
      const a = de + ((ate - de) * i) / passos
      t.px(px(cx + Math.cos(a) * r), px(cz + Math.sin(a) * r), cal)
    }
  }
  linhaH(0, COMPRIMENTO, 0)
  linhaH(0, COMPRIMENTO, LARGURA)
  linhaV(0, 0, LARGURA)
  linhaV(COMPRIMENTO, 0, LARGURA)
  linhaV(COMPRIMENTO / 2, 0, LARGURA)
  arco(COMPRIMENTO / 2, LARGURA / 2, RAIO_CIRCULO, 0, Math.PI * 2)
  t.ret(px(COMPRIMENTO / 2) - 1, px(LARGURA / 2) - 1, 3, 3, cal)
  for (const lado of [0, 1] as const) {
    const gx = lado === 0 ? 0 : COMPRIMENTO
    const d = lado === 0 ? 1 : -1
    for (const [prof, meia] of [[AREA.fundo, AREA.meiaLargura], [PEQUENA_AREA.fundo, PEQUENA_AREA.meiaLargura]] as const) {
      const x1 = gx + d * prof
      linhaH(Math.min(gx, x1), Math.max(gx, x1), LARGURA / 2 - meia)
      linhaH(Math.min(gx, x1), Math.max(gx, x1), LARGURA / 2 + meia)
      linhaV(x1, LARGURA / 2 - meia, LARGURA / 2 + meia)
    }
    const mx = gx + d * MARCA_PENALTI
    t.ret(px(mx) - 1, px(LARGURA / 2) - 1, 2, 2, cal)
    // meia-lua: so a parte do circulo da marca que fica fora da grande area
    const limite = Math.acos((AREA.fundo - MARCA_PENALTI) / RAIO_CIRCULO)
    if (lado === 0) arco(mx, LARGURA / 2, RAIO_CIRCULO, -limite, limite)
    else arco(mx, LARGURA / 2, RAIO_CIRCULO, Math.PI - limite, Math.PI + limite)
    // arcos de escanteio
    arco(gx, 0, 1, lado === 0 ? 0 : Math.PI / 2, lado === 0 ? Math.PI / 2 : Math.PI)
    arco(gx, LARGURA, 1, lado === 0 ? -Math.PI / 2 : Math.PI, lado === 0 ? 0 : (Math.PI * 3) / 2)
    // linha do gol entre as traves um pouco mais grossa (cal reforcada)
    t.ret(px(gx) - (lado === 0 ? 1 : 0), px(LARGURA / 2 - MEIO_GOL), 2, Math.round(MEIO_GOL * 2 * PX_POR_METRO), cal)
  }
  return t
}

export interface OpcoesTorcida {
  /** Comprimento da arquibancada (m). */
  comprimento: number
  /** Fileiras de degraus. */
  fileiras: number
  coresCasa: readonly string[]
  coresFora: readonly string[]
  /** Fatia da torcida visitante (0 a 1), concentrada numa ponta. */
  visitante: number
  /** Assentos: madeira (nivel 1), cimento (2-3) ou cadeiras coloridas (4-5). */
  assento: 'madeira' | 'cimento' | 'cadeira'
  ocupacao: number
  seed: number
}

/** Pixels por torcedor (largura) e por fileira (altura) na textura da arquibancada. */
export const PX_TORCEDOR = 3
export const PX_FILEIRA = 5

/**
 * Torcida de uma arquibancada em 2 quadros: no 2o, parte dela pula e levanta os bracos.
 * Cada torcedor: cabeca (pele), corpo com a camisa do clube e o degrau aparecendo entre eles.
 */
export function texturasTorcida(o: OpcoesTorcida): [Tela, Tela] {
  const L = Math.max(8, Math.round((o.comprimento / 0.5) * PX_TORCEDOR))
  const A = o.fileiras * PX_FILEIRA
  const telas: [Tela, Tela] = [new Tela(L, A), new Tela(L, A)]
  const degrau = o.assento === 'madeira' ? ['#9a6a3a', '#7a5028'] : o.assento === 'cimento' ? ['#a8a8a0', '#86867e'] : [mudarTom(o.coresCasa[0] ?? '#a0a0a0', 0.7), mudarTom(o.coresCasa[0] ?? '#a0a0a0', 0.5)]
  for (const t of telas) {
    for (let f = 0; f < o.fileiras; f++) {
      t.ret(0, f * PX_FILEIRA, L, PX_FILEIRA - 1, degrau[0])
      t.ret(0, f * PX_FILEIRA + PX_FILEIRA - 1, L, 1, degrau[1])
    }
  }
  const rng = criarRng(hashSeed(o.seed, 'torcida-transmissao', o.comprimento, o.fileiras))
  const inicioVisitante = Math.round(L * (1 - o.visitante))
  for (let f = 0; f < o.fileiras; f++) {
    for (let x = 1; x < L - 2; x += PX_TORCEDOR) {
      if (!rng.chance(o.ocupacao)) continue
      const fora = x >= inicioVisitante
      const camisa = corTorcedor(rng, fora ? o.coresFora : o.coresCasa)
      const pele = PELES_TORCIDA[rng.inteiro(0, PELES_TORCIDA.length - 1)]
      const pula = rng.chance(0.35)
      const bracos = pula && rng.chance(0.6)
      const y0 = f * PX_FILEIRA
      for (const [i, t] of telas.entries()) {
        const dy = i === 1 && pula ? -1 : 0
        t.ret(x, y0 + 2 + dy, 2, 2, camisa)
        t.px(x, y0 + 1 + dy, pele)
        if (i === 1 && bracos) {
          t.px(x - 1, y0 + dy, pele)
          t.px(x + 2, y0 + dy, pele)
        }
        // bandeira de vez em quando, nas cores do clube
        if (f % 3 === 1 && x % 41 === 1) {
          const cores = fora ? o.coresFora : o.coresCasa
          t.ret(x, y0 - 2 + (i === 1 ? 1 : 0), 4, 2, cores[i % 2] ?? camisa)
        }
      }
    }
  }
  return telas
}

/** Marcas ficticias das placas de publicidade (nenhuma marca real). */
const MARCAS = ['CAMISA PESADA', 'PADARIA DO ZE', 'AUTO PECAS 10', 'RADIO GOL AM', 'MERCADINHO BOLA', 'CHUTEIRA BRAVA', 'SUCO DO BAIANO', 'OTICA DO JUIZ', 'GAZETA DA RODADA', 'BANCO DO CARTOLA']

/** Uma placa por textura: fundo colorido, borda e o nome em letras 3x5 ampliadas. */
export function texturaPlaca(texto: string, fundo: string, letra: string): Tela {
  const escala = 2
  const w = Math.max(48, larguraLetreiro(texto) * escala + 10)
  const t = new Tela(w, 16)
  t.ret(0, 0, w, 16, fundo)
  t.ret(0, 0, w, 1, mudarTom(fundo, 1.25))
  t.ret(0, 15, w, 1, mudarTom(fundo, 0.6))
  t.letreiro(texto, Math.round((w - larguraLetreiro(texto) * escala) / 2), 3, letra, escala)
  return t
}

/** Textos e cores das placas: os patrocinios dos dois clubes e as marcas da casa. */
export function placasDoJogo(patrocinios: readonly string[], coresCasa: readonly string[], seed: number): Array<{ texto: string; fundo: string; letra: string }> {
  const rng = criarRng(hashSeed(seed, 'placas'))
  const textos = [...patrocinios.filter((p) => p.trim().length > 0).map((p) => p.trim().slice(0, 18)), ...MARCAS]
  const fundos = [coresCasa[0] ?? '#d82020', '#f8d030', '#203878', '#f4f4f4', '#2a8a3a', '#1a1a1a']
  return textos.map((texto, i) => {
    const fundo = i < 2 ? (coresCasa[i] ?? '#203878') : rng.escolher(fundos)
    const claro = parseInt(fundo.slice(1, 3), 16) * 0.3 + parseInt(fundo.slice(3, 5), 16) * 0.59 + parseInt(fundo.slice(5, 7), 16) * 0.11 > 150
    return { texto, fundo, letra: claro ? '#1a1a1a' : '#f8f8f8' }
  })
}

/** Rede do gol: malha branca com buracos transparentes. */
export function texturaRede(): Tela {
  const t = new Tela(32, 32)
  for (let i = 0; i < 32; i += 4) {
    t.ret(0, i, 32, 1, '#f0f0f0')
    t.ret(i, 0, 1, 32, '#f0f0f0')
  }
  return t
}

/** Bola: 2 quadros (girando) de 6x6 pixels. */
export function texturaBola(): Tela {
  // 8x8 por quadro, com contorno escuro: a bola aparece ate sobre as linhas brancas do campo
  const t = new Tela(16, 8)
  const desenho = [
    ['..oooo..', '.owwkwo.', 'owkkwwwo', 'owkkwkwo', 'owwwwkko', 'owkwwkwo', '.owwwwo.', '..oooo..'],
    ['..oooo..', '.owwwwo.', 'owkwwkwo', 'owwkkwwo', 'okwkkwko', 'owwwwwwo', '.owkwwo.', '..oooo..'],
  ]
  desenho.forEach((q, i) =>
    q.forEach((linha, y) => {
      for (let x = 0; x < 8; x++) {
        const c = linha[x]
        if (c === 'w') t.px(i * 8 + x, y, y >= 5 ? '#d6d6d6' : '#ffffff')
        else if (c === 'k') t.px(i * 8 + x, y, '#2a2a2a')
        else if (c === 'o') t.px(i * 8 + x, y, '#1a1a1a')
      }
    }),
  )
  return t
}

/** Sombra redonda (a cena aplica a transparencia). */
export function texturaSombra(): Tela {
  const t = new Tela(16, 8)
  t.elipse(8, 4, 7.5, 3.5, '#000000')
  return t
}

/** Brilho dos refletores (lampadas acesas). */
export function texturaLampada(): Tela {
  const t = new Tela(12, 8)
  t.ret(0, 0, 12, 8, '#3a3a40')
  for (let y = 1; y < 7; y += 2) for (let x = 1; x < 11; x += 2) t.ret(x, y, 1, 1, '#fff6c8')
  return t
}

/**
 * Ceu e paisagem ao fundo (atras da arquibancada do outro lado): faixas do ceu da regiao, sol ou
 * lua, nuvens pelo clima e o horizonte tipico (mata e rio, mar e coqueiros, chapada, morros e predios,
 * coxilhas e araucarias).
 */
export function texturaCeu(clima: Clima, regiao: Regiao, seed: number): Tela {
  const L = 320
  const A = 96
  const horizonte = 84
  const t = new Tela(L, A)
  const rng = criarRng(hashSeed(seed, 'ceu-transmissao', clima.tempo, clima.horario))
  if (clima.horario === 'noite') {
    const faixas = ['#070a1c', '#0b1028', '#10173a', '#16204a', '#1e2a58']
    const h = Math.ceil(horizonte / faixas.length)
    faixas.forEach((cor, i) => t.ret(0, i * h, L, h, cor))
    if (clima.tempo === 'sol' || clima.tempo === 'nublado') {
      for (let i = 0; i < 70; i++) t.px(rng.inteiro(0, L - 1), rng.inteiro(0, horizonte - 20), rng.chance(0.3) ? '#fff6c8' : '#c8d0f0')
      t.elipse(260, 18, 6, 6, '#f4f0d8')
      t.elipse(262, 16, 5, 5, faixas[0])
    }
  } else if (clima.horario === 'entardecer') {
    const faixas = ['#3a3a7a', '#6a4a8a', '#b8587a', '#e8784a', '#f8a848', '#f8c868']
    const h = Math.ceil(horizonte / faixas.length)
    faixas.forEach((cor, i) => {
      t.ret(0, i * h, L, h, cor)
      if (i > 0) t.pontilhado(0, i * h, L, 2, cor, faixas[i - 1])
    })
    if (clima.tempo === 'sol') t.elipse(70, horizonte - 14, 9, 9, '#fff0a0')
  } else {
    desenharCeuLimpo(t, regiao, horizonte)
    if (clima.tempo === 'sol') {
      t.elipse(250, 16, 8, 8, '#fff8c0')
      t.elipse(250, 16, 6, 6, '#ffffff')
    }
  }
  // Nuvens: poucas no sol, muitas no nublado, pesadas na chuva
  const nuvens = { sol: 3, nublado: 9, chuva: 12, chuvaPesada: 16, neblina: 6 }[clima.tempo]
  const corNuvem = clima.horario === 'noite' ? '#2a3050' : clima.tempo === 'chuvaPesada' ? '#5a6070' : clima.tempo === 'chuva' ? '#8a909c' : clima.horario === 'entardecer' ? '#f8d0b0' : '#f4f8fc'
  for (let i = 0; i < nuvens; i++) {
    const cx = rng.inteiro(0, L)
    const cy = rng.inteiro(8, horizonte - 26)
    const w = rng.inteiro(14, 34)
    for (let k = 0; k < 4; k++) t.elipse(cx + (k - 1.5) * (w / 4), cy + (k % 2), w / 4 + 2, 4 + (k % 2) * 2, corNuvem)
  }
  desenharHorizonte(t, rng, regiao, horizonte)
  t.ret(0, horizonte, L, A - horizonte, CENARIOS[regiao].chao[2])
  // Tom do clima por cima (igual ao das vistas do estadio)
  const tom = { sol: null, nublado: ['#8a8e9a', 0.25], chuva: ['#56647a', 0.35], chuvaPesada: ['#36404e', 0.5], neblina: ['#d8dce4', 0.55] }[clima.tempo] as readonly [string, number] | null
  if (tom || clima.horario === 'noite') {
    for (let y = 0; y < A; y++) {
      for (let x = 0; x < L; x++) {
        if (clima.horario === 'noite' && y >= horizonte - 30) t.tingir(x, y, '#0a0e22', 0.6)
        if (tom) t.tingir(x, y, tom[0], tom[1])
      }
    }
  }
  return t
}
