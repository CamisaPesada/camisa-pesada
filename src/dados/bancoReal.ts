// Carrega a base real (clubes, jogadores e atributos congelados) so quando o Banco de Dados abre:
// os arquivos sao grandes e ficam num pedaco separado do jogo (nao pesam na primeira tela).
import type { BaseReal } from '../lib/baseReal'
import { montarBanco, type ArquivoAtributos, type BancoMontado } from '../lib/bancoDeDados'
import { comBase, type VersaoBase } from '../lib/atributos'

const promessas = new Map<VersaoBase, Promise<BancoMontado>>()

/**
 * Base 1: a de sempre (ligas antigas). Base 2 (2027-01-01): elencos das Series A/B/C revistos, para as
 * ligas novas; os OVRs saem com os pesos da base pedida.
 */
export function carregarBanco(versao: VersaoBase = 1): Promise<BancoMontado> {
  let promessa = promessas.get(versao)
  if (!promessa) {
    const arquivos = versao === 2 ? Promise.all([import('./baseReal2.json'), import('./atributosReais2.json')]) : Promise.all([import('./baseReal.json'), import('./atributosReais.json')])
    promessa = arquivos
      .then(([base, atributos]) => comBase(versao, () => montarBanco(base.default as unknown as BaseReal, atributos.default as unknown as ArquivoAtributos)))
      .catch((erro: unknown) => {
        // Falha de rede: a proxima tentativa baixa de novo
        promessas.delete(versao)
        throw erro
      })
    promessas.set(versao, promessa)
  }
  return promessa
}

let comMundo: Promise<BancoMontado> | null = null

/**
 * A tela do Banco de Dados mostra tambem a tabela mundial das copas (grupo "Resto do mundo"): base
 * real + mundoReal.json, no mesmo formato. So a tela usa (a criacao da liga usa so a base real).
 */
export function carregarBancoComMundo(): Promise<BancoMontado> {
  // Mostra a base das ligas novas (v2)
  comMundo ??= Promise.all([carregarBanco(2), import('./mundoReal.json'), import('./mundoAtributos.json')])
    .then(([banco, mundo, atributos]) => {
      const m = mundo.default as unknown as BaseReal
      const a = atributos.default as unknown as ArquivoAtributos
      return comBase(2, () => montarBanco(
        { ...banco.base, clubes: [...banco.base.clubes, ...m.clubes], jogadores: [...banco.base.jogadores, ...m.jogadores] },
        { ...banco.atributos, jogadores: { ...banco.atributos.jogadores, ...a.jogadores } },
      ))
    })
    .catch((erro: unknown) => {
      comMundo = null
      throw erro
    })
  return comMundo
}
