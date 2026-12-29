// Radar da transmissao: o campo inteiro visto de cima, pequeno, no canto da tela (como nas transmissoes
// de TV), com os 22 na posicao exata da coreografia. Tambem guarda a posicao media de cada jogador ao longo
// do jogo, para o "Radar 2D de posicionamento" do Stats ao Vivo.
import type { Lado } from '../motor/tipos'
import type { QuadroTransmissao } from './coreografia'
import { AREA, COMPRIMENTO, LARGURA, MEIO_GOL, MEIO_X, MEIO_Z, PEQUENA_AREA, RAIO_CIRCULO } from './geometria'

export interface CoresRadar {
  /** Cor da camisa de cada time (#rrggbb). */
  times: readonly [string, string]
  /** Destaque do time do tecnico (anel em volta). */
  humano: Lado
}

/** Proporcao do radar (comprimento / largura do campo). */
export const PROPORCAO_RADAR = COMPRIMENTO / LARGURA

/** Desenha as linhas do campo num retangulo (x, y, w, h) do canvas. */
export function desenharCampoRadar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const sx = w / COMPRIMENTO
  const sz = h / LARGURA
  ctx.fillStyle = 'rgba(18, 74, 34, 0.82)'
  ctx.fillRect(x, y, w, h)
  // Faixas do gramado
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'
  for (let i = 0; i < 10; i += 2) ctx.fillRect(x + (i * w) / 10, y, w / 10, h)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.lineWidth = Math.max(1, Math.round(w / 160))
  const r = (ax: number, az: number, bw: number, bh: number) => ctx.strokeRect(Math.round(x + ax * sx) + 0.5, Math.round(y + az * sz) + 0.5, Math.round(bw * sx), Math.round(bh * sz))
  r(0, 0, COMPRIMENTO, LARGURA)
  ctx.beginPath()
  ctx.moveTo(Math.round(x + MEIO_X * sx) + 0.5, y)
  ctx.lineTo(Math.round(x + MEIO_X * sx) + 0.5, y + h)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(x + MEIO_X * sx, y + MEIO_Z * sz, RAIO_CIRCULO * sx, RAIO_CIRCULO * sz, 0, 0, Math.PI * 2)
  ctx.stroke()
  for (const lado of [0, 1] as const) {
    const fundo = (a: number) => (lado === 0 ? 0 : COMPRIMENTO - a)
    r(fundo(AREA.fundo), MEIO_Z - AREA.meiaLargura, AREA.fundo, AREA.meiaLargura * 2)
    r(fundo(PEQUENA_AREA.fundo), MEIO_Z - PEQUENA_AREA.meiaLargura, PEQUENA_AREA.fundo, PEQUENA_AREA.meiaLargura * 2)
    // Gol
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    const gx = lado === 0 ? x - 2 : x + w
    ctx.fillRect(gx, y + (MEIO_Z - MEIO_GOL) * sz, 2, MEIO_GOL * 2 * sz)
  }
}

/** Desenha o radar ao vivo: campo, 22 jogadores (o time do tecnico com anel), arbitro e bola. */
export function desenharRadar(ctx: CanvasRenderingContext2D, q: QuadroTransmissao, cores: CoresRadar, w: number, h: number, destaque: string | null = null) {
  ctx.clearRect(0, 0, w, h)
  const borda = Math.max(2, Math.round(w / 90))
  const cx = borda
  const cy = borda
  const cw = w - borda * 2
  const ch = h - borda * 2
  desenharCampoRadar(ctx, cx, cy, cw, ch)
  const sx = cw / COMPRIMENTO
  const sz = ch / LARGURA
  const raio = Math.max(2.5, cw / 70)
  const ponto = (px: number, pz: number) => ({ x: cx + Math.min(COMPRIMENTO + 1, Math.max(-1, px)) * sx, y: cy + Math.min(LARGURA + 1, Math.max(-1, pz)) * sz })
  // Arbitro
  const a = ponto(q.arbitro.x, q.arbitro.z)
  ctx.fillStyle = '#111111'
  ctx.fillRect(a.x - raio * 0.6, a.y - raio * 0.6, raio * 1.2, raio * 1.2)
  // Primeiro o rival, depois o time do tecnico por cima
  const ordem = [...q.jogadores].sort((j1, j2) => (j1.time === cores.humano ? 1 : 0) - (j2.time === cores.humano ? 1 : 0))
  for (const j of ordem) {
    const p = ponto(j.x, j.z)
    ctx.beginPath()
    ctx.arc(p.x, p.y, raio, 0, Math.PI * 2)
    ctx.fillStyle = cores.times[j.time]
    ctx.fill()
    ctx.lineWidth = Math.max(1, raio / 2.5)
    ctx.strokeStyle = j.time === cores.humano ? '#ffffff' : '#111111'
    ctx.stroke()
    if (j.goleiro) {
      ctx.fillStyle = j.time === cores.humano ? '#ffffff' : '#111111'
      ctx.fillRect(p.x - raio * 0.3, p.y - raio * 0.3, raio * 0.6, raio * 0.6)
    }
    if (j.id === destaque) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, raio * 2.6, 0, Math.PI * 2)
      ctx.strokeStyle = '#ffd23f'
      ctx.lineWidth = Math.max(1.5, raio / 1.6)
      ctx.stroke()
    }
    if (j.id === q.portador) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, raio * 1.9, 0, Math.PI * 2)
      ctx.strokeStyle = '#ffd23f'
      ctx.lineWidth = Math.max(1, raio / 2)
      ctx.stroke()
    }
  }
  // Bola (mais alta = um pouco maior)
  const b = ponto(q.bola.x, q.bola.z)
  const rb = raio * (0.7 + Math.min(0.6, q.bola.y / 8))
  ctx.beginPath()
  ctx.arc(b.x, b.y, rb, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = Math.max(1, rb / 2.2)
  ctx.strokeStyle = '#111111'
  ctx.stroke()
}

