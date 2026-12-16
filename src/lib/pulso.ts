// Botoes de "proximo passo" que pulsam (aumentam e diminuem) so pulsam na PRIMEIRA vez do tecnico
// na liga: depois de usados uma vez, ficam parados (decisao do dono em 2026-12-16, menos cansaco
// visual). A lista do que ja foi usado fica no navegador, uma por liga.

/** Chave do navegador com as acoes ja usadas nesta liga. */
export function chavePulsos(ligaId: string): string {
  return `camisapesada_pulsos_${ligaId}`
}

/** Le a lista salva (texto JSON); qualquer coisa estranha vira lista vazia. */
export function lerPulsosUsados(texto: string | null): Set<string> {
  if (!texto) return new Set()
  try {
    const lista: unknown = JSON.parse(texto)
    return new Set(Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** Lista nova (texto JSON) com a acao marcada como usada. */
export function marcarPulsoUsado(texto: string | null, acao: string): string {
  const usados = lerPulsosUsados(texto)
  usados.add(acao)
  return JSON.stringify([...usados].sort())
}
