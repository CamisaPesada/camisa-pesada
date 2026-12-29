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
  /** Formato do estouro deste foguete. */
  tipo?: TipoEstouro
  /** Purpurina: pisca a vida toda (crisantemo). */
  cintila?: boolean
  /** Freio no ar e gravidade proprios (o salgueiro cai devagar, como chuva de ouro). */
  arrasto?: number
  gravidade?: number
}

/**
 * Formatos do estouro (redesenho de 2026-12-29, teste dos amigos: "fogos de artificio zoado na vitoria"; antes
 * so havia a peonia): peonia (dois aneis cheios), salgueiro (chuva de ouro que cai devagar), crisantemo (anel
 * com purpurina que pisca) e anel (um circulo fino e nitido).
 */
export type TipoEstouro = 'peonia' | 'salgueiro' | 'crisantemo' | 'anel'
const ORDEM_DOS_TIPOS: readonly TipoEstouro[] = ['peonia', 'crisantemo', 'anel', 'salgueiro', 'peonia', 'anel', 'crisantemo', 'salgueiro', 'peonia']
const OURO = '#f8d030'
const PURPURINA = ['#fff8d0', '#ffffff', '#f8d030'] as const

export interface Lancamento {
  /** Segundo em que o foguete sai. */
  t: number
  x: number
  alvoY: number
  cores: readonly string[]
  tipo?: TipoEstouro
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
  // Os 3 ultimos saem quase juntos: o gran finale
  const finale = Math.min(3, Math.max(0, quantidade - 3))
  for (let i = 0; i < quantidade; i++) {
    // faixas da largura embaralhadas: os estouros nao se amontoam num lado so
    const faixa = (i * 5) % quantidade
    const x = Math.round(((faixa + 0.2 + rng.proximo() * 0.6) / quantidade) * largura)
    const a = paleta[i % paleta.length]
    const b = paleta[(i + 1) % paleta.length]
    const noFinale = i >= quantidade - finale
    const t = noFinale ? 0.15 + (quantidade - finale) * 0.55 + 0.35 + (i - (quantidade - finale)) * 0.12 : 0.15 + i * 0.55 + rng.proximo() * 0.25
    lancamentos.push({
      t,
      x,
      alvoY: Math.round(altura * (0.12 + rng.proximo() * 0.25)),
      cores: a === b ? [a] : [a, b],
      tipo: noFinale ? 'peonia' : ORDEM_DOS_TIPOS[i % ORDEM_DOS_TIPOS.length],
    })
  }
  return lancamentos
}

export function iniciarFogos(semente: number, largura: number, altura: number, cores: readonly string[]): EstadoFogos {
  return { tempo: 0, largura, altura, pendentes: planejarFogos(semente, largura, altura, cores), faiscas: [], semente }
}

function faisca(f: Faisca, angulo: number, velocidade: number, vida: number, cor: string, extra: Partial<Faisca> = {}): Faisca {
  return { x: f.x, y: f.y, vx: Math.cos(angulo) * velocidade, vy: Math.sin(angulo) * velocidade, vida, vidaTotal: vida, cor, foguete: false, clarao: false, alvoY: f.alvoY, cores: f.cores, ...extra }
}

function estourar(f: Faisca, rng: ReturnType<typeof criarRng>): Faisca[] {
  const novas: Faisca[] = [
    { ...f, vx: 0, vy: 0, vida: DURACAO_CLARAO, vidaTotal: DURACAO_CLARAO, cor: '#fff8d0', foguete: false, clarao: true },
  ]
  const giro = rng.proximo() * Math.PI
  const a = f.cores[0]
  const b = f.cores[f.cores.length - 1]
  const anel = (n: number, velocidade: number, cor: (i: number) => string, vida: () => number, extra: Partial<Faisca> = {}) => {
    for (let i = 0; i < n; i++) novas.push(faisca(f, giro + (i / n) * Math.PI * 2, velocidade * (0.94 + rng.proximo() * 0.12), vida(), cor(i), extra))
  }
  switch (f.tipo ?? 'peonia') {
    case 'salgueiro':
      // Chuva de ouro: sai devagar, quase sem freio, e cai pendurada (rastro comprido)
      anel(FAISCAS_POR_ESTOURO + 8, 30, (i) => (i % 5 === 0 ? a : OURO), () => 1.5 + rng.proximo() * 0.4, { arrasto: 0.9, gravidade: GRAVIDADE * 0.75 })
      break
    case 'crisantemo':
      // Anel da cor do clube com purpurina que pisca por dentro
      anel(FAISCAS_POR_ESTOURO, 38, () => a, () => 1.2 + rng.proximo() * 0.4)
      anel(Math.round(FAISCAS_POR_ESTOURO * 0.6), 24, (i) => PURPURINA[i % PURPURINA.length], () => 1 + rng.proximo() * 0.6, { cintila: true })
      break
    case 'anel':
      // Circulo fino e nitido, as duas cores alternadas, e um miolo pequeno
      anel(FAISCAS_POR_ESTOURO - 4, 42, (i) => (i % 2 ? a : b), () => 1.1 + rng.proximo() * 0.3, { arrasto: 2.2 })
      anel(8, 9, () => '#fff8d0', () => 0.6 + rng.proximo() * 0.2)
      break
    default:
      // Peonia: anel de fora (1a cor) + anel de dentro (2a cor)
      anel(FAISCAS_POR_ESTOURO, 40, () => a, () => 1.2 + rng.proximo() * 0.5)
      anel(Math.round(FAISCAS_POR_ESTOURO / 2), 21, () => b, () => 1.2 + rng.proximo() * 0.5)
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
      tipo: l.tipo,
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
      } else {
        vivas.push(f)
        // Rastro de faiscas douradas na subida
        if (rng.proximo() < passo * 40) vivas.push({ ...f, vx: (rng.proximo() - 0.5) * 8, vy: 12 + rng.proximo() * 10, vida: 0.3, vidaTotal: 0.3, cor: '#f8a830', foguete: false })
      }
      continue
    }
    const freio = Math.exp(-(f.arrasto ?? ARRASTO) * passo)
    f.vx *= freio
    f.vy = f.vy * freio + (f.gravidade ?? GRAVIDADE) * passo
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
  // Purpurina pisca a vida toda, cada uma no seu ritmo
  if (f.cintila) return Math.floor(tempo * 14 + f.vx * 3) % 3 !== 0
  const resto = f.vida / f.vidaTotal
  if (resto > 0.35) return true
  return Math.floor(tempo * 18 + f.x) % 2 === 0
}
