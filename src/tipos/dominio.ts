// Tipos centrais do dominio do jogo (camelCase no TypeScript; snake_case no banco).

export type Posicao = 'GOL' | 'ZAG' | 'LAT' | 'VOL' | 'MEI' | 'ATA'
export const POSICOES: readonly Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']
export const NOME_POSICAO: Record<Posicao, string> = {
  GOL: 'Goleiro',
  ZAG: 'Zagueiro',
  LAT: 'Lateral',
  VOL: 'Volante',
  MEI: 'Meia',
  ATA: 'Atacante',
}

export type Divisao = 'A' | 'B' | 'C'
/**
 * Copas da Carreira (Fases 3-5 do plano do mundo, aprovadas pelo dono em 2026-12-27; regras em
 * lib/competicoes.ts): Copa do Brasil, Libertadores, Sul-Americana, Recopa e Mundial. O jogo de copa
 * guarda a copa na coluna `divisao` da partida (assim o que filtra por Serie A, B ou C nao ve as copas).
 */
export type CompeticaoCopa = 'CB' | 'LIB' | 'SUL' | 'REC' | 'MUN'
/** Divisao do clube: a Serie ou 'X' (estrangeiro das copas). */
export type DivisaoDoClube = Divisao | 'X'
/** Divisao do jogo: a Serie (A, B, C) ou a copa. */
export type DivisaoDoJogo = Divisao | CompeticaoCopa
export type FormatoLiga = 'turno_unico' | 'turno_returno'
export type StatusLiga = 'lobby' | 'mercado' | 'temporada' | 'mata_mata' | 'entre_temporadas' | 'encerrada'
/** Carreira do Heroi (temporadas infinitas) ou Copa Relampago (torneio curto; lib/copa.ts). */
export type ModoLiga = 'carreira' | 'copa'
/** Os 7 estadios reais com desenho proprio (lib/estadio/clubesReais.ts). */
export type EstadioEspecial = 'maracana' | 'mineirao' | 'arenaMrv' | 'saoJanuario' | 'oba' | 'neoQuimica' | 'morumbis'
export type TamanhoCopa = 8 | 16 | 32
/** Quem completa as vagas da copa: os mais fortes, um terco de cada Serie ou sorteio. */
export type VagasIACopa = 'serie_a' | 'mistura' | 'sorteio'
/** Minutos de relogio dos jogos oficiais (regras em lib/duracaoPartida.ts). */
export interface DuracaoPartida {
  /** Jogo oficial contra a IA: 2 a 5. */
  bot: number
  /** Jogo entre dois tecnicos: 4 a 7. */
  amigos: number
  /** Contra a IA em ritmo livre (item 19 do teste dos amigos, 2026-12-29): 1x, 2x, 4x, 6x e Turbo em vez da duracao da liga. */
  livreIA?: boolean
}

export interface ConfigCopa {
  tamanho: TamanhoCopa
  vagasIA: VagasIACopa
  /** Estadio da final (campo neutro). */
  estadioFinal: EstadioEspecial
}
export type Arquetipo = 'estrategista' | 'negociador' | 'paizao' | 'olheiro'
export type TracoRPG = 'copero' | 'lider' | 'irregular' | 'canela_vidro'
export type OrigemJogador = 'importado' | 'ficticio' | 'base' | 'ia' | 'real'

export type PadraoUniforme =
  | 'liso'
  | 'listras_verticais'
  | 'faixa_diagonal'
  | 'listras_horizontais'
  | 'dividido'
  | 'tricolor'
  | 'faixa_peito'
  | 'v_peito'
  | 'listras_finas'
  | 'quadriculado'
  | 'degrade'
  | 'mangas_contrastantes'
  | 'listras_tricolores'
  | 'listras_diagonais'
  | 'bolinhas'
  | 'faixa_vertical'
  | 'metade_diagonal'
  | 'cruz_peito'
export type Gola = 'redonda' | 'v' | 'polo'
export type Manga = 'curta' | 'longa'

/**
 * Escudo em JSON leve: '.' = transparente, 'a'..'x' = indice 0..23 da PALETA_RETRO.
 * versao 2 = 32x32 (1024 caracteres, padrao atual); versao 1 = 24x24 (legado, convertido ao ler).
 */
