// CENA 2.5D DA TRANSMISSAO (Three.js): estadio do mandante pelo nivel de cada setor, gramado em
// pixel art, traves com rede, refletores, ceu e paisagem da regiao, clima (tom, neblina, chuva, noite
// sob refletores) e os 22 jogadores + trio de arbitragem como sprites pixel art vestidos com o
// uniforme do jogo (palette swap do boneco). A bola tem altura e sombra de verdade.
//
// A cena so DESENHA o quadro que a coreografia calculou (QuadroTransmissao): nao decide nada do jogo.
// Por cima do WebGL vai um canvas 2D com o que precisa ser lido (nome do portador, baloes, cartoes,
// folego) em letra nitida. Tudo e importado so quando a partida abre (code splitting do three).
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
  type CanvasTexture,
  type Material,
  type Object3D,
} from 'three'
import { ALTURA_BONECO, LARGURA_BONECO, TOTAL_QUADROS, bonecoParaRgba, sortearAparencia, type Aparencia } from '../boneco'
import { coresDosGoleiros } from '../desenhoPartida'
import { CENARIOS, desenharArvore, type Regiao } from '../estadio/cenario'
import type { Clima } from '../estadio/clima'
import { Tela } from '../estadio/tela'
import { aparenciaDoJogador } from '../mercado'
import { criarRng, hashSeed } from '../prng'
import { criarTexturaPixel } from '../three/texturaPixel'
import type { NivelEstadio, Uniforme } from '../../tipos/dominio'
import type { ModoCamera } from './cameras'
import type { Animacao, QuadroTransmissao } from './coreografia'
import { blocoDoTime } from './radar'
import { CamadaEspecial, type EfeitoVisualEspecial } from './camadaEspecial'
import { ALTURA_GOL, COMPRIMENTO, LARGURA, MEIO_GOL, MEIO_X, MEIO_Z, limitar } from './geometria'
import {
  MARGEM_GRAMADO,
  placasDoJogo,
  texturaBola,
  texturaCeu,
  texturaGramado,
  texturaLampada,
  texturaPlaca,
  texturaRede,
  texturaSombra,
  texturasTorcida,
} from './texturas'


export interface ConfigCena {
  clima: Clima
  /** Estadio do mandante (o jogo e na casa dele). */
  estadio: NivelEstadio
  regiao: Regiao
  /** Uniformes em campo: [mandante, visitante]. */
  uniformes: readonly [Uniforme, Uniforme]
  siglas: readonly [string, string]
  /** Nome curto de cada jogador (o do portador aparece sobre a cabeca). */
  nomes: ReadonlyMap<string, string>
  seed: number
  /** Time do tecnico (a Visao Tatica desenha a linha e o bloco dele). */
  humano: 0 | 1
}

/** Altura do sprite do boneco em metros (o desenho ocupa 49 dos 52 pixels: ~1,80 m de jogador). */
/** Estrela de grande fase sobre a cabeca (b = brilho, o = ouro, s = sombra). */
const ESTRELA_GRANDE_FASE = [
  '....b....',
  '...bbo...',
  'bbbbooooo',
  '.bboooos.',
  '..oooos..',
  '..oooos..',
  '.ooo.oss.',
  '.os...ss.',
]
/** Contorno de 1 pixel em volta da estrela (calculado uma vez). */
const CONTORNO_ESTRELA: ReadonlyArray<readonly [number, number]> = (() => {
  const cheio = (x: number, y: number) => (ESTRELA_GRANDE_FASE[y]?.[x] ?? '.') !== '.'
  const lista: Array<[number, number]> = []
  for (let y = -1; y <= ESTRELA_GRANDE_FASE.length; y++) {
    for (let x = -1; x <= 9; x++) {
      if (cheio(x, y)) continue
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => cheio(x + a, y + b))) lista.push([x, y])
    }
  }
  return lista
})()

const ALTURA_SPRITE = 1.92
const LARGURA_SPRITE = (ALTURA_SPRITE * LARGURA_BONECO) / ALTURA_BONECO
const QUADROS = TOTAL_QUADROS
/** Metros por ciclo de 8 quadros da passada (duas passadas de ~1,1 m). */
const METROS_POR_CICLO = 2.3
/** Area tecnica: entre a linha lateral de la e as placas. */
const Z_TECNICO = -2.6
/** Bola desenhada um pouco maior que a real (0,22 m) para ser lida de longe, como nos games de TV. */
const TAMANHO_BOLA = 0.42

function telaParaCanvas(t: Tela): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = t.largura
  c.height = t.altura
  c.getContext('2d')?.putImageData(new ImageData(t.dados, t.largura, t.altura), 0, 0)
  return c
}

const textura = (t: Tela) => criarTexturaPixel(telaParaCanvas(t))

function escurecer(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.round(v * f)
  return `#${((c((n >> 16) & 255) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0')}`
}

/** Atlas do boneco: 9 quadros olhando para a direita + os mesmos espelhados. */
function atlasDoBoneco(u: Uniforme, ap: Aparencia): HTMLCanvasElement {
  const W = LARGURA_BONECO
  const H = ALTURA_BONECO
  const c = document.createElement('canvas')
  c.width = W * QUADROS * 2
  c.height = H
  const ctx = c.getContext('2d')
  if (!ctx) return c
  ctx.imageSmoothingEnabled = false
  for (let q = 0; q < QUADROS; q++) ctx.putImageData(new ImageData(bonecoParaRgba(u, ap, q), W, H), q * W, 0)
  for (let q = 0; q < QUADROS; q++) {
    ctx.setTransform(-1, 0, 0, 1, (QUADROS + q + 1) * W, 0)
    ctx.drawImage(c, q * W, 0, W, H, 0, 0, W, H)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  return c
}

/** Quadrilatero com UV inteira (a, b embaixo; c, d em cima). */
function quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3))
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2))
  return g
}

function triangulo(a: readonly number[], b: readonly number[], c: readonly number[]): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([...a, ...b, ...c], 3))
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1], 2))
  return g
}

interface Luz {
  campo: Color
  estrutura: Color
  boneco: Color
}

/** Tom da luz por clima e horario (materiais sem iluminacao: a cor e o "filtro" da cena). */
function luzDoClima(clima: Clima, iluminacao: number): Luz {
  const tom = { sol: [1, 1, 1], nublado: [0.86, 0.88, 0.92], chuva: [0.74, 0.77, 0.86], chuvaPesada: [0.6, 0.64, 0.75], neblina: [0.9, 0.91, 0.93] }[clima.tempo]
  let campo = [...tom]
  let estrutura = [...tom]
  if (clima.horario === 'entardecer') {
    campo = campo.map((v, i) => v * [1, 0.86, 0.72][i])
    estrutura = estrutura.map((v, i) => v * [0.95, 0.78, 0.66][i])
  } else if (clima.horario === 'noite') {
    // Sob refletores: o gramado claro conforme o nivel da iluminacao, o resto no escuro
    const k = Math.min(1, 0.62 + 0.09 * iluminacao)
    campo = campo.map((v, i) => v * k * [0.92, 0.96, 1.04][i])
    estrutura = estrutura.map((v, i) => v * 0.42 * [0.8, 0.85, 1.1][i])
  }
  const boneco = campo.map((v) => Math.min(1, v * 1.06))
  // Os tons estao em sRGB (como as cores do desenho); o three multiplica em linear
  const cor = (v: number[]) => new Color().setRGB(v[0], v[1], v[2], SRGBColorSpace)
  return { campo: cor(campo), estrutura: cor(estrutura), boneco: cor(boneco) }
}

interface Boneco {
  sprite: Sprite
  textura: CanvasTexture
  sombras: Mesh[]
  goleiro: boolean
  anim: Animacao
  desde: number
}

interface Assistente {
  sprite: Sprite
  textura: CanvasTexture
  sombra: Mesh
  x: number
  passada: number
  dir: 1 | -1
}

export class CenaTransmissao {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(20, 16 / 9, 1, 1200)
  private sobre: HTMLCanvasElement
  private ctx2d: CanvasRenderingContext2D | null
  private cfg: ConfigCena
  private luz: Luz
  private bonecos = new Map<string, Boneco>()
  private arbitro: Boneco
  private assistentes: Assistente[] = []
  /** Os 2 tecnicos na area tecnica, na frente do banco de cada time. */
  private destaque: string | null = null
  private tecnicos: { boneco: Boneco; x: number; base: number; dir: 1 | -1; passada: number }[] = []
  private bola: Sprite
  private bolaTextura: CanvasTexture
  private sombraBola: Mesh
  private geoSombra = new PlaneGeometry(1, 1)
  private matSombra: MeshBasicMaterial
  private matSombraFraca: MeshBasicMaterial
  private torcidas: Array<{ mat: MeshBasicMaterial; quadros: [CanvasTexture, CanvasTexture] }> = []
  private redes: Array<{ fundo: Mesh; z0: number; lado: 0 | 1 }> = []
  private brilhos: Sprite[] = []
  private uniformeGoleiro: [Uniforme, Uniforme]
  private uniformeArbitro: Uniforme = { padrao: 'liso', cores: ['#1c1c22', '#141418', '#f8d030'], gola: 'polo', manga: 'curta', patrocinio: '', calcao: 1, meiao: 0 }
  private larguraCss = 640
  private alturaCss = 360
  private dpr = 1
  private alvo = new Vector3(MEIO_X, 0, MEIO_Z)
  private posicao = new Vector3(MEIO_X, 40, 140)
  /** Neblina das cameras de perto (inicio e fim); null = sem neblina. */
  private neblinaPerto: [number, number] | null = null
  private iniciouCamera = false
  private tremor = 0
  private ultimoBalao = ''
  private redeBalanca = 0
  private ultimaBolaNaRede = false
  private escalaBoneco = 1
  /**
   * Visao Tatica em bolinhas (pedido do dono em 2026-12-28): 0 = bonecos, 1 = bolinhas nas cores do time.
   * Anda aos poucos (~0,4 s de relogio) para a troca de camera nao dar tranco.
   */
  private bolinhas = 0
  private relogioDaTroca = 0
  private relogioTorcida = 0
  private quadroTorcida = 0
  private tempo = 0
  private ultimoQuadro: QuadroTransmissao | null = null
  private sombrasPorAtor: Array<{ dx: number; dz: number; sx: number; sz: number; rot: number }>
  /** Eventos Aleatorios de Partida (fumaca, apagao, caramelo, Bubassauro). */
  private camada = new CamadaEspecial()

