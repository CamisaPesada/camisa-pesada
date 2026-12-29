// Vai e vem da liga no modo local (item 33 do teste dos amigos, 2026-12-29): anota os negocios que
// envolvem um tecnico (compra, venda, multa, troca, Leilao da Divida), como o banco faz em negocio_registrar.
import { gerarId } from './repositorio'
import type { Clube, Jogador, Liga, TipoNegocio, TransferenciaIA } from '../tipos/dominio'

export interface BaseNegociosLocal {
  transferenciasIA?: Array<TransferenciaIA & { ligaId: string }>
}

/** Tipo do negocio de compra ou venda: a IA comprando de tecnico e 'venda'; do livre, 'livre'. */
export function tipoDaTransferencia(vendedor: Clube | undefined, comprador: Clube): TipoNegocio {
  if (!comprador.donoId) return 'venda'
  return vendedor ? 'compra' : 'livre'
}

export function registrarNegocio(base: BaseNegociosLocal, liga: Liga, j: Jogador, deId: string | null, paraId: string, valor: number, tipo: TipoNegocio): void {
  if (liga.status === 'lobby' || liga.status === 'mercado') return
  ;(base.transferenciasIA ??= []).push({
    id: gerarId(),
    ligaId: liga.id,
    temporada: liga.temporadaAtual,
    rodada: liga.rodadaAtual,
    jogadorId: j.id,
    jogadorNome: j.nome,
    posicao: j.posicao,
    overall: j.overall,
    deId,
    paraId,
    valor,
    tipo,
  })
}
