// Plano de jogo do tecnico (Prancheta Tatica, Secao 7.5 do CLAUDE.md): formacao, postura, estilo,
// marcacao, linha defensiva e foco de ataque. Cada escolha tem efeito NUMERICO no motor de partidas
// (src/lib/motor/partida.ts), sempre em "pontos de atributo" somados nos duelos, para o tecnico
// entender o que ganha e o que arrisca. Nenhuma opcao e melhor em tudo: todas tem um contra.
import { LISTA_FORMACOES, type Formacao } from '../prancheta'

export type Postura = 'retranca' | 'defensivo' | 'equilibrado' | 'ofensivo' | 'tudo_ou_nada'
export type EstiloDeJogo = 'posse' | 'contra_ataque' | 'jogo_direto' | 'pelas_pontas'
export type Marcacao = 'leve' | 'normal' | 'pressao_alta'
export type LinhaDefensiva = 'baixa' | 'media' | 'alta'
export type FocoAtaque = 'centro' | 'equilibrado' | 'pontas'

export const POSTURAS: readonly Postura[] = ['retranca', 'defensivo', 'equilibrado', 'ofensivo', 'tudo_ou_nada']
export const ESTILOS: readonly EstiloDeJogo[] = ['posse', 'contra_ataque', 'jogo_direto', 'pelas_pontas']
export const MARCACOES: readonly Marcacao[] = ['leve', 'normal', 'pressao_alta']
export const LINHAS: readonly LinhaDefensiva[] = ['baixa', 'media', 'alta']
export const FOCOS: readonly FocoAtaque[] = ['centro', 'equilibrado', 'pontas']

export const NOME_POSTURA: Readonly<Record<Postura, string>> = {
  retranca: 'Retranca',
  defensivo: 'Defensivo',
  equilibrado: 'Equilibrado',
  ofensivo: 'Ofensivo',
  tudo_ou_nada: 'Tudo ou Nada',
}
export const NOME_ESTILO: Readonly<Record<EstiloDeJogo, string>> = {
  posse: 'Posse de Bola',
  contra_ataque: 'Contra-ataque',
  jogo_direto: 'Jogo Direto',
  pelas_pontas: 'Pelas Pontas',
}
export const NOME_MARCACAO: Readonly<Record<Marcacao, string>> = { leve: 'Leve', normal: 'Normal', pressao_alta: 'Pressão Alta' }
export const NOME_LINHA: Readonly<Record<LinhaDefensiva, string>> = { baixa: 'Baixa', media: 'Média', alta: 'Alta' }
export const NOME_FOCO: Readonly<Record<FocoAtaque, string>> = { centro: 'Pelo Centro', equilibrado: 'Equilibrado', pontas: 'Pelas Pontas' }

