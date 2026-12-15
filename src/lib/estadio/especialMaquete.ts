// Vista B "Maquete" dos 7 estadios especiais (decisao do dono em 2026-12-15): cada um tem a sua forma
// vista de cima. A base e um anel de arquibancadas em volta do campo, oval (Maracana, Mineirao,
// Morumbis) ou retangular de cantos redondos (arenas), desenhado em fatias do fundo para a frente;
// a metade da frente fica baixa ("maquete cortada") para o campo aparecer.
import { ajustarCor } from '../paleta'
import { criarRng, hashSeed, type Rng } from '../prng'
import type { EstadioEspecial } from './clubesReais'
import { PELES_TORCIDA, corTorcedor } from './comum'
import { CX, CY, caixa, proj } from './iso'
import type { Ponto, Tela } from './tela'

const CENTRO_X = CX / 2
const CENTRO_Y = CY / 2
/** Passo das fatias do anel, em graus. */
const PASSO = 3

type Faixa =
  /** Fileira de arquibancada: largura (radial) e quanto sobe. */
  | { tipo: 'fileira'; prof: number; subida: number }
  /** Parede de camarotes (vidro) entre os aneis. */
  | { tipo: 'camarote'; prof: number; subida: number }

interface Cobertura {
  /** Do fim do anel para dentro (largura da cobertura). */
  largura: number
  altura: number
  cor: string
  borda: string
  luzes: boolean
}

interface Tigela {
  /** Semieixos de dentro (beira do campo) e o expoente da forma (2 = oval, 6+ = quase retangulo). */
  a: number
  b: number
  expoente: number
  faixas: readonly Faixa[]
  /** Quantas faixas existem nesta direcao (o resto fica vazio): arquibancadas de alturas diferentes. */
  faixasEm?: (dx: number, dy: number) => number
  assento: (fileira: number, angulo: number) => string
  degrau: string
  fachada: (angulo: number, z: number, zTopo: number) => string
  cobertura?: Cobertura
  /** Na cobertura, so onde esta funcao deixar (null = em todo o anel). */
  coberturaEm?: (dx: number, dy: number) => boolean
  densidade: number
}

const sinal = (v: number) => (v < 0 ? -1 : 1)

