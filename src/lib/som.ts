// Audio 16-bit procedural via Web Audio API (sem arquivos externos).
// Sons de interface, leilao, fogos e da partida (apito, trave, gol e torcida).

const CHAVE_MUDO = 'camisapesada_mudo'
let contexto: AudioContext | null = null
let mudo = typeof localStorage !== 'undefined' && localStorage.getItem(CHAVE_MUDO) === '1'

function obterContexto(): AudioContext | null {
  if (mudo) return null
  if (!contexto) {
    const Construtor = window.AudioContext
    if (!Construtor) return null
    contexto = new Construtor()
  }
  if (contexto.state === 'suspended') void contexto.resume()
  return contexto
}

// Celulares (e o Chrome) so deixam o site tocar som se o audio for ligado DURANTE um toque ou
// tecla. A fanfarra da Cerimonia toca depois de salvar no banco (fora do toque) e ficava muda:
// o primeiro toque em qualquer lugar ja liga o audio, com um som vazio que o iPhone exige.
function destravarAudio() {
  const ctx = obterContexto()
  if (!ctx) return
  const vazio = ctx.createBuffer(1, 1, ctx.sampleRate)
  const fonte = ctx.createBufferSource()
  fonte.buffer = vazio
  fonte.connect(ctx.destination)
  fonte.start()
}
if (typeof window !== 'undefined') {
  for (const evento of ['pointerdown', 'keydown', 'touchend'] as const) {
    window.addEventListener(evento, destravarAudio, { capture: true, passive: true })
  }
}

/** Toca uma nota de onda quadrada (timbre classico de console 16-bit). */
function nota(freq: number, inicio: number, duracao: number, volume = 0.06, tipo: OscillatorType = 'square') {
  const ctx = obterContexto()
  if (!ctx) return
  const osc = ctx.createOscillator()
  const ganho = ctx.createGain()
  osc.type = tipo
  osc.frequency.setValueAtTime(freq, ctx.currentTime + inicio)
  ganho.gain.setValueAtTime(volume, ctx.currentTime + inicio)
  ganho.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + inicio + duracao)
  osc.connect(ganho).connect(ctx.destination)
  osc.start(ctx.currentTime + inicio)
  osc.stop(ctx.currentTime + inicio + duracao + 0.02)
}

let ruidoBranco: AudioBuffer | null = null

/** Buffer de ruido de sequencia fixa (sem Math.random): o mesmo chiado sempre. */
function bufferDeRuido(ctx: AudioContext): AudioBuffer {
  if (!ruidoBranco || ruidoBranco.sampleRate !== ctx.sampleRate) {
    ruidoBranco = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const dados = ruidoBranco.getChannelData(0)
    let x = 0x2545f491
    for (let i = 0; i < dados.length; i++) {
      x ^= x << 13
      x ^= x >>> 17
      x ^= x << 5
      dados[i] = ((x >>> 0) / 0xffffffff) * 2 - 1
    }
  }
  return ruidoBranco
}

/** Chiado (caixa da bateria, estouro de fogos): ruido filtrado com volume caindo. */
function ruido(inicio: number, duracao: number, volume: number, filtro: BiquadFilterType, freq: number) {
  const ctx = obterContexto()
  if (!ctx) return
  const fonte = ctx.createBufferSource()
  fonte.buffer = bufferDeRuido(ctx)
  const passa = ctx.createBiquadFilter()
  passa.type = filtro
  passa.frequency.value = freq
  const ganho = ctx.createGain()
  ganho.gain.setValueAtTime(volume, ctx.currentTime + inicio)
  ganho.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + inicio + duracao)
  fonte.connect(passa).connect(ganho).connect(ctx.destination)
  fonte.start(ctx.currentTime + inicio, (inicio * 7919) % 0.5)
  fonte.stop(ctx.currentTime + inicio + duracao + 0.02)
}

// Fanfarra da Cerimonia de Fundacao (~2,5 s): melodia, segunda voz, baixo e caixa com rufo final.
// [frequencia, inicio, duracao]
const FANFARRA_MELODIA: ReadonlyArray<readonly [number, number, number]> = [
  [523, 0, 0.1], [659, 0.12, 0.1], [784, 0.24, 0.1], [1047, 0.36, 0.3],
  [784, 0.72, 0.12], [1047, 0.86, 0.5],
  [880, 1.45, 0.15], [988, 1.62, 0.15], [1047, 1.79, 0.75],
]
const FANFARRA_SEGUNDA: ReadonlyArray<readonly [number, number, number]> = [
  [659, 0.36, 0.3], [659, 0.86, 0.5], [698, 1.45, 0.15], [784, 1.62, 0.15], [784, 1.79, 0.75],
]
const FANFARRA_BAIXO: ReadonlyArray<readonly [number, number, number]> = [
  [131, 0, 0.6], [98, 0.72, 0.6], [175, 1.45, 0.15], [196, 1.62, 0.15], [131, 1.79, 0.75],
]
const FANFARRA_CAIXA = [0, 0.36, 0.72, 0.86, 1.45, 1.51, 1.57, 1.62, 1.68, 1.74]