export interface PosicaoMedia {
  id: string
  time: Lado
  x: number
  z: number
  goleiro: boolean
  /** Segundos de jogo somados (quem entrou depois tem menos). */
  segundos: number
}

/** Soma as posicoes da transmissao, pesadas pelo tempo de jogo, para mostrar onde cada um jogou de verdade. */
export class MediaDePosicoes {
  private soma = new Map<string, PosicaoMedia>()

  /** Soma um quadro que ficou `dt` segundos (no tempo do jogo) na tela. */
  somar(q: QuadroTransmissao, dt: number) {
    if (dt <= 0) return
    for (const j of q.jogadores) {
      // Fora do campo (entrando ou saindo numa troca) nao conta
      if (j.x < 0 || j.x > COMPRIMENTO || j.z < 0 || j.z > LARGURA) continue
      const s = this.soma.get(j.id)
      if (s) {
        s.x += j.x * dt
        s.z += j.z * dt
        s.segundos += dt
      } else this.soma.set(j.id, { id: j.id, time: j.time, x: j.x * dt, z: j.z * dt, goleiro: j.goleiro, segundos: dt })
    }
  }

  /** Posicao media de cada jogador (em metros da transmissao). */
  medias(): PosicaoMedia[] {
    return [...this.soma.values()].map((s) => ({ ...s, x: s.x / s.segundos, z: s.z / s.segundos }))
  }

  limpar() {
    this.soma.clear()
  }
}

const CHAVE_RADAR = 'camisapesada_radar'

/** O radar comeca ligado; a escolha do tecnico fica salva no navegador. */
export function radarLigado(): boolean {
  try {
    return localStorage.getItem(CHAVE_RADAR) !== '0'
  } catch {
    return true
  }
}

export function salvarRadar(ligado: boolean) {
  try {
    localStorage.setItem(CHAVE_RADAR, ligado ? '1' : '0')
  } catch {
    // Navegador sem armazenamento (aba anonima restrita): vale so nesta tela
  }
}

export interface BlocoDoTime {
  /** x (metros) da linha defensiva (ultimo jogador de linha) e do jogador mais avancado. */
  xDefesa: number
  xAtaque: number
  /** Distancia da linha defensiva ate o proprio gol. */
  linhaDoGol: number
  /** Comprimento do bloco (da defesa ao ataque). */
  comprimento: number
}

/** Linha defensiva e tamanho do bloco de um time agora (Visao Tatica). O mandante defende o gol da esquerda (no 2o tempo, o da direita). */
export function blocoDoTime(q: QuadroTransmissao, time: Lado): BlocoDoTime | null {
  const xs = q.jogadores.filter((j) => j.time === time && !j.goleiro && j.x >= 0 && j.x <= COMPRIMENTO).map((j) => j.x)
  if (xs.length < 3) return null
  const defendeEsquerda = (time === 0) !== (q.trocado === true)
  const xDefesa = defendeEsquerda ? Math.min(...xs) : Math.max(...xs)
  const xAtaque = defendeEsquerda ? Math.max(...xs) : Math.min(...xs)
  return { xDefesa, xAtaque, linhaDoGol: defendeEsquerda ? xDefesa : COMPRIMENTO - xDefesa, comprimento: Math.abs(xAtaque - xDefesa) }
}
