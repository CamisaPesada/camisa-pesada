// Falas do NPC Tutor: no maximo 2 linhas curtas por tela (Secao 6 do CLAUDE.md).

/** Nome do NPC Tutor (decisao do dono em 2026-12-14: substitui o antigo "Velho Cartola"). */
export const NOME_TUTOR = 'Eurico Melamba'

export type TelaDica =
  | 'entrada'
  | 'painel'
  | 'lobby'
  | 'lobby_copa'
  | 'lobby_criador'
  | 'forja'
  | 'jogadores'
  | 'sede_time'
  | 'sede_mercado'
  | 'sede_liga'
  | 'sede_estadio'
  | 'banco'
  | 'prancheta'
  | 'partida'

export const DICAS: Record<TelaDica, readonly [string, string]> = {
  entrada: ['Bem-vindo, professor! Escolha um apelido', 'e um PIN de 4 números para guardar seu clube.'],
  painel: ['Crie uma liga e mande o código aos amigos,', 'ou entre numa liga aberta logo abaixo.'],
  // Vaga automatica (pedido do dono em 2027-01-02): ninguem escolhe clube, o jogo troca sozinho
  lobby: ['Toda carreira começa na Série C: clique em Fundar meu clube.', 'O jogo põe o seu no lugar de um clube da IA.'],
  lobby_copa: ['Na Copa, clique em Fundar meu clube:', 'o jogo põe o seu no lugar de um clube da copa.'],
  // Pedido do dono em 2026-12-22: o criador so abre o Mercado com todo mundo pronto (as vagas fecham)
  lobby_criador: ['Atenção, dono da liga: só abra o Mercado com TODOS os amigos conectados', 'e já passados pela Forja. Quando o Mercado abre, as vagas fecham!'],
  forja: ['Aqui nasce o seu clube! Vá passo a passo:', 'nome, forma, cores, símbolo e, se quiser, retoques a mão.'],
  jogadores: ['Cole o CSV/JSON ou gere 120 atletas de teste.', 'Preço e salário saem direto do OVR.'],
  sede_time: ['Esta é a sua Sede. O botão amarelo piscando', 'sempre mostra o próximo passo.'],
  sede_mercado: ['Na Sala, todos clicam em "Estou pronto". Depois, marque em', 'segredo: 1 interessado compra direto, 2 ou mais vão a leilão.'],
  sede_liga: ['Faixa verde: G4 (Séries A e B) ou 8 primeiros (C).', 'Faixa vermelha: Z4 (A e B) ou 2 últimos (C).'],
  sede_estadio: ['Todo mundo começa no Alçapão de 4.000 lugares.', 'Obras e Banco abrem depois do Mercado.'],
  banco: ['Aqui estão os clubes e craques de verdade.', 'Clique num clube e num jogador para ver a ficha.'],
  prancheta: ['Monte 3 planos: o A começa o jogo.', 'O Auxiliar troca de plano sozinho pelas regras lá embaixo.'],
  partida: ['Mude a postura e use as cartas ao vivo.', 'Pênalti? Você escolhe o canto e o goleiro também!'],
}
