// Faixas das reguas do Comprar no Mercado Aberto (item 31 do teste dos amigos, 2026-12-29).
/** Faixa escolhida em cada regua; null = sem limite (a regua inteira). */
export interface FaixasDoComprar {
  ovr: readonly [number, number] | null
  idade: readonly [number, number] | null
  preco: readonly [number, number] | null
  salario: readonly [number, number] | null
}
export const FAIXAS_LIVRES: FaixasDoComprar = { ovr: null, idade: null, preco: null, salario: null }