/** O que cada escolha faz, em palavras curtas (tooltip e Manual do Cartola). */
export const EFEITO_POSTURA: Readonly<Record<Postura, string>> = {
  retranca: 'Ataque -14, defesa +9. Cansa menos. Segura o placar e fecha o meio, mas entrega os lados aos cruzamentos, as bolas longas saem fracas e a partir dos 70 minutos a concentração cai (defesa -5).',
  defensivo: 'Ataque -6, defesa +6.',
  equilibrado: 'Sem bônus nem riscos.',
  ofensivo: 'Ataque +6, defesa -6. Cansa um pouco mais e abre espaço para o Contra-ataque rival.',
  tudo_ou_nada: 'Ataque +13, defesa -13. Cansa muito e expõe a defesa ao Contra-ataque. Para buscar o resultado no fim.',
}
export const EFEITO_ESTILO: Readonly<Record<EstiloDeJogo, string>> = {
  posse: 'Mais posse e chances trabalhadas (Passe Curto, Visão). Forte contra quem abre mão da bola, contra marcação leve e roda a bola contra o bloco baixo; sofre contra Pressão Alta e Linha Alta.',
  contra_ataque: 'Menos posse, cada roubada vira ataque rápido (Velocidade). Forte contra Linha Alta e time que sobe; fraco contra Linha Baixa e Retranca.',
  jogo_direto: 'Pula o meio com bolas longas (Passe Longo, Cabeceio, Força). Fura a Pressão Alta e a Linha Alta; sofre contra Linha Baixa.',
  pelas_pontas: 'Ataca pelos lados e cruza com gente na área (Cruzamento, Cabeceio). Abre Linha Baixa e Retranca (até o 3-5-2 recuado); sofre contra o 5-4-1 e contra 3 zagueiros adiantados.',
}
export const EFEITO_MARCACAO: Readonly<Record<Marcacao, string>> = {
  leve: 'Menos faltas e cartões; cansa menos; pressiona e rouba bem menos (-7 e -6) e deixa a Posse rival tocar à vontade.',
  normal: 'Equilíbrio entre roubar a bola e se poupar.',
  pressao_alta: 'Rouba bolas perto do gol rival e sufoca a Posse, mas faz mais faltas, cansa muito e o Jogo Direto passa por cima.',
}
export const EFEITO_LINHA: Readonly<Record<LinhaDefensiva, string>> = {
  baixa: 'Pouco espaço nas costas: anula Contra-ataque, bolas longas e o jogo pelo meio. Custo: o rival fica mais com a bola, chuta mais e melhor de fora, e o seu ataque sai lá de trás (-3).',
  media: 'Equilibrada.',
  alta: 'Compacta o meio contra a Posse e provoca impedimentos, mas Contra-ataque e Jogo Direto ganham as costas da zaga.',
}
export const EFEITO_FOCO: Readonly<Record<FocoAtaque, string>> = {
  centro: 'Tabelas e dribles pelo meio (Meias e Atacantes). Forte contra Linha Alta; trava contra Linha Baixa e Retranca.',
  equilibrado: 'Usa todo o campo.',
  pontas: 'Jogadas pelos lados (Laterais e Pontas) e cruzamentos. Abre Linha Baixa e Retranca.',
}

export interface Tatica {
  formacao: Formacao
  postura: Postura
  estilo: EstiloDeJogo
  marcacao: Marcacao
  linha: LinhaDefensiva
  foco: FocoAtaque
  /** Instrucao por setor (item 14a do teste dos amigos, 2026-12-29). Sem o campo = tudo normal. */
  instrucoes?: Instrucoes
}

export type InstrucaoLaterais = 'apoiam' | 'normal' | 'fixos'
export type InstrucaoVolantes = 'saem' | 'normal' | 'protegem'
export type InstrucaoAtacantes = 'recuam' | 'normal' | 'area'
export interface Instrucoes {
  laterais: InstrucaoLaterais
  volantes: InstrucaoVolantes
  atacantes: InstrucaoAtacantes
}
export const INSTRUCOES_PADRAO: Instrucoes = { laterais: 'normal', volantes: 'normal', atacantes: 'normal' }
export const OPCOES_INSTRUCAO = {
  laterais: ['apoiam', 'normal', 'fixos'] as const,
  volantes: ['saem', 'normal', 'protegem'] as const,
  atacantes: ['recuam', 'normal', 'area'] as const,
}
export type SetorDaInstrucao = keyof Instrucoes
/** Posicao da vaga que cada instrucao comanda. */
export const POSICAO_DO_SETOR: Record<SetorDaInstrucao, 'LAT' | 'VOL' | 'ATA'> = { laterais: 'LAT', volantes: 'VOL', atacantes: 'ATA' }
export const NOME_INSTRUCAO: Record<SetorDaInstrucao, Record<string, string>> = {
  laterais: { apoiam: 'Laterais apoiam', normal: 'Laterais normal', fixos: 'Laterais fixos' },
  volantes: { saem: 'Volantes saem para o jogo', normal: 'Volantes normal', protegem: 'Volantes protegem a zaga' },
  atacantes: { recuam: 'Atacantes recuam para buscar', normal: 'Atacantes normal', area: 'Atacantes ficam na área' },
}

