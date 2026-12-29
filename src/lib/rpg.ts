// Camada de RPG da Sede (pedido do dono em 2026-12-28, "faca todos de uma so vez", depois da auditoria
// de experiencia): so le o que o jogo ja tem e mostra como num RPG. Nada aqui muda resultado, chance
// ou dinheiro. Regras puras, testadas em rpg.test.ts.
import { BALANCEAMENTO_MOTOR } from './motor/partida'
import { NOME_SETOR } from './estadio/obras'
import { RODADAS_ATE_VENDA_FORCADA } from './financas'
import { formatarDinheiro } from './formatacao'
import { misticaDoClube, rotuloDoJogo } from './temporada/fases'
import { classificar } from './temporada/classificacao'
import type { Clube, Jogador, LigaResumo, Partida, Posicao, Trofeu } from '../tipos/dominio'

// ---------------------------------------------------------------- efeitos ativos

export type TomDoEfeito = 'bom' | 'ruim' | 'neutro'

/** Um efeito valendo agora no clube, com o numero e quanto tempo ainda dura. */
export interface EfeitoAtivo {
  id: string
  nome: string
  efeito: string
  duracao: string
  tom: TomDoEfeito
  icone: 'moral' | 'entrosamento' | 'manto' | 'pressao' | 'dm' | 'suspenso' | 'pendurado' | 'cansado' | 'vermelho' | 'banco' | 'obra'
}

