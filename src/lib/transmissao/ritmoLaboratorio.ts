// Laboratorio da Transmissao (so na Previa): ritmo do prototipo da Forma A, guardado na aba.

/**
 * Prototipo da Forma A (pedido do dono em 2026-12-26, so na Previa): o motor joga de 2 em 2 minutos (metade
 * dos lances, cada um com mais tempo de tela) e a duracao imita a de uma liga. Vale para o proximo amistoso.
 */
export interface RitmoLaboratorio {
  passo: 1 | 2
  /** Minutos de relogio do jogo (como na liga); null = as velocidades do amistoso. */
  duracao: number | null
}

export const RITMO_LAB_PADRAO: RitmoLaboratorio = { passo: 1, duracao: null }
const CHAVE_RITMO_LAB = 'camisapesada_lab_ritmo'

/** Ritmo guardado na aba (vale para os proximos amistosos ate trocar). */
export function lerRitmoDoLaboratorio(): RitmoLaboratorio {
  try {
    const v = JSON.parse(sessionStorage.getItem(CHAVE_RITMO_LAB) ?? 'null') as Partial<RitmoLaboratorio> | null
    return { passo: v?.passo === 2 ? 2 : 1, duracao: v?.duracao === 3 || v?.duracao === 5 ? v.duracao : null }
  } catch {
    return RITMO_LAB_PADRAO
  }
}

export function guardarRitmoDoLaboratorio(r: RitmoLaboratorio) {
  sessionStorage.setItem(CHAVE_RITMO_LAB, JSON.stringify(r))
}
