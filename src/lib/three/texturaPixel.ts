// Regra R1.4: TODA textura do Three.js passa por aqui (NearestFilter, sem mipmaps).
import { CanvasTexture, NearestFilter, SRGBColorSpace, type Texture } from 'three'

export function configurarTexturaPixel<T extends Texture>(textura: T): T {
  textura.magFilter = NearestFilter
  textura.minFilter = NearestFilter
  textura.generateMipmaps = false
  textura.colorSpace = SRGBColorSpace
  textura.needsUpdate = true
  return textura
}

/** Cria uma textura nitida a partir de um canvas de pixel art (sprites, escudos, placas). */
export function criarTexturaPixel<C extends HTMLCanvasElement | OffscreenCanvas>(canvas: C): CanvasTexture<C> {
  return configurarTexturaPixel(new CanvasTexture<C>(canvas))
}
