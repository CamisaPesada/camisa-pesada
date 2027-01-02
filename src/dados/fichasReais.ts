// Fichas congeladas dos jogadores reais para o motor de partidas. Os arquivos sao grandes: so sao
// baixados quando a Prancheta ou uma partida abre (pedacos separados do jogo, igual ao Banco de Dados).
// Dois arquivos: os do Brasil e da America do Sul (atributosReais.json) e os do resto do mundo que
// jogam as copas (mundoAtributos.json, Fases 3-5 do plano do mundo).
import { fichaDaLista, type FichaAtributos } from '../lib/atributos'
import type { ArquivoAtributos } from '../lib/bancoDeDados'
import { registrarLadosNoMotor, type ArquivoLados } from '../lib/ladoNatural'

let promessa: Promise<ReadonlyMap<string, FichaAtributos>> | null = null

export function carregarFichasReais(): Promise<ReadonlyMap<string, FichaAtributos>> {
  promessa ??= Promise.all([import('./atributosReais.json'), import('./mundoAtributos.json'), import('./atributosReais2.json'), import('./ladosReais2.json')])
    .then(([brasil, mundo, brasil2, lados2]) => {
      // Base v2 (ligas novas): ids com prefixo v2-, nao cruzam com os da v1
      registrarLadosNoMotor(lados2.default as unknown as ArquivoLados)
      const fichas = new Map<string, FichaAtributos>()
      for (const m of [mundo, brasil, brasil2]) {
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
