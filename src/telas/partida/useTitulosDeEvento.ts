// Fila dos titulos dos eventos especiais na transmissao. Cada evento que aparece na tela (a animacao
// chegou nele) entra na fila uma vez; o titulo fica SEGUNDOS_TITULO na tela, mas quando outro esta
// esperando ele cede a vez depois de SEGUNDOS_MINIMOS (festa + sinalizadores + Bubassauro chegam
// juntos; a Bencao chega 3 s depois do cachorro e precisa aparecer na hora em que ele faz xixi).
import { useEffect, useRef, useState } from 'react'
import type { Evento } from '../../lib/motor/tipos'
import { SEGUNDOS_TITULO } from '../../lib/transmissao/tituloEvento'

const SEGUNDOS_MINIMOS = 2.5

export function useTitulosDeEvento(revelados: readonly Evento[], pausado: boolean): Evento | null {
  const vistos = useRef(new WeakSet<Evento>())
  const [fila, setFila] = useState<readonly Evento[]>([])
  const atual = fila[0] ?? null
  const inicio = useRef<{ evento: Evento | null; ms: number }>({ evento: null, ms: 0 })

  useEffect(() => {
    if (pausado) return
    const novos = revelados.filter((e) => e.especial && !vistos.current.has(e))
    if (novos.length === 0) return
    for (const e of novos) vistos.current.add(e)
    setFila((f) => [...f, ...novos])
  }, [revelados, pausado])

  useEffect(() => {
    if (!atual) return
    if (inicio.current.evento !== atual) inicio.current = { evento: atual, ms: performance.now() }
    const passou = (performance.now() - inicio.current.ms) / 1000
    const limite = fila.length > 1 ? SEGUNDOS_MINIMOS : SEGUNDOS_TITULO
    const id = window.setTimeout(() => setFila((f) => f.slice(1)), Math.max(0, limite - passou) * 1000)
    return () => window.clearTimeout(id)
  }, [atual, fila.length])

  return atual
}
