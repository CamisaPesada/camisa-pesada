// Chamar a galera (pedido do dono em 2026-12-25): um botao monta o recado para o grupo dos amigos (o
// convite da liga ou "so falta Fulano") e abre o WhatsApp com ele (ou copia). So texto e link: nada sai
// do jogo sem o tecnico clicar, e o link leva direto para a liga.
import { listaDeNomes } from './resenha'

/** Endereco do jogo aberto agora (sem a rota), para montar os links do recado. */
export const baseDoJogo = (): string => `${window.location.origin}${window.location.pathname}`

/** Link de convite: depois do login, o amigo cai no Lobby da liga do codigo. */
export const linkDoConvite = (base: string, codigo: string): string => `${base}#/convite/${codigo}`
/** Link da Sede da liga (para quem ja esta nela). */
export const linkDaSede = (base: string, ligaId: string, aba: 'time' | 'mercado' = 'time'): string => `${base}#/sede/${ligaId}/${aba}`
/** Abre o WhatsApp (celular ou WhatsApp Web) com o recado pronto para escolher a conversa. */
export const linkWhatsApp = (texto: string): string => `https://wa.me/?text=${encodeURIComponent(texto)}`

export function textoDoConvite(liga: { nome: string; codigo: string }, link: string): string {
  return `Bora jogar Camisa Pesada? Entra na minha liga "${liga.nome}" e assume um clube da Série C: ${link} (código ${liga.codigo})`
}

/** Recado da Sala do Mercado ou da Sala da Rodada com quem ainda nao clicou em "Estou pronto". */
/** Recado da rodada que espera a conferencia de outro tecnico (navegadores concordam, auditoria OT-02). */
export function textoDaConferencia(rodada: number, ligaNome: string, outros: readonly string[], link: string): string {
  const quem = outros.length === 0 ? 'outro técnico' : outros.length === 1 ? outros[0] : `${outros.slice(0, -1).join(', ')} ou ${outros[outros.length - 1]}`
  return `A rodada ${rodada} da liga "${ligaNome}" terminou! Só falta ${quem} abrir o jogo para conferir os placares e fechar a rodada: ${link}`
}

export function textoDeQuemFalta(onde: { tipo: 'mercado' } | { tipo: 'rodada'; rodada: number }, ligaNome: string, faltam: readonly string[], link: string): string {
  const quem = faltam.length === 0 ? 'todo mundo' : listaDeNomes(faltam)
  const sala = onde.tipo === 'mercado' ? `O Mercado da liga "${ligaNome}" vai abrir!` : `A rodada ${onde.rodada} da liga "${ligaNome}" vai começar!`
  return `${sala} Só falta ${quem} entrar e clicar em "Estou pronto": ${link}`
}