/** Efeito de cada instrucao (pontos de atributo nos duelos; cansaco so de quem esta no setor). */
export interface EfeitoDaInstrucao {
  /** Progressao pelo meio (lado de quem ataca). Laterais: so nos corredores. */
  progressao: number
  /** Defesa da progressao pelo meio (lado de quem defende). */
  defesaMeio: number
  /** Cruzamento e cabeceio na area. */
  area: number
  /** Saida de bola contra a pressao. */
  saida: number
  /** Espaco nas costas para o contra-ataque do rival (positivo = o rival ganha). */
  costas: number
  cansaco: number
}
const ZERO_INSTRUCAO: EfeitoDaInstrucao = { progressao: 0, defesaMeio: 0, area: 0, saida: 0, costas: 0, cansaco: 1 }
export const EFEITOS_INSTRUCAO: Record<SetorDaInstrucao, Record<string, EfeitoDaInstrucao>> = {
  laterais: {
    apoiam: { ...ZERO_INSTRUCAO, progressao: 4, area: 4, costas: 1.5, cansaco: 1.15 },
    normal: ZERO_INSTRUCAO,
    fixos: { ...ZERO_INSTRUCAO, progressao: -2, area: -1.5, costas: -2, cansaco: 0.95 },
  },
  volantes: {
    saem: { ...ZERO_INSTRUCAO, progressao: 3, defesaMeio: -2, cansaco: 1.1 },
    normal: ZERO_INSTRUCAO,
    protegem: { ...ZERO_INSTRUCAO, progressao: -1.5, defesaMeio: 2.5, costas: -1, cansaco: 1 },
  },
  atacantes: {
    recuam: { ...ZERO_INSTRUCAO, saida: 3.5, area: -2, cansaco: 1.1 },
    normal: ZERO_INSTRUCAO,
    area: { ...ZERO_INSTRUCAO, saida: -2, area: 4.5, cansaco: 0.95 },
  },
}
/** O que a tela mostra embaixo de cada botao. */
export const TEXTO_INSTRUCAO: Record<SetorDaInstrucao, Record<string, string>> = {
  laterais: {
    apoiam: '+4 no ataque pelos lados e +4 nos cruzamentos; o rival ganha +1,5 no contra-ataque e os laterais cansam 15% mais.',
    normal: 'Sem efeito: os laterais seguem o plano.',
    fixos: 'O rival perde 2 no contra-ataque e os laterais cansam 5% menos; -2 no ataque pelos lados e -1,5 nos cruzamentos.',
  },
  volantes: {
    saem: '+3 na progressão pelo meio; -2 para segurar o meio do rival e cansam 10% mais.',
    normal: 'Sem efeito: os volantes seguem o plano.',
    protegem: '+2,5 para segurar o meio do rival e -1 no contra-ataque dele; -1,5 na progressão.',
  },
  atacantes: {
    recuam: '+3,5 na saída de bola contra a pressão; -2 na área e cansam 10% mais.',
    normal: 'Sem efeito: os atacantes seguem o plano.',
    area: '+4,5 nos cruzamentos e cabeceios na área e cansam 5% menos; -2 na saída de bola.',
  },
}

/** Instrucoes do plano (o padrao quando o plano nao tem). */
export function instrucoesDe(t: Pick<Tatica, 'instrucoes'>): Instrucoes {
  return t.instrucoes ?? INSTRUCOES_PADRAO
}

export const TATICA_PADRAO: Tatica = {
  formacao: '4-4-2',
  postura: 'equilibrado',
  estilo: 'posse',
  marcacao: 'normal',
  linha: 'media',
  foco: 'equilibrado',
}

/**
 * Numeros do motor ligados a tatica (em pontos de atributo, somados nos duelos). Todo ajuste de
 * equilibrio das escolhas do tecnico e feito aqui.
 */
