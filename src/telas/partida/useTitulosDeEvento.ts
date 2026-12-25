// Fila dos titulos dos eventos especiais na transmissao. Cada evento que aparece na tela (a animacao
// chegou nele) entra na fila uma vez; o titulo fica SEGUNDOS_TITULO na tela, mas quando outro esta
// esperando ele cede a vez depois de SEGUNDOS_MINIMOS (festa + sinalizadores + Bubassauro chegam
// juntos; a Bencao chega 3 s depois do cachorro e precisa aparecer na hora em que ele faz xixi).
import { useEffect, useRef, useState } from 'react'
import type { Evento } from '../../lib/motor/tipos'
import { SEGUNDOS_TITULO } from '../../lib/transmissao/tituloEvento'

const SEGUNDOS_MINIMOS = 2.5

/**
 * `pausado` (replay): nada novo entra na fila e o titulo da vez nao corre. `escondido` (banner de gol ou
 * duelo de penalti por cima): o titulo continua na fila, mas o tempo dele so conta enquanto aparece; antes,
 * um titulo que chegava junto com um gol vencia escondido atras do banner e ninguem via.
 */
export function useTitulosDeEvento(revelados: readonly Evento[], pausado: boolean, escondido = false): Evento | null {
  const vistos = useRef(new WeakSet<Evento>())
  const [fila, setFila] = useState<readonly Evento[]>([])
  const atual = fila[0] ?? null
  const naTela = useRef<{ evento: Evento | null; ms: number }>({ evento: null, ms: 0 })

  useEffect(() => {
    if (pausado) return
    const novos = revelados.filter((e) => e.especial && !vistos.current.has(e))
    if (novos.length === 0) return
    for (const e of novos) vistos.current.add(e)
    setFila((f) => [...f, ...novos])
  }, [revelados, pausado])

  const parado = pausado || escondido
  useEffect(() => {
    if (!atual || parado) return
    if (naTela.current.evento !== atual) naTela.current = { evento: atual, ms: 0 }
    const registro = naTela.current
    const limite = (fila.length > 1 ? SEGUNDOS_MINIMOS : SEGUNDOS_TITULO) * 1000
    const inicio = performance.now()
    const id = window.setTimeout(() => setFila((f) => f.slice(1)), Math.max(0, limite - registro.ms))
    return () => {
      window.clearTimeout(id)
      // Soma so o tempo em que o titulo apareceu de verdade
      registro.ms += performance.now() - inicio
    }
  }, [atual, fila.length, parado])

  return atual
}