  constructor(canvas: HTMLCanvasElement, sobre: HTMLCanvasElement, cfg: ConfigCena) {
    this.cfg = cfg
    this.sobre = sobre
    this.ctx2d = sobre.getContext('2d')
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'default' })
    this.luz = luzDoClima(cfg.clima, cfg.estadio.iluminacao)
    const goleiros = coresDosGoleiros([
      [cfg.uniformes[0].cores[0], cfg.uniformes[0].cores[1]],
      [cfg.uniformes[1].cores[0], cfg.uniformes[1].cores[1]],
    ])
    const gk = (cor: string): Uniforme => ({ padrao: 'liso', cores: [cor, escurecer(cor, 0.55), '#f4f4f4'], gola: 'redonda', manga: 'longa', patrocinio: '', calcao: 1, meiao: 0 })
    this.uniformeGoleiro = [gk(goleiros[0]), gk(goleiros[1])]
    const sombra = textura(texturaSombra())
    this.matSombra = new MeshBasicMaterial({ map: sombra, transparent: true, opacity: 0.34, depthWrite: false, color: 0x000000 })
    this.matSombraFraca = new MeshBasicMaterial({ map: sombra, transparent: true, opacity: cfg.clima.horario === 'noite' ? 0.13 : 0.22, depthWrite: false, color: 0x000000 })
    this.sombrasPorAtor = this.definirSombras()

    const ceu = CENARIOS[cfg.regiao].ceu
    const fundo = cfg.clima.horario === 'noite' ? '#0b1028' : cfg.clima.horario === 'entardecer' ? '#6a4a8a' : ceu[0]
    this.scene.background = new Color(fundo).multiply(cfg.clima.tempo === 'sol' ? new Color(1, 1, 1) : this.luz.estrutura)
    if (cfg.clima.tempo === 'neblina') this.neblinaPerto = [30, 150]
    else if (cfg.clima.tempo === 'chuvaPesada') this.neblinaPerto = [80, 260]
    if (this.neblinaPerto) this.scene.fog = new Fog(cfg.clima.tempo === 'neblina' ? (cfg.clima.horario === 'noite' ? 0x30364a : 0xd8dce4) : 0x4a5262, this.neblinaPerto[0], this.neblinaPerto[1])

    this.montarChaoECeu()
    this.montarArquibancadas()
    this.montarPlacasEBancos()
    this.montarGols()
    this.montarRefletores()
    this.montarBandeirinhas()
    this.montarArvores()

    this.bolaTextura = textura(texturaBola())
    this.bolaTextura.repeat.set(0.5, 1)
    this.bola = new Sprite(new SpriteMaterial({ map: this.bolaTextura, alphaTest: 0.5, color: this.luz.boneco }))
    this.bola.scale.set(TAMANHO_BOLA, TAMANHO_BOLA, 1)
    this.scene.add(this.bola)
    this.sombraBola = this.novaSombra()

    this.arbitro = this.criarBoneco(this.uniformeArbitro, sortearAparencia(criarRng(hashSeed(cfg.seed, 'arbitro'))), false)
    for (const [i, z] of [-1.2, LARGURA + 1.2].entries()) {
      const b = this.criarBoneco(this.uniformeArbitro, sortearAparencia(criarRng(hashSeed(cfg.seed, 'assistente', i))), false)
      this.assistentes.push({ sprite: b.sprite, textura: b.textura, sombra: b.sombras[0], x: i === 0 ? 75 : 30, passada: 0, dir: 1 })
      b.sprite.position.z = z
    }
    // Tecnicos de terno escuro, com a gola na cor do clube
    for (const l of [0, 1] as const) {
      const terno: Uniforme = { padrao: 'liso', cores: ['#2e323c', '#23262e', this.cfg.uniformes[l].cores[0]], gola: 'polo', manga: 'longa', patrocinio: '', calcao: 1, meiao: 1 }
      const base = MEIO_X + (l === 0 ? -11 : 11)
      this.tecnicos.push({ boneco: this.criarBoneco(terno, sortearAparencia(criarRng(hashSeed(cfg.seed, 'tecnico', l))), false), x: base, base, dir: l === 0 ? 1 : -1, passada: 0 })
    }
  }

  // ---------------------------------------------------------------- montagem

  /** Sombras de cada ator: redonda sempre; comprida no sol de dia; quatro fracas sob refletores. */
  private definirSombras() {
    const lista = [{ dx: 0, dz: 0, sx: 0.95, sz: 0.42, rot: 0 }]
    if (this.cfg.clima.horario === 'noite') {
      // Uma sombra fraca para cada torre de refletor, saindo do pe para o lado oposto a ela
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lista.push({ dx: dx * 0.62, dz: dz * 0.4, sx: 1.25, sz: 0.26, rot: Math.atan2(dz * 0.4, dx * 0.62) })
    } else if (this.cfg.clima.tempo === 'sol') {
      lista.push({ dx: -0.75, dz: 0.55, sx: 1.9, sz: 0.34, rot: Math.atan2(0.55, -0.75) })
    }
    return lista
  }

  private novaSombra(fraca = false): Mesh {
    const m = new Mesh(this.geoSombra, fraca ? this.matSombraFraca : this.matSombra)
    m.rotation.x = -Math.PI / 2
    m.renderOrder = 1
    this.scene.add(m)
    return m
  }

  private basico(cor: string | number, estrutura = true): MeshBasicMaterial {
    const m = new MeshBasicMaterial({ color: new Color(cor), side: DoubleSide })
    m.color.multiply(estrutura ? this.luz.estrutura : this.luz.campo)
    return m
  }

  private montarChaoECeu() {
    const { cfg } = this
    // Chao de fora do estadio (cor da regiao) e o gramado com as linhas
    const fora = new Mesh(new PlaneGeometry(900, 900), this.basico(CENARIOS[cfg.regiao].chao[0]))
    fora.rotation.x = -Math.PI / 2
    fora.position.set(MEIO_X, -0.06, MEIO_Z)
    this.scene.add(fora)
    const m = MARGEM_GRAMADO
    const grama = new MeshBasicMaterial({ map: textura(texturaGramado(cfg.estadio.gramado, cfg.seed)) })
    grama.color.copy(this.luz.campo)
    const gramado = new Mesh(new PlaneGeometry(COMPRIMENTO + 2 * m, LARGURA + 2 * m), grama)
    gramado.rotation.x = -Math.PI / 2
    gramado.position.set(MEIO_X, 0, MEIO_Z)
    this.scene.add(gramado)
    // Pista/concreto em volta do gramado nos estadios maiores
    if (cfg.estadio.arquibancada >= 3) {
      const anel = this.basico(cfg.estadio.arquibancada >= 4 ? '#b0503a' : '#9a9a92')
      for (const [w, h, x, z] of [
        [COMPRIMENTO + 2 * m + 8, 4, MEIO_X, -m - 2],
        [COMPRIMENTO + 2 * m + 8, 4, MEIO_X, LARGURA + m + 2],
        [4, LARGURA + 2 * m, -m - 2, MEIO_Z],
        [4, LARGURA + 2 * m, COMPRIMENTO + m + 2, MEIO_Z],
      ]) {
        const p = new Mesh(new PlaneGeometry(w, h), anel)
        p.rotation.x = -Math.PI / 2
        p.position.set(x, -0.02, z)
        this.scene.add(p)
      }
    }
    // Ceu e paisagem da regiao, bem ao fundo (aparece por cima das arquibancadas baixas)
    const ceu = new MeshBasicMaterial({ map: textura(texturaCeu(cfg.clima, cfg.regiao, cfg.seed)), fog: false })
    const painel = new Mesh(new PlaneGeometry(760, 228), ceu)
    painel.position.set(MEIO_X, 100, -150)
    this.scene.add(painel)
  }

  /**
   * Uma arquibancada: degraus com a torcida (textura em 2 quadros), muro da frente com a faixa na cor
   * do clube, laterais e fundo de concreto (madeira no nivel 1). Origem no meio da frente, de frente
   * para +z; `base` = altura do muro da frente.
   */
  private arquibancada(comprimento: number, fileiras: number, base: number, assento: 'madeira' | 'cimento' | 'cadeira', visitante: number, ocupacao: number, cobertura: boolean): Group {
    const g = new Group()
    const prof = fileiras * 0.8
    const alto = base + fileiras * 0.42
    const L = comprimento / 2
    const [q0, q1] = texturasTorcida({
      comprimento,
      fileiras,
      coresCasa: this.cfg.uniformes[0].cores,
      coresFora: this.cfg.uniformes[1].cores,
      visitante,
      assento,
      ocupacao,
      seed: hashSeed(this.cfg.seed, comprimento, fileiras, base),
    })
    const quadros: [CanvasTexture, CanvasTexture] = [textura(q0), textura(q1)]
    const mat = new MeshBasicMaterial({ map: quadros[0], side: DoubleSide })
    mat.color.copy(this.luz.estrutura).multiplyScalar(this.cfg.clima.horario === 'noite' ? 1.5 : 1)
    this.torcidas.push({ mat, quadros })
    g.add(new Mesh(quad([-L, base, 0], [L, base, 0], [L, alto, -prof], [-L, alto, -prof]), mat))
    const concreto = this.basico(assento === 'madeira' ? '#7a5028' : '#b4b0a4')
    const sombra = this.basico(assento === 'madeira' ? '#5a3a1c' : '#8a867c')
    // muro da frente com faixa do clube
    g.add(new Mesh(quad([-L, 0, 0], [L, 0, 0], [L, base, 0], [-L, base, 0]), concreto))
    if (base >= 1) {
      const faixa = new Mesh(new PlaneGeometry(comprimento, 0.35), this.basico(this.cfg.uniformes[0].cores[0]))
      faixa.position.set(0, base - 0.3, 0.02)
      g.add(faixa)
    }
    for (const s of [-1, 1]) g.add(new Mesh(triangulo([s * L, base, 0], [s * L, alto, -prof], [s * L, base, -prof]), sombra))
    for (const s of [-1, 1]) g.add(new Mesh(quad([s * L, 0, 0], [s * L, 0, -prof], [s * L, base, -prof], [s * L, base, 0]), sombra))
    g.add(new Mesh(quad([-L, 0, -prof], [L, 0, -prof], [L, alto + 1.2, -prof], [-L, alto + 1.2, -prof]), sombra))
    if (cobertura) {
      const telhado = new Mesh(new BoxGeometry(comprimento + 2, 0.4, prof + 3), this.basico('#d8d8dc'))
      telhado.position.set(0, alto + 5, -prof / 2 + 1)
      telhado.rotation.x = -0.06
      g.add(telhado)
      for (let x = -L; x <= L; x += comprimento / 6) {
        const pilar = new Mesh(new BoxGeometry(0.5, 6, 0.5), this.basico('#9a9aa0'))
        pilar.position.set(x, alto + 2, -prof - 0.3)
        g.add(pilar)
      }
    }
    return g
  }

  /**
   * Arquibancadas por nivel: 1 = madeira de um lado so; 5 = anel duplo com cobertura. O lado da
   * camera nao tem arquibancada desenhada (ficaria na frente do campo, como a cabine de TV real).
   */
  private montarArquibancadas() {
    const n = Math.max(1, Math.min(5, Math.round(this.cfg.estadio.arquibancada)))
    const m = MARGEM_GRAMADO
    const assento = n === 1 ? 'madeira' : n <= 3 ? 'cimento' : 'cadeira'
    const ocupacao = [0, 0.62, 0.7, 0.78, 0.84, 0.9][n]
    type Lado4 = 'longe' | 'esquerda' | 'direita'
    const colocar = (lado: Lado4, comp: number, fileiras: number, base: number, recuo = 0, cobertura = false, visitante = 0) => {
      const g = this.arquibancada(comp, fileiras, base, assento, visitante, ocupacao, cobertura)
      const d = m + 1.5 + recuo
      if (lado === 'longe') g.position.set(MEIO_X, 0, -d)
      if (lado === 'esquerda') {
        g.position.set(-d, 0, MEIO_Z)
        g.rotation.y = Math.PI / 2
      }
      if (lado === 'direita') {
        g.position.set(COMPRIMENTO + d, 0, MEIO_Z)
        g.rotation.y = -Math.PI / 2
      }
      this.scene.add(g)
    }
    if (n === 1) {
      colocar('longe', 44, 6, 0.4)
      this.montarAlambrado()
      return
    }
    if (n === 2) {
      colocar('longe', 92, 10, 1, 0, false, 0.15)
      colocar('esquerda', 40, 5, 1)
      colocar('direita', 40, 5, 1)
      this.montarAlambrado()
      return
    }
    if (n === 3) {
      colocar('longe', 104, 16, 1.2, 0, false, 0.12)
      colocar('esquerda', 62, 10, 1.2)
      colocar('direita', 62, 10, 1.2)
      return
    }
    // 4 e 5: anel inferior completo + anel superior (5 com cobertura)
    const sup = n === 5
    colocar('longe', 108, 14, 1.4, 0, false, 0.1)
    colocar('esquerda', 70, 14, 1.4)
    colocar('direita', 70, 14, 1.4)
    const recuo = 14 * 0.8 + 1.5
    const baseSup = 1.4 + 14 * 0.42 + 2.5
    colocar('longe', 112, sup ? 16 : 10, baseSup, recuo, sup, 0.1)
    if (sup) {
      colocar('esquerda', 74, 10, baseSup, recuo)
      colocar('direita', 74, 10, baseSup, recuo)
    }
  }

  /** Alambrado (tela de arame) dos campos simples. */
  private montarAlambrado() {
    const tex = textura(texturaRede())
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    const m = MARGEM_GRAMADO - 1.2
    const cerca = (w: number, x: number, z: number, rot: number) => {
      const t = tex.clone()
      t.repeat.set(w / 1.2, 2.2 / 1.2)
      t.needsUpdate = true
      const mat = new MeshBasicMaterial({ map: t, alphaTest: 0.5, side: DoubleSide, color: new Color('#c8ccd0').multiply(this.luz.estrutura) })
      const p = new Mesh(new PlaneGeometry(w, 2.2), mat)
      p.position.set(x, 1.1, z)
      p.rotation.y = rot
      this.scene.add(p)
    }
    cerca(COMPRIMENTO + 2 * m, MEIO_X, -m, 0)
    cerca(LARGURA + 2 * m, -m, MEIO_Z, Math.PI / 2)
    cerca(LARGURA + 2 * m, COMPRIMENTO + m, MEIO_Z, Math.PI / 2)
  }

  /** Placas de publicidade (patrocinios dos clubes e marcas da casa) e os bancos de reservas. */
  private montarPlacasEBancos() {
    const placas = placasDoJogo(this.cfg.uniformes.map((u) => u.patrocinio), this.cfg.uniformes[0].cores, this.cfg.seed)
    const texturas = placas.map((p) => {
      const t = texturaPlaca(p.texto, p.fundo, p.letra)
      return { tex: textura(t), w: (t.largura / t.altura) * 0.9 }
    })
    const altura = 0.9
    const linha = (x0: number, x1: number, fixo: number, eixo: 'x' | 'z', rot: number, inicio: number) => {
      let pos = x0
      let i = inicio
      while (pos < x1) {
        const { tex, w } = texturas[i % texturas.length]
        const largura = Math.min(w, x1 - pos)
        const mat = new MeshBasicMaterial({ map: tex, side: DoubleSide })
        mat.color.copy(this.cfg.clima.horario === 'noite' ? this.luz.campo : this.luz.estrutura)
        const p = new Mesh(new PlaneGeometry(largura, altura), mat)
        const c = pos + largura / 2
        if (eixo === 'x') p.position.set(c, altura / 2, fixo)
        else p.position.set(fixo, altura / 2, c)
        p.rotation.y = rot
        this.scene.add(p)
        pos += largura + 0.15
        i++
      }
    }
    const d = MARGEM_GRAMADO - 4.5
    if (this.cfg.estadio.arquibancada <= 1) {
      linha(MEIO_X - 16, MEIO_X + 16, -d, 'x', 0, 0)
    } else {
      linha(-3, COMPRIMENTO + 3, -d, 'x', 0, 0)
      linha(4, LARGURA - 4, -d - 1, 'z', Math.PI / 2, 3)
      linha(4, LARGURA - 4, COMPRIMENTO + d + 1, 'z', -Math.PI / 2, 5)
    }
    // Bancos de reservas no lado de la (cobertura transparente nas cores de cada time)
    for (const [i, x] of [MEIO_X - 11, MEIO_X + 11].entries()) {
      const banco = new Mesh(new BoxGeometry(6, 1.15, 1.3), this.basico('#3a3e48'))
      banco.position.set(x, 0.58, -d - 1.6)
      this.scene.add(banco)
      const assentos = new Mesh(new PlaneGeometry(5.6, 0.45), this.basico(this.cfg.uniformes[i].cores[0]))
      assentos.position.set(x, 0.5, -d - 0.94)
      this.scene.add(assentos)
      const teto = new Mesh(new BoxGeometry(6.2, 0.1, 1.6), this.basico('#c8d8e0'))
      teto.position.set(x, 1.2, -d - 1.5)
      this.scene.add(teto)
    }
  }

  private montarGols() {
    const branco = this.basico('#f8f8f8', false)
    const rede = textura(texturaRede())
    rede.wrapS = RepeatWrapping
    rede.wrapT = RepeatWrapping
    const prof = 2
    for (const lado of [0, 1] as const) {
      const x = lado === 0 ? 0 : COMPRIMENTO
      const d = lado === 0 ? -1 : 1
      const g = new Group()
      for (const z of [MEIO_Z - MEIO_GOL, MEIO_Z + MEIO_GOL]) {
        const poste = new Mesh(new BoxGeometry(0.12, ALTURA_GOL, 0.12), branco)
        poste.position.set(x, ALTURA_GOL / 2, z)
        g.add(poste)
      }
      const travessao = new Mesh(new BoxGeometry(0.12, 0.12, MEIO_GOL * 2 + 0.12), branco)
      travessao.position.set(x, ALTURA_GOL, MEIO_Z)
      g.add(travessao)
      const malha = (w: number, h: number) => {
        const t = rede.clone()
        t.repeat.set(w / 0.9, h / 0.9)
        t.needsUpdate = true
        const mat = new MeshBasicMaterial({ map: t, alphaTest: 0.5, side: DoubleSide, color: new Color(0.92, 0.92, 0.92).multiply(this.luz.campo) })
        return new Mesh(new PlaneGeometry(w, h), mat)
      }
      const fundo = malha(MEIO_GOL * 2, ALTURA_GOL)
      fundo.position.set(x + d * prof, ALTURA_GOL / 2, MEIO_Z)
      fundo.rotation.y = Math.PI / 2
      g.add(fundo)
      this.redes.push({ fundo, z0: x + d * prof, lado })
      const teto = malha(prof, MEIO_GOL * 2)
      teto.rotation.x = -Math.PI / 2
      teto.position.set(x + (d * prof) / 2, ALTURA_GOL, MEIO_Z)
      g.add(teto)
      for (const z of [MEIO_Z - MEIO_GOL, MEIO_Z + MEIO_GOL]) {
        const lateral = malha(prof, ALTURA_GOL)
        lateral.position.set(x + (d * prof) / 2, ALTURA_GOL / 2, z)
        g.add(lateral)
      }
      this.scene.add(g)
    }
  }

  /** Torres de refletores (nivel 2+), mais altas e com mais lampadas a cada nivel. */
  private montarRefletores() {
    const n = Math.max(1, Math.min(5, Math.round(this.cfg.estadio.iluminacao)))
    const noite = this.cfg.clima.horario === 'noite'
    const lampada = textura(texturaLampada())
    const brilho = (() => {
      const c = document.createElement('canvas')
      c.width = 16
      c.height = 16
      const ctx = c.getContext('2d')
      if (ctx) {
        for (const [r, a] of [[8, 0.18], [6, 0.32], [4, 0.6], [2, 1]] as const) {
          ctx.fillStyle = `rgba(255,246,200,${a})`
          ctx.fillRect(8 - r, 8 - r, r * 2, r * 2)
        }
      }
      return criarTexturaPixel(c)
    })()
    const altura = n === 1 ? 9 : 18 + n * 4
    const m = MARGEM_GRAMADO
    for (const [x, z] of [[-m - 6, -m - 8], [COMPRIMENTO + m + 6, -m - 8], [-m - 6, LARGURA + m + 8], [COMPRIMENTO + m + 6, LARGURA + m + 8]]) {
      const poste = new Mesh(new BoxGeometry(n === 1 ? 0.3 : 0.8, altura, n === 1 ? 0.3 : 0.8), this.basico(n === 1 ? '#6a4a2a' : '#5a5e66'))
      poste.position.set(x, altura / 2, z)
      this.scene.add(poste)
      const w = n === 1 ? 1.6 : 3 + n
      const cabeca = new Mesh(new PlaneGeometry(w, w * 0.6), new MeshBasicMaterial({ map: lampada, side: DoubleSide }))
      cabeca.position.set(x, altura + w * 0.3, z)
      cabeca.lookAt(MEIO_X, 0, MEIO_Z)
      this.scene.add(cabeca)
      if (noite && n >= 2) {
        const s = new Sprite(new SpriteMaterial({ map: brilho, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85, fog: false }))
        s.scale.set(w * 2.4, w * 2.4, 1)
        s.position.copy(cabeca.position)
        this.scene.add(s)
        this.brilhos.push(s)
      }
    }
  }

  /** Arvores tipicas da regiao em volta do estadio (aparecem por cima das arquibancadas baixas). */
  private montarArvores() {
    const tipos = CENARIOS[this.cfg.regiao].arvores
    const rng = criarRng(hashSeed(this.cfg.seed, 'arvores-transmissao', this.cfg.regiao))
    const texturas = [...new Set(tipos)].map((tipo) => {
      const t = new Tela(40, 44)
      desenharArvore(t, tipo, 20, 43, 3)
      return textura(t)
    })
    const n = Math.max(1, Math.min(5, Math.round(this.cfg.estadio.arquibancada)))
    // Mais longe do campo quanto maior o estadio (a cidade cresce em volta)
    const fundo = n <= 2 ? 26 : n === 3 ? 34 : 46
    const colocar = (x: number, z: number) => {
      const mat = new SpriteMaterial({ map: rng.escolher(texturas), alphaTest: 0.5, color: this.luz.estrutura.clone() })
      const s = new Sprite(mat)
      const k = 0.36 + rng.proximo() * 0.12
      s.center.set(0.5, 1 / 44)
      s.scale.set(40 * k, 44 * k, 1)
      s.position.set(x, 0, z)
      this.scene.add(s)
    }
    for (let x = -50; x < COMPRIMENTO + 50; x += 7 + rng.proximo() * 9) colocar(x, -fundo - rng.proximo() * 18)
    for (const lado of [0, 1]) {
      for (let z = -fundo; z < LARGURA + 20; z += 8 + rng.proximo() * 10) colocar(lado === 0 ? -fundo - 4 - rng.proximo() * 14 : COMPRIMENTO + fundo + 4 + rng.proximo() * 14, z)
    }
  }

  private montarBandeirinhas() {
    const pano = new MeshBasicMaterial({ color: new Color('#f8d030').multiply(this.luz.campo), side: DoubleSide })
    for (const x of [0, COMPRIMENTO]) {
      for (const z of [0, LARGURA]) {
        const haste = new Mesh(new BoxGeometry(0.05, 1.5, 0.05), this.basico('#f0f0f0', false))
        haste.position.set(x, 0.75, z)
        this.scene.add(haste)
        const bandeira = new Mesh(new PlaneGeometry(0.45, 0.32), pano)
        bandeira.position.set(x + (x === 0 ? 0.24 : -0.24), 1.32, z)
        this.scene.add(bandeira)
      }
    }
  }

  private criarBoneco(u: Uniforme, ap: Aparencia, goleiro: boolean): Boneco {
    const tex = criarTexturaPixel(atlasDoBoneco(u, ap))
    tex.repeat.set(1 / (QUADROS * 2), 1)
    // transparent: a Visao Tatica apaga o boneco aos poucos enquanto a bolinha aparece
    const mat = new SpriteMaterial({ map: tex, alphaTest: 0.5, transparent: true, color: this.luz.boneco.clone() })
    const sprite = new Sprite(mat)
    sprite.center.set(0.5, 1.5 / ALTURA_BONECO)
    sprite.scale.set(LARGURA_SPRITE, ALTURA_SPRITE, 1)
    this.scene.add(sprite)
    const sombras = this.sombrasPorAtor.map((_, i) => this.novaSombra(i > 0))
    return { sprite, textura: tex, sombras, goleiro, anim: 'parado', desde: 0 }
  }

  private bonecoDoJogador(id: string, time: 0 | 1, goleiro: boolean): Boneco {
    const atual = this.bonecos.get(id)
    if (atual && atual.goleiro === goleiro) return atual
    if (atual) this.removerBoneco(id)
    const u = goleiro ? this.uniformeGoleiro[time] : this.cfg.uniformes[time]
    const b = this.criarBoneco(u, aparenciaDoJogador(id), goleiro)
    this.bonecos.set(id, b)
    return b
  }

  private removerBoneco(id: string) {
    const b = this.bonecos.get(id)
    if (!b) return
    this.scene.remove(b.sprite)
    b.textura.dispose()
    b.sprite.material.dispose()
    for (const s of b.sombras) this.scene.remove(s)
    this.bonecos.delete(id)
  }

  // ---------------------------------------------------------------- quadro

  redimensionar(larguraCss: number, alturaCss: number, dpr: number) {
    this.larguraCss = Math.max(1, Math.round(larguraCss))
    this.alturaCss = Math.max(1, Math.round(alturaCss))
    this.dpr = Math.max(1, Math.min(2, dpr))
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.larguraCss, this.alturaCss, false)
    this.sobre.width = Math.round(this.larguraCss * this.dpr)
    this.sobre.height = Math.round(this.alturaCss * this.dpr)
    this.camera.aspect = this.larguraCss / this.alturaCss
    this.camera.updateProjectionMatrix()
  }

  /** Desenha o quadro. `dt` em segundos (tempo de tela, ja com a velocidade), so para camera e torcida. */
  /** Jogador que o tecnico pediu para achar em campo (anel e seta; seta na borda se estiver fora da tela). */
  destacar(id: string | null) {
    this.destaque = id
  }

  /** Evento Aleatorio de Partida valendo na tela (null = nenhum). */
  efeitoEspecial(e: EfeitoVisualEspecial | null) {
    this.camada.definir(e)
  }

  desenhar(quadro: QuadroTransmissao, modo: ModoCamera, dt: number) {
    this.tempo += dt
    this.ultimoQuadro = quadro
    // Relogio proprio: a troca anda tambem com o jogo pausado
    const agora = performance.now() / 1000
    const real = this.relogioDaTroca > 0 ? Math.min(0.1, agora - this.relogioDaTroca) : 1
    this.relogioDaTroca = agora
    const alvoBolinhas = modo === 'tatica' && !quadro.penalti ? 1 : 0
    this.bolinhas += (alvoBolinhas - this.bolinhas) * (1 - Math.exp(-real / 0.13))
    if (Math.abs(alvoBolinhas - this.bolinhas) < 0.01) this.bolinhas = alvoBolinhas
    this.escalaBoneco = 1 + 0.9 * this.bolinhas
    this.camada.atualizar(dt)
    // Caramelo em campo: os jogadores correm em circulo atras dele (so na tela)
    const q = this.camada.ajustarQuadro(quadro)
    this.atualizarAtores(q)
    this.atualizarBola(q)
    this.atualizarTorcidaERede(q, dt)
    this.atualizarCamera(q, modo, dt)
    this.renderer.render(this.scene, this.camera)
    this.desenharSobreposicao(q, modo)
    if (this.ctx2d) this.camada.desenhar(this.ctx2d, (x, y, z) => this.naTela(x, y, z), this.sobre.width, this.sobre.height, this.dpr, q)
  }

  private quadroDaAnimacao(anim: Animacao, passada: number, tempoNaAnim: number): number {
    if (anim === 'corre') return 1 + (Math.floor((passada / METROS_POR_CICLO) * 8) % 8)
    if (anim === 'chuta') return tempoNaAnim < 0.12 ? 2 : 6
    if (anim === 'comemora') return Math.floor(this.tempo * 6) % 2 === 0 ? 0 : 5
    if (anim === 'mergulho' || anim === 'caido') return 5
    return 0
  }

  private posicionarBoneco(b: Boneco, x: number, z: number, dir: 1 | -1, anim: Animacao, passada: number, energia: number) {
    if (anim !== b.anim) {
      b.anim = anim
      b.desde = this.tempo
    }
    const t = this.tempo - b.desde
    const quadro = this.quadroDaAnimacao(anim, passada, t)
    b.textura.offset.x = ((dir === 1 ? 0 : QUADROS) + quadro) / (QUADROS * 2)
    let y = 0
    let rot = 0
    if (anim === 'cabeceia') y = Math.sin(Math.min(1, t / 0.55) * Math.PI) * 0.55
    if (anim === 'comemora') y = Math.abs(Math.sin(this.tempo * 7)) * 0.4
    if (anim === 'caido') rot = dir === 1 ? Math.PI / 2 : -Math.PI / 2
    if (anim === 'mergulho') {
      const k = Math.min(1, t / 0.35)
      rot = (dir === 1 ? 1 : -1) * k * 1.35
      y = Math.sin(Math.min(1, t / 0.7) * Math.PI) * 0.45
    }
    const s = this.escalaBoneco
    b.sprite.scale.set(LARGURA_SPRITE * s, ALTURA_SPRITE * s, 1)
    b.sprite.position.set(x, y, z)
    b.sprite.visible = this.bolinhas < 1
    b.sprite.material.opacity = 1 - this.bolinhas
    b.sprite.material.rotation = rot
    // Cansado: o boneco escurece um pouco (alem da barra de folego)
    const k = energia < 35 ? 0.86 : 1
    b.sprite.material.color.copy(this.luz.boneco).multiplyScalar(k)
    this.colocarSombras(b.sombras, x, z, s, y)
    if (this.bolinhas > 0.5) for (const m of b.sombras) m.visible = false
  }

  private colocarSombras(sombras: Mesh[], x: number, z: number, s: number, y: number) {
    const encolhe = 1 - Math.min(0.5, y / 2)
    sombras.forEach((m, i) => {
      const d = this.sombrasPorAtor[i]
      m.position.set(x + d.dx * s, 0.03 + i * 0.002, z + d.dz * s)
      m.scale.set(d.sx * s * encolhe, d.sz * s * encolhe, 1)
      m.rotation.z = -d.rot
      m.visible = true
    })
  }

  private atualizarAtores(q: QuadroTransmissao) {
    const vistos = new Set<string>()
    for (const j of q.jogadores) {
      vistos.add(j.id)
      const b = this.bonecoDoJogador(j.id, j.time, j.goleiro)
      this.posicionarBoneco(b, j.x, j.z, j.dir, j.anim, j.passada, j.energia)
    }
    for (const id of [...this.bonecos.keys()]) if (!vistos.has(id)) this.removerBoneco(id)
    const a = q.arbitro
    this.posicionarBoneco(this.arbitro, a.x, a.z, a.dir, Math.abs(a.passada - (this.arbitro.sprite.userData.passada ?? a.passada)) > 0.001 ? 'corre' : 'parado', a.passada, 100)
    this.arbitro.sprite.userData.passada = a.passada
    // Tecnicos: parados na area tecnica; quando gritam uma ordem, andam de um lado para o outro
    for (const [l, t] of this.tecnicos.entries()) {
      const gritando = q.grito?.time === l
      const alvo = gritando ? t.base + Math.sin(this.tempo * 2.2) * 1.6 : t.base
      const passo = alvo - t.x
      const mov = Math.sign(passo) * Math.min(Math.abs(passo), 0.05)
      t.x += mov
      t.passada += Math.abs(mov)
      t.dir = Math.abs(mov) > 0.004 ? (mov > 0 ? 1 : -1) : l === 0 ? 1 : -1
      this.posicionarBoneco(t.boneco, t.x, Z_TECNICO, t.dir, Math.abs(mov) > 0.004 ? 'corre' : 'parado', t.passada, 100)
    }
    // Assistentes: cada um na sua metade, na linha do penultimo defensor (ou da bola, se passou dela)
    for (const [i, as] of this.assistentes.entries()) {
      const metadeDireita = i === 0
      // Quem defende a metade direita: o visitante no 1o tempo, o mandante com os lados trocados (2o tempo)
      const defensores = q.jogadores.filter((j) => !j.goleiro && j.time === ((metadeDireita !== (q.trocado === true)) ? 1 : 0)).map((j) => j.x)
      const linhaDef = defensores.length ? (metadeDireita ? Math.max(...defensores) : Math.min(...defensores)) : MEIO_X
      const alvo = metadeDireita ? limitar(Math.max(linhaDef, q.bola.x), MEIO_X, COMPRIMENTO) : limitar(Math.min(linhaDef, q.bola.x), 0, MEIO_X)
      const passo = alvo - as.x
      const mov = Math.sign(passo) * Math.min(Math.abs(passo), 0.12)
      as.x += mov
      as.passada += Math.abs(mov)
      if (Math.abs(mov) > 0.01) as.dir = mov > 0 ? 1 : -1
      const fake: Boneco = { sprite: as.sprite, textura: as.textura, sombras: [as.sombra], goleiro: false, anim: Math.abs(mov) > 0.01 ? 'corre' : 'parado', desde: 0 }
      const z = i === 0 ? -1.2 : LARGURA + 1.2
      as.textura.offset.x = ((as.dir === 1 ? 0 : QUADROS) + this.quadroDaAnimacao(fake.anim, as.passada, 0)) / (QUADROS * 2)
      const s = this.escalaBoneco
      as.sprite.scale.set(LARGURA_SPRITE * s, ALTURA_SPRITE * s, 1)
      as.sprite.position.set(as.x, 0, z)
      as.sprite.visible = this.bolinhas < 1
      as.sprite.material.opacity = 1 - this.bolinhas
      as.sombra.position.set(as.x, 0.03, z)
      as.sombra.scale.set(0.95 * s, 0.42 * s, 1)
    }
  }

  private atualizarBola(q: QuadroTransmissao) {
    const s = 1 + 0.6 * this.bolinhas
    this.bola.position.set(q.bola.x, Math.max(TAMANHO_BOLA / 2, q.bola.y) + 0.02, q.bola.z)
    this.bola.scale.set(TAMANHO_BOLA * s, TAMANHO_BOLA * s, 1)
    // gira trocando o quadro quando anda
    const girando = Math.floor((q.bola.x + q.bola.z) * 2) % 2
    this.bolaTextura.offset.x = girando === 0 ? 0 : 0.5
    const alto = Math.min(q.bola.y, 8)
    this.sombraBola.position.set(q.bola.x, 0.035, q.bola.z)
    const k = (0.42 - alto * 0.025) * s
    this.sombraBola.scale.set(k, k * 0.55, 1)
  }

  private atualizarTorcidaERede(q: QuadroTransmissao, dt: number) {
    const festa = q.jogadores.some((j) => j.anim === 'comemora')
    this.relogioTorcida += dt
    const intervalo = festa ? 0.16 : 0.55
    if (this.relogioTorcida >= intervalo) {
      this.relogioTorcida = 0
      this.quadroTorcida = festa ? 1 - this.quadroTorcida : this.quadroTorcida === 1 ? 0 : Math.floor(this.tempo * 3) % 5 === 0 ? 1 : 0
      for (const t of this.torcidas) t.mat.map = t.quadros[this.quadroTorcida]
    }
    // Rede balanca quando a bola entra
    const naRede = (q.bola.x < -0.2 || q.bola.x > COMPRIMENTO + 0.2) && Math.abs(q.bola.z - MEIO_Z) < MEIO_GOL && q.bola.y < ALTURA_GOL
    if (naRede && !this.ultimaBolaNaRede) this.redeBalanca = 1
    this.ultimaBolaNaRede = naRede
    this.redeBalanca = Math.max(0, this.redeBalanca - dt * 1.2)
    for (const r of this.redes) {
      const lado = r.lado === 0 ? -1 : 1
      r.fundo.position.x = r.z0 + lado * Math.sin(this.tempo * 26) * 0.35 * this.redeBalanca
    }
    for (const b of this.brilhos) b.material.opacity = 0.75 + Math.sin(this.tempo * 1.7) * 0.05
    // Trave: a tela treme um pouco
    const texto = q.balao?.texto ?? ''
    if (texto !== this.ultimoBalao && /trave|travess/i.test(texto)) this.tremor = 0.4
    this.ultimoBalao = texto
    this.tremor = Math.max(0, this.tremor - dt)
  }

  private atualizarCamera(q: QuadroTransmissao, modo: ModoCamera, dt: number) {
    const aspecto = this.larguraCss / this.alturaCss
    let alvo: Vector3
    let elevacao: number
    let largura: number
    let fov: number
    if (q.penalti && modo !== 'tatica') {
      // Atras do batedor, um pouco acima e para o lado da camera: a mesma vista do duelo
      const s = Math.sign(q.penalti.gol - q.penalti.marca) || 1
      const alvoP = new Vector3(q.penalti.gol - s * 2, 1.1, MEIO_Z)
      const posP = new Vector3(q.penalti.marca - s * 12, 4.6, MEIO_Z + 3.5)
      this.moverCamera(alvoP, posP, 30, dt, 3)
      return
    }
    if (modo === 'tatica') {
      alvo = new Vector3(MEIO_X, 0, MEIO_Z + 2)
      elevacao = 52
      fov = 30
      // o campo inteiro cabe (na largura e na profundidade)
      largura = Math.max(COMPRIMENTO + 14, (LARGURA + 18) * aspecto * 0.95)
    } else if (modo === 'bola') {
      alvo = new Vector3(limitar(q.foco.x, 8, COMPRIMENTO - 8), 0.6, limitar(q.foco.z, 6, LARGURA - 2))
      elevacao = 18
      fov = 20
      largura = limitar(this.larguraCss / 34, 20, 34)
    } else {
      alvo = new Vector3(limitar(q.foco.x, 15, COMPRIMENTO - 15), 0, limitar(MEIO_Z + (q.foco.z - MEIO_Z) * 0.4 - 1, 24, 40))
      elevacao = 19
      fov = 22
      largura = limitar(this.larguraCss / 20, 40, 70)
    }
    const fovRad = (fov * Math.PI) / 180
    const alturaVisivel = largura / aspecto
    const distancia = alturaVisivel / (2 * Math.tan(fovRad / 2))
    const e = (elevacao * Math.PI) / 180
    const pos = new Vector3(alvo.x, alvo.y + Math.sin(e) * distancia, alvo.z + Math.cos(e) * distancia)
    this.moverCamera(alvo, pos, fov, dt, modo === 'bola' ? 5 : 2.6)
    this.ajustarNeblina(modo === 'tatica' ? distancia : null, dt)
  }

  /**
   * Neblina na Visao Tatica (teste dos amigos em 2026-12-29: a neblina tampava o campo e a camera Automatica
   * passa o resto do jogo nela): de longe a neblina comeca depois do campo e so apaga o estadio e o entorno;
   * nas cameras de perto continua a de sempre. A troca acompanha o movimento da camera.
   */
  private ajustarNeblina(distanciaTatica: number | null, dt: number) {
    const fog = this.scene.fog
    if (!(fog instanceof Fog) || !this.neblinaPerto) return
    const [pertoA, pertoB] = this.neblinaPerto
    const alvoNear = distanciaTatica === null ? pertoA : distanciaTatica + 38
    const alvoFar = distanciaTatica === null ? pertoB : distanciaTatica + 175
    const suave = 1 - Math.exp(-dt * 2.6)
    fog.near += (alvoNear - fog.near) * suave
    fog.far += (alvoFar - fog.far) * suave
  }

  private moverCamera(alvo: Vector3, pos: Vector3, fov: number, dt: number, rapidez: number) {
    const suave = this.iniciouCamera ? 1 - Math.exp(-dt * rapidez) : 1
    this.iniciouCamera = true
    this.alvo.lerp(alvo, suave)
    this.posicao.lerp(pos, suave)
    this.camera.fov += (fov - this.camera.fov) * suave
    this.camera.updateProjectionMatrix()
    const tremor = this.tremor > 0 ? Math.sin(this.tempo * 60) * this.tremor * 0.5 : 0
    this.camera.position.set(this.posicao.x + tremor, this.posicao.y + tremor * 0.5, this.posicao.z)
    this.camera.lookAt(this.alvo.x + tremor, this.alvo.y, this.alvo.z)
  }

  // ---------------------------------------------------------------- sobreposicao 2D

  private naTela(x: number, y: number, z: number): { x: number; y: number; visivel: boolean } {
    const v = new Vector3(x, y, z).project(this.camera)
    return { x: ((v.x + 1) / 2) * this.sobre.width, y: ((1 - v.y) / 2) * this.sobre.height, visivel: v.z < 1 && v.z > -1 }
  }

  /**
   * Visao Tatica em bolinhas: cada jogador e uma bolinha na cor principal do uniforme do jogo, com a borda na
   * segunda cor e o numero (ordem em campo, goleiro = 1); goleiros em amarelo e ciano. Anel branco no portador.
   */
  private desenharBolinhas(c: CanvasRenderingContext2D, q: QuadroTransmissao, k: number, fonte: (px: number, peso?: number) => string) {
    c.save()
    c.globalAlpha = this.bolinhas
    const conta = [0, 0]
    const r = Math.round(9 * k)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const j of q.jogadores) {
      const num = ++conta[j.time]
      const pe = this.naTela(j.x, 0, j.z)
      if (!pe.visivel) continue
      const u = this.cfg.uniformes[j.time]
      c.beginPath()
      c.arc(pe.x + 2 * k, pe.y + 2 * k, r, 0, Math.PI * 2)
      c.fillStyle = 'rgba(0,0,0,0.35)'
      c.fill()
      c.beginPath()
      c.arc(pe.x, pe.y, r, 0, Math.PI * 2)
      c.fillStyle = j.goleiro ? (j.time === 0 ? '#f2d43a' : '#3ad1f2') : u.cores[0]
      c.fill()
      c.lineWidth = Math.max(2, Math.round(2.5 * k))
      c.strokeStyle = j.goleiro ? '#101014' : u.cores[1]
      c.stroke()
      c.font = fonte(10, 900)
      c.lineWidth = Math.round(2.5 * k)
      c.strokeStyle = '#101014'
      c.strokeText(String(num), pe.x, pe.y + k * 0.5)
      c.fillStyle = '#ffffff'
      c.fillText(String(num), pe.x, pe.y + k * 0.5)
      if (j.amarelos > 0) {
        c.fillStyle = '#101014'
        c.fillRect(Math.round(pe.x + r - 2 * k), Math.round(pe.y - r - 2 * k), Math.round(6 * k), Math.round(8 * k))
        c.fillStyle = '#f8d030'
        c.fillRect(Math.round(pe.x + r - k), Math.round(pe.y - r - k), Math.round(4 * k), Math.round(6 * k))
      }
      if (q.portador === j.id) {
        c.beginPath()
        c.arc(pe.x, pe.y, r + 4 * k, 0, Math.PI * 2)
        c.lineWidth = Math.round(2 * k)
        c.strokeStyle = '#ffffff'
        c.stroke()
      }
    }
    const b = this.naTela(q.bola.x, q.bola.y, q.bola.z)
    if (b.visivel) {
      c.beginPath()
      c.arc(b.x, b.y, Math.round(3.5 * k), 0, Math.PI * 2)
      c.fillStyle = '#ffffff'
      c.fill()
      c.lineWidth = Math.round(1.5 * k)
      c.strokeStyle = '#101014'
      c.stroke()
    }
    c.restore()
  }

  private desenharSobreposicao(q: QuadroTransmissao, modo: ModoCamera) {
    const c = this.ctx2d
    if (!c) return
    const W = this.sobre.width
    const H = this.sobre.height
    const k = this.dpr
    c.clearRect(0, 0, W, H)
    c.imageSmoothingEnabled = false
    this.desenharClima2D(c, W, H)
    const s = this.escalaBoneco
    const fonte = (px: number, peso = 800) => `${peso} ${Math.round(px * k)}px Nunito, sans-serif`
    if (modo === 'tatica') this.desenharBloco(c, q)
    if (this.bolinhas > 0) this.desenharBolinhas(c, q, k, fonte)
    // Folego (barra sob os pes) e cartao amarelo de quem esta pendurado (na Visao Tatica as bolinhas mandam)
    if (this.bolinhas <= 0.5) for (const j of q.jogadores) {
      const pe = this.naTela(j.x, 0, j.z)
      if (!pe.visivel) continue
      if (j.energia < 40 && j.anim !== 'caido') {
        const w = Math.round(18 * k)
        const h = Math.max(2, Math.round(3 * k))
        const x = Math.round(pe.x - w / 2)
        const y = Math.round(pe.y + 3 * k)
        c.fillStyle = '#101014'
        c.fillRect(x - k, y - k, w + 2 * k, h + 2 * k)
        c.fillStyle = j.energia < 22 ? '#e83030' : '#f8b020'
        c.fillRect(x, y, Math.max(k, Math.round((w * j.energia) / 100)), h)
      }
      // Grande fase: estrela dourada; machucado: cruz vermelha (icones de status)
      if (j.emAlta || j.lesionado) {
        const cabeca = this.naTela(j.x, ALTURA_SPRITE * s + 0.1, j.z)
        const px = (dx: number, dy: number, w: number, h: number, cor: string) => {
          c.fillStyle = cor
          c.fillRect(Math.round(cabeca.x + dx * k), Math.round(cabeca.y + dy * k), Math.round(w * k), Math.round(h * k))
        }
        if (j.lesionado) {
          px(-13, -1, 9, 9, '#101014')
          px(-12, 0, 7, 7, '#ffffff')
          px(-9.5, 1, 2, 5, '#e02828')
          px(-11, 2.5, 5, 2, '#e02828')
        } else {
          // estrela de 5 pontas (9x9) com contorno escuro, brilho em cima e sombra embaixo
          const x0 = -13
          const y0 = -2
          for (const [dx, dy] of CONTORNO_ESTRELA) px(x0 + dx, y0 + dy, 1, 1, '#101014')
          ESTRELA_GRANDE_FASE.forEach((linha, dy) => {
            for (let dx = 0; dx < linha.length; dx++) {
              const m = linha[dx]
              if (m !== '.') px(x0 + dx, y0 + dy, 1, 1, m === 'b' ? '#fff6c0' : m === 's' ? '#c89010' : '#f8d030')
            }
          })
        }
      }
      // Enjoado (churrasco): carinha verde de nausea
      if (j.enjoado && !j.lesionado) {
        const cabeca = this.naTela(j.x, ALTURA_SPRITE * s + 0.1, j.z)
        const px = (dx: number, dy: number, w: number, h: number, cor: string) => {
          c.fillStyle = cor
          c.fillRect(Math.round(cabeca.x + dx * k), Math.round(cabeca.y + dy * k), Math.round(w * k), Math.round(h * k))
        }
        px(-4.5, -12, 9, 9, '#101014')
        px(-3.5, -11, 7, 7, '#7ed04a')
        px(-2.5, -9, 1.5, 1.5, '#101014')
        px(1, -9, 1.5, 1.5, '#101014')
        px(-2, -6.5, 4, 1, '#2c6a1c')
      }
      if (j.amarelos > 0) {
        const cabeca = this.naTela(j.x, ALTURA_SPRITE * s + 0.1, j.z)
        c.fillStyle = '#101014'
        c.fillRect(Math.round(cabeca.x + 5 * k), Math.round(cabeca.y - 1 * k), Math.round(6 * k), Math.round(8 * k))
        c.fillStyle = '#f8d030'
        c.fillRect(Math.round(cabeca.x + 6 * k), Math.round(cabeca.y), Math.round(4 * k), Math.round(6 * k))
      }
    }
    if (this.destaque) this.desenharDestaque(c, q, this.destaque, W, H)
    // Nome do portador da bola
    const dono = q.portador ? q.jogadores.find((j) => j.id === q.portador) : null
    if (dono) {
      const p = this.naTela(dono.x, ALTURA_SPRITE * s + 0.35, dono.z)
      const nome = this.cfg.nomes.get(dono.id) ?? ''
      if (p.visivel && nome) {
        c.font = fonte(12)
        const tw = Math.ceil(c.measureText(nome).width)
        const pad = Math.round(4 * k)
        const tarja = Math.round(5 * k)
        const w = tw + pad * 2 + tarja
        const h = Math.round(17 * k)
        const x = Math.round(limitar(p.x - w / 2, 2, W - w - 2))
        const y = Math.round(limitar(p.y - h, 2, H - h - 2))
        c.fillStyle = '#101014'
        c.fillRect(x - k, y - k, w + 2 * k, h + 2 * k)
        c.fillStyle = 'rgba(20,20,28,0.92)'
        c.fillRect(x, y, w, h)
        c.fillStyle = this.cfg.uniformes[dono.time].cores[0]
        c.fillRect(x, y, tarja, h)
        c.fillStyle = '#ffffff'
        c.textBaseline = 'middle'
        c.fillText(nome, x + tarja + pad, y + h / 2 + k)
      }
    }
    // Cartao levantado pelo arbitro
    if (q.cartao) {
      const p = this.naTela(q.cartao.x, ALTURA_SPRITE * s + 0.6, q.cartao.z)
      const w = Math.round(12 * k)
      const h = Math.round(17 * k)
      c.fillStyle = '#101014'
      c.fillRect(Math.round(p.x - w / 2 - k), Math.round(p.y - h - k), w + 2 * k, h + 2 * k)
      c.fillStyle = q.cartao.cor === 'amarelo' ? '#f8d030' : '#e02828'
      c.fillRect(Math.round(p.x - w / 2), Math.round(p.y - h), w, h)
    }
    // Grito do tecnico (a ordem que o usuario deu)
    if (q.grito) {
      const t = this.tecnicos[q.grito.time]
      if (t) this.desenharGrito(c, q.grito.texto, q.grito.time, t.x, W, H)
    }
    // Placa de substituicao do 4o arbitro (painel de LED): quem entra em verde, quem sai em vermelho
    if (q.placa) this.desenharPlaca(c, q.placa, W, H)
    // Balao do lance (Na trave!, Defesaca!, Falta!, Impedido!)
    if (q.balao) {
      const p = this.naTela(q.balao.x, 3.2 * s, q.balao.z)
      c.font = fonte(15, 900)
      const tw = Math.ceil(c.measureText(q.balao.texto).width)
      const pad = Math.round(7 * k)
      const w = tw + pad * 2
      const h = Math.round(26 * k)
      const x = Math.round(limitar(p.x - w / 2, 4, W - w - 4))
      const y = Math.round(limitar(p.y - h - 8 * k, 4, H - h - 12 * k))
      const b = Math.round(3 * k)
      c.fillStyle = '#16161e'
      c.fillRect(x - b, y - b, w + 2 * b, h + 2 * b)
      c.fillStyle = '#fff8e4'
      c.fillRect(x, y, w, h)
      // rabicho do balao
      const rx = Math.round(limitar(p.x, x + 8 * k, x + w - 8 * k))
      for (let i = 0; i < 6; i++) {
        c.fillStyle = '#16161e'
        c.fillRect(rx - (6 - i) * k - b / 2, y + h + i * k, (6 - i) * 2 * k + b, k)
      }
      for (let i = 0; i < 4; i++) {
        c.fillStyle = '#fff8e4'
        c.fillRect(rx - (4 - i) * k, y + h + i * k - k, (4 - i) * 2 * k, k)
      }
      c.fillStyle = '#16161e'
      c.textBaseline = 'middle'
      c.fillText(q.balao.texto, x + pad, y + h / 2 + k)
    }
  }

  private desenharDestaque(c: CanvasRenderingContext2D, q: QuadroTransmissao, id: string, W: number, H: number) {
    const j = q.jogadores.find((x) => x.id === id)
    if (!j) return
    const k = this.dpr
    const s = this.escalaBoneco
    const pulso = 0.5 + 0.5 * Math.sin(performance.now() / 160)
    const pe = this.naTela(j.x, 0, j.z)
    const topo = this.naTela(j.x, ALTURA_SPRITE * s + 0.6, j.z)
    const nome = this.cfg.nomes.get(id) ?? ''
    const margem = 24 * k
    const dentro = pe.visivel && pe.x > margem && pe.x < W - margem && topo.y > margem && pe.y < H - margem
    c.save()
    c.font = `900 ${Math.round(12 * k)}px Nunito, sans-serif`
    c.textBaseline = 'middle'
    const etiqueta = (x: number, y: number) => {
      const w = Math.ceil(c.measureText(nome).width) + Math.round(10 * k)
      const h = Math.round(18 * k)
      const bx = Math.round(limitar(x - w / 2, 2, W - w - 2))
      const by = Math.round(limitar(y - h, 2, H - h - 2))
      c.fillStyle = '#101014'
      c.fillRect(bx - k, by - k, w + 2 * k, h + 2 * k)
      c.fillStyle = '#ffd23f'
      c.fillRect(bx, by, w, h)
      c.fillStyle = '#101014'
      c.fillText(nome, bx + 5 * k, by + h / 2 + k)
    }
    if (dentro) {
      // Anel pulsando nos pes e seta sobre a cabeca
      c.strokeStyle = '#ffd23f'
      c.lineWidth = Math.max(2, Math.round(3 * k))
      c.beginPath()
      c.ellipse(pe.x, pe.y, (12 + 4 * pulso) * k, (5 + 1.5 * pulso) * k, 0, 0, Math.PI * 2)
      c.stroke()
      const ay = topo.y - 4 * k - pulso * 4 * k
      c.fillStyle = '#101014'
      c.beginPath()
      c.moveTo(topo.x - 8 * k, ay - 9 * k)
      c.lineTo(topo.x + 8 * k, ay - 9 * k)
      c.lineTo(topo.x, ay + 2 * k)
      c.closePath()
      c.fill()
      c.fillStyle = '#ffd23f'
      c.beginPath()
      c.moveTo(topo.x - 5.5 * k, ay - 7.5 * k)
      c.lineTo(topo.x + 5.5 * k, ay - 7.5 * k)
      c.lineTo(topo.x, ay - 0.5 * k)
      c.closePath()
      c.fill()
      etiqueta(topo.x, ay - 11 * k)
    } else {
      // Fora da tela: seta na borda apontando para ele
      const cx = W / 2
      const cy = H / 2
      let dx = pe.x - cx
      let dy = pe.y - cy
      if (!pe.visivel) {
        dx = -dx
        dy = -dy
      }
      const ang = Math.atan2(dy, dx)
      const r = Math.min((W / 2 - margem) / Math.max(1e-6, Math.abs(Math.cos(ang))), (H / 2 - margem) / Math.max(1e-6, Math.abs(Math.sin(ang))))
      const ex = cx + Math.cos(ang) * r
      const ey = cy + Math.sin(ang) * r
      c.translate(ex, ey)
      c.rotate(ang)
      c.fillStyle = '#101014'
      c.beginPath()
      c.moveTo(12 * k, 0)
      c.lineTo(-8 * k, -10 * k)
      c.lineTo(-8 * k, 10 * k)
      c.closePath()
      c.fill()
      c.fillStyle = '#ffd23f'
      c.beginPath()
      c.moveTo(8 * k, 0)
      c.lineTo(-5.5 * k, -7 * k)
      c.lineTo(-5.5 * k, 7 * k)
      c.closePath()
      c.fill()
      c.setTransform(1, 0, 0, 1, 0, 0)
      etiqueta(ex, ey - 14 * k)
    }
    c.restore()
  }

  /** Visao Tatica: faixa do bloco do time do tecnico, da linha defensiva ao jogador mais avancado. */
  private desenharBloco(c: CanvasRenderingContext2D, q: QuadroTransmissao) {
    const time = this.cfg.humano
    const b = blocoDoTime(q, time)
    if (!b) return
    const k = this.dpr
    const cor = this.cfg.uniformes[time].cores[0]
    const canto = (x: number, z: number) => this.naTela(x, 0.02, z)
    const [a1, a2, b2, b1] = [canto(b.xDefesa, 0), canto(b.xDefesa, LARGURA), canto(b.xAtaque, LARGURA), canto(b.xAtaque, 0)]
    c.save()
    c.globalAlpha = 0.16
    c.fillStyle = cor
    c.beginPath()
    c.moveTo(a1.x, a1.y)
    c.lineTo(a2.x, a2.y)
    c.lineTo(b2.x, b2.y)
    c.lineTo(b1.x, b1.y)
    c.closePath()
    c.fill()
    c.globalAlpha = 0.95
    c.lineWidth = Math.max(2, Math.round(2 * k))
    c.setLineDash([Math.round(8 * k), Math.round(6 * k)])
    for (const [p1, p2] of [[a1, a2], [b1, b2]] as const) {
      c.strokeStyle = '#101014'
      c.lineWidth = Math.max(3, Math.round(4 * k))
      c.beginPath()
      c.moveTo(p1.x, p1.y)
      c.lineTo(p2.x, p2.y)
      c.stroke()
      c.strokeStyle = cor
      c.lineWidth = Math.max(2, Math.round(2 * k))
      c.stroke()
    }
    c.setLineDash([])
    c.restore()
    // Rotulos na lateral de baixo (lado da camera)
    c.font = `800 ${Math.round(11 * k)}px Nunito, sans-serif`
    c.textBaseline = 'middle'
    const rotulo = (texto: string, p: { x: number; y: number }) => {
      const w = Math.ceil(c.measureText(texto).width) + Math.round(8 * k)
      const h = Math.round(16 * k)
      const x = Math.round(limitar(p.x - w / 2, 2, this.sobre.width - w - 2))
      const y = Math.round(limitar(p.y + 4 * k, 2, this.sobre.height - h - 2))
      c.fillStyle = 'rgba(16,16,20,0.88)'
      c.fillRect(x, y, w, h)
      c.fillStyle = '#ffffff'
      c.fillText(texto, x + 4 * k, y + h / 2 + k)
    }
    rotulo(`Linha a ${Math.round(b.linhaDoGol)} m do gol • bloco de ${Math.round(b.comprimento)} m`, canto((b.xDefesa + b.xAtaque) / 2, LARGURA))
  }

  private desenharGrito(c: CanvasRenderingContext2D, texto: string, time: 0 | 1, x: number, W: number, H: number) {
    const k = this.dpr
    const p = this.naTela(x, ALTURA_SPRITE * this.escalaBoneco + 0.3, Z_TECNICO)
    c.font = `900 ${Math.round(13 * k)}px Nunito, sans-serif`
    const pad = Math.round(6 * k)
    const w = Math.ceil(c.measureText(texto).width) + pad * 2
    const h = Math.round(22 * k)
    const bx = Math.round(limitar(p.x - w / 2, 4, W - w - 4))
    const by = Math.round(limitar(p.y - h - 6 * k, 4, H - h - 4))
    const b = Math.round(3 * k)
    c.fillStyle = this.cfg.uniformes[time].cores[0]
    c.fillRect(bx - b, by - b, w + 2 * b, h + 2 * b)
    c.fillStyle = '#16161e'
    c.fillRect(bx - b + k, by - b + k, w + 2 * b - 2 * k, h + 2 * b - 2 * k)
    c.fillStyle = '#fff8e4'
    c.fillRect(bx, by, w, h)
    const rx = Math.round(limitar(p.x, bx + 6 * k, bx + w - 6 * k))
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#16161e'
      c.fillRect(rx - (5 - i) * k, by + h + i * k, (5 - i) * 2 * k, k)
    }
    c.fillStyle = '#16161e'
    c.textBaseline = 'middle'
    c.fillText(texto, bx + pad, by + h / 2 + k)
  }

  private desenharPlaca(c: CanvasRenderingContext2D, placa: NonNullable<QuadroTransmissao['placa']>, W: number, H: number) {
    const k = this.dpr
    const p = this.naTela(placa.x, 2.4 * this.escalaBoneco, placa.z)
    const linhas = [
      { seta: '▲', rotulo: 'ENTRA', nome: this.cfg.nomes.get(placa.entraId) ?? '', cor: '#58e858' },
      { seta: '▼', rotulo: 'SAI', nome: this.cfg.nomes.get(placa.saiId) ?? '', cor: '#ff5050' },
    ]
    c.font = `900 ${Math.round(13 * k)}px Nunito, sans-serif`
    const larguraTexto = Math.max(...linhas.map((l) => c.measureText(`${l.seta} ${l.rotulo}  ${l.nome}`).width))
    const pad = Math.round(7 * k)
    const tarja = Math.round(6 * k)
    const alturaLinha = Math.round(18 * k)
    const w = Math.ceil(larguraTexto) + pad * 2 + tarja
    const h = alturaLinha * 2 + pad
    const x = Math.round(limitar(p.x - w / 2, 4, W - w - 4))
    const y = Math.round(limitar(p.y - h, 4, H - h - 4))
    const b = Math.round(3 * k)
    c.fillStyle = '#d8d8dc'
    c.fillRect(x - b, y - b, w + 2 * b, h + 2 * b)
    c.fillStyle = '#0c0c10'
    c.fillRect(x, y, w, h)
    c.fillStyle = this.cfg.uniformes[placa.time].cores[0]
    c.fillRect(x, y, tarja, h)
    c.textBaseline = 'middle'
    linhas.forEach((l, i) => {
      c.fillStyle = l.cor
      c.fillText(`${l.seta} ${l.rotulo}`, x + tarja + pad, y + pad / 2 + alturaLinha * i + alturaLinha / 2 + k)
      c.fillStyle = '#ffffff'
      c.fillText(l.nome, x + tarja + pad + c.measureText(`${l.seta} ${l.rotulo}  `).width, y + pad / 2 + alturaLinha * i + alturaLinha / 2 + k)
    })
  }

  /** Chuva caindo e relampago (chuva pesada), por cima da imagem. */
  private desenharClima2D(c: CanvasRenderingContext2D, W: number, H: number) {
    const t = this.cfg.clima.tempo
    if (t !== 'chuva' && t !== 'chuvaPesada') return
    const n = t === 'chuva' ? 90 : 200
    const rng = criarRng(hashSeed(this.cfg.seed, 'chuva-transmissao'))
    const k = this.dpr
    const queda = this.tempo * 520 * k
    c.fillStyle = t === 'chuva' ? 'rgba(210,225,255,0.45)' : 'rgba(210,225,255,0.55)'
    for (let i = 0; i < n; i++) {
      const x0 = rng.proximo() * (W + 80)
      const y = (rng.proximo() * H + queda * (1 + (i % 3) * 0.25)) % H
      const x = (x0 - (y * 0.18)) % (W + 40)
      c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(k)), Math.round(9 * k))
    }
    if (t === 'chuvaPesada') {
      const ciclo = this.tempo % 11
      if (ciclo > 10.75 || (ciclo > 10.55 && ciclo < 10.62)) {
        c.fillStyle = 'rgba(240,244,255,0.35)'
        c.fillRect(0, 0, W, H)
      }
    }
  }

  /** Onde esta um ponto do campo na tela (para baloes de HTML por cima, se precisar). */
  pontoNaTela(x: number, y: number, z: number) {
    const p = this.naTela(x, y, z)
    return { x: p.x / this.dpr, y: p.y / this.dpr }
  }

  /** Ultimo quadro desenhado (para redesenhar ao mudar a camera com o jogo pausado). */
  quadroAtual(): QuadroTransmissao | null {
    return this.ultimoQuadro
  }

  destruir() {
    const materiais = new Set<Material>()
    this.scene.traverse((o: Object3D) => {
      if (o instanceof Mesh || o instanceof Sprite) {
        if (o instanceof Mesh) o.geometry.dispose()
        const m = o.material as Material | Material[]
        for (const mat of Array.isArray(m) ? m : [m]) materiais.add(mat)
      }
    })
    for (const m of materiais) {
      const mapa = (m as MeshBasicMaterial).map
      mapa?.dispose()
      m.dispose()
    }
    for (const t of this.torcidas) for (const q of t.quadros) q.dispose()
    this.renderer.dispose()
  }
}