export const som = {
  clique: () => nota(660, 0, 0.05, 0.04),
  confirmar: () => {
    nota(523, 0, 0.08)
    nota(784, 0.08, 0.12)
  },
  erro: () => {
    nota(220, 0, 0.12, 0.05, 'sawtooth')
    nota(165, 0.12, 0.16, 0.05, 'sawtooth')
  },
  moeda: () => {
    nota(988, 0, 0.06)
    nota(1319, 0.06, 0.18)
  },
  dica: () => {
    nota(880, 0, 0.05, 0.03, 'triangle')
    nota(1175, 0.06, 0.08, 0.03, 'triangle')
  },
  fanfarra: () => {
    for (const [f, t, d] of FANFARRA_MELODIA) nota(f, t, d, 0.07)
    for (const [f, t, d] of FANFARRA_SEGUNDA) nota(f, t, d, 0.035)
    for (const [f, t, d] of FANFARRA_BAIXO) nota(f, t, d, 0.12, 'triangle')
    for (const t of FANFARRA_CAIXA) ruido(t, 0.09, 0.08, 'highpass', 1800)
    ruido(1.79, 0.8, 0.07, 'bandpass', 5000) // prato
  },
  /** Assobio do foguete subindo. */
  foguete: () => {
    const ctx = obterContexto()
    if (!ctx) return
    const osc = ctx.createOscillator()
    const ganho = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(500, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1500, ctx.currentTime + 0.45)
    ganho.gain.setValueAtTime(0.012, ctx.currentTime)
    ganho.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5)
    osc.connect(ganho).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.52)
  },
  /** Aperto de maos do contrato: vento dos bracos, a batida das maos, 3 balancadas e o sino. */
  aperto: () => {
    ruido(0, 0.5, 0.05, 'bandpass', 900)
    ruido(0.58, 0.09, 0.13, 'lowpass', 1300)
    nota(196, 0.58, 0.12, 0.07, 'triangle')
    for (const t of [0.85, 1.2, 1.55]) ruido(t, 0.05, 0.06, 'lowpass', 700)
    nota(784, 1.8, 0.1, 0.05)
    nota(988, 1.9, 0.1, 0.05)
    nota(1319, 2.0, 0.35, 0.06)
  },
  /** Leilao: alguem deu um lance (plim curto). */
  lance: () => {
    nota(1047, 0, 0.05, 0.05)
    nota(1568, 0.05, 0.09, 0.045)
  },
  /** Leilao: tique do relogio nos ultimos segundos. */
  tique: () => nota(1760, 0, 0.03, 0.035, 'square'),
  /** Leilao: batida do martelo de madeira (vendido!). */
  martelo: () => {
    ruido(0, 0.12, 0.16, 'lowpass', 600)
    nota(110, 0, 0.14, 0.09, 'triangle')
    ruido(0.16, 0.08, 0.08, 'lowpass', 900)
    nota(147, 0.16, 0.1, 0.05, 'triangle')
  },
  /** Apito do arbitro: `vezes` silvos curtos (3 = fim de jogo). */
  apito: (vezes = 1) => {
    for (let i = 0; i < vezes; i++) {
      const t = i * 0.32
      nota(2490, t, i === vezes - 1 ? 0.42 : 0.2, 0.035, 'square')
      nota(2640, t + 0.01, i === vezes - 1 ? 0.4 : 0.18, 0.02, 'square')
      ruido(t, 0.2, 0.02, 'bandpass', 2600)
    }
  },
  /** Explosao do gol: rede, torcida e o "GOOOL" de fanfarra curta. */
  gol: () => {
    ruido(0, 0.18, 0.09, 'lowpass', 500)
    ruido(0.1, 1.6, 0.07, 'bandpass', 1100)
    for (const [f, t, d] of [[523, 0.1, 0.12], [659, 0.22, 0.12], [784, 0.34, 0.12], [1047, 0.46, 0.5]] as const) nota(f, t, d, 0.06)
    nota(131, 0.1, 0.8, 0.1, 'triangle')
  },
  /** Bola na trave: o "plem" metalico. */
  trave: () => {
    nota(1568, 0, 0.35, 0.05, 'triangle')
    nota(2093, 0, 0.25, 0.03, 'square')
    ruido(0, 0.06, 0.05, 'highpass', 3000)
  },
  /** Grito curto da torcida (defesa dificil, chance perdida). */
  torcida: () => ruido(0, 0.7, 0.05, 'bandpass', 900),
  /** Latido do cachorro caramelo (dois "au" curtos). */
  latido: () => {
    for (const t of [0, 0.22]) {
      nota(520, t, 0.07, 0.05, 'sawtooth')
      nota(340, t + 0.04, 0.09, 0.05, 'sawtooth')
      ruido(t, 0.08, 0.03, 'bandpass', 1200)
    }
  },
  /** Gerador apagando: tom descendo e um estalo. */
  apagao: () => {
    for (const [f, t] of [[440, 0], [330, 0.12], [220, 0.24], [110, 0.38]] as const) nota(f, t, 0.14, 0.05, 'square')
    ruido(0.5, 0.12, 0.08, 'lowpass', 400)
  },
  /** Sinalizadores acesos: chiado longo. */
  sinalizador: () => ruido(0, 1.6, 0.05, 'highpass', 2500),
  /** Dado da mesa rolando: tec-tec-tec na madeira e o baque quando para. */
  /** Dado da mesa: sopro do arremesso, os 3 toques na mesa (como na animacao) e o resultado. */
  dado: (acertou = false) => {
    ruido(0, 0.12, 0.025, 'highpass', 3000)
    for (const [t, forca] of [[0.38, 1], [0.66, 0.65], [0.86, 0.4]] as const) {
      ruido(t, 0.035, 0.07 * forca, 'bandpass', 2400)
      nota(170, t, 0.06, 0.05 * forca, 'triangle')
      ruido(t + 0.04, 0.025, 0.03 * forca, 'bandpass', 3400)
    }
    if (acertou) {
      nota(988, 0.92, 0.08, 0.045, 'square')
      nota(1319, 1.0, 0.16, 0.045, 'square')
      nota(1976, 1.0, 0.12, 0.02, 'triangle')
    } else {
      nota(196, 0.92, 0.09, 0.04, 'square')
      nota(147, 1.02, 0.14, 0.04, 'square')
    }
  },
  /** Resenha de um amigo chegando: "ploc" curto de balao. */
  resenha: () => {
    nota(740, 0, 0.04, 0.03, 'triangle')
    nota(988, 0.05, 0.06, 0.03, 'triangle')
  },
  /** Plantao da rodada: vinheta de radio (3 notas) antes da noticia. */
  plantao: () => {
    for (const [f, t] of [[784, 0], [988, 0.12], [1319, 0.24]] as const) nota(f, t, 0.1, 0.045)
    nota(1319, 0.36, 0.22, 0.03, 'triangle')
  },
  /**
   * Refletores acendendo na pagina inicial (no mesmo tempo da onda de luz do PalcoDeAbertura:
   * setores em 0, 170 e 290 ms): o estalo grave de cada banco de lampadas, o zumbido do reator
   * e a torcida crescendo quando o estadio inteiro acende.
   */
  refletores: () => {
    for (const [t, forca] of [[0, 1], [0.17, 0.8], [0.29, 0.65]] as const) {
      ruido(t, 0.07, 0.14 * forca, 'lowpass', 420)
      nota(73, t, 0.14, 0.09 * forca, 'triangle')
      ruido(t + 0.02, 0.03, 0.03 * forca, 'highpass', 5200)
    }
    nota(120, 0.05, 0.9, 0.012, 'sawtooth')
    ruido(0.38, 1.5, 0.05, 'bandpass', 850)
    ruido(0.5, 1.2, 0.025, 'bandpass', 1500)
  },
  /** Estouro do fogo com estalinhos depois. */
  estouro: () => {
    ruido(0, 0.4, 0.1, 'lowpass', 900)
    for (const t of [0.12, 0.19, 0.27, 0.33, 0.42]) ruido(t, 0.03, 0.03, 'highpass', 4000)
  },
}

