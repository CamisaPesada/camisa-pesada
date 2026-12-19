// Geometria do campo da Transmissao, em metros (campo oficial 105 x 68).
// x: comprimento, do gol do mandante (0) ao gol do visitante (105). z: largura, do lado de la (0)
// ao lado da camera (68). y: altura. O mandante ataca para x = 105.
import type { Lado, Ponto } from '../motor/tipos'

export const COMPRIMENTO = 105
export const LARGURA = 68
export const MEIO_X = COMPRIMENTO / 2
export const MEIO_Z = LARGURA / 2
/** Meia largura do gol (7,32 m) e altura do travessao. */
export const MEIO_GOL = 3.66
export const ALTURA_GOL = 2.44
export const AREA = { fundo: 16.5, meiaLargura: 20.16 }
export const PEQUENA_AREA = { fundo: 5.5, meiaLargura: 9.16 }
export const MARCA_PENALTI = 11
export const RAIO_CIRCULO = 9.15

export interface Vec {
  x: number
  z: number
}

export const vec = (x: number, z: number): Vec => ({ x, z })
export const distancia = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z)
export const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const mistura = (a: number, b: number, t: number) => a + (b - a) * t
export const misturaVec = (a: Vec, b: Vec, t: number): Vec => ({ x: mistura(a.x, b.x, t), z: mistura(a.z, b.z, t) })

/** Ponto do motor (x largura 0-100, y comprimento 0-100) -> metros. */
export const paraMetros = (p: Ponto): Vec => ({ x: (p.y / 100) * COMPRIMENTO, z: (p.x / 100) * LARGURA })

/** Sentido do ataque do time no eixo x. */
export const sentido = (l: Lado): 1 | -1 => (l === 0 ? 1 : -1)
/** Linha do gol que o time ataca. */
export const golAtacado = (l: Lado) => (l === 0 ? COMPRIMENTO : 0)
/** Linha do proprio gol. */
export const golProprio = (l: Lado) => (l === 0 ? 0 : COMPRIMENTO)
/** Distancia de um x ate o proprio gol do time. */
export const doProprioGol = (l: Lado, x: number) => (l === 0 ? x : COMPRIMENTO - x)
/** x a partir de uma distancia do proprio gol. */
export const xDoProprioGol = (l: Lado, d: number) => (l === 0 ? d : COMPRIMENTO - d)

/** Mantem o ponto no gramado (com uma folga para fora das linhas). */
export const dentroDoCampo = (p: Vec, folga = 0.5): Vec => ({ x: limitar(p.x, -folga, COMPRIMENTO + folga), z: limitar(p.z, -folga, LARGURA + folga) })

/** Aproxima a de b andando no maximo `passo` metros. */
export function andar(a: Vec, b: Vec, passo: number): Vec {
  const d = distancia(a, b)
  if (d <= passo || d < 1e-6) return { x: b.x, z: b.z }
  return { x: a.x + ((b.x - a.x) / d) * passo, z: a.z + ((b.z - a.z) / d) * passo }
}
