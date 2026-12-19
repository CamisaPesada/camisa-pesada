// Narracao lance a lance (Secao 7.6, Fase A item 3): frases curtas em portugues do Brasil, com
// variacao sorteada por um gerador SEPARADO do jogo (trocar uma frase nunca muda um resultado).
import type { Rng } from '../prng'

type Molde = (n: Record<string, string>) => string

const M = {
  inicio: [
    (n) => `Rola a bola! ${n.time} dá a saída.`,
    (n) => `Apita o árbitro e começa o jogo! ${n.time} com a bola.`,
  ],
  gol: [
    (n) => `GOOOOOL! ${n.jogador} manda para o fundo da rede! ${n.time} ${n.placar}.`,
    (n) => `É GOL! ${n.jogador} não perdoa! ${n.placar}.`,
    (n) => `GOOOL do ${n.time}! ${n.jogador} estufa a rede! ${n.placar}.`,
  ],
  golAssist: [
    (n) => `GOOOOOL! ${n.outro} serve e ${n.jogador} completa! ${n.time} ${n.placar}.`,
    (n) => `É GOL! Que jogada de ${n.outro}, e ${n.jogador} só empurra! ${n.placar}.`,
  ],
  golCabeca: [
    (n) => `GOOOL DE CABEÇA! ${n.jogador} sobe mais que todo mundo! ${n.placar}.`,
    (n) => `Testada firme de ${n.jogador} e é GOL! ${n.placar}.`,
  ],
  golLonge: [
    (n) => `GOLAÇO! ${n.jogador} solta a bomba de fora da área! ${n.placar}.`,
    (n) => `Que pancada! ${n.jogador} acerta o ângulo de longe! ${n.placar}.`,
  ],
  golContra: [
    (n) => `GOOOL! No contra-ataque, ${n.jogador} sai na cara do goleiro e decide! ${n.placar}.`,
  ],
  golFalta: [(n) => `GOL DE FALTA! ${n.jogador} coloca na gaveta! ${n.placar}.`],
  golPenalti: [(n) => `GOL! ${n.jogador} bate com categoria e converte o pênalti! ${n.placar}.`],
  defesa: [
    (n) => `Defesaça de ${n.outro}! ${n.jogador} chutou para o gol.`,
    (n) => `${n.jogador} finaliza e ${n.outro} espalma!`,
    (n) => `Chute de ${n.jogador}, ${n.outro} segura firme.`,
  ],
  fora: [
    (n) => `${n.jogador} bate e a bola passa perto da trave.`,
    (n) => `Isolou! ${n.jogador} manda por cima do gol.`,
    (n) => `${n.jogador} arrisca, mas sai sem perigo.`,
  ],
  trave: [
    (n) => `NA TRAVE! ${n.jogador} quase marca!`,
    (n) => `Uhhh! ${n.jogador} carimba o travessão!`,
  ],
  bloqueio: [(n) => `${n.jogador} chuta e a zaga bloqueia.`, (n) => `Bola travada na hora do chute de ${n.jogador}.`],
  falta: [(n) => `Falta de ${n.jogador}.`, (n) => `${n.jogador} chega atrasado e o árbitro marca falta.`],
  faltaPerigosa: [(n) => `Falta perigosa! ${n.jogador} derruba na entrada da área.`],
  amarelo: [(n) => `Cartão amarelo para ${n.jogador}.`, (n) => `${n.jogador} leva o amarelo.`],
  vermelho: [(n) => `CARTÃO VERMELHO! ${n.jogador} está fora do jogo!`],
  segundoAmarelo: [(n) => `Segundo amarelo para ${n.jogador}: expulso!`],
  escanteio: [(n) => `Escanteio para o ${n.time}.`, (n) => `A bola desvia e sai: escanteio para o ${n.time}.`],
  impedimento: [(n) => `Impedimento de ${n.jogador}. A linha estava bem armada.`, (n) => `Bandeira levantada: ${n.jogador} impedido.`],
  penalti: [(n) => `PÊNALTI! ${n.jogador} é derrubado na área!`, (n) => `O árbitro aponta a marca da cal! Pênalti para o ${n.time}!`],
  penaltiDefendido: [(n) => `${n.outro} DEFENDE O PÊNALTI de ${n.jogador}!`],
  penaltiFora: [(n) => `${n.jogador} manda para fora! Desperdiça o pênalti!`],
  lesao: [(n) => `${n.jogador} sente a coxa e pede atendimento.`, (n) => `${n.jogador} cai após dividida e não consegue seguir.`],
  substituicao: [(n) => `Substituição no ${n.time}: sai ${n.jogador}, entra ${n.outro}.`],
  chance: [
    (n) => `${n.jogador} avança pelo ${n.setor} e leva perigo.`,
    (n) => `Boa troca de passes do ${n.time}, ${n.jogador} procura espaço.`,
  ],
  roubada: [(n) => `${n.jogador} rouba a bola no campo de ataque!`, (n) => `Pressão funciona: ${n.jogador} desarma na saída de bola!`],
  contra: [(n) => `Contra-ataque do ${n.time}! ${n.jogador} dispara pelo campo.`],
  intervalo: [(n) => `Fim do primeiro tempo: ${n.placar}.`],
  segundoTempo: [(n) => `Começa o segundo tempo! ${n.placar}.`],
  fim: [(n) => `Fim de jogo! ${n.placar}.`, (n) => `Apita o árbitro: acabou! ${n.placar}.`],
  prorrogacao: [(n) => `Empate no tempo normal (${n.placar}). Vamos para a prorrogação!`],
  disputa: [() => `Tudo igual! A decisão vai para os pênaltis.`],
  cobrancaGol: [(n) => `${n.jogador} converte. ${n.placar}.`],
  cobrancaDefesa: [(n) => `${n.outro} pega a cobrança de ${n.jogador}! ${n.placar}.`],
  cobrancaFora: [(n) => `${n.jogador} erra o alvo! ${n.placar}.`],
  cobrancaTrave: [(n) => `NA TRAVE! ${n.jogador} desperdiça. ${n.placar}.`],
  tatica: [(n) => `${n.time} muda o plano: ${n.detalhe}.`],
  carta: [(n) => `${n.time} usa a carta ${n.detalhe}!`],
} satisfies Record<string, readonly Molde[]>

export type Frase = keyof typeof M

export function narrar(rng: Rng, frase: Frase, nomes: Record<string, string>): string {
  const lista: readonly Molde[] = M[frase]
  return lista[Math.floor(rng.proximo() * lista.length)](nomes)
}
