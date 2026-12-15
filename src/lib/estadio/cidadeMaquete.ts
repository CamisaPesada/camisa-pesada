// Vida em volta do estadio na vista B "Maquete" (pedido do dono em 2026-12-15): ruas com calcadas,
// casas e predios da regiao, estacionamento, carros, onibus do clube, barraquinhas e torcedores.
// Quanto maior a arquibancada, mais movimento (dia de jogo cheio).
// Desenhado em 2 fases: 'fundo' (antes do estadio, atras dele) e 'frente' (depois, na frente).
import { ajustarCor } from '../paleta'
import type { Rng } from '../prng'
import { CENARIOS, desenharArvore, type Regiao } from './cenario'
import { PELES_TORCIDA, corTorcedor } from './comum'
import { CX, CY, caixa, coresDe, proj } from './iso'
import type { Tela } from './tela'

/** Rua no mundo: eixo 'x' (corre ao longo de wx, numa faixa de wy) ou eixo 'y'. */
interface Rua {
  eixo: 'x' | 'y'
  /** Faixa do asfalto no eixo transversal. */
  de: number
  ate: number
}

const CALCADA = 2.5
export const RUAS: readonly Rua[] = [
  { eixo: 'x', de: -46, ate: -38 }, // atras da arquibancada comprida
  { eixo: 'y', de: -46, ate: -38 }, // atras da arquibancada curta
  { eixo: 'x', de: CY + 32, ate: CY + 40 }, // avenida da frente
  { eixo: 'y', de: CX + 44, ate: CX + 52 }, // rua da direita
]

/** Estacionamento entre a rua de tras e a lateral esquerda do estadio. */
const ESTACIONAMENTO = { x0: -36, x1: -12, y0: CY + 16, y1: CY + 29 }

/** O ponto do mundo esta no asfalto ou na calcada? (arvores e casas nunca nascem ai) */
export function naRua(wx: number, wy: number): boolean {
  return RUAS.some((r) => {
    const v = r.eixo === 'x' ? wy : wx
    return v >= r.de - CALCADA && v <= r.ate + CALCADA
  })
}

const LONGE = 400

function faixaDoMundo(r: Rua, de: number, ate: number): Array<readonly [number, number]> {
  return r.eixo === 'x'
    ? [proj(-LONGE, de), proj(LONGE, de), proj(LONGE, ate), proj(-LONGE, ate)]
    : [proj(de, -LONGE), proj(ate, -LONGE), proj(ate, LONGE), proj(de, LONGE)]
}

function corCalcada(regiao: Regiao): string {
  if (regiao === 'Sul') return '#a86a4a'
  if (regiao === 'Nordeste') return '#d8c098'
  return '#c8c4bc'
}

function desenharRuas(t: Tela, regiao: Regiao) {
  const calcada = corCalcada(regiao)
  for (const r of RUAS) t.poligono(faixaDoMundo(r, r.de - CALCADA, r.ate + CALCADA), calcada)
  for (const r of RUAS) {
    t.poligono(faixaDoMundo(r, r.de, r.ate), regiao === 'Nordeste' ? '#6a6460' : '#4a4a54')
    // meio-fio
    for (const borda of [r.de, r.ate]) {
      const [a, b] = r.eixo === 'x' ? [proj(-LONGE, borda), proj(LONGE, borda)] : [proj(borda, -LONGE), proj(borda, LONGE)]
      t.linha(a[0], a[1], b[0], b[1], '#8a8a90')
    }
  }
  // faixa tracejada no meio (por cima dos cruzamentos so fora deles)
  for (const r of RUAS) {
    const meio = (r.de + r.ate) / 2
    for (let s = -LONGE; s < LONGE; s += 8) {
      if (RUAS.some((o) => o !== r && o.eixo !== r.eixo && s + 3 >= o.de - CALCADA && s <= o.ate + CALCADA)) continue
      const [a, b] = r.eixo === 'x' ? [proj(s, meio), proj(s + 3, meio)] : [proj(meio, s), proj(meio, s + 3)]
      t.linha(a[0], a[1], b[0], b[1], '#e8d060')
    }
  }
  // faixas de pedestre perto dos cruzamentos
  for (const r of RUAS) {
    for (const o of RUAS) {
      if (o.eixo === r.eixo) continue
      for (const lado of [o.de - CALCADA - 4, o.ate + CALCADA + 1]) {
        for (let k = r.de + 1; k < r.ate; k += 2) {
          const [a, b] = r.eixo === 'x' ? [proj(lado, k), proj(lado + 3, k)] : [proj(k, lado), proj(k, lado + 3)]
          t.linha(a[0], a[1], b[0], b[1], '#e8e8e8')
        }
      }
    }
  }
}