/**
 * Receita do escudo montado na Forja (escolhas dos passos + retoques a mao), guardada para
 * reabrir a Forja com as mesmas escolhas. Os retoques usam o formato de src/lib/editorEscudo.ts.
 */
export interface ReceitaEscudo {
  /** MolduraId, PadraoEscudo e SimboloId de src/lib/escudo.ts (conferidos ao ler em src/lib/forja.ts) */
  moldura: string
  padrao: string
  primaria: number
  secundaria: number
  detalhe: number
  anel: number
  simbolo: string | null
  retoques: string
}

export interface Escudo {
  versao: 1 | 2
  pixels: string
}

export interface Uniforme {
  padrao: PadraoUniforme
  /** [primaria, secundaria, detalhes] em hex (#rrggbb) */
  cores: [string, string, string]
  gola: Gola
  manga: Manga
  patrocinio: string
  /** Cor do calcao: indice em cores (0 primaria, 1 secundaria, 2 detalhes). Sem o campo: 1. */
  calcao?: 0 | 1 | 2
  /** Cor do meiao: indice em cores. Sem o campo: 0. */
  meiao?: 0 | 1 | 2
}

export interface Perfil {
  id: string
  apelido: string
}

export interface Liga {
  id: string
  codigo: string
  nome: string
  criadorId: string
  formato: FormatoLiga
  orcamentoInicial: number
  modo: ModoLiga
  /** So na Copa Relampago (lerConfigCopa em lib/copa.ts). */
  copa: ConfigCopa | null
  /** Minutos de relogio dos jogos oficiais (ligas.config.duracao; ligas antigas sem o campo usam o padrao: duracaoDaLiga). */
  duracao?: DuracaoPartida
  /** Copas da Carreira ligadas (ligas.config.copas; ligas antigas e a Copa Relampago nao tem: ligaTemCopas). */
  copas?: boolean
  /** Base dos jogadores (ligas.config.base; baseDaLiga em lib/atributos.ts): 2 nas ligas novas, 1 (ou ausente) nas antigas. */
  base?: 1 | 2
  /** Economia da liga (ligas.config.economia; economiaDaLiga em lib/financas.ts): 2 nas ligas novas, 1 (ou ausente) nas antigas. */
  economia?: VersaoEconomia
  /** Ritmo do Mercado (ligas.config.mercado; item 29): sem o campo = Normal. */
  ritmoMercado?: RitmoMercado
  /** Series A e B com o mata-mata do G4 (padrao true; item 43, `ligas.config.mataMata`). */
  mataMataAB?: boolean
  status: StatusLiga
  temporadaAtual: number
  rodadaAtual: number
  seed: number
  criadoEm: string
}

export interface LigaResumo extends Liga {
  criadorApelido: string
  vagasHumanas: number
  totalJogadores: number
}

export interface NivelEstadio {
  arquibancada: number
  gramado: number
  ct: number
  iluminacao: number
}

/** Obra do estadio em andamento (regras em lib/estadio/obras e lib/financas). */
export interface ObraClube {
  setor: keyof NivelEstadio
  rodadasRestantes: number
}

/** 'socorro': so na economia 2 e so no vermelho (item 27 do teste dos amigos, 2026-12-29). */
export type PlanoEmprestimo = 'curto' | 'medio' | 'longo' | 'socorro'

/** Emprestimo do Banco em aberto (um por vez; regras em lib/financas). */
export interface EmprestimoClube {
  plano: PlanoEmprestimo
  /** Valor que entrou no caixa. */
  valor: number
  /** Valor + juros: o que sera pago no total. */
  total: number
  /** Parcela por rodada (a ultima pode ser menor). */
  parcela: number
  parcelasRestantes: number
  /** Quanto ainda falta pagar (quitar antes paga so isto). */
  saldo: number
}

/** Linha do extrato financeiro do clube (positivo = entrada, negativo = saida). */
export interface LancamentoExtrato {
  id: string
  temporada: number
  rodada: number | null
  tipo: string
  descricao: string
  valor: number
  criadoEm: string
}

