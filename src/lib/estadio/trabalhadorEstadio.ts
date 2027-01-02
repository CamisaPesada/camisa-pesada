// Trabalhador (Web Worker) que desenha o estadio fora da tela: o motor novo leva perto de 1 s por vista
// e, na thread principal, travaria os cliques nesse tempo.
import { desenharEstadio } from './desenhar'
import type { ParametrosEstadio, VistaEstadio } from './comum'

export interface PedidoDesenho {
  id: number
  vista: VistaEstadio
  p: ParametrosEstadio
}

self.onmessage = (e: MessageEvent<PedidoDesenho>) => {
  const { id, vista, p } = e.data
  const dados = desenharEstadio(vista, p)
  ;(self as unknown as Worker).postMessage({ id, dados }, [dados.buffer])
}
