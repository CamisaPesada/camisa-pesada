// A Gazeta da Rodada (Secao 6 do CLAUDE.md): a edicao e escrita a partir dos jogos de verdade da
// liga (o jogo do clube do tecnico, a maior goleada, a zebra, o lider, o artilheiro e a lanterna).
// Antes do campeonato sai a edicao de pre-temporada. Tudo deterministico (Regra R2): a mesma
// edicao em qualquer navegador e a cada F5.
import { ehDivisao, nomeDoTorneio } from './competicoes'
import { hashSeed } from './prng'
import { letraDoGrupo, tabelaDoGrupoCopa } from './copa'
import { artilharia, classificar, type LinhaClassificacao } from './temporada/classificacao'
import { formatarDinheiro } from './formatacao'
import { JOGOS_MANTO_SAGRADO, JOGOS_PRESSAO_ARQUIBANCADA, MORAL_MANTO_SAGRADO, MORAL_PRESSAO_ARQUIBANCADA, misticaDoClube } from './temporada/fases'
import type { Clube, ClubeDaLiga, Divisao, DivisaoDoJogo, Jogador, LigaResumo, Partida } from '../tipos/dominio'

export interface MateriaGazeta {
  /** Rotulo pequeno acima do titulo (a editoria). */
  chapeu: string
  titulo: string
  texto: string
  /** Clube da foto (escudo grande ao lado da materia). */
  clubeId?: string
}

export interface EdicaoGazeta {
  /** "Edição da rodada 4" ou "Edição de pré-temporada". */
  edicao: string
  numero: number
  manchete: MateriaGazeta
  materias: MateriaGazeta[]
  /** Notas curtas da coluna "Bastidores". */
  notas: string[]
  /** Os 4 primeiros da serie do tecnico (vazio na pre-temporada). */
  tabela: Array<{ clubeId: string; pontos: number; jogos: number }>
  classificado: string
  previsao: string
}

const CLASSIFICADOS = [
  'VENDE-SE chuteira de travas altas, usada em gramado esburacado. Tratar com o roupeiro.',
  'PROCURA-SE massagista com mãos de fada. Paga-se em ingressos da arquibancada.',
  'ALUGA-SE ônibus interestadual com ar-condicionado (às vezes). Ideal para viagens longas.',
  'COMPRA-SE apito de árbitro que não marque pênalti contra o time da casa.',
  'DOA-SE bandeirão de 30 metros. Precisa de 40 torcedores para levantar.',
  'CONSERTA-SE rede de gol rasgada por bomba de fora da área. Atendimento no CT.',
  'OFERECE-SE simpatia para acabar com tabu. Resultado garantido ou o dinheiro de volta.',
  'VENDE-SE radinho de pilha para ouvir o jogo na arquibancada. Pilhas não inclusas.',
]

const PREVISOES = [
  'Sol forte: hidratação reforçada no intervalo.',
  'Céu nublado e gramado pesado: jogo para quem tem fôlego.',
  'Chuva no fim da tarde: bola rápida e escorregões garantidos.',
  'Noite fria sob os refletores: o Caldeirão promete.',
  'Neblina na serra: goleiro atento nas bolas altas.',
]

const pontos = (l: LinhaClassificacao) => ({ clubeId: l.clubeId, pontos: l.pontos, jogos: l.jogos })

function tabelaDaDivisao(divisao: Divisao, clubes: readonly Clube[], partidas: readonly Partida[]): LinhaClassificacao[] {
  const ids = clubes.filter((c) => c.divisao === divisao).map((c) => c.id)
  const nome = (id: string) => clubes.find((c) => c.id === id)?.nome ?? id
  const jogos = partidas.filter((p) => p.divisao === divisao && p.fase === 'pontos_corridos' && p.status === 'encerrada')
  return classificar(ids, jogos, nome)
}

/** Copa Relampago: a tabela que importa e a do grupo do clube (vazia antes do sorteio). */
function tabelaDoMeuGrupo(clube: Clube, clubes: readonly Clube[], partidas: readonly Partida[]): { tabela: LinhaClassificacao[]; nome: string } {
  const jogo = partidas.find((p) => p.fase === 'grupos' && (p.mandanteId === clube.id || p.visitanteId === clube.id))
  if (!jogo || jogo.grupo === null) return { tabela: [], nome: 'Copa' }
  const nome = (id: string) => clubes.find((c) => c.id === id)?.nome ?? id
  return { tabela: tabelaDoGrupoCopa(jogo.grupo, partidas, nome), nome: `Grupo ${letraDoGrupo(jogo.grupo)}` }
}

