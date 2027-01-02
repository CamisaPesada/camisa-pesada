// Ponto unico para desenhar o estadio em qualquer uma das 3 vistas (decisao do dono em 2026-12-15).
import { aplicarClima, type AlcanceDaLuz } from './camadaClima'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, nivelSeguro, type ParametrosEstadio, type VistaEstadio } from './comum'
import type { EstadioEspecial } from './clubesReais'
import { ALTURA_NOVO, LARGURA_NOVO } from './novo/arte'
import { desenharMaqueteMineirao } from './novo/mineiraoMaquete'
import { desenharPanoramaMineirao } from './novo/mineiraoPanorama'
import { desenharPostalMineirao } from './novo/mineiraoPostal'
import { vistasDoEspecial } from './novo/especiais'
import { ESTADIOS_ESPECIAIS } from './clubesReais'
import { desenharGenerico } from './novo/generico'

export { ALTURA_ESTADIO, LARGURA_ESTADIO }

export const NOME_VISTA: Record<VistaEstadio, { letra: string; nome: string; descricao: string }> = {
  panorama: { letra: 'A', nome: 'Panorama', descricao: 'De lado, da beira do campo, com a paisagem da região ao fundo.' },
  maquete: { letra: 'B', nome: 'Maquete', descricao: 'O complexo inteiro visto de cima: arquibancadas, torres de luz e o CT.' },
  postal: { letra: 'C', nome: 'Cartão-postal', descricao: 'A fachada vista da rua, com a cidade da região.' },
}

/** Os estadios especiais no motor novo (3D em pixel art, 480x270); o generico tambem (novo/generico.ts), pelos niveis e pela regiao. */
const MOTOR_NOVO: Partial<Record<EstadioEspecial, Record<VistaEstadio, (cores: readonly string[]) => Uint8ClampedArray<ArrayBuffer>>>> = {
  mineirao: { maquete: desenharMaqueteMineirao, panorama: desenharPanoramaMineirao, postal: desenharPostalMineirao },
}
for (const e of ESTADIOS_ESPECIAIS) {
  const v = vistasDoEspecial(e)
  if (v) MOTOR_NOVO[e] = v
}

/** Onde os refletores iluminam a noite nos desenhos do motor novo (coordenadas de 480x270). */
const LUZ_NOVO: Record<VistaEstadio, AlcanceDaLuz> = {
  // o estadio fica no meio-esquerda da foto de drone
  maquete: (x, y) => {
    const d = Math.hypot((x - 230) / 135, (y - 136) / 84)
    return Math.max(0, 1 - Math.max(0, d - 1) * 2.4)
  },
  panorama: (_x, y) => (y >= 138 ? 1 : Math.max(0, 1 - (138 - y) / 105)),
  // o brilho sai de dentro do estadio (centro da fachada) e banha a esplanada
  postal: (x, y) => Math.max(0, 1 - Math.hypot((x - 240) / 1.6, y - 165) / 135),
}

/** Tamanho nativo do desenho (largura, altura): todos no motor novo, 480x270. */
export function tamanhoDoEstadio(_especial?: EstadioEspecial | null): { largura: number; altura: number } {
  return { largura: LARGURA_NOVO, altura: ALTURA_NOVO }
}

function desenharSemClima(vista: VistaEstadio, p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const novo = p.especial ? MOTOR_NOVO[p.especial] : undefined
  if (novo) return novo[vista](p.cores)
  return desenharGenerico(vista, p)
}

export function desenharEstadio(vista: VistaEstadio, p: ParametrosEstadio): Uint8ClampedArray<ArrayBuffer> {
  const dados = desenharSemClima(vista, p)
  if (p.clima && (p.clima.tempo !== 'sol' || p.clima.horario !== 'dia')) {
    aplicarClima(dados, p.clima, vista, nivelSeguro(p.niveis.iluminacao), LARGURA_NOVO, ALTURA_NOVO, LUZ_NOVO[vista])
  }
  return dados
}
