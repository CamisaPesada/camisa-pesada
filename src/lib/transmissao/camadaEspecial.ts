// CAMADA DOS EVENTOS ESPECIAIS (MatchOverlayLayer): tudo que os Eventos Aleatorios de Partida desenham
// por cima da transmissao, no mesmo lugar para a cena 3D e para o campo 2D de reserva:
//  * fumaca dos sinalizadores cobrindo 60% de cada metade (escondendo bola e jogadores);
//  * o Flavio Bubassauro (dinossauro verde de terno e gravata, personagem original do jogo) entrando
//    na neblina antes do apito e sumindo;
//  * apagao do refletor: campo 80% escuro, so as linhas (neon) e a bola brilhando aparecem;
//  * cachorro caramelo correndo pelo campo com os jogadores correndo em circulo atras dele (e, com a
//    Bencao, o xixi na trave do tecnico).
// So desenha: nao muda nada do jogo. Os pontos sao do campo em metros (geometria.ts).
import { EVENTOS_ESPECIAIS } from '../motor/eventosEspeciais'
import type { QuadroTransmissao } from './coreografia'
import { AREA, COMPRIMENTO, LARGURA, MEIO_GOL, MEIO_X, MEIO_Z, PEQUENA_AREA, RAIO_CIRCULO, limitar, type Vec } from './geometria'

export interface EfeitoVisualEspecial {
  fumaca: boolean
  escuro: boolean
  /** So o Laboratorio liga: o show do caramelo no relogio real. No jogo, o cachorro vem da parada do quadro. */
  caramelo: boolean
  bubassauro: boolean
  /** Bencao do Caramelo: x da linha do gol do tecnico (o cachorro faz xixi na trave dele). null = sem bencao. */
  golDaBencao: number | null
  /** A trave abencoada ainda vale (a poca fica la). */
  bencaoValendo: boolean
}

export const SEM_EFEITO: EfeitoVisualEspecial = { fumaca: false, escuro: false, caramelo: false, bubassauro: false, golDaBencao: null, bencaoValendo: false }

/** Projeta um ponto do campo (metros) na tela; visivel = esta na frente da camera. */
export type Projetar = (x: number, y: number, z: number) => { x: number; y: number; visivel: boolean }

// ---------------------------------------------------------------- sprites em pixel art (originais)

/** Cachorro caramelo (vira-lata brasileiro), 2 quadros de corrida, olhando para a direita. */
/** Fases do show do caramelo (0 a 1): fim da entrada e fim do xixi (sem Bencao nao ha xixi). */
function fasesDoShow(comBencao: boolean): { fimEntrada: number; fimXixi: number } {
  const B = EVENTOS_ESPECIAIS.caramelo.bencao
  return comBencao ? { fimEntrada: B.chegaNaTrave, fimXixi: B.fimDoXixi } : { fimEntrada: 0.12, fimXixi: 0.12 }
}

const CACHORRO: readonly (readonly string[])[] = [
  [
    '..............dd..',
    '.............dccd.',
    '............cckccc',
    '............cccwwk',
    'd...........ccwwp.',
    '.d.........cccc...',
    '..dccccccccccc....',
    '..cccccccccccc....',
    '..ccwwwwwwcccc....',
    '..cc.c....cc.c....',
    '..dd.d....dd.d....',
  ],
  [
    '..............dd..',
    '.............dccd.',
    '............cckccc',
    '............cccwwk',
    '.d..........ccwwp.',
    'd..........cccc...',
    '..dccccccccccc....',
    '..cccccccccccc....',
    '..ccwwwwwwcccc....',
    '...cc......cc.....',
    '...dd......dd.....',
  ],
]
const CORES_CACHORRO: Readonly<Record<string, string>> = { c: '#c98a3e', d: '#8a5224', w: '#f2e4c8', k: '#1a1410', p: '#e8708a' }

/** Flavio Bubassauro: dinossauro verde de terno preto, camisa branca e gravata vermelha. */
const BUBASSAURO: readonly string[] = [
  '....gggg......',
  '...gggggg.....',
  '...gkggggggg..',
  '...gggggggggg.',
  '...gggllllll..',
  '....gggggg....',
  '.....gwwg.....',
  '...bbwwrwbb...',
  '..bbbbwrwbbb..',
  '..bbbbwrwbbb..',
  '.gbbbbbrbbbbg.',
  '..bbbbbbbbbb..',
  '..bbbbbbbbbb.g',
  '...bbbb.bbb.gg',
  '...bbb..bbbgg.',
  '...kkk..kkk...',
]
const CORES_BUBASSAURO: Readonly<Record<string, string>> = { g: '#3c9a4a', l: '#9ad46a', k: '#141414', w: '#f4f4f4', r: '#d02a2a', b: '#22242c' }