function desenharEstacionamento(t: Tela, rng: Rng, nArq: number, regiao: Regiao) {
  const e = ESTACIONAMENTO
  const terra = nArq <= 1
  t.poligono([proj(e.x0, e.y0), proj(e.x1, e.y0), proj(e.x1, e.y1), proj(e.x0, e.y1)], terra ? CENARIOS[regiao].terra[0] : '#5a5a64')
  if (!terra) {
    for (let wy = e.y0 + 1; wy < e.y1; wy += 4) t.linha(...proj(e.x0 + 1, wy), ...proj(e.x0 + 6, wy), '#d8d8d8')
    for (let wy = e.y0 + 1; wy < e.y1; wy += 4) t.linha(...proj(e.x1 - 6, wy), ...proj(e.x1 - 1, wy), '#d8d8d8')
  }
  const vagas = [0, 3, 6, 10, 13, 14][nArq]
  let ocupadas = 0
  for (let wy = e.y0 + 2; wy < e.y1 - 2 && ocupadas < vagas; wy += 4) {
    for (const wx of [e.x0 + 1.5, e.x1 - 5.5]) {
      if (ocupadas >= vagas || !rng.chance(0.8)) continue
      carro(t, wx, wy, 'x', corDeCarro(rng))
      ocupadas++
    }
  }
}

const CORES_CARRO = ['#d83a2a', '#2a5ab8', '#e8e8e8', '#2a2a34', '#a8acb8', '#e8b020', '#3a8a4a', '#8a2a6a'] as const
const corDeCarro = (rng: Rng) => rng.escolher(CORES_CARRO)

/** Carro pequeno (4 x 2 no mundo) alinhado com o eixo da rua. */
function carro(t: Tela, wx: number, wy: number, eixo: 'x' | 'y', cor: string) {
  const [dx, dy] = eixo === 'x' ? [4, 2] : [2, 4]
  caixa(t, wx, wy, 0.4, dx, dy, 1.4, coresDe(cor))
  const [cx, cy] = eixo === 'x' ? [wx + 1, wy + 0.3] : [wx + 0.3, wy + 1]
  const [cdx, cdy] = eixo === 'x' ? [2.2, 1.4] : [1.4, 2.2]
  caixa(t, cx, cy, 1.8, cdx, cdy, 1, { topo: ajustarCor(cor, 0.1), esq: '#9ad0f0', dir: '#5a8ab0' })
}

function onibus(t: Tela, wx: number, wy: number, cores: readonly string[]) {
  const cor = cores[0]
  caixa(t, wx, wy, 0.4, 12, 3, 3.6, coresDe(cor))
  const faixa = cores[1] ?? '#f4f4f4'
  t.linha(...proj(wx, wy + 3, 2.2), ...proj(wx + 12, wy + 3, 2.2), faixa)
  for (let k = 1; k < 11; k += 2) t.px(...proj(wx + k, wy + 3, 3.2), '#9ad0f0')
}

/** Carros andando pelas ruas: cada rua tem 2 maos (ida e volta). */
function transito(t: Tela, rng: Rng, nArq: number, fase: 'fundo' | 'frente') {
  const porRua = [0, 2, 3, 4, 6, 8][nArq]
  RUAS.forEach((r, i) => {
    const atras = i <= 1
    if ((fase === 'fundo') !== atras) return
    for (let k = 0; k < porRua; k++) {
      const mao = k % 2 === 0 ? r.de + 0.8 : r.ate - 2.8
      const s = rng.inteiro(-60, 160)
      if (r.eixo === 'x') carro(t, s, mao, 'x', corDeCarro(rng))
      else carro(t, mao, s, 'y', corDeCarro(rng))
    }
  })
}

/** Casas e predios do outro lado das ruas de tras, no estilo da regiao. */
function casas(t: Tela, rng: Rng, regiao: Regiao) {
  const c = CENARIOS[regiao]
  const coloridas = ['#f0c848', '#e87a5a', '#5ab0d8', '#7ac46a', '#f4f4f4', '#e890b0']
  const lotes: Array<readonly [number, number]> = []
  for (let wx = -100; wx <= 140; wx += 16) lotes.push([wx, -60])
  for (let wy = -44; wy <= 120; wy += 16) lotes.push([-60, wy])
  // de tras para a frente (soma menor primeiro) para o desenho se sobrepor certo
  lotes.sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
  for (const [wx, wy] of lotes) {
    if (regiao === 'Sudeste') {
      const alt = rng.inteiro(14, 30)
      caixa(t, wx, wy, 0, 11, 11, alt, coresDe(rng.escolher(['#a8acb8', '#b8b4a8', '#9aa0ae', '#c8c0b0'])))
      for (let z = 3; z < alt - 2; z += 4) {
        const [jx, jy] = proj(wx + 2, wy + 11, z)
        t.ret(jx, jy - 1, 7, 1, '#6a8ab0')
        const [kx, ky] = proj(wx + 11, wy + 2, z)
        t.ret(kx, ky - 4, 1, 4, '#4a6a90')
      }
      continue
    }
    const parede = regiao === 'Nordeste' ? rng.escolher(coloridas) : regiao === 'Norte' && rng.chance(0.5) ? '#c8a070' : c.construcao[0]
    const alt = rng.inteiro(5, 8)
    const w = rng.inteiro(8, 11)
    caixa(t, wx, wy, 0, w, 9, alt, coresDe(parede))
    caixa(t, wx - 0.5, wy - 0.5, alt, w + 1, 10, 1.6, coresDe(c.construcao[2]))
    const [px, py] = proj(wx + 3, wy + 9, 0)
    t.ret(px, py - 3, 2, 3, '#5a3a20') // porta
    const [jx, jy] = proj(wx + w - 3, wy + 9, 3)
    t.ret(jx, jy, 2, 2, c.construcao[3])
    // quintal com arvore
    if (rng.chance(0.4)) {
      const [ax, ay] = proj(wx + w + 2, wy + 4)
      t.elipse(ax, ay - 4, 3, 3, '#2e7034')
      t.px(ax - 1, ay - 5, '#4a9a48')
    }
  }
}

