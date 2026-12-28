// Convite da liga (pedido do dono em 2026-12-25): um botao no Lobby monta o recado para o grupo dos amigos
// e abre o WhatsApp com ele (ou copia). So texto e link: nada sai do jogo sem o tecnico clicar. Os botoes
// "Chamar quem falta" das salas de espera sairam a pedido do dono em 2026-12-28.
/** Endereco do jogo aberto agora (sem a rota), para montar os links do recado. */
export const baseDoJogo = (): string => `${window.location.origin}${window.location.pathname}`

/** Link de convite: depois do login, o amigo cai no Lobby da liga do codigo. */
export const linkDoConvite = (base: string, codigo: string): string => `${base}#/convite/${codigo}`
/** Abre o WhatsApp (celular ou WhatsApp Web) com o recado pronto para escolher a conversa. */
export const linkWhatsApp = (texto: string): string => `https://wa.me/?text=${encodeURIComponent(texto)}`

export function textoDoConvite(liga: { nome: string; codigo: string }, link: string): string {
  return `Bora jogar Camisa Pesada? Entra na minha liga "${liga.nome}" e assume um clube da Série C: ${link} (código ${liga.codigo})`
}