const umaCasa = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))
const comSinal = (n: number): string => `${n > 0 ? '+' : ''}${umaCasa(n)}`
const plural = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`

/** Moral e entrosamento so viram efeito quando valem pelo menos 1 ponto em campo. */
export const LIMIAR_EFEITO = 1

export function efeitosAtivos(clube: Clube, elenco: readonly Jogador[], liga: Pick<LigaResumo, 'rodadaAtual' | 'temporadaAtual' | 'modo'>, partidas: readonly Partida[]): EfeitoAtivo[] {
  const lista: EfeitoAtivo[] = []
  const moral = ((clube.moral - 70) / 10) * BALANCEAMENTO_MOTOR.moral.pontosPorDez
  if (Math.abs(moral) >= LIMIAR_EFEITO) {
    lista.push({
      id: 'moral',
      nome: moral > 0 ? 'Moral nas alturas' : 'Moral em baixa',
      efeito: `${comSinal(moral)} em todos os atributos (moral ${clube.moral})`,
      duracao: 'Volta para 70 aos poucos, rodada a rodada',
      tom: moral > 0 ? 'bom' : 'ruim',
      icone: 'moral',
    })
  }
  const entros = ((clube.entrosamento - 50) / 10) * BALANCEAMENTO_MOTOR.entrosamento.pontosPorDez
  if (Math.abs(entros) >= LIMIAR_EFEITO) {
    lista.push({
      id: 'entrosamento',
      nome: entros > 0 ? 'Time entrosado' : 'Time desentrosado',
      efeito: `${comSinal(entros)} em todos os atributos (entrosamento ${clube.entrosamento})`,
      duracao: entros > 0 ? 'Cai 3 por jogador que chegar' : 'Sobe 4 por rodada jogada',
      tom: entros > 0 ? 'bom' : 'ruim',
      icone: 'entrosamento',
    })
  }
  if (liga.modo !== 'copa') {
    const mistica = misticaDoClube(clube.id, liga.rodadaAtual + 1, partidas, liga.temporadaAtual)
    if (mistica.manto) lista.push({ id: 'manto', nome: 'Manto Sagrado', efeito: '+2 de moral fora de casa', duracao: 'Até perder fora de casa', tom: 'bom', icone: 'manto' })
    if (mistica.pressao) lista.push({ id: 'pressao', nome: 'Pressão da Arquibancada', efeito: '-3 de moral em casa', duracao: 'Até vencer em casa', tom: 'ruim', icone: 'pressao' })
  }
  const dm = elenco.filter((j) => (j.lesaoRodadas ?? 0) > 0)
  if (dm.length) {
    const maior = Math.max(...dm.map((j) => j.lesaoRodadas ?? 0))
    lista.push({ id: 'dm', nome: 'Departamento médico', efeito: `${plural(dm.length, 'lesionado', 'lesionados')} fora do jogo oficial`, duracao: `O mais longo volta em ${plural(maior, 'rodada', 'rodadas')}`, tom: 'ruim', icone: 'dm' })
  }
  // Cartoes por competicao (item 41): Series nos contadores de sempre, cada copa nos dela
  const daCopa = (j: (typeof elenco)[number]) => Object.values(j.cartoesCopas ?? {})
  const suspensos = elenco.filter((j) => (j.suspensoRodadas ?? 0) > 0 || daCopa(j).some((k) => (k?.suspenso ?? 0) > 0))
  if (suspensos.length) lista.push({ id: 'suspenso', nome: 'Suspensos', efeito: `${plural(suspensos.length, 'jogador', 'jogadores')} com suspensão a cumprir`, duracao: 'Cumpre no próximo jogo da competição em que levou o cartão', tom: 'ruim', icone: 'suspenso' })
  const pendurados = elenco.filter((j) => ((j.amarelosAcumulados ?? 0) === 2 && (j.suspensoRodadas ?? 0) === 0) || daCopa(j).some((k) => k?.amarelos === 2 && k.suspenso === 0))
  if (pendurados.length) lista.push({ id: 'pendurado', nome: 'Pendurados', efeito: `${plural(pendurados.length, 'jogador', 'jogadores')} com 2 amarelos numa competição`, duracao: 'O 3º amarelo suspende 1 jogo dela', tom: 'neutro', icone: 'pendurado' })
  const cansados = elenco.filter((j) => (j.energia ?? 100) < 70)
  if (cansados.length) lista.push({ id: 'cansado', nome: 'Cansaço', efeito: `${plural(cansados.length, 'jogador', 'jogadores')} abaixo de 70 de energia`, duracao: 'Recupera pelo CT & DM a cada rodada', tom: 'ruim', icone: 'cansado' })
  if (clube.caixa < 0) {
    const faltam = RODADAS_ATE_VENDA_FORCADA - (clube.rodadasNoVermelho % RODADAS_ATE_VENDA_FORCADA)
    lista.push({ id: 'vermelho', nome: 'Caixa no vermelho', efeito: 'Juros de 3% por rodada, sem compras nem obras', duracao: `Venda forçada em ${plural(faltam, 'rodada', 'rodadas')}`, tom: 'ruim', icone: 'vermelho' })
  }
  if (clube.emprestimo) {
    lista.push({ id: 'banco', nome: 'Empréstimo', efeito: `Parcela de ${formatarDinheiro(clube.emprestimo.parcela)} por rodada`, duracao: `Faltam ${plural(clube.emprestimo.parcelasRestantes, 'parcela', 'parcelas')}`, tom: 'neutro', icone: 'banco' })
  }
  if (clube.obra) {
    const arquibancada = clube.obra.setor === 'arquibancada'
    lista.push({ id: 'obra', nome: `Obra: ${NOME_SETOR[clube.obra.setor]}`, efeito: arquibancada ? 'Público 25% menor durante a obra' : 'Andaimes no estádio', duracao: `Fica pronta em ${plural(clube.obra.rodadasRestantes, 'rodada', 'rodadas')}`, tom: 'neutro', icone: 'obra' })
  }
  return lista
}

// ---------------------------------------------------------------- foto da Sede (fim de rodada e virada)

/** O que a Sede guarda no navegador da ultima vez que o tecnico viu o clube. */
export interface FotoDoClube {
  versao: 1
  temporada: number
  rodada: number
  /** A temporada estava andando (o fim da temporada tambem fecha uma rodada). */
  emTemporada: boolean
  caixa: number
  moral: number
  entrosamento: number
  posicao: number | null
  /** Jogos do clube ja encerrados (para saber quais sao novos). */
  jogos: string[]
  /** OVR de cada jogador do elenco (para o "Subiu de nivel" da virada). */
  ovr: Record<string, number>
}

export function fotografar(liga: Pick<LigaResumo, 'temporadaAtual' | 'rodadaAtual' | 'status'>, clube: Clube, elenco: readonly Jogador[], partidas: readonly Partida[], posicao: number | null): FotoDoClube {
  const ovr: Record<string, number> = {}
  for (const j of [...elenco].sort((a, b) => a.id.localeCompare(b.id))) ovr[j.id] = j.overall
  return {
    versao: 1,
    temporada: liga.temporadaAtual,
    rodada: liga.rodadaAtual,
    emTemporada: liga.status === 'temporada',
    caixa: clube.caixa,
    moral: clube.moral,
    entrosamento: clube.entrosamento,
    posicao,
    jogos: jogosEncerrados(clube.id, partidas),
    ovr,
  }
}

function jogosEncerrados(clubeId: string, partidas: readonly Partida[]): string[] {
  return partidas
    .filter((p) => p.status === 'encerrada' && (p.mandanteId === clubeId || p.visitanteId === clubeId))
    .map((p) => p.id)
    .sort()
}

export function lerFoto(texto: string | null): FotoDoClube | null {
  if (!texto) return null
  try {
    const f = JSON.parse(texto) as Partial<FotoDoClube>
    if (f.versao !== 1 || typeof f.temporada !== 'number' || typeof f.rodada !== 'number' || !Array.isArray(f.jogos) || typeof f.ovr !== 'object' || f.ovr === null) return null
    return f as FotoDoClube
  } catch {
    return null
  }
}

export type Resultado = 'vitoria' | 'empate' | 'derrota'

export interface JogoDoResumo {
  partida: Partida
  rivalId: string
  golsPro: number
  golsContra: number
  resultado: Resultado
  emCasa: boolean
  /** Nome do jogo no torneio dele ("Série C • Rodada 2", "Copa do Brasil • 2ª fase"), sem o calendario. */
  rotulo: string
}

/** O "resultado da batalha": o que mudou no clube desde a foto, quando uma rodada fechou. */
export interface ResumoDaRodada {
  /** Rodadas fechadas desde a foto (de, ate). */
  de: number
  ate: number
  jogos: JogoDoResumo[]
  caixa: number
  moral: [number, number]
  entrosamento: [number, number]
  posicao: [number | null, number | null]
}

export function resumoDaRodada(antes: FotoDoClube | null, agora: FotoDoClube, clubeId: string, partidas: readonly Partida[]): ResumoDaRodada | null {
  if (!antes || antes.temporada !== agora.temporada) return null
  const fechou = agora.rodada > antes.rodada || (antes.emTemporada && !agora.emTemporada)
  if (!fechou) return null
  const vistos = new Set(antes.jogos)
  const jogos = partidas
    .filter((p) => p.status === 'encerrada' && (p.mandanteId === clubeId || p.visitanteId === clubeId) && !vistos.has(p.id))
    .sort((a, b) => a.rodada - b.rodada || a.id.localeCompare(b.id))
    .map((p): JogoDoResumo => {
      const emCasa = p.mandanteId === clubeId
      const golsPro = emCasa ? p.golsMandante : p.golsVisitante
      const golsContra = emCasa ? p.golsVisitante : p.golsMandante
      // Mata-mata decidido nos penaltis: conta quem passou
      const pen = p.penaltis ? (emCasa ? p.penaltis[0] - p.penaltis[1] : p.penaltis[1] - p.penaltis[0]) : 0
      const saldo = golsPro - golsContra || pen
      return { partida: p, rotulo: rotuloDoJogo(p, partidas), rivalId: emCasa ? p.visitanteId : p.mandanteId, golsPro, golsContra, emCasa, resultado: saldo > 0 ? 'vitoria' : saldo < 0 ? 'derrota' : 'empate' }
    })
  return {
    de: antes.rodada,
    ate: Math.max(antes.rodada, agora.emTemporada ? agora.rodada - 1 : agora.rodada),
    jogos,
    caixa: agora.caixa - antes.caixa,
    moral: [antes.moral, agora.moral],
    entrosamento: [antes.entrosamento, agora.entrosamento],
    posicao: [antes.posicao, agora.posicao],
  }
}

/** Jogador que mudou de OVR na virada. */
export interface Evolucao {
  id: string
  nome: string
  posicao: Posicao
  idade: number
  antes: number
  depois: number
}

/** "Subiu de nivel": quem mudou de OVR entre a foto da temporada passada e o elenco de agora. */
export function evolucaoDaVirada(antes: FotoDoClube | null, temporada: number, elenco: readonly Jogador[]): Evolucao[] | null {
  if (!antes || temporada <= antes.temporada) return null
  return elenco
    .filter((j) => antes.ovr[j.id] !== undefined && antes.ovr[j.id] !== j.overall)
    .map((j) => ({ id: j.id, nome: j.nome, posicao: j.posicao, idade: j.idade, antes: antes.ovr[j.id], depois: j.overall }))
    .sort((a, b) => b.depois - b.antes - (a.depois - a.antes) || b.depois - a.depois || a.nome.localeCompare(b.nome))
}

// ---------------------------------------------------------------- conquistas do tecnico (so enfeite)

export interface Conquista {
  id: string
  nome: string
  descricao: string
}

export const CONQUISTAS: Readonly<Record<string, Omit<Conquista, 'id'>>> = {
  primeira_vitoria: { nome: 'Primeira Vitória', descricao: 'Venceu o primeiro jogo oficial.' },
  goleada: { nome: 'Rolo Compressor', descricao: 'Venceu um jogo por 4 gols ou mais de diferença.' },
  muralha: { nome: 'Muralha', descricao: '3 jogos oficiais seguidos sem sofrer gol.' },
  embalado: { nome: 'Embalado', descricao: '5 vitórias seguidas.' },
  virada: { nome: 'Rei da Virada', descricao: 'Venceu um jogo depois de estar perdendo.' },
  gigante: { nome: 'Matador de Gigantes', descricao: 'Venceu um clube de divisão acima numa copa.' },
  acesso: { nome: 'Subiu!', descricao: 'Conquistou um acesso.' },
  rei_do_acesso: { nome: 'Rei do Acesso', descricao: 'Conquistou 2 acessos ou mais.' },
  campeao: { nome: 'Campeão', descricao: 'Levantou uma taça.' },
  copeiro: { nome: 'Copeiro', descricao: 'Campeão de uma copa.' },
}

const ORDEM_DIVISAO: Readonly<Record<string, number>> = { C: 0, B: 1, A: 2 }

/** Conquistas pelo que ja aconteceu: troféus (todas as temporadas) e jogos carregados (a temporada atual). */
export function conquistasDoTecnico(clubeId: string, trofeus: readonly Trofeu[], partidas: readonly Partida[], clubes: readonly Clube[]): string[] {
  const ganhas = new Set<string>()
  const meus = trofeus.filter((t) => t.clubeId === clubeId)
  const acessos = meus.filter((t) => t.tipo === 'acesso').length
  if (acessos >= 1) ganhas.add('acesso')
  if (acessos >= 2) ganhas.add('rei_do_acesso')
  const titulos = meus.filter((t) => t.tipo === 'campeao')
  if (titulos.length) ganhas.add('campeao')
  if (titulos.some((t) => !(t.divisao in ORDEM_DIVISAO))) ganhas.add('copeiro')

  const divisao = new Map(clubes.map((c) => [c.id, c.divisao]))
  const jogos = partidas
    .filter((p) => p.status === 'encerrada' && (p.mandanteId === clubeId || p.visitanteId === clubeId))
    .sort((a, b) => a.temporada - b.temporada || a.rodada - b.rodada)
  let vitoriasSeguidas = 0
  let semSofrer = 0
  for (const p of jogos) {
    const emCasa = p.mandanteId === clubeId
    const pro = emCasa ? p.golsMandante : p.golsVisitante
    const contra = emCasa ? p.golsVisitante : p.golsMandante
    if (pro > contra) {
      ganhas.add('primeira_vitoria')
      vitoriasSeguidas++
      if (pro - contra >= 4) ganhas.add('goleada')
      if (sofreuPrimeiro(p, clubeId)) ganhas.add('virada')
      const rival = divisao.get(emCasa ? p.visitanteId : p.mandanteId)
      const minha = divisao.get(clubeId)
      if (!(p.divisao in ORDEM_DIVISAO) && rival && minha && rival in ORDEM_DIVISAO && minha in ORDEM_DIVISAO && ORDEM_DIVISAO[rival] > ORDEM_DIVISAO[minha]) ganhas.add('gigante')
    } else {
      vitoriasSeguidas = 0
    }
    semSofrer = contra === 0 ? semSofrer + 1 : 0
    if (vitoriasSeguidas >= 5) ganhas.add('embalado')
    if (semSofrer >= 3) ganhas.add('muralha')
  }
  return Object.keys(CONQUISTAS).filter((id) => ganhas.has(id))
}

/** O clube esteve atras no placar em algum momento (pelos gols com minuto). */
function sofreuPrimeiro(p: Partida, clubeId: string): boolean {
  const emCasa = p.mandanteId === clubeId
  let saldo = 0
  for (const g of [...p.gols].sort((a, b) => a.minuto - b.minuto)) {
    const meu = (g.time === 0) === emCasa
    saldo += meu ? 1 : -1
    if (saldo < 0) return true
  }
  return false
}

/** Junta as conquistas guardadas com as novas (uma vez ganha, fica). */
export function juntarConquistas(guardadas: readonly string[], novas: readonly string[]): string[] {
  const todas = new Set([...guardadas, ...novas])
  return Object.keys(CONQUISTAS).filter((id) => todas.has(id))
}

// ---------------------------------------------------------------- maestria do treino

export interface Maestria {
  nivel: 'destreinado' | 'aprendiz' | 'treinado' | 'mestre' | 'lenda'
  nome: string
  /** Quanto falta para o proximo nivel (null na Lenda). */
  proximo: number | null
}

/** Faixas do treino (50 = inicio; 95 = teto): o nivel e so o nome da barra que ja existe. */
export const FAIXAS_MAESTRIA = [
  { min: 90, nivel: 'lenda', nome: 'Lenda' },
  { min: 80, nivel: 'mestre', nome: 'Mestre' },
  { min: 65, nivel: 'treinado', nome: 'Treinado' },
  { min: 50, nivel: 'aprendiz', nome: 'Aprendiz' },
  { min: 0, nivel: 'destreinado', nome: 'Destreinado' },
] as const

export function maestriaDoTreino(valor: number): Maestria {
  const i = FAIXAS_MAESTRIA.findIndex((f) => valor >= f.min)
  const f = FAIXAS_MAESTRIA[i]
  return { nivel: f.nivel, nome: f.nome, proximo: i === 0 ? null : FAIXAS_MAESTRIA[i - 1].min - valor }
}

// ---------------------------------------------------------------- tabela com setas

/** Quantas posicoes cada clube subiu (+) ou caiu (-) com a ultima rodada encerrada da tabela. */
export function movimentoNaTabela(ids: readonly string[], jogos: readonly Partida[]): Map<string, number> {
  const encerrados = jogos.filter((p) => p.status === 'encerrada')
  const mov = new Map<string, number>()
  if (!encerrados.length) return mov
  const ultima = Math.max(...encerrados.map((p) => p.rodada))
  const antes = encerrados.filter((p) => p.rodada < ultima)
  if (!antes.length) return mov
  const nome = (id: string) => id
  const posAntes = new Map(classificar(ids, antes, nome).map((l, i) => [l.clubeId, i]))
  classificar(ids, encerrados, nome).forEach((l, i) => {
    const a = posAntes.get(l.clubeId)
    if (a !== undefined && a !== i) mov.set(l.clubeId, a - i)
  })
  return mov
}

/** Distancia em pontos ate uma posicao da tabela (positiva = falta; 0 ou menos = ja esta la). */
export function pontosAte(linhas: ReadonlyArray<{ clubeId: string; pontos: number }>, clubeId: string, posicao: number): number | null {
  const meu = linhas.find((l) => l.clubeId === clubeId)
  const alvo = linhas[posicao - 1]
  if (!meu || !alvo) return null
  return alvo.pontos - meu.pontos
}

// ---------------------------------------------------------------- frases do Eurico

/** Escolhe uma frase pela seed (a mesma em qualquer navegador; nao mexe no jogo). */
export function frasePelaSeed(seed: number, frases: readonly string[]): string {
  return frases[Math.abs(Math.trunc(seed)) % frases.length]
}

export const FRASES_POS_JOGO: Readonly<Record<Resultado, readonly string[]>> = {
  vitoria: ['Isso é que é camisa pesada! A torcida vai dormir sorrindo.', 'Três pontos no bolso. Agora é segurar o salto alto.', 'Ganhou jogando. Eu sempre disse que esse time tinha alma.'],
  empate: ['Um ponto não é derrota. Mas também não paga as contas.', 'Empate com gosto de quero mais. Na próxima a bola entra.', 'Ficou no meio do caminho. Ajusta a prancheta e segue.'],
  derrota: ['Cabeça erguida. Time grande cai e levanta.', 'Dia ruim. Revê o plano, poupa quem cansou e volta mais forte.', 'Perdeu a batalha, não a guerra. Domingo tem mais.'],
}

export const FRASES_CLASSICO: readonly string[] = [
  'Clássico não se joga, se vence. A cidade inteira está olhando!',
  'Nesse jogo a tabela não vale nada. Vale a honra da camisa.',
  'Quem ganhar hoje passa a semana inteira tirando onda.',
]

export const FRASES_DECISAO: readonly string[] = [
  'Jogo de decisão: aqui se separam os homens dos meninos.',
  'Mata-mata não perdoa. Um erro e a temporada acaba.',
  'Noventa minutos para entrar para a história do clube.',
]
