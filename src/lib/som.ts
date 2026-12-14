// Audio 16-bit procedural via Web Audio API (sem arquivos externos).
// Marco 1: sons de interface. Apito, trave, gol e martelo do leilao entram nos proximos marcos.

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
    ;[523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.1, 0.14, 0.05))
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
