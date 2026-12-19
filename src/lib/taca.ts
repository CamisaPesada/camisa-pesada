// Tacas da Sala de Trofeus em pixel art (16x18), pintadas na hora pela cor do trofeu.
import type { TipoTrofeu } from '../tipos/dominio'

export const LARGURA_TACA = 16
export const ALTURA_TACA = 18

/** o = contorno, a = metal, b = brilho, c = sombra, p = base de madeira, q = plaquinha. */
export const DESENHO_TACA: readonly string[] = [
  '...oooooooooo...',
  '...obaaaaaaco...',
  '.ooobaaaaaacooo.',
  'o..obaaaaaaco..o',
  'o..obaaaaaaco..o',
  '.o.obaaaaaaco.o.',
  '..oobaaaaaacoo..',
  '....obaaaaco....',
  '.....obaaco.....',
  '......oaco......',
  '......oaco......',
  '.....obaaco.....',
  '....obaaaaco....',
  '...oooooooooo...',
  '...oppppppppo...',
  '...oppqqqqppo...',
  '...oppppppppo...',
  '..oooooooooooo..',
]

type Rgb = readonly [number, number, number]

/** Metal de cada trofeu: [metal, brilho, sombra]. */
export const METAL_TACA: Readonly<Record<TipoTrofeu, readonly [Rgb, Rgb, Rgb]>> = {
  campeao: [[242, 194, 58], [255, 243, 160], [176, 122, 18]],
  vice: [[200, 207, 216], [255, 255, 255], [125, 135, 148]],
  terceiro: [[196, 122, 58], [240, 178, 122], [122, 67, 24]],
  quarto: [[196, 122, 58], [240, 178, 122], [122, 67, 24]],
  acesso: [[92, 184, 92], [190, 240, 170], [40, 110, 50]],
}

const FIXAS: Readonly<Record<string, Rgb>> = {
  o: [30, 16, 8],
  p: [138, 90, 48],
  q: [232, 217, 168],
}

export function tacaParaRgba(tipo: TipoTrofeu): Uint8ClampedArray<ArrayBuffer> {
  const [metal, brilho, sombra] = METAL_TACA[tipo]
  const cores: Readonly<Record<string, Rgb>> = { ...FIXAS, a: metal, b: brilho, c: sombra }
  const px = new Uint8ClampedArray(new ArrayBuffer(LARGURA_TACA * ALTURA_TACA * 4))
  DESENHO_TACA.forEach((linha, y) => {
    for (let x = 0; x < LARGURA_TACA; x++) {
      const cor = cores[linha[x]]
      if (!cor) continue
      const i = (y * LARGURA_TACA + x) * 4
      px[i] = cor[0]
      px[i + 1] = cor[1]
      px[i + 2] = cor[2]
      px[i + 3] = 255
    }
  })
  return px
}