export const EFEITOS_TATICA = {
  postura: {
    // quedaNoFim: a partir dos 70' a concentracao cai e a defesa perde estes pontos (revisao de 2026-12-25)
    // cansaco (item 15 do teste dos amigos, 2026-12-29): a diferenca abriu (Retranca 0,85 -> 0,80, Tudo ou Nada
    // 1,18 -> 1,30, Pressao Alta 1,15 -> 1,25) para o gasto aparecer no fim do jogo e na rodada seguinte
    retranca: { ataque: -14, defesa: 9, cansaco: 0.8, risco: 0.85, quedaNoFim: 5 },
    defensivo: { ataque: -6, defesa: 6, cansaco: 0.93, risco: 0.92, quedaNoFim: 0 },
    equilibrado: { ataque: 0, defesa: 0, cansaco: 1, risco: 1, quedaNoFim: 0 },
    ofensivo: { ataque: 6, defesa: -6, cansaco: 1.07, risco: 1.15, quedaNoFim: 0 },
    tudo_ou_nada: { ataque: 13, defesa: -13, cansaco: 1.3, risco: 1.35, quedaNoFim: 0 },
  },
  marcacao: {
    leve: { pressao: -7, faltas: 0.7, cansaco: 0.9, roubo: -6 },
    normal: { pressao: 0, faltas: 1, cansaco: 1, roubo: 0 },
    pressao_alta: { pressao: 12, faltas: 1.3, cansaco: 1.25, roubo: 3 },
  },
  linha: {
    // saidaPropria: o time da Linha Baixa sai la de tras (progressao e contra-ataque proprios)
    baixa: { espacoNasCostas: -6, posse: -5, chuteDeLonge: 4, impedimento: 0.4, saidaPropria: -3 },
    media: { espacoNasCostas: 0, posse: 0, chuteDeLonge: 0, impedimento: 1, saidaPropria: 0 },
    alta: { espacoNasCostas: 6, posse: 3, chuteDeLonge: -3, impedimento: 1.8, saidaPropria: 0 },
  },
  estilo: {
    /** Posse: bonus na disputa de posse e na construcao; perda de bola na saida vira contra do rival. */
    posse: { posse: 5, construcao: 3, transicao: 0, bolaLonga: 0.05 },
    contra_ataque: { posse: -4, construcao: 0, transicao: 7, bolaLonga: 0.2 },
    jogo_direto: { posse: -3, construcao: -2, transicao: 2, bolaLonga: 0.6 },
    pelas_pontas: { posse: 2, construcao: 3, transicao: 0, bolaLonga: 0.12 },
  },
} as const

/** Bloco baixo (Linha Baixa ou Retranca). */
export function blocoBaixo(t: Tatica) {
  return t.linha === 'baixa' || t.postura === 'retranca'
}
const tresZagueiros = (t: Tatica) => t.formacao === '3-5-2' || t.formacao === '5-4-1'

/** Pontos de um counter cheio (somados em cada duelo do ataque: saida, progressao e criacao da chance). */
export const PONTOS_CONFRONTO = 6

/**
 * Duelos taticos (pedra, papel e tesoura): ninguem e forte contra tudo. Cada regra olha o plano de
 * quem ATACA contra o plano de quem DEFENDE; os pontos (fracao de PONTOS_CONFRONTO) entram nos duelos
 * do ataque. A mesma tabela escreve a leitura do confronto na tela.
 */