/** Versao das contas da liga: 1 = ligas criadas ate 2026-12-29; 2 = ligas novas (Grupo 3 do teste dos amigos). */
export type VersaoEconomia = 1 | 2
/** Ritmo do Mercado (item 29; tempos em RITMOS_MERCADO de lib/mercado.ts). */
export type RitmoMercado = 'rapido' | 'normal' | 'calmo'

/** Preco do ingresso escolhido na aba Estadio (item 26 do teste dos amigos; coluna clubes.ingresso). */
export type PrecoIngresso = 'popular' | 'normal' | 'caro'

export interface Clube {
  id: string
  ligaId: string
  donoId: string | null
  donoApelido: string | null
  ehIa: boolean
  /** Serie do clube; 'X' = clube estrangeiro que joga as copas (lib/competicoes.ts), fora das Series. */
  divisao: DivisaoDoClube
  vaga: number
  /** Clube real gerido pela IA: id na base real (src/dados/baseReal.json); null nos clubes dos amigos e nos ficticios. */
  realId: string | null
  /** Forca do time real (media dos 11 melhores OVR); null fora dos clubes reais. */
  forcaReal: number | null
  nome: string
  sigla: string
  estado: string
  cidade: string
  lat: number
  lng: number
  fundacao: number
  lema: string
  nomeEstadio: string
  escudo: Escudo
  uniformeTitular: Uniforme
  uniformeReserva: Uniforme
  arquetipo: Arquetipo | null
  forjaConcluida: boolean
  /** Temporada da ultima mudanca de identidade com o campeonato rolando (1 por temporada); null = nunca. */
  identidadeEditadaTemporada: number | null
  /** Escolhas da Forja para reabrir o editor (null = clube sem Forja ou escudo antigo). */
  receitaEscudo: ReceitaEscudo | null
  estadio: NivelEstadio
  caixa: number
  /** Obra do estadio em andamento (null = nenhuma). */
  obra: ObraClube | null
  /** Emprestimo do Banco em aberto (null = nenhum). */
  emprestimo: EmprestimoClube | null
  /** Rodadas seguidas com o caixa negativo (a cada 3, venda forcada). */
  rodadasNoVermelho: number
  /** Preco do ingresso nos jogos em casa (ausente = normal). */
  ingresso?: PrecoIngresso
  moral: number
  entrosamento: number
  /** So no modo local: jogadores que chegaram desde a ultima rodada fechada (no banco: coluna chegadas_janela, que o site nao le). */
  chegadasJanela?: number
  formacao: string
  postura: string
  mantoSagrado: boolean
  pressaoArquibancada: boolean
  rituaisUsados: string[]
  /** Mercado Inicial: o tecnico (com 18+) clicou em "Encerrar Minhas Compras". */
  encerrouCompras: boolean
  /** Prancheta salva no banco (JSON cru; lerPrancheta em lib/motor/amistoso corrige). Vazio = nunca salvou. */
  prancheta?: unknown
  /** Estilo da casa: treino de cada estilo e formacao (JSON cru; lerTreino corrige). Vazio = sem historico. */
  treino?: unknown
  /** Temporada que o tecnico ja confirmou que esta pronto para comecar (fim de temporada). */
  prontoTemporada?: number | null
}

/** Clube das Series (o do tecnico e os da IA brasileira): nunca o estrangeiro das copas. */
export type ClubeDaLiga = Clube & { divisao: Divisao }

/** Situacao de um jogo do calendario (o banco guarda mais estados para a partida online futura). */
export type StatusPartida = 'agendada' | 'pre_jogo' | 'em_andamento' | 'intervalo' | 'encerrada'

/** Fase do jogo: pontos corridos, 2a fase em grupos (Serie C), semifinal ou final (ida e volta). */
/**
 * Fases da carreira, da Copa Relampago (grupos e mata-mata em jogo unico; lib/copa.ts) e das copas
 * da Carreira (lib/competicoes.ts: a Copa do Brasil comeca nos 32 e nos 16 avos).
 */
