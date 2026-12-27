// Fichas congeladas dos jogadores reais para o motor de partidas. Os arquivos sao grandes: so sao
// baixados quando a Prancheta ou uma partida abre (pedacos separados do jogo, igual ao Banco de Dados).
// Dois arquivos: os do Brasil e da America do Sul (atributosReais.json) e os do resto do mundo que
// jogam as copas (mundoAtributos.json, Fases 3-5 do plano do mundo).
import { fichaDaLista, type FichaAtributos } from '../lib/atributos'
import type { ArquivoAtributos } from '../lib/bancoDeDados'

let promessa: Promise<ReadonlyMap<string, FichaAtributos>> | null = null

export function carregarFichasReais(): Promise<ReadonlyMap<string, FichaAtributos>> {
  promessa ??= Promise.all([import('./atributosReais.json'), import('./mundoAtributos.json')])
    .then(([brasil, mundo]) => {
      const fichas = new Map<string, FichaAtributos>()
      for (const m of [mundo, brasil]) {
        const arquivo = m.default as unknown as ArquivoAtributos
        for (const [id, r] of Object.entries(arquivo.jogadores)) fichas.set(id, fichaDaLista(r.a))
      }
      return fichas
    })
    .catch((erro: unknown) => {
      // Falha de rede: a proxima tentativa baixa de novo
      promessa = null
      throw erro
    })
  return promessa
}
