// Contrato unico de acesso a dados. Duas implementacoes:
//  * repoSupabase: modo oficial (online, multiplayer, Realtime gratuito)
//  * repoLocal: modo de teste sem chaves (localStorage + BroadcastChannel entre abas)
import type { MensagemDaMesa } from '../lib/resenha'
import type { NivelPeneira, PeneiraDoClube, PropostaTroca } from '../lib/mercadoAberto'
import type { NegociacaoDoJogador, ResultadoPechincha, ResultadoProposta } from '../lib/negociacao'
import type { RespostaAoVivo } from './aoVivoLocal'
import type { AvisoClube } from './contratosLocal'
import type { DeOlho } from './mercadoAbertoLocal'
import type { PropostaIA, RespostaDaContraproposta } from '../lib/propostasIA'
import type { Comando } from '../lib/motor/tipos'
import type { PreparoDoClube, PreparosDoJogo } from '../lib/temporada/preJogo'
import type { EventoDePreJogo } from '../lib/motor/eventosEspeciais'
import type {
  Arquetipo,
  Clube,
  DadosIdentidade,
  DadosVaga,
  EstadoMercado,
  IdoloLegado,
  Jogador,
  LeilaoDividaInfo,
  LancamentoExtrato,
  Liga,
  LigaResumo,
  NivelEstadio,
  NovaLiga,
  NovoJogador,
  Partida,
  Perfil,
  PlanoEmprestimo,
  PrecoIngresso,
  ResultadoParaGravar,
  Rivalidade,
  SalaDaRodada,
  TipoLegado,
  TransferenciaIA,
  Trofeu,
} from '../tipos/dominio'