function desenharSprite(c: CanvasRenderingContext2D, mapa: readonly string[], cores: Readonly<Record<string, string>>, x: number, y: number, px: number, espelhar: boolean, alfa = 1) {
  const w = mapa[0].length
  const lado = Math.max(1, Math.round(px))
  c.save()
  c.globalAlpha *= alfa
  for (let r = 0; r < mapa.length; r++) {
    const linha = mapa[r]
    for (let i = 0; i < w; i++) {
      const cor = cores[linha[espelhar ? w - 1 - i : i]]
      if (!cor) continue
      c.fillStyle = cor
      c.fillRect(Math.round(x + i * lado), Math.round(y + r * lado), lado, lado)
    }
  }
  c.restore()
}

// ---------------------------------------------------------------- fumaca

interface Nuvem {
  x: number
  z: number
  r: number
  fase: number
  cor: string
}

/** Nuvens fixas (deterministicas) cobrindo 60% de cada metade, a partir da linha de fundo. */
function nuvensDaFumaca(): Nuvem[] {
  const lista: Nuvem[] = []
  const fundo = MEIO_X * 0.6
  let i = 0
  for (const lado of [0, 1]) {
    for (let x = 2.5; x < fundo; x += 5.5) {
      for (let z = 3; z < LARGURA; z += 7) {
        i++
        const tom = i % 11 === 0 ? 'rgba(236,96,84,0.42)' : i % 13 === 0 ? 'rgba(110,210,120,0.38)' : i % 3 === 0 ? 'rgba(206,208,214,0.62)' : 'rgba(232,232,236,0.58)'
        lista.push({ x: lado === 0 ? x : COMPRIMENTO - x, z, r: 5.2 + ((i * 37) % 10) / 6, fase: (i * 1.7) % 6.28, cor: tom })
      }
    }
  }
  return lista
}

// ---------------------------------------------------------------- camada

export class CamadaEspecial {
  private efeito: EfeitoVisualEspecial = SEM_EFEITO
  /** Tempo do jogo (para com o jogo pausado): o cachorro corre nele, junto com os jogadores. */
  private tempo = 0
  /** Tempo real (anda mesmo com o jogo pausado ou com um aviso aberto): fumaca, escuro e Bubassauro. */
  private relogio = 0
  private ultimoReal: number | null = null
  /** Opacidade atual de cada efeito (entram e saem devagar). */
  private nivelFumaca = 0
  private nivelEscuro = 0
  /** So no Laboratorio: o show do caramelo comeca no relogio real (no jogo, quem manda e a parada do quadro). */
  private inicioDemoCaramelo: number | null = null
  /** Progresso (0 a 1) do show do caramelo neste quadro; null = sem cachorro em campo. */
  private showCaramelo: number | null = null
  private inicioBubassauro: number | null = null
  private nuvens = nuvensDaFumaca()
  private offscreen: HTMLCanvasElement | null = null

  definir(e: EfeitoVisualEspecial | null) {
    const novo = e ?? SEM_EFEITO
    if (novo.caramelo && !this.efeito.caramelo) this.inicioDemoCaramelo = this.relogio
    if (!novo.caramelo) this.inicioDemoCaramelo = null
    if (novo.bubassauro && !this.efeito.bubassauro) this.inicioBubassauro = this.relogio
    this.efeito = novo
  }

  /**
   * dt = segundos de jogo desde o ultimo quadro (0 com o jogo pausado).
   * agoraMs = relogio real (performance.now()); a fumaca e o escuro entram mesmo com o jogo parado,
   * por exemplo enquanto o tecnico decide o que fazer no apagao.
   */
  atualizar(dt: number, agoraMs: number = performance.now()) {
    this.tempo += dt
    const real = this.ultimoReal === null ? 0 : Math.min(0.1, Math.max(0, (agoraMs - this.ultimoReal) / 1000))
    this.ultimoReal = agoraMs
    this.relogio += real
    const ir = (v: number, alvo: number, vel: number) => (v < alvo ? Math.min(alvo, v + real * vel) : Math.max(alvo, v - real * vel))
    this.nivelFumaca = ir(this.nivelFumaca, this.efeito.fumaca ? 1 : 0, 0.6)
    this.nivelEscuro = ir(this.nivelEscuro, this.efeito.escuro ? 1 : 0, 2.5)
  }

