// Economia balanceada pelo OVR pre-definido (Secao 4 do CLAUDE.md).
// Valores monetarios sao SEMPRE inteiros (Regra R2.6).

/** Pontos de ancora da curva exponencial OVR -> Preco Base (em $). */
const ANCORAS_PRECO: ReadonlyArray<readonly [number, number]> = [
  [50, 900_000],
  [55, 1_500_000],
  [70, 6_000_000],
  [80, 18_000_000],
  [88, 40_000_000],
  [92, 55_000_000],
  [95, 70_000_000],
]

export const OVR_MINIMO = 50
export const OVR_MAXIMO = 95
export const ELENCO_MINIMO = 18
// Item 23 do teste dos amigos (2026-12-29, pedido do dono: "regular para uma base de 54 milhoes"): ligas novas comecavam
// com $ 54M e ganham mais jogando (economia 2 em financas.ts); antes $ 63M (as ligas que ja existem nao mudam).
// Banco v2 dos jogadores (2027-01-01, opcao 1 do dono): a Serie C ficou mais forte (media 58,7 -> 64,7; os melhores
// continuam em 68), entao as ligas novas comecam com $ 66M: titulares de OVR ~68, no nivel dos melhores da C (70M deixava
// o tecnico passivo tempo demais na Serie A no teste de equilibrio).
export const ORCAMENTO_PADRAO = 66_000_000
export const PERCENTUAL_SALARIO = 0.015
export const MULTIPLICADOR_MULTA = 2.5
export const INCREMENTO_LANCE = 500_000

/** Arredonda para multiplos de $ 50.000 (dinheiro sempre inteiro). */
export function arredondarDinheiro(valor: number): number {
  return Math.round(valor / 50_000) * 50_000
}

/**
 * Preco Base por curva exponencial em segmentos (interpolacao log-linear entre ancoras).
 * Garante exatamente: 55=1,5M | 70=6M | 80=18M | 88=40M | 92=55M.
 */
export function precoBasePorOvr(ovrBruto: number): number {
  const ovr = Math.min(OVR_MAXIMO, Math.max(OVR_MINIMO, ovrBruto))
  for (let i = 0; i < ANCORAS_PRECO.length - 1; i++) {
    const [o1, p1] = ANCORAS_PRECO[i]
    const [o2, p2] = ANCORAS_PRECO[i + 1]
    if (ovr >= o1 && ovr <= o2) {
      const t = (ovr - o1) / (o2 - o1)
      const preco = Math.exp(Math.log(p1) + t * (Math.log(p2) - Math.log(p1)))
      return arredondarDinheiro(preco)
    }
  }
  return ANCORAS_PRECO[ANCORAS_PRECO.length - 1][1]
}

/** Salario por partida = 1,5% do Preco Base (descontado apos cada rodada). */
export function salarioPorRodada(precoBase: number): number {
  return Math.max(10_000, Math.round((precoBase * PERCENTUAL_SALARIO) / 1_000) * 1_000)
}

/** Multa rescisoria = 2,5x o valor de mercado. */
export function multaRescisoria(valorMercado: number): number {
  return arredondarDinheiro(valorMercado * MULTIPLICADOR_MULTA)
}

/**
 * Trava Anti-Falencia: reserva obrigatoria para completar o elenco ate 18
 * comprando os atletas mais baratos disponiveis.
 */
export function reservaObrigatoria(tamanhoElenco: number, precosLivres: number[]): number {
  const vagas = Math.max(0, ELENCO_MINIMO - tamanhoElenco)
  if (vagas === 0) return 0
  const ordenados = [...precosLivres].sort((a, b) => a - b)
  const menor = ordenados.length > 0 ? ordenados[0] : precoBasePorOvr(OVR_MINIMO)
  let total = 0
  for (let i = 0; i < vagas; i++) total += ordenados[i] ?? menor
  return total
}

/** Capacidade de publico por nivel de arquibancada (Nivel 1 = Campo Municipal, 4.000). */
export const CAPACIDADE_ARQUIBANCADA: Record<number, number> = {
  1: 4_000,
  2: 9_000,
  3: 18_000,
  4: 32_000,
  5: 50_000,
}

export const NOME_NIVEL_ESTADIO: Record<number, string> = {
  1: 'Campo Municipal (Alçapão)',
  2: 'Estádio de Bairro',
  3: 'Estádio Regional',
  4: 'Arena Estadual',
  5: 'Templo do Futebol',
}

/**
 * Trava Anti-Falencia por atleta: true se comprar pelo preco informado deixaria o clube
 * sem dinheiro para completar o elenco minimo com os atletas livres mais baratos.
 * precosLivresAsc deve estar em ordem crescente e incluir o proprio atleta.
 */
export function bloqueadoPelaTrava(
  caixa: number,
  tamanhoElenco: number,
  preco: number,
  precosLivresAsc: readonly number[],
): boolean {
  const vagasDepois = Math.max(0, ELENCO_MINIMO - tamanhoElenco - 1)
  let reserva = 0
  let usados = 0
  let pulouProprio = false
  for (const p of precosLivresAsc) {
    if (usados >= vagasDepois) break
    if (!pulouProprio && p === preco) {
      pulouProprio = true
      continue
    }
    reserva += p
    usados++
  }
  // Sem atletas livres suficientes: usa o preco minimo da escala como referencia
  reserva += (vagasDepois - usados) * precoBasePorOvr(OVR_MINIMO)
  return caixa - preco < reserva
}