export const REGRAS_CONFRONTO: ReadonlyArray<{
  id: string
  quando: (ataque: Tatica, defesa: Tatica) => boolean
  peso: number
  /** Peso na Forma A (o ritmo de 2 em 2 minutos, padrao desde 2026-12-26), quando difere do ritmo antigo. */
  pesoFormaA?: number
  /** Texto para quem ataca (ganha se peso > 0, perde se < 0) e para quem defende. */
  ataque: string
  defesa: string
}> = [
  { id: 'costas', quando: (a, d) => (a.estilo === 'contra_ataque' || a.estilo === 'jogo_direto') && d.linha === 'alta', peso: 1, ataque: 'A Linha Alta deles deixa espaço nas costas para os seus lançamentos e velocistas.', defesa: 'O {estilo} deles mira as costas da sua Linha Alta.' },
  { id: 'semEspaco', quando: (a, d) => a.estilo === 'contra_ataque' && blocoBaixo(d), peso: -1, ataque: 'O bloco baixo deles não deixa espaço para contra-atacar.', defesa: 'Seu bloco baixo tira o espaço do Contra-ataque deles.' },
  { id: 'porCima', quando: (a, d) => a.estilo === 'jogo_direto' && d.marcacao === 'pressao_alta', peso: 1, ataque: 'Suas bolas longas passam por cima da Pressão Alta deles.', defesa: 'O Jogo Direto deles passa por cima da sua Pressão Alta.' },
  { id: 'saidaRoubada', quando: (a, d) => a.estilo === 'posse' && d.marcacao === 'pressao_alta', peso: -1.5, pesoFormaA: -3, ataque: 'A Pressão Alta deles rouba a sua saída curta.', defesa: 'Sua Pressão Alta rouba a saída curta da Posse deles.' },
  { id: 'meioCompacto', quando: (a, d) => a.estilo === 'posse' && d.linha === 'alta', peso: -0.5, ataque: 'A Linha Alta deles compacta o meio contra a sua Posse.', defesa: 'Sua Linha Alta compacta o meio contra a Posse deles.' },
  { id: 'posseNaLeve', quando: (a, d) => a.estilo === 'posse' && d.marcacao === 'leve', peso: 0.5, ataque: 'Com a marcação leve deles, sua Posse troca passes à vontade.', defesa: 'Sua marcação leve deixa a Posse deles tocar à vontade.' },
  { id: 'lados', quando: (a, d) => a.estilo === 'pelas_pontas' && blocoBaixo(d), peso: 2, ataque: 'O bloco baixo deles entrega os lados: seus cruzamentos saem com tempo.', defesa: 'Seu bloco baixo entrega os lados para os cruzamentos deles.' },
  { id: 'ladosFoco', quando: (a, d) => a.estilo !== 'pelas_pontas' && a.foco === 'pontas' && blocoBaixo(d), peso: 1, ataque: 'O bloco baixo deles entrega os lados para as suas jogadas pelas pontas.', defesa: 'Seu bloco baixo entrega os lados para as jogadas deles pelas pontas.' },
  { id: 'meioFechado', quando: (a, d) => a.foco === 'centro' && blocoBaixo(d), peso: -1, ataque: 'O bloco baixo deles fecha o meio, onde você insiste.', defesa: 'Seu bloco baixo fecha o meio, onde eles insistem.' },
  { id: 'entreLinhas', quando: (a, d) => a.foco === 'centro' && d.linha === 'alta', peso: 0.5, ataque: 'Sobra espaço entre as linhas deles para tabelar pelo meio.', defesa: 'Sua Linha Alta abre espaço entre as linhas para o Foco no Centro deles.' },
  { id: 'rodarBola', quando: (a, d) => a.estilo === 'posse' && blocoBaixo(d), peso: 1, ataque: 'Com o bloco baixo deles, sua Posse roda a bola com calma e acha o chute de fora.', defesa: 'Seu bloco baixo deixa a Posse deles rodar a bola e chutar de fora.' },
  { id: 'aereo', quando: (a, d) => a.estilo === 'pelas_pontas' && tresZagueiros(d) && (d.formacao === '5-4-1' || !blocoBaixo(d)), peso: -1, ataque: 'Com 3 zagueiros eles ganham as bolas aéreas na área.', defesa: 'Seus 3 zagueiros ganham os cruzamentos deles.' },
  { id: 'aereoFoco', quando: (a, d) => a.estilo !== 'pelas_pontas' && a.foco === 'pontas' && tresZagueiros(d), peso: -0.5, ataque: 'Com 3 zagueiros eles fecham a área para as suas jogadas pelas pontas.', defesa: 'Seus 3 zagueiros fecham a área para as jogadas deles pelas pontas.' },
  { id: 'areaLotada', quando: (a, d) => a.estilo === 'jogo_direto' && d.linha === 'baixa', peso: -0.5, ataque: 'A área lotada deles corta as suas bolas longas.', defesa: 'Sua Linha Baixa lota a área contra as bolas longas deles.' },
  { id: 'sobeOTime', quando: (a, d) => a.estilo === 'contra_ataque' && (d.postura === 'ofensivo' || d.postura === 'tudo_ou_nada'), peso: 1, ataque: 'Eles subiram o time: o campo fica aberto para o seu Contra-ataque.', defesa: 'Com o time todo no ataque você fica exposto ao Contra-ataque deles.' },
  { id: 'meioDeCinco', quando: (a, d) => a.formacao === '3-5-2' && (d.formacao === '4-4-2' || d.formacao === '5-4-1'), peso: 0.5, ataque: 'Cinco no meio contra quatro: sempre sobra alguém livre para tocar.', defesa: 'Seu meio de 4 fica em inferioridade contra os 5 deles.' },
  { id: 'costasDosAlas', quando: (a, d) => a.estilo === 'contra_ataque' && d.formacao === '3-5-2', peso: 0.5, ataque: 'Os alas deles sobem e deixam as costas livres para o seu Contra-ataque.', defesa: 'As costas dos seus alas ficam livres para o Contra-ataque deles.' },
  { id: 'saidaDeTres', quando: (a, d) => tresZagueiros(a) && d.formacao === '4-3-3' && d.marcacao === 'pressao_alta', peso: -0.5, ataque: 'Seus 3 zagueiros encaram os 3 atacantes deles na pressão: a saída sai apertada.', defesa: 'Seus 3 atacantes na pressão apertam a saída de 3 zagueiros deles.' },
  { id: 'donoDaBola', quando: (a, d) => a.estilo === 'posse' && d.estilo === 'contra_ataque' && d.linha !== 'baixa', peso: 0.5, ataque: 'Eles abrem mão da bola: sua Posse dita o ritmo e chega mais.', defesa: 'Esperando o rival sem Linha Baixa, a Posse deles dita o ritmo.' },
]

