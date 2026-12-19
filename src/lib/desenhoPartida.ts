// Desenho da partida ao vivo em pixel art (Canvas 2D, resolucao baixa ampliada sem borrar).
// Campo de TV (o mandante ataca para a direita), torcida com as cores do mandante, clima e gramado
// do estadio. Os jogadores partem da vaga da formacao e o bloco do time acompanha a bola.
import type { Clima } from './estadio/clima'
import { distanciaCor } from './motor/amistoso'
import type { EmCampoPublico } from './motor/partida'
import type { ResultadoCobranca, Zona } from './motor/penaltis'
import type { Lado, Ponto } from './motor/tipos'
import { criarRng, hashSeed } from './prng'

export const LARGURA_CAMPO_TELA = 200
export const ALTURA_CAMPO_TELA = 132
const MX = 10
const MY = 14
const CW = LARGURA_CAMPO_TELA - MX * 2
const CH = ALTURA_CAMPO_TELA - MY - 10

export interface CenarioPartida {
  clima: Clima
  /** Nivel do gramado do mandante (1 a 5). */
  gramado: number
  /** Cores do uniforme em campo: [camisa, calcao] de cada time. */
  cores: [[string, string], [string, string]]
  seed: number
}

/** Camisas de goleiro possiveis: cada goleiro fica com a que mais se distingue dos dois times. */
const CAMISAS_GOLEIRO = ['#f8d030', '#202020', '#e040a0', '#ff8c1a', '#8bc34a', '#70b8f0', '#9c27b0'] as const

export function coresDosGoleiros(cores: CenarioPartida['cores']): [string, string] {
  const linha = [cores[0][0], cores[1][0]]
  const distante = (c: string, evitar: readonly string[]) => Math.min(...evitar.map((e) => distanciaCor(c, e)))
  const ordenadas = (evitar: readonly string[]) => [...CAMISAS_GOLEIRO].sort((a, b) => distante(b, evitar) - distante(a, evitar))
  const casa = ordenadas(linha)[0]
  const fora = ordenadas([...linha, casa])[0]
  return [casa, fora]
}

export interface JogadorNaTela {
  id: string
  time: Lado
  goleiro: boolean
  x: number
  y: number
}

/** Ponto do motor (x largura, y comprimento) -> pixel da tela (comprimento na horizontal). */
export function paraTela(p: Ponto): { x: number; y: number } {
  return { x: MX + (p.y / 100) * CW, y: MY + (p.x / 100) * CH }
}

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/**
 * Onde cada jogador aparece agora: a vaga da formacao, o bloco do time deslocado na direcao da bola,
 * o time com a bola subindo um pouco e o mais perto de cada lado indo na bola.
 */
export function posicoesNaTela(times: readonly [readonly EmCampoPublico[], readonly EmCampoPublico[]], bola: Ponto, posse: Lado, tique: number): JogadorNaTela[] {
  const lista: JogadorNaTela[] = []
  for (const l of [0, 1] as const) {
    const ativos = times[l].filter((p) => !p.expulso && !p.lesionado)
    const frente = l === 0 ? 1 : -1
    let maisPerto: JogadorNaTela | null = null
    let menorDist = Infinity
    for (const p of ativos) {
      const goleiro = p.vaga.posicao === 'GOL'
      const peso = goleiro ? 0.12 : 0.32
      const ritmo = hashSeed(p.id) % 100
      const balanco = Math.sin((tique + ritmo) * 0.9) * 1.2
      const y = p.ponto.y + (bola.y - 50) * peso + (posse === l ? 4 : -2) * frente * (goleiro ? 0 : 1)
      const x = p.ponto.x + (bola.x - p.ponto.x) * (goleiro ? 0.25 : 0.16) + balanco
      const j: JogadorNaTela = { id: p.id, time: l, goleiro, x: limitar(x, 3, 97), y: limitar(y, 2, 98) }
      lista.push(j)
      if (!goleiro) {
        const d = Math.hypot(j.x - bola.x, j.y - bola.y)
        if (d < menorDist) {
          menorDist = d
          maisPerto = j
        }
      }
    }
    // O mais perto da bola vai nela (quem tem a posse conduz; quem defende da o bote)
    if (maisPerto) {
      const alcance = posse === l ? 0.85 : 0.6
      maisPerto.x += (bola.x - maisPerto.x) * alcance
      maisPerto.y += (bola.y - maisPerto.y) * alcance
    }
  }
  return lista
}

