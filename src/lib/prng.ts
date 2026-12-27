// Gerador pseudoaleatorio DETERMINISTICO (Regra R2 do APRENDIZADOS_E_BUGS.md).
// Proibido Math.random() em logica de jogo: use sempre criarRng(seed).

/** Converte qualquer lista de partes (numeros/textos) em uma seed uint32 estavel. */
export function hashSeed(...partes: Array<string | number>): number {
  const texto = partes.map((p) => String(p)).join('|')
  // cyrb53 reduzido para 32 bits
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h1 ^ h2) >>> 0
}

export interface Rng {
  /** Numero em [0, 1) */
  proximo(): number
  /** Inteiro em [min, max] (inclusivo) */
  inteiro(min: number, max: number): number
  /** true com a probabilidade informada (0..1) */
  chance(probabilidade: number): boolean
  /** Elemento sorteado de uma lista nao vazia */
  escolher<T>(lista: readonly T[]): T
  /** Copia embaralhada (Fisher-Yates) */
  embaralhar<T>(lista: readonly T[]): T[]
  /** Distribuicao aproximadamente normal (media, desvio) */
  normal(media: number, desvio: number): number
}

/** Mulberry32: rapido, 32 bits, identico em todos os navegadores. */
export function criarRng(seed: number): Rng {
  let estado = seed >>> 0
  const proximo = (): number => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: Rng = {
    proximo,
    inteiro: (min, max) => min + Math.floor(proximo() * (max - min + 1)),
    chance: (p) => proximo() < p,
    escolher: (lista) => lista[Math.floor(proximo() * lista.length)],
    embaralhar: (lista) => {
      const copia = [...lista]
      for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(proximo() * (i + 1))
        ;[copia[i], copia[j]] = [copia[j], copia[i]]
      }
      return copia
    },
    normal: (media, desvio) => {
      // Box-Muller usando dois sorteios do mesmo gerador
      const u = Math.max(proximo(), 1e-9)
      const v = proximo()
      return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    },
  }
  return rng
}

/** Seed nova para ligas/partidas (nao e logica de jogo: usa crypto do navegador). */
export function novaSeedAleatoria(): number {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  // Mantem dentro de 31 bits para caber com folga em bigint/JSON
  return buffer[0] & 0x7fffffff
}
