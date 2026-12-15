// Fogos de artificio em pixel art da Cerimonia de Fundacao (logica pura; o desenho fica em
// componentes/FogosPixel.tsx). Coordenadas em "pixels grandes" de uma tela de baixa resolucao,
// tempo em segundos. Os foguetes saem de baixo, sobem e estouram em faiscas nas cores do clube.
import { criarRng, hashSeed } from './prng'

export interface Faisca {
  x: number
  y: number
  vx: number
  vy: number
  /** Segundos de vida que restam. */
  vida: number
  vidaTotal: number
  cor: string
  /** Foguete subindo (antes do estouro) ou faisca do estouro. */
  foguete: boolean
  /** Clarao do estouro (bola de luz que dura um instante). */
  clarao: boolean
  /** Altura em que o foguete estoura. */
  alvoY: number
  /** Cores das faiscas quando o foguete estourar. */
  cores: readonly string[]
}

export interface Lancamento {
  /** Segundo em que o foguete sai. */
  t: number
  x: number
  alvoY: number
  cores: readonly string[]
}

export interface EstadoFogos {
  tempo: number
  largura: number
  altura: number
  pendentes: Lancamento[]
  faiscas: Faisca[]
  semente: number
}

export const GRAVIDADE = 26
const ARRASTO = 1.6
const FAISCAS_POR_ESTOURO = 32
const DURACAO_CLARAO = 0.12
const VELOCIDADE_FOGUETE = 150
export const DURACAO_FOGOS = 7

/**
 * Programa os foguetes: espalhados na largura, estourando no terco de cima da tela, alternando
 * as cores do clube. Mesma semente = mesmo show (Regra R2).
 */
export function planejarFogos(semente: number, largura: number, altura: number, cores: readonly string[], quantidade = 9): Lancamento[] {
  const rng = criarRng(semente)
  const paleta = cores.length ? cores : ['#f8d030']
  const lancamentos: Lancamento[] = []
  for (let i = 0; i < quantidade; i++) {
    // faixas da largura embaralhadas: os estouros nao se amontoam num lado so
    const faixa = (i * 5) % quantidade
    const x = Math.round(((faixa + 0.2 + rng.proximo() * 0.6) / quantidade) * largura)
    const a = paleta[i % paleta.length]
    const b = paleta[(i + 1) % paleta.length]
    lancamentos.push({
      t: 0.15 + i * 0.55 + rng.proximo() * 0.25,
      x,
      alvoY: Math.round(altura * (0.12 + rng.proximo() * 0.25)),
      cores: a === b ? [a] : [a, b],
    })
  }
  return lancamentos
}

export function iniciarFogos(semente: number, largura: number, altura: number, cores: readonly string[]): EstadoFogos {
  return { tempo: 0, largura, altura, pendentes: planejarFogos(semente, largura, altura, cores), faiscas: [], semente }
}

function estourar(f: Faisca, rng: ReturnType<typeof criarRng>): Faisca[] {
  // Estouro "peonia": clarao no centro + anel de fora (1a cor) + anel de dentro (2a cor)
  const novas: Faisca[] = [
    { ...f, vx: 0, vy: 0, vida: DURACAO_CLARAO, vidaTotal: DURACAO_CLARAO, cor: '#fff8d0', foguete: false, clarao: true },
  ]
  const aneis = [
    { n: FAISCAS_POR_ESTOURO, velocidade: 40, cor: f.cores[0] },
    { n: Math.round(FAISCAS_POR_ESTOURO / 2), velocidade: 21, cor: f.cores[f.cores.length - 1] },
  ]
  const giro = rng.proximo() * Math.PI
  for (const anel of aneis) {
    for (let i = 0; i < anel.n; i++) {
      const angulo = giro + (i / anel.n) * Math.PI * 2
      const velocidade = anel.velocidade * (0.94 + rng.proximo() * 0.12)
      const vida = 1.2 + rng.proximo() * 0.5
      novas.push({
        x: f.x,
        y: f.y,
        vx: Math.cos(angulo) * velocidade,
        vy: Math.sin(angulo) * velocidade,
        vida,
        vidaTotal: vida,
        cor: anel.cor,
        foguete: false,
        clarao: false,
        alvoY: f.alvoY,
        cores: f.cores,
      })
    }
  }
  return novas
}

/**
 * Avanca o show em dt segundos. Devolve quantos foguetes sairam e estouraram neste passo
 * (para o som acompanhar o desenho).
 */
export function avancarFogos(estado: EstadoFogos, dt: number): { lancados: number; estouros: number } {
  const passo = Math.min(Math.max(dt, 0), 0.1)
  estado.tempo += passo
  const rng = criarRng(hashSeed(estado.semente, Math.round(estado.tempo * 1000)))
  let lancados = 0
  let estouros = 0

  while (estado.pendentes.length && estado.pendentes[0].t <= estado.tempo) {
    const l = estado.pendentes.shift() as Lancamento
    lancados++
    const subida = (estado.altura - l.alvoY) / VELOCIDADE_FOGUETE
    estado.faiscas.push({
      x: l.x,
      y: estado.altura,
      vx: (rng.proximo() - 0.5) * 6,
      vy: -VELOCIDADE_FOGUETE,
      vida: subida + 1,
      vidaTotal: subida + 1,
      cor: '#f8d030',
      foguete: true,
      clarao: false,
      alvoY: l.alvoY,
      cores: l.cores,
    })
  }

  const vivas: Faisca[] = []
  for (const f of estado.faiscas) {
    if (f.foguete) {
      f.x += f.vx * passo
      f.y += f.vy * passo
      if (f.y <= f.alvoY) {
        estouros++
        vivas.push(...estourar(f, rng))
      } else vivas.push(f)
      continue
    }
    const freio = Math.exp(-ARRASTO * passo)
    f.vx *= freio
    f.vy = f.vy * freio + GRAVIDADE * passo
    f.x += f.vx * passo
    f.y += f.vy * passo
    f.vida -= passo
    if (f.vida > 0 && f.y < estado.altura + 2) vivas.push(f)
  }
  estado.faiscas = vivas
  return { lancados, estouros }
}

/** O show acabou: nada mais para sair nem para cair. */
export function fogosAcabaram(estado: EstadoFogos): boolean {
  return estado.pendentes.length === 0 && estado.faiscas.length === 0
}

/**
 * Faisca piscando no fim da vida (o brilho que se apaga em fogos de verdade).
 * Retorna false nos quadros em que ela some.
 */
export function faiscaAcesa(f: Faisca, tempo: number): boolean {
  if (f.foguete || f.clarao) return true
  const resto = f.vida / f.vidaTotal
  if (resto > 0.35) return true
  return Math.floor(tempo * 18 + f.x) % 2 === 0
}
