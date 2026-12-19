// Selo do lado de campo (E, D ou E/D) ao lado da posicao. Lado dito pela fonte: selo cheio;
// palpite pelo pe: selo tracejado com "~" e a dica "estimado". Ficticios e goleiros: nada.
import { useLadoReal } from '../dados/ladosReais'
import { descricaoLado, ROTULO_LADO } from '../lib/ladoNatural'

export function SeloLado({ realId, className = '' }: { realId: string | null | undefined; className?: string }) {
  const lado = useLadoReal(realId)
  if (!lado) return null
  const texto = descricaoLado(lado)
  return (
    <span
      className={`selo-lado ${lado.estimado ? 'selo-lado-estimado' : ''} ${className}`}
      title={texto}
      aria-label={texto}
      data-lado={lado.lado}
    >
      {lado.estimado ? '~' : ''}
      {ROTULO_LADO[lado.lado]}
    </span>
  )
}

/** Posicao seguida do selo do lado (ex.: "LAT [E]"). */
export function PosicaoComLado({ posicao, realId }: { posicao: string; realId: string | null | undefined }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap">
      {posicao}
      <SeloLado realId={realId} />
    </span>
  )
}