export type FasePartida =
  | 'pontos_corridos'
  | 'segunda_fase'
  | 'semifinal'
  | 'final'
  | 'grupos'
  | 'trinta_e_dois_avos'
  | 'dezesseis_avos'
  | 'oitavas'
  | 'quartas'
  | 'semifinal_unica'
  | 'final_unica'

/** Gol guardado no jogo encerrado (regras em lib/temporada/classificacao). */
export interface GolDaPartida {
  minuto: number
  time: 0 | 1
  jogadorId: string
  nome: string
  assistenciaId: string | null
}

/** Jogo do calendario da temporada (regras em lib/temporada). */
export interface Partida {
  id: string
  ligaId: string
  temporada: number
  rodada: number
  divisao: DivisaoDoJogo
  fase: FasePartida
  /** Grupo da 2a fase da Serie C (1 ou 2) e da fase de grupos da Copa; no mata-mata da Copa, a posicao na chave. */
  grupo: number | null
  mandanteId: string
  visitanteId: string
  /** Seed do jogo (Regra R2): o mesmo jogo em qualquer navegador. */
  seed: number
  status: StatusPartida
  golsMandante: number
  golsVisitante: number
  /** Disputa de penaltis do jogo de volta do mata-mata (empate no placar somado); null sem disputa. */
  penaltis: [number, number] | null
  gols: GolDaPartida[]
  noturno: boolean
  /** Jogado sem tecnico no comando (IA x IA, ou pela Prancheta e o Auxiliar). */
  automatico: boolean
  mvpNome: string | null
  mvpNota: number | null
  /** So no modo local: energia, cartoes e lesoes do jogo (no banco fica na coluna partidas.condicao). */
  condicao?: ResultadoParaGravar['condicao']
}

/** Sala da Rodada ("Hora marcada para todos"): a rodada so comeca com todos os tecnicos prontos. */
export interface SalaDaRodada {
  temporada: number
  rodada: number
  /** Hora do servidor quando a foto foi tirada (ISO): corrige o relogio da tela. */
  agora: string
  abertaEm: string | null
  /** Hora marcada para comecar (ISO); null enquanto alguem nao esta pronto. */
  comecaEm: string | null
  comecou: boolean
  /** Clubes de tecnico com jogo para jogar nesta rodada (quem a sala espera). */
  pendentes: string[]
  /** Clubes que ja clicaram em "Estou pronto" (ordem de chegada). */
  prontos: string[]
}

export type TipoTrofeu = 'campeao' | 'vice' | 'terceiro' | 'quarto' | 'acesso'

/** Trofeu da Sala de Trofeus (e do Historico de Campeoes). */
export interface Trofeu {
  id: string
  ligaId: string
  clubeId: string
  temporada: number
  tipo: TipoTrofeu
  /** Serie do trofeu ou a copa da Carreira (CB, LIB, SUL, REC, MUN). */
  divisao: DivisaoDoJogo
  descricao: string
}

/** O que a tela manda guardar quando um jogo termina. */
export interface ResultadoParaGravar {
  golsMandante: number
  golsVisitante: number
  /** Penaltis (so no jogo de volta do mata-mata empatado no placar somado). */
  penaltis: [number, number] | null
  gols: GolDaPartida[]
  noturno: boolean
  automatico: boolean
  mvpNome: string | null
  mvpNota: number | null
  /** Comandos do tecnico com o passo em que entraram (o jogo pode ser refeito igual). */
  comandos: unknown[]
  /** Energia, cartoes e lesoes de quem entrou em campo (passam para a proxima rodada). */
  condicao?: Array<{ id: string; energia: number; amarelos: number; vermelho: boolean; lesao: number }>
}

/** Linha crua vinda do CSV/JSON do usuario. */
export interface JogadorImportado {
  nome: string
  posicao: Posicao
  overall: number
}

/** Amarelos acumulados e jogos de suspensao por copa da Carreira (chave = CB, LIB, SUL, REC ou MUN). */
export type CartoesCopas = Partial<Record<string, { amarelos: number; suspenso: number }>>