/** Ponto do contorno na direcao do angulo (superelipse), afastado d da beira de dentro. */
function contorno(tg: Tigela, d: number, graus: number): [number, number] {
  const r = (graus * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  const k = 2 / tg.expoente
  return [CENTRO_X + (tg.a + d) * sinal(c) * Math.abs(c) ** k, CENTRO_Y + (tg.b + d) * sinal(s) * Math.abs(s) ** k]
}

/** Direcao do angulo (dx, dy em -1..1) e o quanto ela aponta para quem olha (frente = +1). */
function direcao(graus: number) {
  const r = (graus * Math.PI) / 180
  const dx = Math.cos(r)
  const dy = Math.sin(r)
  return { dx, dy, frente: (dx + dy) / Math.SQRT2 }
}

/** Corte da maquete: a metade da frente fica baixa para o campo aparecer. */
const fatorAltura = (frente: number) => (frente <= 0 ? 1 : 1 - 0.72 * Math.min(1, frente * 1.25))

interface Peca {
  profundidade: number
  desenhar: () => void
}

/** Monta todas as pecas do anel (fileiras, camarotes, cobertura, fachada) com a profundidade de cada uma. */
function pecasDaTigela(t: Tela, rng: Rng, tg: Tigela, cores: readonly string[]): Peca[] {
  const pecas: Peca[] = []
  for (let g = 0; g < 360; g += PASSO) {
    const g1 = g + PASSO
    const meio = g + PASSO / 2
    const { dx, dy, frente } = direcao(meio)
    const k = fatorAltura(frente)
    const n = Math.min(tg.faixas.length, tg.faixasEm ? tg.faixasEm(dx, dy) : tg.faixas.length)
    let d = 0
    let z = 0
    for (let i = 0; i < n; i++) {
      const f = tg.faixas[i]
      const d0 = d
      const d1 = d + f.prof
      const z0 = z * k
      const z1 = (z + f.subida) * k
      const [ax, ay] = contorno(tg, d0, g)
      const [bx, by] = contorno(tg, d0, g1)
      const [cx, cy] = contorno(tg, d1, g1)
      const [ex, ey] = contorno(tg, d1, g)
      const prof = (ax + bx + cx + ex) / 4 + (ay + by + cy + ey) / 4
      const fileira = i
      if (f.tipo === 'fileira') {
        const corAssento = tg.assento(fileira, meio)
        pecas.push({
          profundidade: prof,
          desenhar: () => {
            // degrau (so aparece no fundo, virado para quem olha)
            if (frente < 0.1) t.poligono([proj(ax, ay, z0), proj(bx, by, z0), proj(bx, by, z1), proj(ax, ay, z1)], tg.degrau)
            t.poligono([proj(ax, ay, z1), proj(bx, by, z1), proj(cx, cy, z1), proj(ex, ey, z1)], corAssento)
            if (rng.chance(tg.densidade)) {
              const [px, py] = proj((ax + bx) / 2, (ay + by) / 2, z1)
              const corpo = corTorcedor(rng, cores)
              t.px(px, py, corpo)
              t.px(px, py - 1, rng.escolher(PELES_TORCIDA))
            }
          },
        })
      } else {
        pecas.push({
          profundidade: prof,
          desenhar: () => {
            if (frente < 0.1) {
              t.poligono([proj(ax, ay, z0), proj(bx, by, z0), proj(bx, by, z1), proj(ax, ay, z1)], '#2a2d44')
              if (g % 6 === 0) t.linha(...proj(ax, ay, (z0 + z1) / 2), ...proj(bx, by, (z0 + z1) / 2), '#86c4ec')
            }
            t.poligono([proj(ax, ay, z1), proj(bx, by, z1), proj(cx, cy, z1), proj(ex, ey, z1)], '#5a5e70')
          },
        })
      }
      d = d1
      z += f.subida
    }
    const zTopo = z * k
    // fachada de fora: so na metade da frente, virada para quem olha
    if (frente > -0.05) {
      const [ax, ay] = contorno(tg, d, g)
      const [bx, by] = contorno(tg, d, g1)
      pecas.push({
        profundidade: (ax + bx) / 2 + (ay + by) / 2 + 0.5,
        desenhar: () => {
          for (let zz = 0; zz < zTopo; zz += 1) {
            const z1 = Math.min(zTopo, zz + 1)
            t.poligono([proj(ax, ay, zz), proj(bx, by, zz), proj(bx, by, z1), proj(ax, ay, z1)], tg.fachada(meio, zz, zTopo))
          }
        },
      })
    }
    // cobertura: anel por cima das fileiras de tras (na frente fica cortada)
    const cob = tg.cobertura
    if (cob && frente < 0.25 && (!tg.coberturaEm || tg.coberturaEm(dx, dy))) {
      const zc = (z + cob.altura) * k
      const dIn = d - cob.largura
      const [ax, ay] = contorno(tg, dIn, g)
      const [bx, by] = contorno(tg, dIn, g1)
      const [cx, cy] = contorno(tg, d + 1, g1)
      const [ex, ey] = contorno(tg, d + 1, g)
      pecas.push({
        profundidade: 1e6 + (ax + bx + ay + by),
        desenhar: () => {
          t.poligono([proj(ax, ay, zc), proj(bx, by, zc), proj(cx, cy, zc), proj(ex, ey, zc)], cob.cor)
          t.poligono([proj(ax, ay, zc - 1.5), proj(bx, by, zc - 1.5), proj(bx, by, zc), proj(ax, ay, zc)], cob.borda)
          if (cob.luzes && g % 9 === 0) {
            const [lx, ly] = proj(ax, ay, zc - 1.5)
            t.px(lx, ly + 1, '#fff8c0')
          }
        },
      })
    }
  }
  return pecas
}

// ---------------------------------------------------------------------------------------------
// As 7 formas
// ---------------------------------------------------------------------------------------------

const fileiras = (n: number, prof: number, subida: number): Faixa[] => Array.from({ length: n }, () => ({ tipo: 'fileira', prof, subida }))
const camarote = (prof: number, subida: number): Faixa => ({ tipo: 'camarote', prof, subida })

/** Mosaico de cadeiras azuis, amarelas e brancas por setor (Maracana). */
const MOSAICO_MARACANA = ['#2a5ab8', '#f0c830', '#f4f4f4', '#2a5ab8', '#3a9a48'] as const

function tigelaDe(esp: EstadioEspecial, cores: readonly string[]): Tigela {
  const c0 = cores[0] ?? '#d82020'
  const c1 = cores[1] ?? '#f4f4f4'
  const concreto = (f: number) => (f % 2 === 0 ? '#b0b0b8' : '#a0a0aa')
  switch (esp) {
    case 'maracana':
      return {
        a: 66,
        b: 46,
        expoente: 2.4,
        faixas: [...fileiras(5, 1.5, 2.3), camarote(2.5, 3), ...fileiras(7, 1.5, 2.4)],
        assento: (f, g) => ajustarCor(MOSAICO_MARACANA[Math.floor(g / 24) % MOSAICO_MARACANA.length], f % 2 === 0 ? 0 : -0.1),
        degrau: '#8a8e9e',
        fachada: (g, z, zt) => (Math.round(g / 3 + z * 0.6) % 4 === 0 ? '#a8acb8' : z > zt - 2 ? '#f4f4f4' : '#dfe3ea'),
        cobertura: { largura: 13, altura: 5, cor: '#f4f6fa', borda: '#a8b0c0', luzes: true },
        densidade: 0.95,
      }
    case 'mineirao':
      return {
        a: 66,
        b: 46,
        expoente: 2.3,
        faixas: [...fileiras(6, 1.5, 2.2), camarote(2, 2.5), ...fileiras(6, 1.5, 2.5)],
        assento: (f, g) => (Math.floor(g / 30) % 2 === 0 ? concreto(f) : ajustarCor('#e8c838', f % 2 ? -0.1 : 0)),
        degrau: '#7a7e8a',
        // os pilares do anel: concreto mais escuro a cada 10 graus, alargando em cima
        fachada: (g, z, zt) => (g % 10 < 3 + (z / Math.max(1, zt)) * 3 ? '#8a8a92' : '#c0c0c6'),
        cobertura: { largura: 12, altura: 4, cor: '#e4e8ee', borda: '#8a909c', luzes: true },
        densidade: 0.92,
      }
    case 'morumbis':
      return {
        a: 69,
        b: 48,
        expoente: 2,
        faixas: [...fileiras(6, 1.4, 2.3), camarote(2, 3.5), ...fileiras(6, 1.4, 2.6)],
        assento: (f, g) => {
          const setor = Math.floor(g / 20) % 3
          return setor === 0 ? concreto(f) : setor === 1 ? ajustarCor('#c82020', f % 2 ? -0.1 : 0) : ajustarCor('#f4f4f4', f % 2 ? -0.1 : 0)
        },
        degrau: '#6a6a74',
        // concreto aparente com nervuras verticais e dois aneis
        fachada: (g, z, zt) => (g % 4 === 0 || Math.abs(z - zt * 0.5) < 0.8 ? '#7a7a82' : '#a8a8ae'),
        densidade: 0.95,
      }
    case 'neoQuimica':
      return {
        a: 58,
        b: 40,
        expoente: 6,
        faixas: [...fileiras(6, 1.6, 2.3), camarote(2.5, 3.5), ...fileiras(7, 1.6, 2.6)],
        assento: (f) => (f % 3 === 0 ? '#e8eaee' : f % 3 === 1 ? '#c8ccd4' : '#3a3a44'),
        degrau: '#5a5e6a',
        // fachada de vidro com caixilhos brancos
        fachada: (g, z) => (g % 6 === 0 || Math.round(z) % 5 === 0 ? '#f4f6fa' : Math.round(z) % 5 < 2 ? '#86c4ec' : '#5a9ad0'),
        cobertura: { largura: 15, altura: 5, cor: '#f4f6fa', borda: '#14121a', luzes: true },
        densidade: 0.94,
      }
    case 'arenaMrv':
      return {
        a: 57,
        b: 39,
        expoente: 7,
        faixas: fileiras(14, 1.5, 2.6),
        assento: (f, g) => ((Math.floor(g / 15) + f) % 3 === 0 ? '#f4f4f4' : f % 2 === 0 ? '#2a2a30' : '#3a3a42'),
        degrau: '#4a4a52',
        // pele de triangulos preto e branco
        fachada: (g, z) => ((Math.floor(g / 3) + Math.floor(z / 3)) % 2 === 0 ? '#1a1a20' : z % 3 > g % 3 ? '#f4f4f4' : '#d0d0d8'),
        cobertura: { largura: 13, altura: 5, cor: '#2a2a32', borda: '#f4f4f4', luzes: true },
        densidade: 0.94,
      }
    case 'saoJanuario':
      return {
        a: 56,
        b: 38,
        expoente: 5,
        faixas: fileiras(9, 1.6, 2.3),
        // o lado de tras (social) mais alto, as cabeceiras mais baixas
        faixasEm: (dx) => (Math.abs(dx) > 0.82 ? 6 : 9),
        assento: (f) => (f % 2 === 0 ? '#c8c8cc' : '#b4b4ba'),
        degrau: '#7a7a82',
        fachada: (g, z) => (Math.round(z) % 6 === 5 ? '#14121a' : g % 9 === 0 ? '#e8e0c8' : '#f0ead8'),
        densidade: 0.9,
      }
    case 'oba':
      return {
        a: 54,
        b: 36,
        expoente: 9,
        faixas: fileiras(8, 1.8, 2.2),
        // arquibancada coberta so no lado de tras; nos outros, 4 fileiras de concreto
        faixasEm: (_dx, dy) => (dy < -0.8 ? 8 : 4),
        assento: (f, g) => (g > 225 && g < 315 ? ajustarCor(f % 2 ? c1 : c0, f % 2 ? -0.08 : 0) : concreto(f)),
        degrau: '#7a7a82',
        fachada: (g, z) => (z < 1.5 ? c0 : g % 12 < 6 ? '#f0f0f0' : ajustarCor(c0, 0.1)),
        cobertura: { largura: 6, altura: 5, cor: '#c8ccd4', borda: c0, luzes: false },
        coberturaEm: (_dx, dy) => dy < -0.8,
        densidade: 0.85,
      }
  }
}

/** Extras fora do anel, atras de tudo: sede social de Sao Januario e os pilares do Mineirao. */
function extrasDoFundo(t: Tela, esp: EstadioEspecial, tg: Tigela) {
  if (esp === 'saoJanuario') {
    // sede social neocolonial atras da arquibancada de tras: mais alta que ela, com arcos e telhado de barro
    const total = tg.faixas.reduce((s, f) => s + f.prof, 0)
    const yFrente = CENTRO_Y - tg.b - total - 1
    caixa(t, 12, yFrente - 9, 0, 76, 9, 30, { topo: '#b84a2a', esq: '#f0ead8', dir: '#d8d0b8' })
    // beiral e fileira de arcos na parte de cima (a que aparece por cima da arquibancada)
    t.linha(...proj(12, yFrente, 30), ...proj(88, yFrente, 30), '#7a2a18')
    for (let wx = 15; wx < 86; wx += 4) {
      const [x, y] = proj(wx, yFrente, 27)
      t.ret(x, y - 1, 2, 4, '#6a5a4a')
      t.px(x, y - 2, '#a89878')
    }
    // torre central com a cruz vermelha
    caixa(t, 44, yFrente - 8, 30, 12, 8, 10, { topo: '#b84a2a', esq: '#f0ead8', dir: '#d8d0b8' })
    const [cx, cy] = proj(50, yFrente, 36)
    t.ret(cx - 2, cy, 5, 1, '#c81818')
    t.ret(cx, cy - 2, 1, 5, '#c81818')
  }
  if (esp === 'mineirao') pilaresMineirao(t, tg, 'fundo')
}

/** Os pilares de concreto em volta do Mineirao: mais altos que o anel, alargando em cima. */
function pilaresMineirao(t: Tela, tg: Tigela, fase: 'fundo' | 'frente') {
  const total = tg.faixas.reduce((s, f) => s + f.prof, 0)
  const alturaAnel = tg.faixas.reduce((s, f) => s + f.subida, 0)
  for (let g = 0; g < 360; g += 12) {
    const { frente } = direcao(g)
    if ((fase === 'fundo') !== frente < 0) continue
    const [wx, wy] = contorno(tg, total + 0.5, g)
    const topo = (alturaAnel + 7) * fatorAltura(frente)
    const [x0, yb] = proj(wx, wy, 0)
    const [, yt] = proj(wx, wy, topo)
    for (let y = yt; y <= yb; y++) {
      const larg = y < yt + 5 ? 3 : 2
      t.ret(x0 - 1, y, larg, 1, y < yt + 1 ? '#e4e8ee' : '#8a8a92')
      t.px(x0 - 1 + larg, y, '#5a5a62')
    }
  }
}

function torresDeLuz(t: Tela, esp: EstadioEspecial, tg: Tigela, fase: 'fundo' | 'frente') {
  if (esp !== 'morumbis' && esp !== 'oba' && esp !== 'saoJanuario') return
  const total = tg.faixas.reduce((s, f) => s + f.prof, 0)
  const angulos = esp === 'morumbis' ? [165, 200, 245, 290, 335, 10] : [210, 330, 30, 150]
  for (const g of angulos) {
    const { frente } = direcao(g)
    if (esp === 'morumbis' && frente > 0.3) continue
    if ((fase === 'fundo') !== frente < 0) continue
    const [wx, wy] = contorno(tg, total + 1, g)
    const altura = esp === 'morumbis' ? 44 : 38
    const base = (esp === 'morumbis' ? 26 : 12) * fatorAltura(frente)
    const [x, y] = proj(wx, wy, base)
    t.ret(x, y - altura + 6, 1, altura - 6, '#5a5e70')
    t.ret(x - 3, y - altura, 7, 5, '#2a2d3a')
    for (let lx = 0; lx < 6; lx += 2) {
      t.px(x - 2 + lx, y - altura + 1, '#fff8c0')
      t.px(x - 2 + lx, y - altura + 3, '#fff8c0')
    }
  }
}

/**
 * Desenha o anel do estadio especial em duas fases: 'fundo' (antes do campo: o que fica atras dele)
 * e 'frente' (depois do campo: a metade da frente, baixa, e a fachada).
 */
export function desenharEspecialMaquete(t: Tela, esp: EstadioEspecial, cores: readonly string[], fase: 'fundo' | 'frente') {
  const tg = tigelaDe(esp, cores)
  const rng = criarRng(hashSeed('maquete-especial', esp, cores.join()))
  const pecas = pecasDaTigela(t, rng, tg, cores)
  // o campo fica no meio: o que esta atras dele (profundidade menor que a do centro) vai no fundo
  const meio = CENTRO_X + CENTRO_Y
  if (fase === 'fundo') extrasDoFundo(t, esp, tg)
  torresDeLuz(t, esp, tg, fase)
  const daFase = pecas.filter((p) => (p.profundidade >= 1e6 ? fase === 'fundo' : (p.profundidade < meio) === (fase === 'fundo')))
  daFase.sort((a, b) => a.profundidade - b.profundidade)
  for (const p of daFase) p.desenhar()
  if (fase === 'frente' && esp === 'mineirao') pilaresMineirao(t, tg, 'frente')
}

/** Ponto da beira de fora do anel no angulo (para obras e enfeites). */
export function pontoDoAnel(esp: EstadioEspecial, graus: number, z = 0): Ponto {
  const tg = tigelaDe(esp, ['#000000'])
  const total = tg.faixas.reduce((s, f) => s + f.prof, 0)
  const [wx, wy] = contorno(tg, total, graus)
  return proj(wx, wy, z)
}