  /** Ha algo para desenhar (para a tela nao gastar tempo a toa). */
  ativa(): boolean {
    return this.nivelFumaca > 0 || this.nivelEscuro > 0 || this.showCaramelo !== null || this.bubassauroVisivel() || this.efeito.bencaoValendo
  }

  private bubassauroVisivel() {
    return this.inicioBubassauro !== null && this.relogio - this.inicioBubassauro < 4.5
  }

  /**
   * Progresso do show do caramelo: no jogo vem da parada do quadro (o jogo esta parado, a bola tambem);
   * no Laboratorio, do relogio real desde o clique. Fora disso nao ha cachorro.
   */
  private progressoCaramelo(q: QuadroTransmissao | null): number | null {
    if (q?.especial?.motivo === 'caramelo') return q.especial.progresso
    if (this.inicioDemoCaramelo === null) return null
    const p = (this.relogio - this.inicioDemoCaramelo) / EVENTOS_ESPECIAIS.caramelo.segundosNaTela
    return p <= 1 ? p : null
  }

  /**
   * Onde esta o caramelo no show (p de 0 a 1): entra pela lateral, corre pelo campo com todo mundo atras
   * e sai pela outra lateral. Com a Bencao, antes do passeio ele vai ate a trave do tecnico e faz xixi.
   */
  posicaoCaramelo(p: number | null = this.showCaramelo): (Vec & { dir: 1 | -1; xixi: boolean }) | null {
    if (p === null) return null
    const D = EVENTOS_ESPECIAIS.caramelo.segundosNaTela
    // Zigue-zague de vira-lata: no maximo uns 10 m/s (a camera da TV consegue acompanhar)
    const onda = (s: number): Vec => ({ x: Math.sin(s * 0.35) * 22 + Math.sin(s * 1.1) * 4, z: Math.cos(s * 0.28) * 14 + Math.sin(s * 1.3) * 3 })
    const mistura = (a: Vec, b: Vec, k: number): Vec => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })
    const comDir = (pos: Vec, prox: Vec, xixi = false) => ({ ...pos, dir: (prox.x >= pos.x ? 1 : -1) as 1 | -1, xixi })
    const gol = this.efeito.golDaBencao
    const trave: Vec | null = gol === null ? null : { x: gol === 0 ? 0.6 : COMPRIMENTO - 0.6, z: MEIO_Z + MEIO_GOL + 0.4 }
    // Entra pela lateral de baixo, do lado da trave quando tem a Bencao
    const entrada: Vec = { x: trave ? (gol === 0 ? 10 : COMPRIMENTO - 10) : MEIO_X + 6, z: LARGURA + 3 }
    const primeiroPonto: Vec = trave ?? { x: entrada.x, z: LARGURA - 14 }
    // Fases do show: entrada, (xixi na trave), passeio com os jogadores atras, saida pela lateral mais perto
    const { fimEntrada, fimXixi } = fasesDoShow(trave !== null)
    const fimPasseio = 0.8
    // O passeio comeca exatamente onde ele parou (sem saltos), preso dentro do campo
    const passeio = (q: number): Vec => {
      const a = onda(fimXixi * D)
      const b = onda(q * D)
      return { x: limitar(primeiroPonto.x + b.x - a.x, 0.5, COMPRIMENTO - 0.5), z: limitar(primeiroPonto.z + b.z - a.z, 1, LARGURA - 1) }
    }
    if (p < fimEntrada) return comDir(mistura(entrada, primeiroPonto, p / fimEntrada), primeiroPonto)
    if (trave && p < fimXixi) return { ...trave, dir: gol === 0 ? 1 : -1, xixi: true }
    if (p < fimPasseio) return comDir(passeio(p), passeio(p + 0.004))
    const ultimo = passeio(fimPasseio)
    const saida: Vec = { x: ultimo.x - 4, z: ultimo.z < MEIO_Z ? -3 : LARGURA + 3 }
    return comDir(mistura(ultimo, saida, (p - fimPasseio) / (1 - fimPasseio)), saida)
  }

  /**
   * Com o caramelo em campo, os jogadores de linha correm em circulo atras dele. Entram na correria aos
   * poucos e voltam para o lugar no fim do show (o jogo so recomeca depois que ele saiu).
   */
  ajustarQuadro(q: QuadroTransmissao): QuadroTransmissao {
    this.showCaramelo = this.progressoCaramelo(q)
    const p = this.showCaramelo
    const dog = this.posicaoCaramelo(p)
    if (p === null || !dog) return q
    const k = Math.min(1, Math.max(0, (p - 0.08) / 0.12), Math.max(0, (0.97 - p) / 0.12))
    // A camera acompanha o cachorro durante o show (o jogo esta parado)
    const foco = { x: dog.x, z: limitar(dog.z, 0, LARGURA) }
    if (k <= 0) return { ...q, portador: null, balao: null, foco }
    const t = p * EVENTOS_ESPECIAIS.caramelo.segundosNaTela
    let n = 0
    const jogadores = q.jogadores.map((j) => {
      if (j.goleiro) return j
      const i = n++
      const raio = 3 + (i % 5) * 1.6
      const ang = (i / 20) * Math.PI * 2 + t * (i % 2 === 0 ? 1.5 : -1.3)
      const alvoX = dog.x + Math.cos(ang) * raio
      const alvoZ = dog.z + Math.sin(ang) * raio * 0.7
      const x = j.x + (alvoX - j.x) * k
      const z = j.z + (alvoZ - j.z) * k
      const vx = -Math.sin(ang) * (i % 2 === 0 ? 1 : -1)
      return { ...j, x, z, dir: (vx >= 0 ? 1 : -1) as 1 | -1, anim: 'corre' as const, passada: j.passada + t * 7 }
    })
    return { ...q, jogadores, portador: null, balao: null, foco }
  }

  /**
   * Desenha a camada por cima de tudo. `k` = pixels por pixel de desenho (dpr no 3D, 1 no 2D);
   * a escala de cada coisa vem da projecao (metros na tela).
   */
  desenhar(c: CanvasRenderingContext2D, proj: Projetar, W: number, H: number, k: number, q: QuadroTransmissao | null) {
    if (!this.ativa()) return
    c.save()
    c.imageSmoothingEnabled = false
    const metro = (x: number, z: number) => {
      const a = proj(x, 0, z)
      const b = proj(x + 1, 0, z)
      return Math.max(0.5, Math.hypot(b.x - a.x, b.y - a.y))
    }
    const poca = this.tamanhoPoca()
    if (poca > 0) this.desenharPoca(c, proj, metro, poca)
    if (this.nivelEscuro > 0) this.desenharEscuro(c, proj, W, H, k, q)
    this.desenharCaramelo(c, proj, metro)
    if (this.nivelFumaca > 0) this.desenharFumaca(c, proj, W, H, metro)
    this.desenharBubassauro(c, proj, metro)
    c.restore()
  }

  /**
   * Tamanho da poca da Bencao (0 a 1). Durante o show ela so nasce quando o cachorro chega na trave e
   * cresce enquanto ele faz xixi; depois do show fica la enquanto a Bencao vale.
   */
  tamanhoPoca(): number {
    if (this.efeito.golDaBencao === null) return 0
    const p = this.showCaramelo
    if (p !== null) {
      const { fimEntrada, fimXixi } = fasesDoShow(true)
      return p < fimEntrada ? 0 : Math.min(1, (p - fimEntrada) / (fimXixi - fimEntrada))
    }
    return this.efeito.bencaoValendo ? 1 : 0
  }

  private desenharPoca(c: CanvasRenderingContext2D, proj: Projetar, metro: (x: number, z: number) => number, tamanho: number) {
    const gol = this.efeito.golDaBencao ?? 0
    const x = gol === 0 ? 0.9 : COMPRIMENTO - 0.9
    const z = MEIO_Z + MEIO_GOL + 0.5
    const p = proj(x, 0, z)
    if (!p.visivel) return
    const m = metro(x, z)
    c.fillStyle = 'rgba(240,214,60,0.75)'
    c.beginPath()
    c.ellipse(p.x, p.y, Math.max(1, m * 0.7 * tamanho), Math.max(0.5, m * 0.3 * tamanho), 0, 0, Math.PI * 2)
    c.fill()
  }

  private desenharFumaca(c: CanvasRenderingContext2D, proj: Projetar, W: number, H: number, metro: (x: number, z: number) => number) {
    // Desenha em baixa resolucao e amplia sem suavizar: fumaca "pixelada"
    const f = 5
    const w = Math.max(1, Math.ceil(W / f))
    const h = Math.max(1, Math.ceil(H / f))
    if (!this.offscreen) this.offscreen = document.createElement('canvas')
    const o = this.offscreen
    if (o.width !== w || o.height !== h) {
      o.width = w
      o.height = h
    }
    const oc = o.getContext('2d')
    if (!oc) return
    oc.clearRect(0, 0, w, h)
    for (const n of this.nuvens) {
      const dx = Math.sin(this.relogio * 0.35 + n.fase) * 1.6
      const dz = Math.cos(this.relogio * 0.27 + n.fase) * 1.2
      const sobe = 1.2 + Math.sin(this.relogio * 0.5 + n.fase) * 0.4
      const p = proj(n.x + dx, sobe, n.z + dz)
      if (!p.visivel) continue
      const r = (n.r * metro(n.x, n.z)) / f
      oc.fillStyle = n.cor
      oc.beginPath()
      oc.arc(p.x / f, p.y / f, Math.max(1, r), 0, Math.PI * 2)
      oc.fill()
    }
    c.globalAlpha = this.nivelFumaca
    c.drawImage(o, 0, 0, w * f, h * f)
    c.globalAlpha = 1
  }

  private desenharEscuro(c: CanvasRenderingContext2D, proj: Projetar, W: number, H: number, k: number, q: QuadroTransmissao | null) {
    const a = this.nivelEscuro
    c.fillStyle = `rgba(3,5,14,${(0.8 * a).toFixed(3)})`
    c.fillRect(0, 0, W, H)
    // Linhas do campo em neon
    c.strokeStyle = `rgba(150,255,236,${(0.9 * a).toFixed(3)})`
    c.lineWidth = Math.max(1, 1.5 * k)
    c.shadowColor = '#5cf8d8'
    c.shadowBlur = 6 * k
    const linha = (pts: ReadonlyArray<[number, number]>, fechar = false) => {
      const ps = pts.map(([x, z]) => proj(x, 0.02, z))
      if (ps.some((p) => !p.visivel)) return
      c.beginPath()
      ps.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)))
      if (fechar) c.closePath()
      c.stroke()
    }
    linha([[0, 0], [COMPRIMENTO, 0], [COMPRIMENTO, LARGURA], [0, LARGURA]], true)
    linha([[MEIO_X, 0], [MEIO_X, LARGURA]])
    const circulo: Array<[number, number]> = []
    for (let i = 0; i <= 32; i++) circulo.push([MEIO_X + Math.cos((i / 32) * Math.PI * 2) * RAIO_CIRCULO, MEIO_Z + Math.sin((i / 32) * Math.PI * 2) * RAIO_CIRCULO])
    linha(circulo)
    for (const gol of [0, COMPRIMENTO]) {
      const s = gol === 0 ? 1 : -1
      linha([[gol, MEIO_Z - AREA.meiaLargura], [gol + s * AREA.fundo, MEIO_Z - AREA.meiaLargura], [gol + s * AREA.fundo, MEIO_Z + AREA.meiaLargura], [gol, MEIO_Z + AREA.meiaLargura]])
      linha([[gol, MEIO_Z - PEQUENA_AREA.meiaLargura], [gol + s * PEQUENA_AREA.fundo, MEIO_Z - PEQUENA_AREA.meiaLargura], [gol + s * PEQUENA_AREA.fundo, MEIO_Z + PEQUENA_AREA.meiaLargura], [gol, MEIO_Z + PEQUENA_AREA.meiaLargura]])
    }
    c.shadowBlur = 0
    // A bola brilha no escuro
    if (q) {
      const b = proj(q.bola.x, Math.max(0.2, q.bola.y), q.bola.z)
      if (b.visivel) {
        const r = Math.max(3, 5 * k)
        const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 3)
        g.addColorStop(0, `rgba(255,255,210,${a.toFixed(3)})`)
        g.addColorStop(0.35, `rgba(255,240,120,${(0.7 * a).toFixed(3)})`)
        g.addColorStop(1, 'rgba(255,240,120,0)')
        c.fillStyle = g
        c.fillRect(b.x - r * 3, b.y - r * 3, r * 6, r * 6)
      }
    }
  }

  private desenharCaramelo(c: CanvasRenderingContext2D, proj: Projetar, metro: (x: number, z: number) => number) {
    const dog = this.posicaoCaramelo()
    if (!dog) return
    const p = proj(dog.x, 0, dog.z)
    if (!p.visivel) return
    // Cachorro um pouco maior que o de verdade (~1,9 m de desenho) para ser visto na camera da TV
    const px = Math.max(1, (metro(dog.x, dog.z) * 1.9) / 18)
    // Patas no tempo do jogo (pausou, para); no Laboratorio o jogo fica pausado, entao vale o relogio real
    const quadro = Math.floor((this.inicioDemoCaramelo !== null ? this.relogio : this.tempo) * 10) % 2
    const mapa = dog.xixi ? CACHORRO[0] : CACHORRO[quadro]
    const w = mapa[0].length * px
    const h = mapa.length * px
    desenharSprite(c, mapa, CORES_CACHORRO, p.x - w / 2, p.y - h, px, dog.dir === -1)
    if (dog.xixi) {
      c.fillStyle = '#f0d63c'
      for (let i = 0; i < 4; i++) {
        const fase = (this.relogio * 6 + i * 0.25) % 1
        const sx = p.x + (dog.dir === 1 ? -w / 2 : w / 2) * 0.9 + (dog.dir === 1 ? -1 : 1) * fase * 3 * px
        c.fillRect(Math.round(sx), Math.round(p.y - h * 0.35 + fase * h * 0.35), Math.max(1, Math.round(px)), Math.max(1, Math.round(px)))
      }
    }
  }

  private desenharBubassauro(c: CanvasRenderingContext2D, proj: Projetar, metro: (x: number, z: number) => number) {
    if (!this.bubassauroVisivel() || this.inicioBubassauro === null) return
    const t = this.relogio - this.inicioBubassauro
    // Entra pela lateral do lado da camera e caminha para dentro da neblina, sumindo
    const x = MEIO_X - 14 + t * 1.6
    const z = LARGURA - 2 - t * 4
    const p = proj(x, 0, z)
    if (!p.visivel) return
    const px = Math.max(1, (metro(x, z) * 2.1) / BUBASSAURO.length)
    const w = BUBASSAURO[0].length * px
    const h = BUBASSAURO.length * px
    const alfa = t < 1.8 ? 1 : Math.max(0, 1 - (t - 1.8) / 2.2)
    const pulo = Math.abs(Math.sin(t * 7)) * px
    desenharSprite(c, BUBASSAURO, CORES_BUBASSAURO, p.x - w / 2, p.y - h - pulo, px, false, alfa)
  }
}

