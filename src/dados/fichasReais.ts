// Fichas congeladas dos jogadores reais para o motor de partidas. O arquivo e grande: so e baixado
// quando a Prancheta ou uma partida abre (pedaco separado do jogo, igual ao Banco de Dados).
import { fichaDaLista, type FichaAtributos } from '../lib/atributos'
import type { ArquivoAtributos } from '../lib/bancoDeDados'

let promessa: Promise<ReadonlyMap<string, FichaAtributos>> | null = null

export function carregarFichasReais(): Promise<ReadonlyMap<string, FichaAtributos>> {
  promessa ??= import('./atributosReais.json')
    .then((m) => {
      const arquivo = m.default as unknown as ArquivoAtributos
      return new Map(Object.entries(arquivo.jogadores).map(([id, r]) => [id, fichaDaLista(r.a)]))
    })
    .catch((erro: unknown) => {
      // Falha de rede: a proxima tentativa baixa de novo
      promessa = null
      throw erro
    })
  return promessa
}
