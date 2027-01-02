// Camada do clima por cima do desenho do estadio (as 3 vistas): o cenario e fixo, o clima muda a cada jogo.
// A noite, so a area dos refletores fica clara, e mais clara quanto maior o nivel da iluminacao.
import { hexParaRgb } from '../paleta'
import { criarRng, hashSeed } from '../prng'
import type { Clima } from './clima'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, type VistaEstadio } from './comum'
import { CX, CY, mundo } from './iso'

/** Quanto a luz dos refletores alcanca o pixel (0 = escuro, 1 = em cheio). */
export type AlcanceDaLuz = (x: number, y: number) => number

/** Luz das vistas de 320x180 (desenho antigo), por vista. */
function alcanceDaLuz(vista: VistaEstadio, x: number, y: number): number {
  if (vista === 'maquete') {
    const [wx, wy] = mundo(x, y)
    const dx = Math.max(0, -wx - 12, wx - CX - 12)
    const dy = Math.max(0, -wy - 12, wy - CY - 12)
    return Math.max(0, 1 - Math.hypot(dx, dy) / 26)
  }
  if (vista === 'panorama') {
    if (y >= 92) return 1
    return Math.max(0, 1 - (92 - y) / 70)
  }
  // postal: o brilho sai de dentro do estadio (centro da fachada) e banha a frente
  const d = Math.hypot((x - 128) / 1.6, y - 110)
  return Math.max(0, 1 - d / 90)
}

const misturar = (a: number, b: number, k: number) => Math.round(a + (b - a) * k)

/** Pixel de lampada (amarelo-claro bem forte): continua aceso a noite. */
const ehLampada = (r: number, g: number, b: number) => r > 235 && g > 220 && b > 150 && b < 215

/**
 * Pinta o clima por cima do desenho. `largura`/`altura` sao as do desenho (320x180 nos antigos, maiores nos do
 * motor novo); `luz` troca a area dos refletores quando o desenho nao e o de 320x180.
 */