function nomeDe(clubes: readonly Clube[], id: string): string {
  return clubes.find((c) => c.id === id)?.nome ?? 'Clube'
}

function placar(p: Partida, clubes: readonly Clube[]): string {
  const pen = p.penaltis ? ` (${p.penaltis[0]} x ${p.penaltis[1]} nos pênaltis)` : ''
  return `${nomeDe(clubes, p.mandanteId)} ${p.golsMandante} x ${p.golsVisitante} ${nomeDe(clubes, p.visitanteId)}${pen}`
}

/** Quem marcou pelo clube no jogo ("Fulano (2) e Beltrano"). */
function autores(p: Partida, clubeId: string): string {
  const lado = p.mandanteId === clubeId ? 0 : 1
  const conta = new Map<string, number>()
  for (const g of p.gols) if (g.time === lado) conta.set(g.nome, (conta.get(g.nome) ?? 0) + 1)
  const nomes = [...conta.entries()].map(([n, q]) => (q > 1 ? `${n} (${q})` : n))
  if (nomes.length === 0) return ''
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** Fecha a frase com ponto final sem dobrar ("Visual F.C." nao vira "Visual F.C.."). */
function ponto(frase: string): string {
  return /[.!?]$/.test(frase) ? frase : `${frase}.`
}

function ordinal(n: number): string {
  return `${n}º`
}

/** Materia do jogo do clube do tecnico na rodada. */
function materiaDoMeuJogo(clube: Clube, p: Partida, clubes: readonly Clube[], posicao: number | null): MateriaGazeta {
  const emCasa = p.mandanteId === clube.id
  const meus = emCasa ? p.golsMandante : p.golsVisitante
  const deles = emCasa ? p.golsVisitante : p.golsMandante
  const rivalId = emCasa ? p.visitanteId : p.mandanteId
  const rival = nomeDe(clubes, rivalId)
  const marcaram = autores(p, clube.id)
  const lugar = posicao ? ` e aparece em ${ordinal(posicao)} na tabela` : ''
  const craque = p.mvpNome ? ` O craque do jogo foi ${p.mvpNome}${p.mvpNota ? ` (nota ${p.mvpNota.toFixed(1)})` : ''}.` : ''
  const ganhouNosPenaltis = p.penaltis !== null && (emCasa ? p.penaltis[0] > p.penaltis[1] : p.penaltis[1] > p.penaltis[0])
  if (meus > deles || (meus === deles && ganhouNosPenaltis)) {
    const titulo = meus - deles >= 3 ? `${clube.nome.toUpperCase()} ATROPELA O ${rival.toUpperCase()}!` : `${clube.nome.toUpperCase()} VENCE O ${rival.toUpperCase()}`
    return {
      chapeu: emCasa ? 'Festa em casa' : 'Vitória fora',
      titulo,
      texto: `${ponto(placar(p, clubes))} ${marcaram ? `Gols de ${marcaram}.` : ''} O time do técnico ${clube.donoApelido ?? 'da casa'} soma mais três pontos${lugar}.${craque}`,
      clubeId: clube.id,
    }
  }
  if (meus === deles) {
    return {
      chapeu: 'Empate',
      titulo: `${clube.nome.toUpperCase()} E ${rival.toUpperCase()} FICAM NO EMPATE`,
      texto: `${ponto(placar(p, clubes))} ${marcaram ? `${marcaram} balançou a rede pelo ${clube.sigla}.` : 'Ninguém do time conseguiu furar a defesa.'} Um ponto na conta${lugar}.${craque}`,
      clubeId: clube.id,
    }
  }
  return {
    chapeu: 'Derrota',
    titulo: deles - meus >= 3 ? `NOITE PARA ESQUECER: ${clube.sigla} LEVA ${deles}` : `${clube.nome.toUpperCase()} TROPEÇA DIANTE DO ${rival.toUpperCase()}`,
    texto: `${ponto(placar(p, clubes))} ${marcaram ? `${marcaram} descontou.` : 'O ataque passou em branco.'} A torcida cobra reação${lugar}.${craque}`,
    clubeId: rivalId,
  }
}

function edicaoPreTemporada(clube: Clube, liga: LigaResumo, clubes: readonly Clube[], livres: readonly Jogador[]): EdicaoGazeta {
  const humanos = clubes.filter((c) => c.donoId)
  const craque = [...livres].sort((a, b) => b.overall - a.overall)[0]
  const h = hashSeed('gazeta', liga.id, liga.temporadaAtual, 0)
  return {
    edicao: 'Edição de pré-temporada',
    numero: 1,
    manchete: {
      chapeu: 'Exclusivo',
      titulo: `${clube.nome.toUpperCase()} APRESENTA NOVO COMANDANTE: ${(clube.donoApelido ?? 'o professor').toUpperCase()}!`,
      texto: liga.copa
        ? `O clube de ${clube.cidade} foi convidado para a ${liga.nome} e promete brigar pela taça. Na apresentação, o técnico garantiu: "a camisa pesa, e nós vamos honrar".`
        : `O clube de ${clube.cidade} conquistou o direito de disputar a Série ${clube.divisao} e promete brigar pelo acesso. Na apresentação, o técnico garantiu: "a camisa pesa, e nós vamos honrar".`,
      clubeId: clube.id,
    },
    materias: [
      {
        chapeu: 'Mercado',
        titulo: craque ? `${craque.nome.toUpperCase()} É O NOME MAIS COBIÇADO` : 'EMPRESÁRIOS AGUARDAM A LISTA OFICIAL',
        texto: craque
          ? `${craque.nome} (${craque.posicao}, OVR ${craque.overall}) tem preço base de ${formatarDinheiro(craque.precoBase)}. Quem levar, sai na frente.`
          : 'O banco de jogadores ainda está vazio. O Mercado Inicial abre quando todos terminarem a Forja.',
      },
      {
        chapeu: 'A liga',
        titulo: `"${liga.nome.toUpperCase()}" REÚNE ${humanos.length} TÉCNICO${humanos.length === 1 ? '' : 'S'}`,
        texto: liga.copa
          ? `São ${humanos.length} clube${humanos.length === 1 ? '' : 's'} de técnicos e ${clubes.length - humanos.length} clubes da IA na copa: grupos de 4 e mata-mata em jogo único, com pênaltis no empate.`
          : `São ${humanos.length} clube${humanos.length === 1 ? '' : 's'} de técnicos e ${clubes.length - humanos.length} clubes da IA nas Séries A, B e C. Todos os técnicos começam na Série C.`,
      },
    ],
    notas: [`Torcida do ${clube.sigla} já sonha com reformas no ${clube.nomeEstadio}.`, 'Cartolas das antigas apostam: o primeiro clássico entre amigos vai lotar o estádio.'],
    tabela: [],
    classificado: CLASSIFICADOS[h % CLASSIFICADOS.length],
    previsao: PREVISOES[(h >>> 4) % PREVISOES.length],
  }
}

/** Edicao da Gazeta para o tecnico do `clube`. */
/** Contratacao cara que ainda nao rendeu: Preco Base a partir disto, 4 jogos ou mais pelo clube e nenhum gol na temporada. */
export const PRECO_CONTRATACAO_CARA = 8_000_000
const JOGOS_PARA_COBRAR = 4

/** O atacante ou meia mais caro do elenco que entrou em campo e nao marcou na temporada (ou null). */
export function contratacaoQueNaoRendeu(elenco: readonly Jogador[], golsNaTemporada: ReadonlyMap<string, number>): Jogador | null {
  const devendo = elenco
    .filter((j) => (j.posicao === 'ATA' || j.posicao === 'MEI') && j.precoBase >= PRECO_CONTRATACAO_CARA)
    .filter((j) => (j.jogosNoClube ?? 0) >= JOGOS_PARA_COBRAR && (golsNaTemporada.get(j.id) ?? 0) === 0)
    .sort((a, b) => b.precoBase - a.precoBase || a.nome.localeCompare(b.nome))
  return devendo[0] ?? null
}

export function edicaoDaGazeta(clube: ClubeDaLiga, liga: LigaResumo, clubes: readonly Clube[], partidas: readonly Partida[], livres: readonly Jogador[], elenco: readonly Jogador[] = []): EdicaoGazeta {
  const encerradas = partidas.filter((p) => p.status === 'encerrada' && p.temporada === liga.temporadaAtual)
  if (encerradas.length === 0) return edicaoPreTemporada(clube, liga, clubes, livres)
  const rodada = Math.max(...encerradas.map((p) => p.rodada))
  const daRodada = encerradas.filter((p) => p.rodada === rodada)
  const h = hashSeed('gazeta', liga.id, liga.temporadaAtual, rodada)
  const grupoCopa = liga.copa ? tabelaDoMeuGrupo(clube, clubes, partidas) : null
  const tabela = grupoCopa ? grupoCopa.tabela : tabelaDaDivisao(clube.divisao, clubes, partidas)
  // Rotulo da disputa nas materias: "Série B" na carreira, "Copa" na Copa Relampago
  const serie = (d: DivisaoDoJogo) => (liga.copa ? 'Copa' : nomeDoTorneio(d))
  const posicaoDe = (id: string) => {
    const i = tabela.findIndex((l) => l.clubeId === id)
    return i >= 0 ? i + 1 : null
  }

  const materias: MateriaGazeta[] = []
  const meuJogo = daRodada.find((p) => p.mandanteId === clube.id || p.visitanteId === clube.id)
  const goleada = [...daRodada].sort((a, b) => Math.abs(b.golsMandante - b.golsVisitante) - Math.abs(a.golsMandante - a.golsVisitante) || b.golsMandante + b.golsVisitante - (a.golsMandante + a.golsVisitante))[0]

  // Zebra: vitoria de quem esta bem abaixo na tabela da propria serie (8 posicoes ou mais)
  let zebra: Partida | undefined
  const tabelas = new Map<Divisao, LinhaClassificacao[]>()
  for (const p of daRodada) {
    if (liga.copa || p.golsMandante === p.golsVisitante || p.fase !== 'pontos_corridos' || !ehDivisao(p.divisao)) continue
    const t = tabelas.get(p.divisao) ?? tabelaDaDivisao(p.divisao, clubes, partidas)
    tabelas.set(p.divisao, t)
    const vencedor = p.golsMandante > p.golsVisitante ? p.mandanteId : p.visitanteId
    const perdedor = vencedor === p.mandanteId ? p.visitanteId : p.mandanteId
    const pv = t.findIndex((l) => l.clubeId === vencedor)
    const pp = t.findIndex((l) => l.clubeId === perdedor)
    if (pv - pp >= 8 && (!zebra || p === meuJogo)) zebra = p
  }

  const manchete = meuJogo
    ? materiaDoMeuJogo(clube, meuJogo, clubes, posicaoDe(clube.id))
    : {
        chapeu: 'Goleada da rodada',
        titulo: `${placar(goleada, clubes).toUpperCase()}`,
        texto: `O maior placar da rodada ${rodada} foi na ${serie(goleada.divisao)}. ${ponto(autores(goleada, goleada.golsMandante >= goleada.golsVisitante ? goleada.mandanteId : goleada.visitanteId) || 'Gols para todos os gostos')}`,
        clubeId: goleada.golsMandante >= goleada.golsVisitante ? goleada.mandanteId : goleada.visitanteId,
      }

  if (meuJogo && goleada && goleada !== meuJogo && Math.abs(goleada.golsMandante - goleada.golsVisitante) >= 3) {
    const vencedor = goleada.golsMandante > goleada.golsVisitante ? goleada.mandanteId : goleada.visitanteId
    materias.push({ chapeu: `Goleada • ${serie(goleada.divisao)}`, titulo: placar(goleada, clubes), texto: autores(goleada, vencedor).includes(' e ') ? `${autores(goleada, vencedor)} comandaram o massacre da rodada ${rodada}.` : `${autores(goleada, vencedor) || 'O ataque'} comandou o massacre da rodada ${rodada}.`, clubeId: vencedor })
  }
  if (zebra && zebra !== meuJogo) {
    const vencedor = zebra.golsMandante > zebra.golsVisitante ? zebra.mandanteId : zebra.visitanteId
    materias.push({ chapeu: `Zebra • ${serie(zebra.divisao)}`, titulo: `ZEBRA! ${nomeDe(clubes, vencedor).toUpperCase()} SURPREENDE`, texto: `${ponto(placar(zebra, clubes))} Ninguém apostava nesse resultado.`, clubeId: vencedor })
  }
  // Mistica e cobranca da torcida sobre o clube do tecnico (vem antes das outras materias)
  const doClube: MateriaGazeta[] = []
  const mistica = liga.copa ? null : misticaDoClube(clube.id, rodada + 1, encerradas)
  if (mistica?.manto) doClube.push({ chapeu: 'Mística', titulo: `${clube.sigla} VESTE O MANTO SAGRADO`, texto: `${JOGOS_MANTO_SAGRADO} vitórias seguidas fora de casa: a camisa de viagem virou amuleto (+${MORAL_MANTO_SAGRADO} de moral fora até perder longe de casa).`, clubeId: clube.id })
  if (mistica?.pressao) doClube.push({ chapeu: 'Arquibancada', titulo: `TORCIDA DO ${clube.sigla} PERDE A PACIÊNCIA`, texto: `${JOGOS_PRESSAO_ARQUIBANCADA} derrotas seguidas em casa ligaram a Pressão da Arquibancada (${MORAL_PRESSAO_ARQUIBANCADA} de moral em casa até vencer).`, clubeId: clube.id })
  const gols = new Map(artilharia(encerradas, Number.MAX_SAFE_INTEGER).map((a) => [a.jogadorId, a.gols]))
  const devendo = contratacaoQueNaoRendeu(elenco, gols)
  if (devendo) {
    doClube.push({
      chapeu: 'Mercado',
      titulo: `${formatarDinheiro(devendo.precoBase).toUpperCase()} E NENHUM GOL`,
      texto: `${devendo.nome} já fez ${devendo.jogosNoClube} jogos pelo ${clube.nome} e ainda não balançou a rede na temporada. A arquibancada cobra.`,
      clubeId: clube.id,
    })
  }
  materias.unshift(...doClube)
  const lider = tabela[0]
  if (lider && lider.jogos > 0) {
    materias.push({
      chapeu: grupoCopa ? `Copa • ${grupoCopa.nome}` : `Série ${clube.divisao}`,
      titulo: lider.clubeId === clube.id ? `${clube.sigla} DORME NA LIDERANÇA!` : `${nomeDe(clubes, lider.clubeId).toUpperCase()} LIDERA`,
      texto: `${nomeDe(clubes, lider.clubeId)} tem ${lider.pontos} ponto${lider.pontos === 1 ? '' : 's'} em ${lider.jogos} jogo${lider.jogos === 1 ? '' : 's'} (${lider.aproveitamento}% de aproveitamento).`,
      clubeId: lider.clubeId,
    })
  }

  const notas: string[] = []
  const goleador = artilharia(encerradas, 1)[0]
  if (goleador) notas.push(`Artilharia: ${goleador.nome} (${nomeDe(clubes, goleador.clubeId)}) tem ${goleador.gols} gol${goleador.gols === 1 ? '' : 's'} na temporada.`)
  const lanterna = tabela[tabela.length - 1]
  if (lanterna && lanterna.jogos > 0 && lanterna.clubeId !== lider?.clubeId) notas.push(`Lanterna ${grupoCopa ? `do ${grupoCopa.nome}` : `da Série ${clube.divisao}`}: ${nomeDe(clubes, lanterna.clubeId)}, com ${lanterna.pontos} ponto${lanterna.pontos === 1 ? '' : 's'}.`)
  for (const p of daRodada) {
    if (p === meuJogo) continue
    const tecnico = clubes.find((c) => c.donoId && (c.id === p.mandanteId || c.id === p.visitanteId))
    if (tecnico) notas.push(`Téc. ${tecnico.donoApelido ?? 'amigo'}: ${ponto(placar(p, clubes))}`)
  }

  return {
    edicao: `Edição da rodada ${rodada}`,
    numero: rodada + 1,
    manchete,
    materias: materias.slice(0, 3),
    notas: notas.slice(0, 5),
    tabela: tabela.slice(0, 4).map(pontos),
    classificado: CLASSIFICADOS[h % CLASSIFICADOS.length],
    previsao: PREVISOES[(h >>> 4) % PREVISOES.length],
  }
}