/** Peso da regra no ritmo do jogo (`antigo` = 1 lance por minuto, so nos jogos comecados antes da Forma A). */
const pesoDaRegra = (r: (typeof REGRAS_CONFRONTO)[number], antigo: boolean) => (antigo ? r.peso : (r.pesoFormaA ?? r.peso))

/** Pontos de vantagem do ataque contra a defesa (positivo ajuda quem ataca). */
export function vantagemNoConfronto(ataque: Tatica, defesa: Tatica, antigo = false): number {
  return REGRAS_CONFRONTO.reduce((s, r) => s + (r.quando(ataque, defesa) ? pesoDaRegra(r, antigo) * PONTOS_CONFRONTO : 0), 0)
}

/**
 * Leitura do duelo tatico: o que o MEU plano ganha e perde contra o plano do rival (mesma tabela do
 * motor). Usado na Prancheta ao vivo, onde o tecnico ve a tatica do rival.
 */
export function lerConfronto(meu: Tatica, rival: Tatica, ocultas: readonly PecaLida[] = [], antigo = false): Omit<LeituraTatica, 'energia'> & { saldo: number } {
  const fortes: string[] = []
  const riscos: string[] = []
  let saldo = 0
  // Com pecas do rival ainda nao lidas, so conta o que vale para QUALQUER valor delas (nada vaza)
  const possiveis = completarPlano(rival, ocultas)
  const sempre = (f: (rv: Tatica) => boolean) => possiveis.every(f)
  for (const r of REGRAS_CONFRONTO) {
    const peso = pesoDaRegra(r, antigo)
    if (sempre((rv) => r.quando(meu, rv))) {
      ;(peso > 0 ? fortes : riscos).push(r.ataque)
      saldo += peso * PONTOS_CONFRONTO
    }
    if (sempre((rv) => r.quando(rv, meu))) {
      ;(peso > 0 ? riscos : fortes).push(r.defesa.replace('{estilo}', ocultas.includes('estilo') ? 'jogo' : NOME_ESTILO[rival.estilo]))
      saldo -= peso * PONTOS_CONFRONTO
    }
  }
  return { fortes, riscos, saldo }
}

/** Pecas do plano que o auxiliar precisa observar para ler (formacao e postura se veem na hora). */
export type PecaLida = 'estilo' | 'linha' | 'marcacao' | 'foco'
const VALORES_DA_PECA: Readonly<Record<PecaLida, readonly string[]>> = { estilo: ESTILOS, linha: LINHAS, marcacao: MARCACOES, foco: FOCOS }

/** Todos os planos possiveis trocando as pecas ocultas (no maximo 4 x 3 x 3 x 3). */
function completarPlano(t: Tatica, ocultas: readonly PecaLida[]): Tatica[] {
  let planos: Tatica[] = [t]
  for (const p of ocultas) planos = planos.flatMap((pl) => VALORES_DA_PECA[p].map((v) => ({ ...pl, [p]: v }) as Tatica))
  return planos
}

/**
 * Melhor resposta de UMA peca do plano (estilo, linha, marcacao ou foco) contra o plano do rival: a que
 * mais melhora o saldo do duelo tatico. Nada muda se a melhora for menor que meio counter. A IA usa no
 * intervalo, como um tecnico que le o jogo (o tecnico humano ve a mesma leitura na Prancheta ao vivo).
 */
