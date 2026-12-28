// Onde a gravacao do jogo ao vivo fica no navegador (seed + ordens do tecnico por passo).
// Jogo oficial (chave "camisapesada_jogo_"): no localStorage, para voltar onde parou mesmo depois
// de fechar a aba ou o navegador (pedido do dono em 2026-12-28: "se o jogador fecha o jogo ao vivo e
// entra de novo, o jogo volta zerado"). Antes ficava no sessionStorage, que some ao fechar a aba: o
// jogo recomecava do zero e dava para "jogar de novo" um jogo que estava perdendo.
// Amistoso e Laboratorio continuam no sessionStorage (so o F5 da mesma aba). Gravacoes oficiais com
// mais de 7 dias sem mexer sao apagadas, para o navegador nao juntar lixo.

export const PREFIXO_JOGO_OFICIAL = 'camisapesada_jogo_'
export const VALIDADE_GRAVACAO_MS = 7 * 24 * 60 * 60 * 1000

/** O jogo oficial guarda a gravacao para sempre (ate a validade); o resto so na aba. */
export function gravacaoDuravel(chave: string): boolean {
  return chave.startsWith(PREFIXO_JOGO_OFICIAL)
}

interface Guardada {
  salvoEm?: number
}

/** Texto salvo da gravacao: do localStorage (oficial) ou da aba; no oficial, cai para a aba (jogo comecado antes da mudanca). */
export function lerTextoDaGravacao(chave: string, local: Storage | null, aba: Storage | null): string | null {
  if (gravacaoDuravel(chave)) return local?.getItem(chave) ?? aba?.getItem(chave) ?? null
  return aba?.getItem(chave) ?? null
}

/** Salva a gravacao (com a hora, para a limpeza). */
export function salvarTextoDaGravacao(chave: string, gravacao: object, agora: number, local: Storage | null, aba: Storage | null): void {
  if (gravacaoDuravel(chave) && local) local.setItem(chave, JSON.stringify({ ...gravacao, salvoEm: agora }))
  else aba?.setItem(chave, JSON.stringify(gravacao))
}

/** Apaga as gravacoes oficiais paradas ha mais de 7 dias (ou ilegiveis). Devolve quantas apagou. */
export function limparGravacoesVelhas(local: Storage, agora: number): number {
  const velhas: string[] = []
  for (let i = 0; i < local.length; i++) {
    const k = local.key(i)
    if (!k || !k.startsWith(PREFIXO_JOGO_OFICIAL)) continue
    let salvoEm = 0
    try {
      salvoEm = Number((JSON.parse(local.getItem(k) ?? 'null') as Guardada | null)?.salvoEm ?? 0)
    } catch {
      salvoEm = 0
    }
    if (!(agora - salvoEm < VALIDADE_GRAVACAO_MS)) velhas.push(k)
  }
  for (const k of velhas) local.removeItem(k)
  return velhas.length
}

/**
 * Prancheta do tecnico no jogo oficial contra a IA, congelada no apito: o jogo refeito depois de fechar
 * a aba usa a MESMA Prancheta do comeco. Sem isto, daria para fechar um jogo que esta perdendo, mudar a
 * escalacao na Sede e voltar com o jogo inteiro refeito com outros jogadores. Enquanto a bola nao rolou
 * (gravacao sem passo), vale a Prancheta atual e ela e guardada de novo.
 */
export function pranchetaDoJogo<T>(chave: string, atual: T, local: Storage | null, agora: number): T {
  if (!local || !gravacaoDuravel(chave)) return atual
  const chaveP = `${chave}__prancheta`
  let comecou = false
  try {
    const g = JSON.parse(local.getItem(chave) ?? 'null') as { passo?: number } | null
    comecou = Number(g?.passo ?? 0) > 0
  } catch {
    comecou = false
  }
  if (comecou) {
    try {
      const salva = JSON.parse(local.getItem(chaveP) ?? 'null') as { prancheta?: T } | null
      if (salva && 'prancheta' in salva) return salva.prancheta as T
    } catch {
      // ilegivel: vale a atual
    }
    return atual
  }
  try {
    local.setItem(chaveP, JSON.stringify({ prancheta: atual, salvoEm: agora }))
  } catch {
    // sem espaco: segue com a atual
  }
  return atual
}
