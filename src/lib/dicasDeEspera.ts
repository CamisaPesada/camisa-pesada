// Dicas do Eurico nas telas de espera (Sala do Mercado, Sala da Rodada, conferencia dos placares):
// enquanto o amigo nao chega, o tecnico aprende algo do jogo. So texto: nada muda no jogo.

export type LugarDaEspera = 'mercado' | 'rodada'

const COMUNS: readonly string[] = [
  'Moral pesa: cada 10 pontos acima de 70 valem +1 em todos os atributos no jogo.',
  'Entrosamento sobe 4 por rodada jogada e cai 3 a cada jogador que chega com a temporada andando.',
  'O time treina o estilo e a formação do Plano A a cada rodada. Trocar de plano toda hora atrapalha o treino.',
  'Energia abaixo de 70 pesa. O botão "Poupar cansados" da Prancheta troca quem cansou pelo reserva da posição.',
  'Três amarelos suspendem 1 jogo. O pendurado aparece nos efeitos ativos, no alto da Sede.',
  'Counter é tudo: Contra-ataque e Jogo Direto castigam a Linha Alta; Pelas Pontas abre a Retranca.',
  'O Caldeirão Lotado só vale em casa: o visitante joga o 1º tempo com -1,5 em tudo.',
  'Ônibus acima de 800 km tira 8 de energia. O voo fretado é caro, mas não cansa e dá +5 de moral.',
  'Craque de clube grande olha a sua série: subir de divisão abre portas no Mercado Aberto.',
  'Quatro vitórias seguidas fora de casa dão o Manto Sagrado: +2 de moral fora até perder fora.',
]

const DO_MERCADO: readonly string[] = [
  'A trava anti-falência guarda dinheiro para completar os 18. O cadeado na carta mostra quem não cabe.',
  'Só você marcou o jogador? Ele vem pelo Preço Base, sem leilão.',
  'Dois técnicos querem o mesmo jogador? Vai a leilão ao vivo, com +$ 0,5M por lance.',
  'Mínimos por posição: 2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI e 2 ATA.',
  'A estrela guarda o jogador na lista de observação: na rodada seguinte, "Remarcar observados" marca todos de novo.',
]

const DA_RODADA: readonly string[] = [
  'No intervalo, a preleção certa para o placar vale +3 em tudo no 2º tempo; a errada, -2.',
  'Cartas de grito têm 3 cargas por tempo. A Blitz faz quase 50% mais gols nos 10 minutos dela.',
  'Mudar estilo, linha ou formação com a bola rolando deixa o time -3 em tudo por 10 minutos.',
  'O Auxiliar troca quem cansou e segue as regras da Prancheta se você não estiver no comando.',
  'Marcação individual no craque rival tira até 4 pontos dele, mas o marcador sai da zona.',
]

export function dicasDaEspera(lugar: LugarDaEspera): readonly string[] {
  return [...(lugar === 'mercado' ? DO_MERCADO : DA_RODADA), ...COMUNS]
}
