// Barra segmentada (moral, energia, niveis), cor muda conforme o valor.

interface Props {
  valor: number
  maximo?: number
  segmentos?: number
  cores?: 'semaforo' | 'ouro'
  largura?: number
}

export function BarraPixel({ valor, maximo = 100, segmentos = 10, cores = 'semaforo', largura = 120 }: Props) {
  const proporcao = Math.max(0, Math.min(1, valor / maximo))
  const cheios = Math.round(proporcao * segmentos)
  const cor =
    cores === 'ouro' ? '#f8d030' : proporcao >= 0.66 ? '#38b048' : proporcao >= 0.33 ? '#f8d030' : '#e83838'
  return (
    <span
      className="inline-flex gap-[2px] border-2 border-sombra bg-sombra p-[2px]"
      style={{ width: largura }}
      role="meter"
      aria-valuenow={valor}
      aria-valuemin={0}
      aria-valuemax={maximo}
    >
      {Array.from({ length: segmentos }, (_, i) => (
        <span key={i} className="h-3 flex-1" style={{ background: i < cheios ? cor : 'var(--barra-vazia)' }} />
      ))}
    </span>
  )
}
