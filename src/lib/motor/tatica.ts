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
  retranca: 'Ataque -14, defesa +12. Cansa menos. Bom para segurar o placar.',
  defensivo: 'Ataque -6, defesa +6.',
  equilibrado: 'Sem bônus nem riscos.',
  ofensivo: 'Ataque +6, defesa -6. Cansa um pouco mais.',
  tudo_ou_nada: 'Ataque +13, defesa -13. Cansa muito e expõe a defesa. Para buscar o resultado no fim.',
}
export const EFEITO_ESTILO: Readonly<Record<EstiloDeJogo, string>> = {
  posse: 'Mais posse e chances bem trabalhadas (Passe Curto, Visão). Sofre contra Pressão Alta se o time erra passes.',
  contra_ataque: 'Menos posse, mas cada roubada vira ataque rápido (Velocidade). Forte contra Linha Alta, fraco contra Retranca.',
  jogo_direto: 'Pula o meio com bolas longas (Passe Longo, Cabeceio, Força). Fura a Pressão Alta; perde a bola mais vezes.',
  pelas_pontas: 'Ataca pelos lados e cruza (Cruzamento, Velocidade dos laterais). Bom com centroavante alto.',
}
export const EFEITO_MARCACAO: Readonly<Record<Marcacao, string>> = {
  leve: 'Menos faltas e cartões; cansa menos; rouba menos bolas.',
  normal: 'Equilíbrio entre roubar a bola e se poupar.',
  pressao_alta: 'Rouba bolas perto do gol rival (+12 contra a saída de bola deles), mas faz mais faltas e cansa muito.',
}
export const EFEITO_LINHA: Readonly<Record<LinhaDefensiva, string>> = {
  baixa: 'Pouco espaço nas costas (anula contra-ataques); cede chutes de longe e posse.',
  media: 'Equilibrada.',
  alta: 'Compacta o meio (+posse) e provoca impedimentos, mas atacantes velozes e lançamentos ganham espaço nas costas.',
}
export const EFEITO_FOCO: Readonly<Record<FocoAtaque, string>> = {
  centro: 'Tabelas e dribles pelo meio (Meias e Atacantes).',
  equilibrado: 'Usa todo o campo.',
  pontas: 'Jogadas pelos lados (Laterais e Pontas) e cruzamentos.',
}

export interface Tatica {
  formacao: Formacao
  postura: Postura
  estilo: EstiloDeJogo
  marcacao: Marcacao
  linha: LinhaDefensiva
  foco: FocoAtaque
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
    retranca: { ataque: -14, defesa: 12, cansaco: 0.85, risco: 0.7 },
    defensivo: { ataque: -6, defesa: 6, cansaco: 0.93, risco: 0.85 },
    equilibrado: { ataque: 0, defesa: 0, cansaco: 1, risco: 1 },
    ofensivo: { ataque: 6, defesa: -6, cansaco: 1.07, risco: 1.15 },
    tudo_ou_nada: { ataque: 13, defesa: -13, cansaco: 1.18, risco: 1.35 },
  },
  marcacao: {
    leve: { pressao: -4, faltas: 0.7, cansaco: 0.9, roubo: -3 },
    normal: { pressao: 0, faltas: 1, cansaco: 1, roubo: 0 },
    pressao_alta: { pressao: 12, faltas: 1.3, cansaco: 1.15, roubo: 3 },
  },
  linha: {
    baixa: { espacoNasCostas: -6, posse: -3, chuteDeLonge: 4, impedimento: 0.4 },
    media: { espacoNasCostas: 0, posse: 0, chuteDeLonge: 0, impedimento: 1 },
    alta: { espacoNasCostas: 6, posse: 3, chuteDeLonge: -3, impedimento: 1.8 },
  },
  estilo: {
    /** Posse: bonus na disputa de posse e na construcao; perda de bola na saida vira contra do rival. */
    posse: { posse: 5, construcao: 3, transicao: 0, bolaLonga: 0.05 },
    contra_ataque: { posse: -4, construcao: 0, transicao: 7, bolaLonga: 0.2 },
    jogo_direto: { posse: -3, construcao: -2, transicao: 2, bolaLonga: 0.6 },
    pelas_pontas: { posse: 0, construcao: 2, transicao: 0, bolaLonga: 0.12 },
  },
} as const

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
  }
}

/** Uma posicao acima ou abaixo na escala de postura (botoes rapidos durante o jogo). */
export function posturaVizinha(p: Postura, passo: -1 | 1): Postura {
  const i = POSTURAS.indexOf(p) + passo
  return POSTURAS[Math.min(POSTURAS.length - 1, Math.max(0, i))]
}

export interface LeituraTatica {
  fortes: string[]
  riscos: string[]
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
  if (fortes.length === 0) fortes.push('Plano equilibrado, sem pontos fracos claros.')
  return { fortes, riscos }
}