export function melhorResposta(meu: Tatica, rival: Tatica, ocultas: readonly PecaLida[] = [], antigo = false): Partial<Tatica> | null {
  const atual = lerConfronto(meu, rival, ocultas, antigo).saldo
  let melhor: { mudanca: Partial<Tatica>; saldo: number } | null = null
  const opcoes: Partial<Tatica>[] = [
    ...ESTILOS.map((estilo) => ({ estilo })),
    ...LINHAS.map((linha) => ({ linha })),
    ...MARCACOES.map((marcacao) => ({ marcacao })),
    ...FOCOS.map((foco) => ({ foco })),
  ]
  for (const mudanca of opcoes) {
    const saldo = lerConfronto({ ...meu, ...mudanca }, rival, ocultas, antigo).saldo
    if (saldo > (melhor?.saldo ?? atual)) melhor = { mudanca, saldo }
  }
  return melhor && melhor.saldo - atual >= PONTOS_CONFRONTO / 2 ? melhor.mudanca : null
}

/** Le uma tatica salva (navegador ou banco); qualquer campo estranho volta ao padrao. */
export function lerTatica(valor: unknown): Tatica {
  const o = (typeof valor === 'object' && valor !== null ? valor : {}) as Record<string, unknown>
  const escolher = <T extends string>(lista: readonly T[], v: unknown, padrao: T): T => (lista.includes(v as T) ? (v as T) : padrao)
  return {
    formacao: escolher(LISTA_FORMACOES, o.formacao, TATICA_PADRAO.formacao),
    postura: escolher(POSTURAS, o.postura, TATICA_PADRAO.postura),
    estilo: escolher(ESTILOS, o.estilo, TATICA_PADRAO.estilo),
    marcacao: escolher(MARCACOES, o.marcacao, TATICA_PADRAO.marcacao),
    linha: escolher(LINHAS, o.linha, TATICA_PADRAO.linha),
    foco: escolher(FOCOS, o.foco, TATICA_PADRAO.foco),
    ...lerInstrucoes(o.instrucoes),
  }
}

/** So grava o campo quando alguma instrucao foge do normal (os planos antigos continuam iguais). */
function lerInstrucoes(valor: unknown): { instrucoes?: Instrucoes } {
  const o = (typeof valor === 'object' && valor !== null ? valor : {}) as Record<string, unknown>
  const escolher = <T extends string>(lista: readonly T[], v: unknown): T => (lista.includes(v as T) ? (v as T) : ('normal' as T))
  const i: Instrucoes = {
    laterais: escolher(OPCOES_INSTRUCAO.laterais, o.laterais),
    volantes: escolher(OPCOES_INSTRUCAO.volantes, o.volantes),
    atacantes: escolher(OPCOES_INSTRUCAO.atacantes, o.atacantes),
  }
  return i.laterais === 'normal' && i.volantes === 'normal' && i.atacantes === 'normal' ? {} : { instrucoes: i }
}

/** Uma posicao acima ou abaixo na escala de postura (botoes rapidos durante o jogo). */
export function posturaVizinha(p: Postura, passo: -1 | 1): Postura {
  const i = POSTURAS.indexOf(p) + passo
  return POSTURAS[Math.min(POSTURAS.length - 1, Math.max(0, i))]
}

export interface LeituraTatica {
  fortes: string[]
  riscos: string[]
  energia: GastoDeEnergia
}

/** Quanto o plano cansa o time (postura x marcacao), para a linha "Gasto de energia" da Leitura do plano. */
export interface GastoDeEnergia {
  nivel: 'BAIXO' | 'NORMAL' | 'ALTO' | 'MUITO ALTO'
  /** Cansaco por minuto em relacao ao plano equilibrado (1 = normal). */
  fator: number
}

/** Parte do time de linha em cada setor (2 laterais, ~1,5 volante e ~1,5 atacante em 10). */
const PESO_DO_SETOR: Record<SetorDaInstrucao, number> = { laterais: 0.2, volantes: 0.15, atacantes: 0.15 }

export function gastoDeEnergia(t: Pick<Tatica, 'postura' | 'marcacao' | 'instrucoes'>): GastoDeEnergia {
  const i = instrucoesDe(t)
  const setores = (Object.keys(PESO_DO_SETOR) as SetorDaInstrucao[]).reduce((s, k) => s + (EFEITOS_INSTRUCAO[k][i[k]].cansaco - 1) * PESO_DO_SETOR[k], 1)
  const fator = Math.round(EFEITOS_TATICA.postura[t.postura].cansaco * EFEITOS_TATICA.marcacao[t.marcacao].cansaco * setores * 100) / 100
  const nivel = fator < 0.9 ? 'BAIXO' : fator <= 1.05 ? 'NORMAL' : fator <= 1.3 ? 'ALTO' : 'MUITO ALTO'
  return { nivel, fator }
}

