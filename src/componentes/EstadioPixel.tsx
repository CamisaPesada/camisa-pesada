// Ilustracao pixel art do estadio (320x180 nativo, ampliado por CSS em escala inteira, Regra R1.2).
// Tres vistas do mesmo estadio (A Panorama, B Maquete, C Cartao-postal), com o cenario da regiao.
import { useMemo } from 'react'
import type { SetorEstadio, VistaEstadio } from '../lib/estadio/comum'
import { ALTURA_ESTADIO, LARGURA_ESTADIO, NOME_VISTA, desenharEstadio } from '../lib/estadio/desenhar'
import type { Regiao } from '../lib/estadio/cenario'
import type { Clima } from '../lib/estadio/clima'
import type { EstadioEspecial } from '../lib/estadio/clubesReais'
import type { NivelEstadio } from '../tipos/dominio'
import { CanvasPixel } from './CanvasPixel'

interface Props {
  niveis: NivelEstadio
  regiao: Regiao
  cores: readonly string[]
  nome: string
  vista: VistaEstadio
  obra?: SetorEstadio | null
  clima?: Clima | null
  /** Estadio real com desenho proprio (Maracana, Mineirao...). */
  especial?: EstadioEspecial | null
  escala?: number
}

export function EstadioPixel({ niveis, regiao, cores, nome, vista, obra = null, clima = null, especial = null, escala = 2 }: Props) {
  const { arquibancada, gramado, ct, iluminacao } = niveis
  const chaveCores = cores.join()
  const tempo = clima?.tempo ?? 'sol'
  const horario = clima?.horario ?? 'dia'
  const pixels = useMemo(
    () =>
      desenharEstadio(vista, {
        niveis: { arquibancada, gramado, ct, iluminacao },
        regiao,
        cores: chaveCores.split(','),
        nome,
        obra,
        clima: { tempo, horario },
        especial,
      }),
    [vista, arquibancada, gramado, ct, iluminacao, regiao, chaveCores, nome, obra, tempo, horario, especial],
  )
  return (
    <CanvasPixel
      largura={LARGURA_ESTADIO}
      altura={ALTURA_ESTADIO}
      pixels={pixels}
      escala={escala}
      fluido
      titulo={`Ilustração do estádio: vista ${NOME_VISTA[vista].letra}, ${NOME_VISTA[vista].nome}${obra ? ' (em obra, com andaimes)' : ''}`}
      className="block border-4 border-sombra"
    />
  )
}