/** Marca do penalti e linha do gol (coordenadas do motor) do gol da direita, onde a disputa acontece. */
const MARCA_PENALTI: Ponto = { x: 50, y: 89 }
const LINHA_DO_GOL = 99

/**
 * Disputa de penaltis: os dois times alinhados no meio-campo, o batedor da vez na marca, o goleiro
 * dele na linha do gol e o outro goleiro esperando na lateral da area.
 */
export function posicoesDaDisputa(times: readonly [readonly EmCampoPublico[], readonly EmCampoPublico[]], batedorId: string | null, ladoBatedor: Lado, tique: number): JogadorNaTela[] {
  const lista: JogadorNaTela[] = []
  for (const l of [0, 1] as const) {
    const ativos = times[l].filter((p) => !p.expulso && !p.lesionado)
    const linha = ativos.filter((p) => p.vaga.posicao !== 'GOL' && p.id !== batedorId)
    linha.forEach((p, i) => {
      const passo = linha.length > 1 ? 44 / (linha.length - 1) : 0
      // Cada time numa fileira, lado a lado no circulo central, com um balanco de quem esta nervoso
      const balanco = Math.sin((tique + (hashSeed(p.id) % 100)) * 0.7) * 0.4
      lista.push({ id: p.id, time: l, goleiro: false, x: 28 + passo * i + balanco, y: l === 0 ? 47 : 53 })
    })
    for (const p of ativos) {
      if (p.id === batedorId) lista.push({ id: p.id, time: l, goleiro: p.vaga.posicao === 'GOL', x: MARCA_PENALTI.x - 1, y: MARCA_PENALTI.y - 3 })
      else if (p.vaga.posicao === 'GOL') {
        const defende = l !== ladoBatedor
        lista.push({ id: p.id, time: l, goleiro: true, x: defende ? 50 : 16, y: defende ? LINHA_DO_GOL : 84 })
      }
    }
  }
  return lista
}

/** Onde a bola esta na disputa: na marca antes da cobranca, no canto escolhido depois dela. */
export function bolaDaDisputa(cobranca: { zona: Zona; resultado: ResultadoCobranca } | null): Ponto {
  if (!cobranca) return MARCA_PENALTI
  // Visto de tras do batedor que ataca para a direita, a esquerda dele e o alto da tela (x menor)
  const lado = cobranca.zona.startsWith('esq') ? -1 : cobranca.zona.startsWith('dir') ? 1 : 0
  if (cobranca.resultado === 'fora') return { x: 50 + (lado || 1) * 9, y: 100 }
  if (cobranca.resultado === 'defesa') return { x: 50 + lado * 3, y: 96 }
  if (cobranca.resultado === 'trave' || cobranca.resultado === 'travessao') return { x: 50 + (lado || 1) * 5, y: 97 }
  return { x: 50 + lado * 4, y: 100 }
}

function escurecer(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.round(((n >> 16) & 255) * f)
  const g = Math.round(((n >> 8) & 255) * f)
  const b = Math.round((n & 255) * f)
  return `rgb(${r},${g},${b})`
}

function px(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cor: string) {
  c.fillStyle = cor
  c.fillRect(Math.round(x), Math.round(y), w, h)
}

/** Circulo de 1 pixel de espessura sem suavizacao (ponto medio de Bresenham). */
function circulo(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, cor: string) {
  c.fillStyle = cor
  let x = r
  let y = 0
  let erro = 1 - r
  while (x >= y) {
    for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) c.fillRect(Math.round(cx + a), Math.round(cy + b), 1, 1)
    y++
    if (erro < 0) erro += 2 * y + 1
    else {
      x--
      erro += 2 * (y - x) + 1
    }
  }
}