export function estaMudo(): boolean {
  return mudo
}

export function definirMudo(valor: boolean): void {
  mudo = valor
  localStorage.setItem(CHAVE_MUDO, valor ? '1' : '0')
  if (valor && contexto) void contexto.suspend()
}

export interface TorcidaAmbiente {
  /** 0 = murmurio do jogo parado; 1 = bola na pequena area ou festa do gol. */
  intensidade: (x: number) => void
  parar: () => void
}

/**
 * Som ambiente da arquibancada durante a transmissao: um murmurio continuo que cresce quando a bola
 * chega perto do gol. `tamanho` (0 a 1) e o tamanho do publico (estadio do mandante).
 */
export function criarTorcidaAmbiente(tamanho: number): TorcidaAmbiente {
  let ganho: GainNode | null = null
  let filtro: BiquadFilterNode | null = null
  let fonte: AudioBufferSourceNode | null = null
  const base = 0.006 + 0.01 * tamanho
  const ligar = () => {
    const ctx = obterContexto()
    if (!ctx || ganho) return ctx
    fonte = ctx.createBufferSource()
    fonte.buffer = bufferDeRuido(ctx)
    fonte.loop = true
    filtro = ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.value = 650
    filtro.Q.value = 0.7
    ganho = ctx.createGain()
    ganho.gain.value = 0
    fonte.connect(filtro).connect(ganho).connect(ctx.destination)
    fonte.start()
    return ctx
  }
  return {
    intensidade: (x: number) => {
      const ctx = ligar()
      if (!ctx || !ganho || !filtro) return
      const k = Math.min(1, Math.max(0, x))
      ganho.gain.setTargetAtTime(base * (1 + 3 * k), ctx.currentTime, 0.35)
      filtro.frequency.setTargetAtTime(600 + 700 * k, ctx.currentTime, 0.35)
    },
    parar: () => {
      try {
        fonte?.stop()
      } catch {
        // ja parada
      }
      fonte?.disconnect()
      ganho?.disconnect()
      fonte = null
      ganho = null
      filtro = null
    },
  }
}
