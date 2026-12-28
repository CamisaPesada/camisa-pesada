// Selo do lado de campo (E, D ou E/D) ao lado da posicao. Ficticios e goleiros: nada. O palpite pelo pe
// (laterais e pontas sem lado na fonte) aparece igual ao lado dito pela fonte, sem "~" nem tracejado
// (decisao do dono em 2026-12-28: "deixe como se fosse certeza"; o arquivo continua guardando a origem).
import { useLadoReal } from '../dados/ladosReais'
import { descricaoLado, ROTULO_LADO } from '../lib/ladoNatural'

export function SeloLado({ realId, className = '' }: { realId: string | null | undefined; className?: string }) {
  const lado = useLadoReal(realId)
  if (!lado) return null
  const texto = descricaoLado(lado)
  return (
    <span
      className={`selo-lado ${className}`}
      title={texto}
      aria-label={texto}
      data-lado={lado.lado}
    >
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
