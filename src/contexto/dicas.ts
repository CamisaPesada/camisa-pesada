// Falas do NPC Tutor: no maximo 2 linhas curtas por tela (Secao 6 do CLAUDE.md).

/** Nome do NPC Tutor (decisao do dono em 2026-12-14: substitui o antigo "Velho Cartola"). */
export const NOME_TUTOR = 'Eurico Melamba'

export type TelaDica =
  | 'entrada'
  | 'painel'
  | 'lobby'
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
  lobby: ['Toda carreira começa na Série C: escolha o clube real que o seu substitui.', 'Os outros clubes reais ficam com a IA.'],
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