function desenharGramado(c: CanvasRenderingContext2D, cen: CenarioPartida) {
  const noite = cen.clima.horario === 'noite'
  const claro = noite ? '#2f7a3a' : '#4caf50'
  const escuro = noite ? '#286a32' : '#43a047'
  for (let i = 0; i < 10; i++) px(c, MX + (i * CW) / 10, MY, Math.ceil(CW / 10), CH, i % 2 === 0 ? claro : escuro)
  // Gramado esburacado (niveis 1 e 2): falhas de terra fixas pelo estadio
  if (cen.gramado <= 2) {
    const rng = criarRng(hashSeed(cen.seed, 'buracos'))
    const n = cen.gramado === 1 ? 26 : 12
    for (let i = 0; i < n; i++) {
      const x = MX + 4 + rng.proximo() * (CW - 8)
      const y = MY + 2 + rng.proximo() * (CH - 4)
      px(c, x, y, 2 + rng.inteiro(0, 2), 1 + rng.inteiro(0, 1), noite ? '#5a4128' : '#8d6e47')
    }
  }
  const linha = noite ? '#d8e8d8' : '#f4fff4'
  c.fillStyle = linha
  // contorno e meio
  c.fillRect(MX, MY, CW, 1)
  c.fillRect(MX, MY + CH - 1, CW, 1)
  c.fillRect(MX, MY, 1, CH)
  c.fillRect(MX + CW - 1, MY, 1, CH)
  c.fillRect(MX + CW / 2, MY, 1, CH)
  circulo(c, MX + CW / 2, MY + CH / 2, 13, linha)
  px(c, MX + CW / 2 - 1, MY + CH / 2 - 1, 3, 3, linha)
  // grandes areas, pequenas areas e marca do penalti
  for (const lado of [0, 1]) {
    const x0 = lado === 0 ? MX : MX + CW - 1
    const dir = lado === 0 ? 1 : -1
    const area = [28, 64] as const
    const peq = [10, 32] as const
    for (const [prof, alt] of [area, peq]) {
      const top = MY + (CH - alt) / 2
      c.fillRect(Math.round(dir === 1 ? x0 : x0 - prof), Math.round(top), prof + 1, 1)
      c.fillRect(Math.round(dir === 1 ? x0 : x0 - prof), Math.round(top + alt), prof + 1, 1)
      c.fillRect(Math.round(x0 + dir * prof), Math.round(top), 1, alt + 1)
    }
    px(c, x0 + dir * 19, MY + CH / 2, 1, 1, linha)
    // gol com rede
    const gy = MY + CH / 2 - 9
    const gx = dir === 1 ? x0 - 6 : x0 + 1
    px(c, gx, gy, 6, 18, 'rgba(240,240,240,0.35)')
    for (let k = 0; k < 18; k += 3) px(c, gx, gy + k, 6, 1, 'rgba(255,255,255,0.55)')
    c.fillStyle = '#ffffff'
    c.fillRect(Math.round(gx), Math.round(gy), 6, 1)
    c.fillRect(Math.round(gx), Math.round(gy + 18), 6, 1)
  }
}

function desenharTorcida(c: CanvasRenderingContext2D, cen: CenarioPartida, tempo: number) {
  const noite = cen.clima.horario === 'noite'
  const rng = criarRng(hashSeed(cen.seed, 'torcida'))
  px(c, 0, 0, LARGURA_CAMPO_TELA, MY - 2, noite ? '#1a1630' : '#6d5a48')
  px(c, 0, MY - 2, LARGURA_CAMPO_TELA, 2, noite ? '#2a2540' : '#4b3b2e')
  px(c, 0, MY + CH, LARGURA_CAMPO_TELA, ALTURA_CAMPO_TELA - MY - CH, noite ? '#1e3a24' : '#3e8e41')
  const cores = [cen.cores[0][0], cen.cores[0][1], cen.cores[0][0], '#f1d3b0', '#8d5a3b', cen.cores[1][0]]
  const pulo = Math.floor(tempo / 260)
  for (let y = 1; y < MY - 3; y += 3) {
    for (let x = 1; x < LARGURA_CAMPO_TELA - 1; x += 2) {
      const cor = cores[rng.inteiro(0, cores.length - 1)]
      const salta = (x * 7 + y * 3 + pulo) % 11 === 0 ? -1 : 0
      px(c, x, y + salta, 1, 2, noite ? escurecer(cor, 0.55) : cor)
    }
  }
  // Placas de publicidade na beira do campo
  for (let x = 0; x < LARGURA_CAMPO_TELA; x += 20) px(c, x, MY + CH + 2, 18, 3, x % 40 === 0 ? '#f8d030' : '#f1e6c8')
}