/** "Gasto de energia: ALTO (+25% de cansaço no jogo)". */
export function textoDoGasto(g: GastoDeEnergia): string {
  const pct = Math.round((g.fator - 1) * 100)
  return `Gasto de energia: ${g.nivel} (${pct === 0 ? 'cansaço normal' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}% de cansaço no jogo`})`
}

/**
 * Pontos fortes e riscos do plano (caixa da Prancheta). Considera o clima previsto e o elenco: um
 * plano de posse com passadores fracos, por exemplo, avisa o risco contra Pressao Alta.
 */
export function lerPlano(t: Tatica, elenco: { passe: number; velocidade: number; aereo: number; resistencia: number }): LeituraTatica {
  const fortes: string[] = []
  const riscos: string[] = []
  if (t.estilo === 'posse') {
    fortes.push('Controla o ritmo e cansa o rival correndo atrás da bola.')
    if (elenco.passe < 62) riscos.push('Passe do time abaixo de 62: perde bolas na saída contra Pressão Alta.')
    riscos.push('Se cair chuva pesada, os passes curtos sofrem.')
  }
  if (t.estilo === 'contra_ataque') {
    fortes.push('Castiga times de Linha Alta com bolas nas costas.')
    if (elenco.velocidade < 62) riscos.push('Time lento: os contra-ataques perdem força.')
    riscos.push('Contra Retranca sobra pouco espaço para correr.')
  }
  if (t.estilo === 'jogo_direto') {
    fortes.push('Fura a Pressão Alta e pula o meio de campo.')
    if (elenco.aereo < 62) riscos.push('Atacantes fracos no alto: as bolas longas voltam.')
  }
  if (t.estilo === 'pelas_pontas') {
    fortes.push('Abre a defesa rival e gera cruzamentos e escanteios.')
    if (elenco.aereo < 62) riscos.push('Pouca força na área para aproveitar os cruzamentos.')
  }
  if (t.marcacao === 'pressao_alta') {
    fortes.push('Rouba bolas perto do gol rival.')
    riscos.push('Mais faltas e cartões; o time cansa rápido.')
    if (elenco.resistencia < 60) riscos.push('Resistência baixa: no 2º tempo a pressão some.')
  }
  if (t.linha === 'alta') riscos.push('Atacantes velozes e lançamentos ganham espaço nas costas da zaga.')
  if (t.linha === 'baixa') fortes.push('Quase sem espaço para contra-ataques do rival.')
  if (t.postura === 'tudo_ou_nada') riscos.push('Tudo ou Nada deixa a defesa exposta e cansa muito.')
  if (t.postura === 'retranca') fortes.push('Retranca: difícil de furar, mas o ataque some.')
  const ins = instrucoesDe(t)
  if (ins.laterais === 'apoiam') {
    fortes.push('Laterais apoiam: mais gente pelos lados e nos cruzamentos.')
    riscos.push('Laterais no ataque: o contra-ataque do rival acha espaço nas costas.')
  }
  if (ins.laterais === 'fixos') fortes.push('Laterais fixos: menos espaço para o contra-ataque do rival.')
  if (ins.volantes === 'saem') riscos.push('Volantes saindo para o jogo: o meio fica mais aberto para o rival.')
  if (ins.volantes === 'protegem') fortes.push('Volantes protegem a zaga: meio fechado para o rival.')
  if (ins.atacantes === 'recuam') fortes.push('Atacantes recuam: mais uma opção para sair jogando contra a pressão.')
  if (ins.atacantes === 'area') {
    fortes.push('Atacantes na área: mais força nos cruzamentos.')
    if (elenco.aereo < 62) riscos.push('Atacantes fracos no alto: ficar na área rende pouco.')
  }
  if (fortes.length === 0) fortes.push('Plano equilibrado, sem pontos fracos claros.')
  return { fortes, riscos, energia: gastoDeEnergia(t) }
}