/** Barraquinhas de comida e camisas na calcada da avenida (dia de jogo), com guarda-sol do clube. */
function barracas(t: Tela, rng: Rng, nArq: number, cores: readonly string[]) {
  const quantas = [0, 0, 2, 3, 5, 6][nArq]
  const wy = CY + 28
  for (let i = 0; i < quantas; i++) {
    const wx = 4 + i * 16 + rng.inteiro(0, 4)
    caixa(t, wx, wy, 0, 4, 3, 2, coresDe('#c8a070'))
    const [x, y] = proj(wx + 2, wy + 1.5, 5)
    for (let dy = 0; dy < 3; dy++) t.ret(x - 3 + dy, y + dy, 7 - dy * 2, 1, dy % 2 === 0 ? cores[0] : (cores[1] ?? '#f4f4f4'))
    t.ret(x, y + 3, 1, 4, '#8a8a90')
  }
}

function pedestres(t: Tela, rng: Rng, nArq: number, cores: readonly string[], fase: 'fundo' | 'frente') {
  const porCalcada = [0, 4, 7, 11, 16, 22][nArq]
  RUAS.forEach((r, i) => {
    const atras = i <= 1
    if ((fase === 'fundo') !== atras) return
    for (const lado of [r.de - CALCADA + 1, r.ate + 1]) {
      for (let k = 0; k < porCalcada; k++) {
        const s = rng.inteiro(-50, 150)
        const [x, y] = r.eixo === 'x' ? proj(s, lado) : proj(lado, s)
        t.px(x, y - 1, corTorcedor(rng, cores))
        t.px(x, y - 2, rng.escolher(PELES_TORCIDA))
      }
    }
  })
}

const dentroDoEstacionamento = (wx: number, wy: number) =>
  wx >= ESTACIONAMENTO.x0 - 2 && wx <= ESTACIONAMENTO.x1 + 2 && wy >= ESTACIONAMENTO.y0 - 2 && wy <= ESTACIONAMENTO.y1 + 2

/** Arborizacao: uma arvore da regiao a cada tantos metros, do lado de dentro de cada rua. */
function arvoresDaRua(t: Tela, rng: Rng, regiao: Regiao, fase: 'fundo' | 'frente') {
  const tipos = CENARIOS[regiao].arvores
  RUAS.forEach((r, i) => {
    const atras = i <= 1
    if ((fase === 'fundo') !== atras) return
    const dentro = atras ? r.ate + CALCADA + 2 : r.de - CALCADA - 2
    for (let s = -40; s <= 150; s += 18) {
      const [wx, wy] = r.eixo === 'x' ? [s, dentro] : [dentro, s]
      if (naRua(wx, wy) || dentroDoEstacionamento(wx, wy)) continue
      const [x, y] = proj(wx, wy)
      desenharArvore(t, rng.escolher(tipos), x, y, 1)
    }
  })
}

export function desenharCidade(t: Tela, rng: Rng, regiao: Regiao, nArq: number, cores: readonly string[], fase: 'fundo' | 'frente') {
  if (fase === 'fundo') {
    desenharRuas(t, regiao)
    casas(t, rng, regiao)
    transito(t, rng, nArq, 'fundo')
    pedestres(t, rng, nArq, cores, 'fundo')
    desenharEstacionamento(t, rng, nArq, regiao)
    arvoresDaRua(t, rng, regiao, 'fundo')
    return
  }
  barracas(t, rng, nArq, cores)
  transito(t, rng, nArq, 'frente')
  if (nArq >= 2) onibus(t, 30 + nArq * 6, CY + 32.8, cores)
  pedestres(t, rng, nArq, cores, 'frente')
  arvoresDaRua(t, rng, regiao, 'frente')
}