/** Jogador pronto para gravar no banco (tracos/idade/precos ja sorteados). */
export interface NovoJogador extends JogadorImportado {
  potencial: number
  idade: number
  tracos: TracoRPG[]
  precoBase: number
  salario: number
  valorMercado: number
  origem: OrigemJogador
  /**
   * Preco v2 (lib/precoJogador): reputacao em estrelas (1 a 5), vitrine e momento em % (100 = neutro).
   * Sem `vitrine` = preco antigo, so pelo OVR (ligas criadas antes; a virada passa para o preco novo).
   */
  reputacao?: number | null
  vitrine?: number | null
  momento?: number
}

export interface Jogador extends NovoJogador {
  id: string
  ligaId: string
  clubeId: string | null
  /** Jogador real: id na base real (ficha de atributos congelada); null nos ficticios e importados. */
  realId: string | null
  /** O tecnico marcou para pendurar as chuteiras na virada de temporada (34+). */
  vaiAposentar?: boolean
  /** Condicao entre as rodadas (regras em lib/temporada/condicao; ausente = 100 e sem pendencias). */
  energia?: number
  lesaoRodadas?: number
  suspensoRodadas?: number
  amarelosAcumulados?: number
  /** Cartoes de cada copa da Carreira (item 41; os de cima sao os das Series). Ausente = nenhum. */
  cartoesCopas?: CartoesCopas
  /** Ultima temporada do contrato (lib/contratos; null = sem prazo: clube da IA, livre, Copa ou liga antiga). */
  contratoAte?: number | null
  /** Temporada em que o contrato foi renovado (ou chegou pela multa): protegido da multa rescisoria nela. */
  protegidoTemporada?: number | null
  /** Negociacao (lib/negociacao): rodadas seguidas sem clube (o encalhado fica mais barato) e rodadas que
   *  faltam para poder ser vendido para a IA depois de chegar pelo Mercado Aberto (trava contra revenda). */
  rodadasLivre?: number
  travaRevenda?: number
  /** Temporadas completas no clube atual (zera quando troca de clube; use temporadasNoClubeAtual). */
  temporadasNoClube?: number
  /** Modo local: clube em que a contagem de temporadas foi feita (no banco, um gatilho zera a contagem). */
  clubeDaContagem?: string
  /** Jogos oficiais pelo clube atual (entrou em campo); com 3 o tecnico descobre os tracos. */
  jogosNoClube?: number
  /** Jogos oficiais em que entrou em campo nesta temporada (evolucao dos jovens na virada). */
  jogosTemporada?: number
  /** Modo local: clube em que os jogos foram contados (no banco, o gatilho de troca de clube zera). */
  clubeDosJogos?: string
  /** Legado escolhido para o idolo que vai se aposentar (4+ temporadas no clube). */
  legadoEscolha?: TipoLegado | null
}

export type TipoLegado = 'camisa_aposentada' | 'auxiliar_tecnico'

/** Idolo do Legado (Sala de Trofeus; o Auxiliar Tecnico da bonus na posicao dele). */
export interface IdoloLegado {
  id: string
  clubeId: string
  nome: string
  posicao: Posicao
  numeroCamisa: number | null
  temporadas: number
  tipo: TipoLegado
  temporada: number
}

export type OrigemRivalidade = 'mata_mata' | 'leilao' | 'disputa_acirrada'

/** Rivalidade organica (classico): dobra a bilheteria e esquenta o jogo. */
export interface Rivalidade {
  clubeAId: string
  clubeBId: string
  origem: OrigemRivalidade
}

export type StatusLeilaoDivida = 'aberto' | 'vendido' | 'sem_lances'

/** Leilao da Divida: o jogador que o banco tirou do clube no vermelho, em leilao entre os amigos. */
export interface LeilaoDividaInfo {
  id: string
  ligaId: string
  temporada: number
  rodadaAberta: number
  jogadorId: string
  vendedorId: string
  precoMinimo: number
  /** 0 = ninguem deu lance ainda. */
  lanceAtual: number
  liderClubeId: string | null
  status: StatusLeilaoDivida
}

/** Vai e vem da IA: negocio entre dois clubes da IA depois de uma rodada (lib/mercadoIA.ts). */
/** Tipo do negocio no Vai e vem da liga (item 33): 'ia' = entre clubes da IA; os outros envolvem um tecnico. */
export type TipoNegocio = 'ia' | 'livre' | 'compra' | 'venda' | 'multa' | 'troca' | 'divida'