export interface Repositorio {
  readonly modo: 'supabase' | 'local'
  sessaoAtual(): Promise<Perfil | null>
  entrar(apelido: string, pin: string): Promise<Perfil>
  sair(): Promise<void>
  listarLigasAbertas(): Promise<LigaResumo[]>
  listarMinhasLigas(perfilId: string): Promise<LigaResumo[]>
  criarLiga(perfil: Perfil, dados: NovaLiga): Promise<Liga>
  buscarLigaPorCodigo(codigo: string): Promise<Liga | null>
  carregarLiga(ligaId: string): Promise<LigaResumo | null>
  listarClubes(ligaId: string): Promise<Clube[]>
  assumirVaga(clubeId: string, dados: DadosVaga): Promise<Clube>
  /** Vaga automatica (Lobby novo): entra no lugar do clube mais fraco da divisao de entrada ainda da IA. */
  assumirVagaAutomatica(ligaId: string, dados: DadosVaga): Promise<Clube>
  /** Forja do Clube: salva a identidade e o escudo (so o tecnico do clube; regras em lib/identidadeClube). */
  salvarIdentidade(clubeId: string, dados: DadosIdentidade): Promise<Clube>
  /** Assina o contrato do arquetipo (definitivo; regras em lib/arquetipos). */
  definirArquetipo(clubeId: string, arquetipo: Arquetipo): Promise<Clube>
  /** O amigo (nao o criador) larga o clube no lobby: a vaga volta para a IA (regras em lib/saidaLiga). */
  sairDaLiga(ligaId: string): Promise<void>
  /** So o criador, confirmando com o codigo da liga (regras em lib/saidaLiga). */
  apagarLiga(ligaId: string, codigo: string): Promise<void>
  listarJogadores(ligaId: string): Promise<Jogador[]>
  importarJogadores(
    ligaId: string,
    jogadores: NovoJogador[],
    aoProgredir?: (feitos: number, total: number) => void,
  ): Promise<number>
  limparJogadoresLivres(ligaId: string): Promise<number>
  /** Assina mudancas da liga (clubes, jogadores, status). Retorna a funcao de cancelamento. */
  ouvirLiga(ligaId: string, aoMudar: () => void): () => void
  // ---- Mercado Inicial e Leilao ao vivo (regras em lib/mercado; funcoes RPC no banco) ----
  /** So o criador, no lobby, com todos os tecnicos de Forja pronta: fecha as vagas e abre a rodada 1. */
  abrirMercado(ligaId: string): Promise<void>
  /** Foto do Mercado (hora do servidor, rodada, leiloes, lances e os MEUS interesses). */
  estadoMercado(ligaId: string): Promise<EstadoMercado>
  marcarInteresse(jogadorId: string, marcar: boolean): Promise<void>
  confirmarAlvos(ligaId: string): Promise<void>
  /** Pede para o servidor avancar o que o relogio dele ja venceu (idempotente). */
  avancarMercado(ligaId: string): Promise<void>
  darLance(leilaoId: string, valor: number): Promise<void>
  encerrarCompras(ligaId: string): Promise<void>
  completarEEncerrarMercado(ligaId: string): Promise<void>
  /** Sala do Mercado: "Estou pronto" (ou desfaz). Com todos prontos, a 1a rodada comeca (3, 2, 1). */
  marcarPronto(ligaId: string, pronto: boolean): Promise<void>
  /** Criador, pronto, depois de 1 minuto na Sala: comeca sem quem falta. */
  comecarSemQuemFalta(ligaId: string): Promise<void>
  /** Criador: para e retoma o relogio da rodada e do leilao. */
  pausarMercado(ligaId: string): Promise<void>
  retomarMercado(ligaId: string): Promise<void>
  /** Lance automatico: "cobrir ate $ X" (teto secreto); null ou 0 cancela. */
  definirLanceAutomatico(leilaoId: string, teto: number | null): Promise<void>
  /** Assina mudancas do Mercado (rodadas, confirmacoes, leiloes e lances). */
  ouvirMercado(ligaId: string, aoMudar: () => void): () => void
  /**
   * Quem esta com o jogo aberto nesta liga agora (ids dos perfis). Supabase Realtime Presence;
   * no modo local, as abas do navegador. Retorna a funcao para sair.
   */
  ouvirPresenca(ligaId: string, perfilId: string, aoMudar: (online: string[]) => void): () => void
  /**
   * Canal da mesa da liga (Resenha ao vivo e Plantao da rodada): broadcast do Realtime, sem tabela; no
   * modo local, as abas do navegador. A mensagem chega crua: quem recebe confere (`lerMensagemDaMesa`).
   */
  ouvirMesa(ligaId: string, aoReceber: (mensagem: unknown) => void): { enviar: (mensagem: MensagemDaMesa) => void; parar: () => void }
  // ---- Economia da temporada (regras em lib/financas; funcoes RPC no banco) ----
  /** Comeca a obra do proximo nivel do setor: paga na hora, leva 2 rodadas, uma por vez. */
  iniciarObra(clubeId: string, setor: keyof NivelEstadio): Promise<Clube>
  /** Banco: um emprestimo por vez, so com a temporada em andamento e fora do vermelho. */
  pegarEmprestimo(clubeId: string, plano: PlanoEmprestimo, valor: number): Promise<Clube>
  /** Preco do ingresso nos jogos em casa (item 26 do teste dos amigos; vale a partir da proxima rodada fechada). */
  definirIngresso(clubeId: string, ingresso: PrecoIngresso): Promise<Clube>
  /** Quita o emprestimo antes do prazo pagando so o saldo. */
  quitarEmprestimo(clubeId: string): Promise<Clube>
  /** Extrato do clube na temporada (mais antigo primeiro). */
  listarExtrato(clubeId: string, temporada: number): Promise<LancamentoExtrato[]>
  // ---- Temporada (regras em lib/temporada; funcoes RPC no banco) ----
  /** Todos os jogos da temporada (rodada e divisao em ordem). */
  listarPartidas(ligaId: string, temporada: number): Promise<Partida[]>
  /** Guarda a Prancheta do tecnico (o jogo entre amigos e o de quem nao jogou usam ela). */
  salvarPrancheta(clubeId: string, prancheta: unknown): Promise<void>
  /** Fim do jogo de um tecnico (ou do jogo pela Prancheta). */
  registrarPartida(partidaId: string, resultado: ResultadoParaGravar): Promise<Partida>
  /** Fecha a rodada com os placares dos IA x IA; devolve a rodada que ficou aberta. */
  concluirRodada(ligaId: string, rodada: number, resultadosIA: ReadonlyArray<{ partidaId: string; resultado: ResultadoParaGravar }>): Promise<number>
  /** Assina mudancas nos jogos da liga. Retorna a funcao de cancelamento. */
  ouvirPartidas(ligaId: string, aoMudar: () => void): () => void
  /** Sala da Rodada: quem a rodada espera, quem esta pronto e a hora marcada. */
  salaDaRodada(ligaId: string): Promise<SalaDaRodada | null>
  /** Sala da Rodada: "Estou pronto" (ou desfaz). Com todos prontos a rodada comeca (contagem 3, 2, 1). */
  marcarProntoRodada(ligaId: string, pronto: boolean): Promise<void>
  /** Criador: comeca a rodada sem quem falta (depois de 1 minuto de sala aberta). */
  comecarRodadaSemQuemFalta(ligaId: string): Promise<void>
  /** Assina a Sala da Rodada. Retorna a funcao de cancelamento. */
  ouvirSalaDaRodada(ligaId: string, aoMudar: () => void): () => void
  // ---- Partida ao vivo entre amigos (regras em lib/motor/sincronia; funcoes ao_vivo_* no banco) ----
  /** Entra (ou volta) no jogo ao vivo: devolve o lado, as fronteiras e todas as ordens ja dadas. */
  aoVivoEntrar(partidaId: string, versao: string): Promise<RespostaAoVivo>
  /** Manda ordens (valem no passo seguinte a fronteira), fecha a fronteira e devolve as ordens desde um passo. */
  aoVivoSincronizar(partidaId: string, comandos: readonly Comando[], selar: number | null, desde: number): Promise<RespostaAoVivo>
  /** O outro sumiu: o Auxiliar assume o time dele (o banco confere o tempo sem sinal). */
  aoVivoAssumirAusente(partidaId: string): Promise<RespostaAoVivo>
  /** Aviso rapido entre os dois navegadores ("mandei ordem", "fechei o passo"): so acorda a consulta. */
  ouvirAoVivo(partidaId: string, aoMudar: () => void): { avisar: () => void; parar: () => void }
  // ---- Mercado durante e entre temporadas (regras em lib/mercadoAberto; funcoes mercado_aberto_*, troca_* e peneira_*) ----
  /** Compra um livre ou de um clube da IA pelo preco de agora (lib/negociacao: precoNoMercadoAberto). */
  mercadoComprar(jogadorId: string): Promise<void>
  /** Proposta por um jogador de clube da IA: aceita (ja compra), contraproposta, recusa ou fechada. */
  mercadoOfertar(jogadorId: string, oferta: number): Promise<ResultadoProposta>
  /** Pechincha no d100 (1 vez por jogador e por rodada); devolve o dado e o pedido novo. */
  mercadoPechinchar(jogadorId: string): Promise<ResultadoPechincha>
  /** Propostas e pechinchas do meu clube nesta rodada. */
  minhasNegociacoes(ligaId: string): Promise<NegociacaoDoJogador[]>
  /** Vende para a IA (80% do Preco Base, menos o DM); devolve o clube que comprou. */
  mercadoVender(jogadorId: string): Promise<string>
  /** Paga a multa rescisoria (2,5x o valor de mercado) e leva o jogador de um amigo. */
  pagarMulta(jogadorId: string): Promise<void>
  /** Renova o contrato (luvas de 20% do valor na hora e o salario de -12% a +15% pelo momento): protegido da multa ate o fim da temporada. */
  renovarContrato(jogadorId: string): Promise<void>
  // ---- Contratos, propostas da IA, de olho e avisos do sininho (lib/contratos, lib/propostasIA; secao 11s) ----
  /** Propostas da IA pelos jogadores do meu clube (as 20 mais recentes, a mais nova primeiro). */
  listarPropostasIA(ligaId: string): Promise<PropostaIA[]>
  /** Aceita (o jogador vai para o clube da IA pelo valor) ou recusa a proposta. */
  responderPropostaIA(propostaId: string, aceitar: boolean): Promise<void>
  /** Uma contraproposta: a IA aceita ate um teto escondido ou desiste. */
  contrapropostaIA(propostaId: string, valor: number): Promise<RespostaDaContraproposta>
  /** Estrela "de olho" num jogador de outro tecnico (o dono dele fica sabendo quem). */
  observarJogador(jogadorId: string, observar: boolean): Promise<void>
  /** Quem eu observo e quem esta de olho nos meus jogadores. */
  listarDeOlho(ligaId: string): Promise<DeOlho[]>
  /** Avisos do servidor para o meu clube (contrato que acabou, multa sofrida, troca respondida). */
  listarAvisos(ligaId: string): Promise<AvisoClube[]>
  listarPropostasTroca(ligaId: string): Promise<PropostaTroca[]>
  proporTroca(paraClubeId: string, oferecidos: readonly string[], pedidos: readonly string[], dinheiro: number): Promise<string>
  responderTroca(propostaId: string, aceitar: boolean): Promise<void>
  cancelarTroca(propostaId: string): Promise<void>
  /** A Peneira da Base do clube do tecnico nesta temporada (null = ainda nao abriu). */
  peneiraDaTemporada(ligaId: string): Promise<PeneiraDoClube | null>
  abrirPeneira(ligaId: string, nivel: NivelPeneira): Promise<PeneiraDoClube>
  escolherNaPeneira(ligaId: string, indice: number): Promise<void>
  /** Leiloes da Divida da liga (os 20 mais recentes, abertos e encerrados), o mais novo primeiro. */
  listarLeiloesDivida(ligaId: string): Promise<LeilaoDividaInfo[]>
  /** Lance no Leilao da Divida (regras em problemaNoLanceDivida; fecha quando a rodada seguinte fecha). */
  darLanceDivida(leilaoId: string, clubeId: string, valor: number): Promise<void>
  /** Vai e vem da IA: os 30 negocios mais recentes entre clubes da IA, o mais novo primeiro. */
  listarTransferenciasIA(ligaId: string): Promise<TransferenciaIA[]>
  /**
   * Mercado mundial (ligas com as copas da Carreira): traz para a liga um clube da tabela mundial pelo id
   * real; os jogadores dele passam a aparecer no Mercado Aberto como clube da IA. Devolve o id do clube.
   */
  trazerClubeDoMundo(ligaId: string, realId: string): Promise<string>
  // ---- Fim de temporada ----
  /** Trofeus de todas as temporadas da liga (Sala de Trofeus e Historico de Campeoes). */
  listarTrofeus(ligaId: string): Promise<Trofeu[]>
  /** Fim de temporada: o tecnico marca (ou desmarca) um veterano (34+) do proprio elenco para se aposentar. */
  marcarAposentadoria(jogadorId: string, aposentar: boolean): Promise<void>
  /** Fim de temporada: o Legado do idolo que se aposenta (camisa aposentada ou Auxiliar Tecnico; null desfaz). */
  escolherLegado(jogadorId: string, escolha: TipoLegado | null): Promise<void>
  /** Idolos do Legado da liga (Sala de Trofeus e bonus do Auxiliar Tecnico). */
  listarLegado(ligaId: string): Promise<IdoloLegado[]>
  // ---- Pre-jogo RPG (Marco 6) ----
  /** Classicos da liga (rivalidades organicas). */
  listarRivalidades(ligaId: string): Promise<Rivalidade[]>
  /** Viagem, ritual e coletiva da partida: o meu sempre, o do rival so depois do apito. */
  preparosDoJogo(partidaId: string): Promise<PreparosDoJogo>
  salvarPreparo(partidaId: string, preparo: PreparoDoClube): Promise<void>
  /** Resposta ao Evento Aleatorio de Partida do pre-jogo (Festa da Torcida ou Churrasco). */
  responderEvento(partidaId: string, evento: EventoDePreJogo, aceito: boolean): Promise<void>
  /** Fim de temporada: o tecnico avisa que esta pronto para a temporada nova. */
  confirmarVirada(ligaId: string): Promise<void>
  /** Criador: comeca a temporada nova (aposentadorias, evolucao, acesso/rebaixamento, calendario). */
  virarTemporada(ligaId: string): Promise<number>
}

const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Codigo de convite de 6 caracteres sem letras ambiguas (O/0, I/1). */
export function gerarCodigoLiga(): string {
  const buffer = new Uint32Array(6)
  crypto.getRandomValues(buffer)
  return Array.from(buffer, (n) => ALFABETO_CODIGO[n % ALFABETO_CODIGO.length]).join('')
}

/** UUID v4 com fallback (crypto.randomUUID nao existe em http:// de rede local). */
export function gerarId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Debounce simples para eventos em rajada (importacao em massa). */
export function comDebounce(fn: () => void, ms: number): { disparar: () => void; cancelar: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null
  return {
    disparar: () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        fn()
      }, ms)
    },
    cancelar: () => {
      if (timer) clearTimeout(timer)
      timer = null
    },
  }
}