function desenharJogador(c: CanvasRenderingContext2D, j: JogadorNaTela, cen: CenarioPartida, goleiros: readonly [string, string], tempo: number) {
  const { x, y } = paraTela({ x: j.x, y: j.y })
  const [camisa, calcao] = cen.cores[j.time]
  const corCamisa = j.goleiro ? goleiros[j.time] : camisa
  const passo = Math.floor(tempo / 160 + (hashSeed(j.id) % 4)) % 2
  px(c, x - 2, y + 2, 5, 1, 'rgba(0,0,0,0.28)') // sombra
  px(c, x - 1, y - 5, 2, 2, '#e0ac69') // cabeca
  px(c, x - 1, y - 6, 2, 1, '#3b2414') // cabelo
  px(c, x - 2, y - 3, 4, 3, corCamisa) // camisa
  px(c, x - 2, y - 3, 4, 1, escurecer(corCamisa, 0.8))
  px(c, x - 2, y, 4, 1, j.goleiro ? '#222222' : calcao) // calcao
  px(c, x - 2 + passo, y + 1, 1, 1, '#1d1d1d') // pernas
  px(c, x + 1 - passo, y + 1, 1, 1, '#1d1d1d')
}

function desenharClima(c: CanvasRenderingContext2D, cen: CenarioPartida, tempo: number) {
  const { tempo: t, horario } = cen.clima
  if (horario === 'entardecer') px(c, 0, 0, LARGURA_CAMPO_TELA, ALTURA_CAMPO_TELA, 'rgba(255,140,60,0.10)')
  if (horario === 'noite') {
    // refletores nos cantos
    for (const x of [6, LARGURA_CAMPO_TELA - 8]) {
      px(c, x, 1, 3, 2, '#fffbe0')
      px(c, x - 2, 3, 7, 1, 'rgba(255,251,224,0.5)')
    }
  }
  if (t === 'chuva' || t === 'chuvaPesada') {
    const n = t === 'chuva' ? 70 : 160
    const rng = criarRng(hashSeed(cen.seed, 'chuva'))
    const queda = tempo / 18
    for (let i = 0; i < n; i++) {
      const x0 = rng.proximo() * LARGURA_CAMPO_TELA
      const y0 = (rng.proximo() * ALTURA_CAMPO_TELA + queda * (1 + (i % 3) * 0.3)) % ALTURA_CAMPO_TELA
      px(c, x0 - y0 * 0.15, y0, 1, 3, 'rgba(200,220,255,0.55)')
    }
    px(c, 0, 0, LARGURA_CAMPO_TELA, ALTURA_CAMPO_TELA, t === 'chuvaPesada' ? 'rgba(40,60,90,0.22)' : 'rgba(40,60,90,0.1)')
  }
  if (t === 'neblina') px(c, 0, 0, LARGURA_CAMPO_TELA, ALTURA_CAMPO_TELA, 'rgba(230,235,240,0.38)')
  if (t === 'nublado') px(c, 0, 0, LARGURA_CAMPO_TELA, ALTURA_CAMPO_TELA, 'rgba(90,100,110,0.08)')
}

/** Desenha um quadro inteiro. `tempo` (ms) anima torcida, passadas e chuva. */
export function desenharPartida(c: CanvasRenderingContext2D, cen: CenarioPartida, jogadores: readonly JogadorNaTela[], bola: Ponto, alturaBola: number, tempo: number) {
  c.imageSmoothingEnabled = false
  desenharTorcida(c, cen, tempo)
  desenharGramado(c, cen)
  const ordenados = [...jogadores].sort((a, b) => a.x - b.x)
  const goleiros = coresDosGoleiros(cen.cores)
  for (const j of ordenados) desenharJogador(c, j, cen, goleiros, tempo)
  const b = paraTela(bola)
  px(c, b.x - 1, b.y + 1, 3, 1, 'rgba(0,0,0,0.35)')
  px(c, b.x - 1, b.y - 1 - alturaBola, 2, 2, '#ffffff')
  px(c, b.x, b.y - alturaBola, 1, 1, '#555555')
  desenharClima(c, cen, tempo)
}