export interface TransferenciaIA {
  id: string
  temporada: number
  rodada: number
  jogadorId: string
  jogadorNome: string
  posicao: Posicao
  overall: number
  /** null = jogador livre (sem clube). */
  deId: string | null
  paraId: string
  valor: number
  /** Sem o campo (gravado antes do item 33) = negocio da IA. */
  tipo?: TipoNegocio
}


/** Clube gerado (IA ou vaga) antes de ir para o banco. */
export interface NovoClube {
  divisao: Divisao
  vaga: number
  nome: string
  sigla: string
  estado: string
  cidade: string
  lat: number
  lng: number
  fundacao: number
  lema: string
  nomeEstadio: string
  escudo: Escudo
  uniformeTitular: Uniforme
  uniformeReserva: Uniforme
}

export interface NovaLiga {
  nome: string
  formato: FormatoLiga
  orcamentoInicial: number
  modo: ModoLiga
  copa: ConfigCopa | null
  duracao: DuracaoPartida
  ritmoMercado?: RitmoMercado
  mataMataAB?: boolean
}

/** Dados que o tecnico informa ao assumir uma vaga no lobby. */
/** Identidade do clube salva na Forja (nome, sigla, cidade, fundacao, lema, estadio e escudo). */
export interface DadosIdentidade {
  nome: string
  sigla: string
  estado: string
  cidade: string
  lat: number
  lng: number
  fundacao: number
  lema: string
  nomeEstadio: string
  escudo: Escudo
  receitaEscudo: ReceitaEscudo
  uniformeTitular: Uniforme
  uniformeReserva: Uniforme
}

export interface DadosVaga {
  nome: string
  sigla: string
  estado: string
  cidade: string
  lat: number
  lng: number
  escudo: Escudo
  uniformeTitular: Uniforme
  uniformeReserva: Uniforme
}

/** Mercado Inicial por rodadas (Secao 5; regras em src/lib/mercado.ts). */
/** 'espera' = Sala do Mercado (rodada 1 antes de todos ficarem prontos, sem relogio). */
export type StatusRodadaMercado = 'espera' | 'selecao' | 'apuracao' | 'leilao' | 'concluida'

export interface ResumoApuracao {
  /** Total de interesses marcados na rodada (0 = rodada sem interesse). */
  interesses: number
  diretas: number
  disputas: number
}

export interface RodadaMercado {
  id: string
  ligaId: string
  temporada: number
  numero: number
  status: StatusRodadaMercado
  /** Quando a rodada (ou a Sala do Mercado) abriu. */
  abertaEm: string
  /** Fim da contagem 3, 2, 1: antes disso ninguem marca (relogio do servidor). */
  comecaEm: string | null
  /** Fim da selecao oculta (relogio do servidor). */
  terminaEm: string | null
  /** Pausado pelo criador desde esta hora (null = correndo). */
  pausadaEm: string | null
  resumo: ResumoApuracao | null
}

export interface LeilaoMercado {
  id: string
  rodadaId: string
  jogadorId: string
  ordem: number
  status: 'fila' | 'ativo' | 'encerrado'
  interessados: string[]
  lanceAtual: number
  liderClubeId: string | null
  terminaEm: string | null
  vencedorClubeId: string | null
}

export interface LanceLeilao {
  id: string
  leilaoId: string
  clubeId: string
  valor: number
  criadoEm: string
  /** Dado pelo lance automatico ("cobrir ate $ X"). */
  automatico: boolean
}

/** Foto do Mercado para a tela: a hora do servidor e SO os interesses do proprio clube. */
export interface EstadoMercado {
  agora: string
  rodada: RodadaMercado | null
  leiloes: LeilaoMercado[]
  /** Lances da rodada, do mais novo para o mais antigo (ate 30). */
  lances: LanceLeilao[]
  /** Na Sala do Mercado: os prontos; na selecao: quem confirmou os alvos. */
  confirmados: string[]
  meusInteresses: string[]
  /** Meus tetos de lance automatico (secretos): leilaoId -> teto. */
  meusAutomaticos: Record<string, number>
}
