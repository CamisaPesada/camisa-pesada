// Memoria da tela no navegador (localStorage): so enfeite e conforto, nunca regra de jogo. Sem
// armazenamento (aba anonima restrita) tudo continua funcionando, so que sem lembrar.

export function lerDoNavegador(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

export function gravarNoNavegador(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    // Sem armazenamento: a tela so nao lembra na proxima visita
  }
}

/** Lista de textos guardada como JSON (qualquer coisa estranha vira lista vazia). */
export function lerLista(texto: string | null): string[] {
  if (!texto) return []
  try {
    const v: unknown = JSON.parse(texto)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * Explicacao longa so para quem ainda nao viu muitas vezes: depois de ver em VEZES_PARA_VETERANO jogos
 * (ou visitas) diferentes, o texto encolhe num "Como funciona?" (pedido do dono em 2026-12-28).
 */
export const VEZES_PARA_VETERANO = 3
/** Quantos ids a lista guarda (o bastante para contar ate o veterano sem crescer para sempre). */
const GUARDA_NO_MAXIMO = 10

/** Marca a visita (id) e diz quantas visitas DIFERENTES vieram ANTES desta. */
export function registrarVisita(texto: string | null, id: string): { antes: number; lista: string } {
  const vistos = lerLista(texto)
  const antes = vistos.filter((v) => v !== id).length
  const nova = vistos.includes(id) ? vistos : [...vistos, id].slice(-GUARDA_NO_MAXIMO)
  return { antes, lista: JSON.stringify(nova) }
}
