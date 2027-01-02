// Ilustracao pixel art do estadio (480x270 nativo no motor novo; ampliado por CSS em escala inteira, Regra R1.2).
// Tres vistas do mesmo estadio (A Panorama, B Maquete, C Cartao-postal), com o cenario da regiao.
import { useEffect, useMemo, useState } from 'react'
import type { ParametrosEstadio, SetorEstadio, VistaEstadio } from '../lib/estadio/comum'
import { NOME_VISTA, tamanhoDoEstadio } from '../lib/estadio/desenhar'
import { chaveDoDesenho, desenharEmSegundoPlano, desenhoGuardado } from '../lib/estadio/desenhoEmSegundoPlano'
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

type Pixels = Uint8ClampedArray<ArrayBuffer>

/** Desenho do estadio (motor novo, pesado): no trabalhador, com cache. */
function useDesenho(vista: VistaEstadio, p: ParametrosEstadio): Pixels | null {
  const chave = useMemo(() => chaveDoDesenho(vista, p), [vista, p])
  const [pronto, setPronto] = useState<{ chave: string; dados: Pixels } | null>(null)
  useEffect(() => {
    if (desenhoGuardado(chave)) return
    let vivo = true
    void desenharEmSegundoPlano(vista, p).then((dados) => {
      if (vivo) setPronto({ chave, dados })
    })
    return () => {
      vivo = false
    }
  }, [chave, vista, p])
  return desenhoGuardado(chave) ?? (pronto?.chave === chave ? pronto.dados : null)
}

export function EstadioPixel({ niveis, regiao, cores, nome, vista, obra = null, clima = null, especial = null, escala = 2 }: Props) {
  const { arquibancada, gramado, ct, iluminacao } = niveis
  const chaveCores = cores.join()
  const tempo = clima?.tempo ?? 'sol'
  const horario = clima?.horario ?? 'dia'
  const parametros = useMemo<ParametrosEstadio>(
    () => ({
      niveis: { arquibancada, gramado, ct, iluminacao },
      regiao,
      cores: chaveCores.split(','),
      nome,
      obra,
      clima: { tempo, horario },
      especial,
    }),
    [arquibancada, gramado, ct, iluminacao, regiao, chaveCores, nome, obra, tempo, horario, especial],
  )
  const { largura, altura } = tamanhoDoEstadio(especial)
  const pixels = useDesenho(vista, parametros)
  const titulo = `Ilustração do estádio: vista ${NOME_VISTA[vista].letra}, ${NOME_VISTA[vista].nome}${obra ? ' (em obra, com andaimes)' : ''}`
  const fator = Math.max(1, Math.round(escala))
  if (!pixels) {
    // enquanto o trabalhador desenha: moldura do mesmo tamanho, sem pular a pagina
    return (
      <div
        role="img"
        aria-label={`${titulo} (desenhando)`}
        aria-busy="true"
        className="flex items-center justify-center border-4 border-sombra bg-painel font-titulo text-xl text-apagado"
        style={{ width: largura * fator, maxWidth: '100%', aspectRatio: `${largura} / ${altura}` }}
      >
        <span className="motion-safe:animate-pulse">Desenhando o estádio...</span>
      </div>
    )
  }
  return (
    <CanvasPixel
      largura={largura}
      altura={altura}
      pixels={pixels}
      escala={escala}
      fluido
      titulo={titulo}
      className="block border-4 border-sombra"
    />
  )
}
