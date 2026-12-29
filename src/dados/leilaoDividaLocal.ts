// Modo local do Leilao da Divida: as mesmas regras de processar_financas_rodada (abre e fecha o
// leilao), leiloes_divida_fechar e lance_leilao_divida do banco (supabase_schema.sql), sobre o banco
// do navegador. Regras puras em src/lib/financas.ts (problemaNoLanceDivida e resolverLeilaoDivida).
import { MSG_LEILAO_DIVIDA as MSG, precoMinimoLeilaoDivida, problemaNoLanceDivida, resolverLeilaoDivida } from '../lib/financas'
import type { Clube, Jogador, LancamentoExtrato, LeilaoDividaInfo, Liga } from '../tipos/dominio'
import { contarChegada } from '../lib/temporada/entrosamento'
import { gerarId } from './repositorio'
import { registrarNegocio, type BaseNegociosLocal } from './negociosLocal'

export interface LeilaoDividaLocal extends LeilaoDividaInfo {
  criadoEm: string
}

export interface BaseLeilaoDividaLocal extends BaseNegociosLocal {
  ligas: Liga[]
  clubes: Clube[]
  jogadores: Jogador[]
  extrato?: Array<LancamentoExtrato & { clubeId: string }>
  leiloesDivida?: LeilaoDividaLocal[]
}

/** Status da liga em que o leilao aceita lances (o Mercado Aberto tambem funciona entre as temporadas). */
export const STATUS_COM_LANCE_DIVIDA: readonly string[] = ['temporada', 'mata_mata', 'entre_temporadas']

/** O jogador desta venda forcada vai ao leilao (o banco ja adiantou os 75% no extrato da rodada). */
export function abrirLeilaoDividaLocal(base: BaseLeilaoDividaLocal, liga: Liga, rodada: number, jogador: Jogador, vendedorId: string): void {
  ;(base.leiloesDivida ??= []).push({
    id: gerarId(),
    ligaId: liga.id,
    temporada: liga.temporadaAtual,
    rodadaAberta: rodada,
    jogadorId: jogador.id,
    vendedorId,
    precoMinimo: precoMinimoLeilaoDivida(jogador.precoBase),
    lanceAtual: 0,
    liderClubeId: null,
    status: 'aberto',
    criadoEm: new Date().toISOString(),
  })
}

/** Jogador com Leilao da Divida aberto: so sai por la (Mercado Aberto e a IA nao pegam). */
export function emLeilaoDivida(base: BaseLeilaoDividaLocal, jogadorId: string): boolean {
  return (base.leiloesDivida ?? []).some((l) => l.jogadorId === jogadorId && l.status === 'aberto')
}

/**
 * leiloes_divida_fechar: fecha os leiloes abertos antes desta rodada (ou todos, na virada). O lider
 * paga o lance e o endividado recebe o que passou do minimo; sem lider (ou sem o dinheiro), o
 * jogador fica livre no mercado.
 */
export function fecharLeiloesDividaLocal(base: BaseLeilaoDividaLocal, liga: Liga, rodada: number | null): void {
  const abertos = (base.leiloesDivida ?? [])
    .filter((l) => l.ligaId === liga.id && l.status === 'aberto' && (rodada === null || l.temporada < liga.temporadaAtual || l.rodadaAberta < rodada))
    .sort((a, b) => (a.criadoEm < b.criadoEm ? -1 : a.criadoEm > b.criadoEm ? 1 : a.id < b.id ? -1 : 1))
  const lancar = (clubeId: string, tipo: string, descricao: string, valor: number) =>
    (base.extrato ??= []).push({ id: gerarId(), clubeId, temporada: liga.temporadaAtual, rodada, tipo, descricao, valor, criadoEm: new Date().toISOString() })
  for (const l of abertos) {
    const lider = l.liderClubeId ? base.clubes.find((c) => c.id === l.liderClubeId) : undefined
    const jogador = base.jogadores.find((j) => j.id === l.jogadorId)
    const fim = resolverLeilaoDivida({ ...l, aberto: true }, lider?.caixa ?? 0)
    if (fim.resultado === 'vendido' && lider && jogador) {
      registrarNegocio(base, liga, jogador, l.vendedorId, lider.id, fim.pagoPeloComprador, 'divida')
      jogador.clubeId = lider.id
      contarChegada(lider)
      lider.caixa -= fim.pagoPeloComprador
      lancar(lider.id, 'compra', `Leilão da dívida: ${jogador.nome}`, -fim.pagoPeloComprador)
      if (fim.diferencaParaVendedor > 0) {
        const vendedor = base.clubes.find((c) => c.id === l.vendedorId)
        if (vendedor) {
          vendedor.caixa += fim.diferencaParaVendedor
          lancar(vendedor.id, 'venda_forcada', `Leilão da dívida (acima dos 75%): ${jogador.nome}`, fim.diferencaParaVendedor)
        }
      }
      l.status = 'vendido'
    } else {
      l.status = 'sem_lances'
    }
  }
}

/** lance_leilao_divida */
export function darLanceDividaLocal(base: BaseLeilaoDividaLocal, leilaoId: string, clubeId: string, valor: number, uid: string | null): void {
  const l = (base.leiloesDivida ?? []).find((x) => x.id === leilaoId)
  const clube = base.clubes.find((c) => c.id === clubeId)
  if (!uid || !l || !clube || clube.ligaId !== l.ligaId) throw new Error(MSG.naoEncontrado)
  if (clube.donoId !== uid) throw new Error(MSG.soTecnico)
  const liga = base.ligas.find((x) => x.id === l.ligaId)
  const problema = problemaNoLanceDivida({
    leilao: { ...l, aberto: l.status === 'aberto' },
    clubeId,
    arquetipo: clube.arquetipo,
    temporadaEmAndamento: !!liga && STATUS_COM_LANCE_DIVIDA.includes(liga.status),
    caixa: clube.caixa,
    valor,
  })
  if (problema) throw new Error(problema)
  l.lanceAtual = valor
  l.liderClubeId = clubeId
}