export function aplicarClima(
  dados: Uint8ClampedArray,
  clima: Clima,
  vista: VistaEstadio,
  nivelIluminacao: number,
  largura: number = LARGURA_ESTADIO,
  altura: number = ALTURA_ESTADIO,
  luz?: AlcanceDaLuz,
) {
  const L = largura
  const A = altura
  // escala das coisas do ceu (nuvens, estrelas, chuva) em relacao ao desenho de 320x180
  const s = A / ALTURA_ESTADIO
  const alcance: AlcanceDaLuz = luz ?? ((x, y) => alcanceDaLuz(vista, x, y))
  const rng = criarRng(hashSeed('clima-visual', clima.tempo, clima.horario, vista))
  const tom = {
    sol: null,
    nublado: { cor: '#8a8e9a', forca: 0.22 },
    chuva: { cor: '#56647a', forca: 0.28 },
    chuvaPesada: { cor: '#36404e', forca: 0.42 },
    neblina: { cor: '#d8dce4', forca: 0.4 },
  }[clima.tempo]
  const corTom = tom ? hexParaRgb(tom.cor) : null
  const laranja = hexParaRgb('#f07838')
  const noite = hexParaRgb('#0e1430')
  const luzNoite = nivelIluminacao <= 1 ? 0 : 0.45 + ((nivelIluminacao - 2) / 3) * 0.55

  for (let y = 0; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const i = (y * L + x) * 4
      let r = dados[i]
      let g = dados[i + 1]
      let b = dados[i + 2]
      const lampada = ehLampada(r, g, b)
      if (tom && corTom) {
        // neblina mais grossa ao fundo (em cima) nas vistas de lado
        const k = clima.tempo === 'neblina' && vista !== 'maquete' ? tom.forca + 0.25 * (1 - y / A) : tom.forca
        r = misturar(r, corTom[0], k)
        g = misturar(g, corTom[1], k)
        b = misturar(b, corTom[2], k)
      }
      if (clima.horario === 'entardecer') {
        const k = 0.3 - 0.16 * (y / A)
        r = misturar(r, laranja[0], k)
        g = misturar(g, laranja[1], k)
        b = misturar(b, laranja[2], k)
      } else if (clima.horario === 'noite' && !lampada) {
        const luz = luzNoite * alcance(x, y)
        const escurecer = 0.72 * (1 - luz)
        r = misturar(r, noite[0], escurecer)
        g = misturar(g, noite[1], escurecer)
        b = misturar(b, noite[2], escurecer)
      }
      dados[i] = r
      dados[i + 1] = g
      dados[i + 2] = b
    }
  }

  // estrelas no ceu das vistas de lado (noite sem nuvem)
  if (clima.horario === 'noite' && (clima.tempo === 'sol' || clima.tempo === 'neblina') && vista !== 'maquete') {
    for (let e = 0; e < Math.round(40 * s * s); e++) {
      const x = rng.inteiro(0, L - 1)
      const y = rng.inteiro(0, Math.round(30 * s))
      const i = (y * L + x) * 4
      if (dados[i] + dados[i + 1] + dados[i + 2] < 160) {
        dados[i] = 232
        dados[i + 1] = 232
        dados[i + 2] = 200
      }
    }
  }

  // nuvens carregadas (vistas de lado) ou sombras de nuvem (maquete)
  if (clima.tempo !== 'sol' && clima.tempo !== 'neblina') {
    const nuvens = clima.tempo === 'nublado' ? 7 : 10
    for (let n = 0; n < nuvens; n++) {
      const cx = rng.inteiro(0, L)
      const cy = vista === 'maquete' ? rng.inteiro(0, A) : rng.inteiro(0, Math.round(26 * s))
      const rx = Math.round(rng.inteiro(16, 34) * s)
      const ry = Math.round((vista === 'maquete' ? rng.inteiro(8, 14) : rng.inteiro(4, 8)) * s)
      const k = vista === 'maquete' ? 0.14 : clima.tempo === 'nublado' ? 0.45 : 0.55
      const cor = vista === 'maquete' ? [20, 24, 36] : clima.tempo === 'nublado' ? [196, 200, 210] : [104, 112, 128]
      for (let y = Math.max(0, cy - ry); y < Math.min(A, cy + ry); y++) {
        for (let x = Math.max(0, cx - rx); x < Math.min(L, cx + rx); x++) {
          const nx = (x - cx) / rx
          const ny = (y - cy) / ry
          if (nx * nx + ny * ny > 1 || (vista === 'maquete' && (x + y) % 2 === 0)) continue
          const i = (y * L + x) * 4
          dados[i] = misturar(dados[i], cor[0], k)
          dados[i + 1] = misturar(dados[i + 1], cor[1], k)
          dados[i + 2] = misturar(dados[i + 2], cor[2], k)
        }
      }
    }
  }

  // pingos de chuva em diagonal
  if (clima.tempo === 'chuva' || clima.tempo === 'chuvaPesada') {
    const pingos = Math.round((clima.tempo === 'chuva' ? 260 : 700) * s * s)
    const comprimento = clima.tempo === 'chuva' ? 3 : 5
    const cor = clima.horario === 'noite' ? [120, 140, 170] : [190, 210, 235]
    for (let p = 0; p < pingos; p++) {
      const x0 = rng.inteiro(0, L - 1)
      const y0 = rng.inteiro(0, A - 1)
      for (let k = 0; k < comprimento; k++) {
        const x = x0 - Math.floor(k / 2)
        const y = y0 + k
        if (x < 0 || y >= A) break
        const i = (y * L + x) * 4
        dados[i] = misturar(dados[i], cor[0], 0.65)
        dados[i + 1] = misturar(dados[i + 1], cor[1], 0.65)
        dados[i + 2] = misturar(dados[i + 2], cor[2], 0.65)
      }
    }
  }
}