/** Visual do evento a partir do estado do motor (null = nenhum evento visivel). */
export function efeitoVisual(e: { id: string; lado: 0 | 1; fumaca: boolean; bubassauro: boolean; escuro: boolean; bencaoRestante: number } | null, temBencao: boolean): EfeitoVisualEspecial | null {
  if (!e) return null
  const gol = e.lado === 0 ? 0 : COMPRIMENTO
  return {
    fumaca: e.fumaca,
    escuro: e.escuro,
    // O cachorro do jogo aparece pela parada do quadro (jogo parado); este campo e so do Laboratorio
    caramelo: false,
    bubassauro: e.bubassauro,
    // A Bencao ja vale quando o cachorro entra (ele vai ate a trave no show), mesmo antes da narracao
    golDaBencao: temBencao || e.bencaoRestante > 0 ? gol : null,
    bencaoValendo: temBencao && e.bencaoRestante > 0,
  }
}

/** Visual forcado pelo Laboratorio da Transmissao (so na Previa): confere a camada sem sortear o evento. */
export function efeitoDoLaboratorio(evento: 'fumaca' | 'bubassauro' | 'escuro' | 'caramelo' | 'bencao', ladoDoTecnico: 0 | 1): EfeitoVisualEspecial {
  const gol = ladoDoTecnico === 0 ? 0 : COMPRIMENTO
  return {
    ...SEM_EFEITO,
    fumaca: evento === 'fumaca' || evento === 'bubassauro',
    bubassauro: evento === 'bubassauro',
    escuro: evento === 'escuro',
    caramelo: evento === 'caramelo' || evento === 'bencao',
    golDaBencao: evento === 'bencao' ? gol : null,
    bencaoValendo: evento === 'bencao',
  }
}
