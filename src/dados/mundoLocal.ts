// Tabela mundial no MODO LOCAL de teste (o banco guarda a mesma em supabase_mundo.sql): os clubes de
// fora, os elencos e as vagas da temporada real. Os arquivos sao grandes e so baixam quando uma liga
// com copas precisa deles; as regras das copas (copasLocal.ts) leem a copia ja carregada.
import type { BaseReal } from '../lib/baseReal'
import { montarBanco, type ArquivoAtributos } from '../lib/bancoDeDados'
import { montarMundo, type ClubeDoMundo, type JogadorDoMundo } from '../lib/mundo'
import { vagasIniciais, type VagaInicial } from '../lib/mundoSql'
import { carregarBanco } from './bancoReal'

export interface MundoLocal {
  clubes: ClubeDoMundo[]
  jogadores: JogadorDoMundo[]
  vagas: VagaInicial[]
}

let carregado: MundoLocal | null = null
let promessa: Promise<MundoLocal> | null = null

/** Baixa e monta a tabela mundial (uma vez por pagina). */
export function carregarMundoLocal(): Promise<MundoLocal> {
  if (carregado) return Promise.resolve(carregado)
  promessa ??= Promise.all([carregarBanco(), import('./mundoReal.json'), import('./mundoAtributos.json')])
    .then(([real, mundo, atributos]) => {
      const deFora = montarBanco(mundo.default as unknown as BaseReal, atributos.default as unknown as ArquivoAtributos)
      const { clubes, jogadores } = montarMundo([real, deFora])
      const vagas = vagasIniciais(
        real.base.clubes.filter((c) => c.pais === 'BRA'),
        clubes,
      )
      carregado = { clubes, jogadores, vagas }
      return carregado
    })
    .catch((erro: unknown) => {
      promessa = null
      throw erro
    })
  return promessa
}

/** A tabela mundial ja carregada (null antes de carregarMundoLocal terminar). */
export const mundoLocal = (): MundoLocal | null => carregado

/** So para os testes: usa uma tabela montada fora (sem baixar os arquivos). */
export function definirMundoLocal(m: MundoLocal | null): void {
  carregado = m
  promessa = null
}
