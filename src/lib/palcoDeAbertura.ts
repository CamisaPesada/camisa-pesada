// Palco da pagina inicial (prototipo, aguarda aprovacao do dono): as lampadas do anel do Mineirao
// apagadas antes do login e acesas com brilho depois. Tudo por codigo, deterministico (Regra R2.1).

/** Cor das lampadas acesas no Panorama do Mineirao novo (faixa do telhado, linhas 40 a 64). */
const LAMPADA = [255, 248, 208] as const
const FAIXA_DO_TELHADO = [40, 64] as const

/** Indices (pixel, nao byte) das lampadas do anel no desenho. */
export function lampadas(pixels: Uint8ClampedArray, largura: number): number[] {
  const achadas: number[] = []
  for (let y = FAIXA_DO_TELHADO[0]; y <= FAIXA_DO_TELHADO[1]; y++) {
    for (let x = 0; x < largura; x++) {
      const i = (y * largura + x) * 4
      if (pixels[i] === LAMPADA[0] && pixels[i + 1] === LAMPADA[1] && pixels[i + 2] === LAMPADA[2]) achadas.push(y * largura + x)
    }
  }
  return achadas
}

/** Copia do desenho com as lampadas apagadas (vidro cinza-azulado, sem luz). */
export function comLampadasApagadas(pixels: Uint8ClampedArray<ArrayBuffer>, largura: number): Uint8ClampedArray<ArrayBuffer> {
  const saida = new Uint8ClampedArray(pixels)
  for (const p of lampadas(pixels, largura)) {
    saida.set([74, 80, 96, 255], p * 4)
  }
  return saida
}

/**
 * Camada de brilho (transparente) com um halo em losango em volta de cada lampada:
 * 3 aneis de pixel com a luz quente dos refletores, mais forte perto da lampada.
 */
export function brilhoDasLampadas(pixels: Uint8ClampedArray, largura: number, altura: number): Uint8ClampedArray<ArrayBuffer> {
  const camada = new Uint8ClampedArray(largura * altura * 4)
  const alfaPorDistancia = [0, 120, 64, 28]
  for (const p of lampadas(pixels, largura)) {
    const lx = p % largura
    const ly = Math.floor(p / largura)
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.abs(dx) + Math.abs(dy)
        if (d === 0 || d > 3) continue
        const x = lx + dx
        const y = ly + dy
        if (x < 0 || y < 0 || x >= largura || y >= altura) continue
        const i = (y * largura + x) * 4
        const alfa = Math.max(camada[i + 3], alfaPorDistancia[d])
        camada.set([255, 240, 190, alfa], i)
      }
    }
  }
  return camada
}

/**
 * Setores que acendem do meio para as pontas, como quem liga os bancos de refletores a partir
 * da tribuna. 5 faixas verticais; o intervalo encolhe (0, 170 e 290 ms) para ler como onda,
 * nao como fila (choreograph, emilkowalski/skills).
 */
export const SETORES_DA_LUZ = [0, 1, 2, 3, 4].map((i) => ({
  recorte: `inset(0 ${100 - (i + 1) * 20}% 0 ${i * 20}%)`,
  atrasoMs: [290, 170, 0, 170, 290][i],
}))

/** Quando o ultimo setor termina de acender (atraso maior + duracao da animacao luz-acende). */
export const DURACAO_DA_LUZ_MS = 290 + 760
