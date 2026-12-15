// Ponto unico para desenhar o estadio em qualquer uma das 3 vistas (decisao do dono em 2026-12-15).
import { aplicarClima } from './camadaClima'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, nivelSeguro, type ParametrosEstadio, type VistaEstadio } from './comum'
import { desenharMaquete } from './vistaMaquete'
import { desenharPanorama } from './vistaPanorama'
import { desenharPostal } from './vistaPostal'

export { ALTURA_ESTADIO, LARGURA_ESTADIO }

export const NOME_VISTA: Record<VistaEstadio, { letra: string; nome: string; descricao: string }> = {
  panorama: { letra: 'A', nome: 'Panorama', descricao: 'De lado, da beira do campo, com a paisagem da região ao fundo.' },
  maquete: { letra: 'B', nome: 'Maquete', descricao: 'O complexo inteiro visto de cima: arquibancadas, torres de luz e o CT.' },
  postal: { letra: 'C', nome: 'Cartão-postal', descricao: 'A fachada vista da rua, com a cidade da região.' },
}

function desenharSemClima(vista: VistaEstadio, p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  if (vista === 'panorama') return desenharPanorama(p)
  if (vista === 'postal') return desenharPostal(p)
  return desenharMaquete(p)
}

export function desenharEstadio(vista: VistaEstadio, p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const dados = desenharSemClima(vista, p)
  if (p.clima && (p.clima.tempo !== 'sol' || p.clima.horario !== 'dia')) aplicarClima(dados, p.clima, vista, nivelSeguro(p.niveis.iluminacao))
  return dados
}
