// Regua de duas pontas em pixel art (item 31 do teste dos amigos, 2026-12-29): duas alcas sobre o mesmo
// trilho para escolher uma faixa (OVR, idade, preco, salario). Dois <input type="range"> empilhados:
// funciona no mouse, no toque e no teclado (setas), cada alca com o proprio rotulo.
interface Props {
  titulo: string
  min: number
  max: number
  passo?: number
  valor: readonly [number, number]
  aoMudar: (v: [number, number]) => void
  /** Como escrever o numero (ex.: dinheiro). */
  formatar?: (n: number) => string
}

export function ReguaDupla({ titulo, min, max, passo = 1, valor, aoMudar, formatar = String }: Props) {
  const [de, ate] = valor
  const total = Math.max(1, max - min)
  const pctDe = ((de - min) / total) * 100
  const pctAte = ((ate - min) / total) * 100
  const mexido = de > min || ate < max
  return (
    <fieldset className="regua-dupla">
      <legend className="flex w-full items-baseline justify-between gap-2 font-texto text-[12px] font-extrabold">
        <span className={mexido ? 'text-texto' : 'text-apagado'}>{titulo}</span>
        <span className="tabular-nums">
          {formatar(de)} – {formatar(ate)}
        </span>
      </legend>
      <div className="regua-trilho" aria-hidden="true">
        <div className="regua-faixa" style={{ left: `${pctDe}%`, width: `${Math.max(0, pctAte - pctDe)}%` }} />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={passo}
        value={de}
        aria-label={`${titulo}: a partir de`}
        aria-valuetext={formatar(de)}
        onChange={(e) => aoMudar([Math.min(Number(e.target.value), ate), ate])}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={passo}
        value={ate}
        aria-label={`${titulo}: até`}
        aria-valuetext={formatar(ate)}
        onChange={(e) => aoMudar([de, Math.max(Number(e.target.value), de)])}
      />
    </fieldset>
  )
}
