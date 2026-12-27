// Carrega a base real (clubes, jogadores e atributos congelados) so quando o Banco de Dados abre:
// os arquivos sao grandes e ficam num pedaco separado do jogo (nao pesam na primeira tela).
import type { BaseReal } from '../lib/baseReal'
import { montarBanco, type ArquivoAtributos, type BancoMontado } from '../lib/bancoDeDados'

let promessa: Promise<BancoMontado> | null = null

export function carregarBanco(): Promise<BancoMontado> {
  promessa ??= Promise.all([import('./baseReal.json'), import('./atributosReais.json')])
    .then(([base, atributos]) => montarBanco(base.default as unknown as BaseReal, atributos.default as unknown as ArquivoAtributos))
    .catch((erro: unknown) => {
      // Falha de rede: a proxima tentativa baixa de novo
      promessa = null
      throw erro
    })
  return promessa
}

let comMundo: Promise<BancoMontado> | null = null

/**
 * A tela do Banco de Dados mostra tambem a tabela mundial das copas (grupo "Resto do mundo"): base
 * real + mundoReal.json, no mesmo formato. So a tela usa (a criacao da liga usa so a base real).
 */
export function carregarBancoComMundo(): Promise<BancoMontado> {
  comMundo ??= Promise.all([carregarBanco(), import('./mundoReal.json'), import('./mundoAtributos.json')])
    .then(([banco, mundo, atributos]) => {
      const m = mundo.default as unknown as BaseReal
      const a = atributos.default as unknown as ArquivoAtributos
      return montarBanco(
        { ...banco.base, clubes: [...banco.base.clubes, ...m.clubes], jogadores: [...banco.base.jogadores, ...m.jogadores] },
        { ...banco.atributos, jogadores: { ...banco.atributos.jogadores, ...a.jogadores } },
      )
    })
    .catch((erro: unknown) => {
      comMundo = null
      throw erro
    })
  return comMundo
}
