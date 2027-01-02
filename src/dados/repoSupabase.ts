// Implementacao oficial do repositorio sobre o Supabase (Free Tier).
// Conversao snake_case <-> camelCase acontece SOMENTE aqui (Regra R5.3).
import { ECONOMIA_DAS_LIGAS_NOVAS, economiaDaLiga, ingressoDoClube } from '../lib/financas'
import type { ResultadoProposta } from '../lib/negociacao'
import type { PropostaIA } from '../lib/propostasIA'
import type { AvisoClube } from './contratosLocal'
import type { PostgrestError } from '@supabase/supabase-js'
import { LISTA_NIVEIS_PENEIRA, type CartaPeneira, type NivelPeneira, type PeneiraDoClube, type PropostaTroca } from '../lib/mercadoAberto'
import { ligaRealParaCriar } from '../lib/ligaPrecificada'
import { lerModoDaLiga } from '../lib/copa'
import { ligaTemCopas } from '../lib/competicoes'
import { duracaoNoConfig, lerDuracao } from '../lib/duracaoPartida'
import { ritmoMercadoDaLiga } from '../lib/mercado'
import { mataMataDaLiga } from '../lib/temporada/fases'
import { lerGols } from '../lib/temporada/classificacao'
import { novaSeedAleatoria } from '../lib/prng'
import type {
  TipoNegocio,
  Arquetipo,
  CartoesCopas,
  Clube,
  DadosIdentidade,
  DadosVaga,
  Divisao,
  Escudo,
  EstadoMercado,
  FasePartida,
  FormatoLiga,
  Jogador,
  LeilaoMercado,
  LancamentoExtrato,
  LigaResumo,
  NivelEstadio,
  NovaLiga,
  NovoJogador,
  OrigemJogador,
  OrigemRivalidade,
  Partida,
  Perfil,
  PlanoEmprestimo,
  PrecoIngresso,
  Posicao,
  ReceitaEscudo,
  ResultadoParaGravar,
  ResumoApuracao,
  RodadaMercado,
  SalaDaRodada,
  StatusLeilaoDivida,
  StatusLiga,
  StatusPartida,
  TipoLegado,
  TipoTrofeu,
  TracoRPG,
  Uniforme,
} from '../tipos/dominio'
import { COLUNAS_CLUBE_LEGIVEIS } from './colunasClube'
import { lerPreparosDoJogo } from '../lib/temporada/preJogo'
import { carregarBanco } from './bancoReal'
import { BASE_DAS_LIGAS_NOVAS, baseDaLiga, comBase } from '../lib/atributos'
import { lerRespostaAoVivo } from '../lib/motor/sincronia'
import { comDebounce, gerarCodigoLiga, type Repositorio } from './repositorio'
import { obterSupabase } from './supabaseCliente'

interface LinhaLeilaoDivida {
  id: string
  liga_id: string
  temporada: number
  rodada_aberta: number
  jogador_id: string
  vendedor_id: string
  preco_minimo: number | string
  lance_atual: number | string
  lider_clube_id: string | null
  status: StatusLeilaoDivida
}

interface LinhaTransferenciaIA {
  id: string
  temporada: number
  rodada: number
  jogador_id: string
  jogador_nome: string
  posicao: Posicao
  overall: number
  de_id: string | null
  para_id: string
  valor: number | string
  tipo: TipoNegocio | null
}

const TAMANHO_LOTE = 500
const TAMANHO_PAGINA = 1000
/** Paginas da lista de jogadores pedidas juntas (3 cobrem uma liga inteira). */
const PAGINAS_JUNTAS = 3

interface LinhaLiga {
  id: string
  codigo: string
  nome: string
  criador_id: string
  formato: FormatoLiga
  orcamento_inicial: number | string
  status: StatusLiga
  temporada_atual: number
  rodada_atual: number
  seed: number | string
  criado_em: string
  config?: unknown
  criador_apelido?: string | null
  vagas_humanas?: number | null
  total_jogadores?: number | null
}

interface LinhaClube {
  id: string
  liga_id: string
  dono_id: string | null
  eh_ia: boolean
  real_id: string | null
  forca_real: number | null
  pronto_temporada?: number | null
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
  nome_estadio: string
  escudo: Escudo
  uniforme_titular: Uniforme
  uniforme_reserva: Uniforme
  arquetipo: Arquetipo | null
  forja_concluida: boolean
  identidade_editada_temporada: number | null
  escudo_receita: ReceitaEscudo | null
  estadio_arquibancada: number
  estadio_gramado: number
  estadio_ct: number
  estadio_iluminacao: number
  caixa: number | string
  moral: number
  entrosamento: number
  treino?: unknown
  formacao: string
  postura: string
  manto_sagrado: boolean
  pressao_arquibancada: boolean
  rituais_usados: string[] | null
  encerrou_compras: boolean | null
  obra_setor?: keyof NivelEstadio | null
  obra_rodadas_restantes?: number | null
  rodadas_no_vermelho?: number | null
  ingresso?: PrecoIngresso | string | null
  prancheta?: unknown
  emprestimo_plano?: PlanoEmprestimo | null
  emprestimo_valor?: number | string | null
  emprestimo_total?: number | string | null
  emprestimo_parcela?: number | string | null
  emprestimo_parcelas_restantes?: number | null
  emprestimo_saldo?: number | string | null
  dono?: { apelido: string } | null
}

interface LinhaJogador {
  id: string
  liga_id: string
  clube_id: string | null
  nome: string
  posicao: Posicao
  overall: number
  potencial: number
  idade: number
  tracos: TracoRPG[] | null
  preco_base: number | string
  salario: number | string
  valor_mercado: number | string
  origem: OrigemJogador
  real_id: string | null
  reputacao?: number | null
  vitrine?: number | null
  momento?: number | null
  vai_aposentar?: boolean | null
  energia?: number | null
  lesao_rodadas?: number | null
  cartoes_copas?: CartoesCopas | null
  suspenso_rodadas?: number | null
  cartoes_amarelos?: number | null
  protegido_temporada?: number | null
  contrato_ate?: number | null
  rodadas_livre?: number | null
  trava_revenda?: number | null
  temporadas_no_clube?: number | null
  jogos_no_clube?: number | null
  jogos_temporada?: number | null
  legado_escolha?: TipoLegado | null
}

function ligaDoBanco(l: LinhaLiga): LigaResumo {
  return {
    id: l.id,
    codigo: l.codigo,
    nome: l.nome,
    criadorId: l.criador_id,
    formato: l.formato,
    orcamentoInicial: Number(l.orcamento_inicial),
    ...lerModoDaLiga(l.config),
    duracao: lerDuracao(l.config),
    copas: ligaTemCopas(l.config),
    economia: economiaDaLiga(l.config),
    base: baseDaLiga(l.config),
    ritmoMercado: ritmoMercadoDaLiga(l.config),
    mataMataAB: mataMataDaLiga(l.config),
    status: l.status,
    temporadaAtual: l.temporada_atual,
    rodadaAtual: l.rodada_atual,
    seed: Number(l.seed),
    criadoEm: l.criado_em,
    criadorApelido: l.criador_apelido ?? '?',
    vagasHumanas: l.vagas_humanas ?? 0,
    totalJogadores: l.total_jogadores ?? 0,
  }
}

function clubeDoBanco(c: LinhaClube): Clube {
  return {
    id: c.id,
    ligaId: c.liga_id,
    donoId: c.dono_id,
    donoApelido: c.dono?.apelido ?? null,
    ehIa: c.eh_ia,
    divisao: c.divisao,
    vaga: c.vaga,
    realId: c.real_id ?? null,
    forcaReal: c.forca_real ?? null,
    nome: c.nome,
    sigla: c.sigla,
    estado: c.estado,
    cidade: c.cidade,
    lat: c.lat,
    lng: c.lng,
    fundacao: c.fundacao,
    lema: c.lema,
    nomeEstadio: c.nome_estadio,
    escudo: c.escudo,
    uniformeTitular: c.uniforme_titular,
    uniformeReserva: c.uniforme_reserva,
    arquetipo: c.arquetipo,
    forjaConcluida: c.forja_concluida,
    identidadeEditadaTemporada: c.identidade_editada_temporada ?? null,
    receitaEscudo: c.escudo_receita ?? null,
    estadio: {
      arquibancada: c.estadio_arquibancada,
      gramado: c.estadio_gramado,
      ct: c.estadio_ct,
      iluminacao: c.estadio_iluminacao,
    },
    caixa: Number(c.caixa),
    moral: c.moral,
    entrosamento: c.entrosamento,
    treino: c.treino ?? null,
    formacao: c.formacao,
    postura: c.postura,
    mantoSagrado: c.manto_sagrado,
    pressaoArquibancada: c.pressao_arquibancada,
    rituaisUsados: c.rituais_usados ?? [],
    encerrouCompras: c.encerrou_compras ?? false,
    prontoTemporada: c.pronto_temporada ?? null,
    obra: c.obra_setor ? { setor: c.obra_setor, rodadasRestantes: c.obra_rodadas_restantes ?? 0 } : null,
    emprestimo: c.emprestimo_plano
      ? {
          plano: c.emprestimo_plano,
          valor: Number(c.emprestimo_valor ?? 0),
          total: Number(c.emprestimo_total ?? 0),
          parcela: Number(c.emprestimo_parcela ?? 0),
          parcelasRestantes: c.emprestimo_parcelas_restantes ?? 0,
          saldo: Number(c.emprestimo_saldo ?? 0),
        }
      : null,
    rodadasNoVermelho: c.rodadas_no_vermelho ?? 0,
    ingresso: ingressoDoClube(c.ingresso),
    prancheta: c.prancheta ?? null,
  }
}

interface LinhaPartida {
  id: string
  liga_id: string
  temporada: number
  rodada: number
  divisao: Divisao
  fase: FasePartida
  grupo: number | null
  mandante_id: string
  visitante_id: string
  seed: number | string
  status: StatusPartida
  gols_mandante: number
  gols_visitante: number
  penaltis_mandante: number | null
  penaltis_visitante: number | null
  eventos: unknown
  noturno: boolean
  automatico: boolean | null
  mvp_nome: string | null
  mvp_nota: number | string | null
}

/** Colunas que a tela usa (sem stats, notas, comandos e escalacoes, que pesam). */
const COLUNAS_PARTIDA =
  'id, liga_id, temporada, rodada, divisao, fase, grupo, mandante_id, visitante_id, seed, status, gols_mandante, gols_visitante, penaltis_mandante, penaltis_visitante, eventos, noturno, automatico, mvp_nome, mvp_nota'

function partidaDoBanco(p: LinhaPartida): Partida {
  return {
    id: p.id,
    ligaId: p.liga_id,
    temporada: p.temporada,
    rodada: p.rodada,
    divisao: p.divisao,
    fase: p.fase,
    grupo: p.grupo ?? null,
    mandanteId: p.mandante_id,
    visitanteId: p.visitante_id,
    seed: Number(p.seed),
    status: p.status,
    golsMandante: p.gols_mandante,
    golsVisitante: p.gols_visitante,
    penaltis: p.penaltis_mandante === null || p.penaltis_visitante === null ? null : [p.penaltis_mandante, p.penaltis_visitante],
    gols: lerGols(p.eventos),
    noturno: p.noturno,
    automatico: p.automatico ?? false,
    mvpNome: p.mvp_nome,
    mvpNota: p.mvp_nota === null ? null : Number(p.mvp_nota),
  }
}

interface LinhaLegado {
  id: string
  clube_id: string
  nome: string
  posicao: Posicao
  numero_camisa: number | null
  temporadas: number
  tipo: TipoLegado
  temporada: number
}

interface LinhaTrofeu {
  id: string
  liga_id: string
  clube_id: string
  temporada: number
  tipo: TipoTrofeu
  divisao: Divisao
  descricao: string
}

interface LinhaExtrato {
  id: string
  temporada: number
  rodada: number | null
  tipo: string
  descricao: string
  valor: number | string
  criado_em: string
}

function extratoDoBanco(l: LinhaExtrato): LancamentoExtrato {
  return { id: l.id, temporada: l.temporada, rodada: l.rodada, tipo: l.tipo, descricao: l.descricao, valor: Number(l.valor), criadoEm: l.criado_em }
}

/** Linha de jogador novo (livre) para o insert: camelCase -> snake_case so aqui (Regra R5.3). */
function linhaNovoJogador(ligaId: string, j: NovoJogador) {
  return {
    liga_id: ligaId,
    nome: j.nome,
    posicao: j.posicao,
    overall: j.overall,
    potencial: j.potencial,
    idade: j.idade,
    tracos: j.tracos,
    preco_base: j.precoBase,
    salario: j.salario,
    valor_mercado: j.valorMercado,
    origem: j.origem,
    reputacao: j.reputacao ?? null,
    vitrine: j.vitrine ?? null,
    momento: j.momento ?? 100,
  }
}

function lerPeneira(p: { temporada: number; nivel: string; investimento: number | string; cartas: unknown; escolhida: number | null }): PeneiraDoClube {
  const cartas = Array.isArray(p.cartas) ? (p.cartas as CartaPeneira[]).map((c) => ({ ...c, tracos: Array.isArray(c.tracos) ? c.tracos : [] })) : []
  const nivel = (LISTA_NIVEIS_PENEIRA as readonly string[]).includes(p.nivel) ? (p.nivel as NivelPeneira) : 'basica'
  return { temporada: p.temporada, nivel, investimento: Number(p.investimento), cartas, escolhida: p.escolhida }
}

function jogadorDoBanco(j: LinhaJogador): Jogador {
  return {
    id: j.id,
    ligaId: j.liga_id,
    clubeId: j.clube_id,
    nome: j.nome,
    posicao: j.posicao,
    overall: j.overall,
    potencial: j.potencial,
    idade: j.idade,
    tracos: j.tracos ?? [],
    precoBase: Number(j.preco_base),
    salario: Number(j.salario),
    valorMercado: Number(j.valor_mercado),
    origem: j.origem,
    realId: j.real_id ?? null,
    reputacao: j.reputacao ?? null,
    vitrine: j.vitrine ?? null,
    momento: j.momento ?? 100,
    vaiAposentar: j.vai_aposentar ?? false,
    energia: j.energia ?? 100,
    lesaoRodadas: j.lesao_rodadas ?? 0,
    suspensoRodadas: j.suspenso_rodadas ?? 0,
    amarelosAcumulados: j.cartoes_amarelos ?? 0,
    cartoesCopas: j.cartoes_copas ?? {},
    protegidoTemporada: j.protegido_temporada ?? null,
    contratoAte: j.contrato_ate ?? null,
    rodadasLivre: j.rodadas_livre ?? 0,
    travaRevenda: j.trava_revenda ?? 0,
    temporadasNoClube: j.temporadas_no_clube ?? 0,
    jogosNoClube: j.jogos_no_clube ?? 0,
    jogosTemporada: j.jogos_temporada ?? 0,
    legadoEscolha: j.legado_escolha ?? null,
  }
}

/** Traduz erros tecnicos do Supabase para mensagens claras em portugues. */
// ---- Mercado: estado_mercado devolve as linhas em snake_case; a conversao fica so aqui (Regra R5.3) ----
interface LinhaRodada {
  id: string
  liga_id: string
  temporada: number
  numero: number
  status: RodadaMercado['status']
  aberta_em: string
  comeca_em: string | null
  termina_em: string | null
  pausada_em: string | null
  resumo: Partial<ResumoApuracao> | null
}
interface LinhaLeilao {
  id: string
  rodada_id: string
  jogador_id: string
  ordem: number
  status: LeilaoMercado['status']
  interessados: string[]
  lance_atual: number
  lider_clube_id: string | null
  termina_em: string | null
  vencedor_clube_id: string | null
}
interface LinhaLance {
  id: string
  leilao_id: string
  clube_id: string
  valor: number
  criado_em: string
  automatico: boolean | null
}
interface LinhaEstadoMercado {
  agora: string
  rodada: LinhaRodada | null
  leiloes: LinhaLeilao[]
  lances: LinhaLance[]
  confirmados: string[]
  meus_interesses: string[]
  meus_automaticos: Record<string, number | string> | null
}

function estadoMercadoDoBanco(e: LinhaEstadoMercado): EstadoMercado {
  const r = e.rodada
  return {
    agora: e.agora,
    rodada: r
      ? {
          id: r.id,
          ligaId: r.liga_id,
          temporada: r.temporada,
          numero: r.numero,
          status: r.status,
          abertaEm: r.aberta_em,
          comecaEm: r.comeca_em ?? null,
          terminaEm: r.termina_em,
          pausadaEm: r.pausada_em ?? null,
          resumo:
            r.resumo && typeof r.resumo.interesses === 'number'
              ? { interesses: r.resumo.interesses, diretas: Number(r.resumo.diretas ?? 0), disputas: Number(r.resumo.disputas ?? 0) }
              : null,
        }
      : null,
    leiloes: e.leiloes.map((l) => ({
      id: l.id,
      rodadaId: l.rodada_id,
      jogadorId: l.jogador_id,
      ordem: l.ordem,
      status: l.status,
      interessados: l.interessados ?? [],
      lanceAtual: Number(l.lance_atual),
      liderClubeId: l.lider_clube_id,
      terminaEm: l.termina_em,
      vencedorClubeId: l.vencedor_clube_id,
    })),
    lances: e.lances.map((l) => ({
      id: l.id,
      leilaoId: l.leilao_id,
      clubeId: l.clube_id,
      valor: Number(l.valor),
      criadoEm: l.criado_em,
      automatico: l.automatico === true,
    })),
    confirmados: e.confirmados ?? [],
    meusInteresses: e.meus_interesses ?? [],
    meusAutomaticos: Object.fromEntries(Object.entries(e.meus_automaticos ?? {}).map(([id, teto]) => [id, Number(teto)])),
  }
}

function erroAmigavel(erro: PostgrestError | Error | { message: string }): Error {
  const msg = erro.message ?? String(erro)
  if (/anonymous sign-ins are disabled/i.test(msg)) {
    return new Error('Login anônimo desligado no Supabase. Ative em Authentication > Sign In / Providers > "Allow anonymous sign-ins".')
  }
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    return new Error('Sem conexão com o Supabase. Confira a internet e se o projeto não está pausado (painel > Restore project).')
  }
  if (/relation .* does not exist|could not find the (table|function)/i.test(msg)) {
    // O nome do que faltou ajuda a saber qual parte do SQL nao rodou
    return new Error(`Tabelas não encontradas. Rode o arquivo supabase_schema.sql no SQL Editor do Supabase. (${msg})`)
  }
  if (/row-level security/i.test(msg)) {
    return new Error('Permissão negada pelo banco (RLS). Apenas o dono da liga pode fazer isso.')
  }
  return new Error(msg)
}

export function criarRepoSupabase(): Repositorio {
  const sb = obterSupabase()
  // Canais da mesa (Resenha ao vivo e Plantao), um por liga, abertos ate a pagina fechar
  const mesas = new Map<string, { canal: ReturnType<typeof sb.channel>; ouvintes: Set<(m: unknown) => void> }>()
  type Canal = ReturnType<typeof sb.channel>
  // Canais de postgres_changes: o topico so existe neste navegador, entao cada tela abre o seu (com
  // numero proprio). Assim uma tela que sai nao derruba a que entra com o mesmo topico (APRENDIZADOS).
  let numeroDoCanal = 0
  const topicoProprio = (base: string) => `${base}#${++numeroDoCanal}`
  /** Canal de broadcast/presence: o topico e igual nos navegadores. Se a tela anterior ainda fecha um
   *  canal com o mesmo topico, espera ele sair antes de abrir (o realtime-js devolveria o canal velho). */
  const abrirCanalCompartilhado = (topico: string, config: Parameters<typeof sb.channel>[1], montar: (c: Canal) => void, aoFechar?: (c: Canal) => void) => {
    let canal: Canal | null = null
    let parado = false
    const abrir = () => {
      if (parado) return
      canal = sb.channel(topico, config)
      montar(canal)
    }
    const velho = sb.getChannels().find((c) => c.topic === `realtime:${topico}`)
    if (velho) void sb.removeChannel(velho).then(abrir, abrir)
    else abrir()
    return {
      atual: () => canal,
      fechar: () => {
        parado = true
        if (canal) {
          aoFechar?.(canal)
          void sb.removeChannel(canal)
        }
      },
    }
  }

  async function uidAtual(): Promise<string | null> {
    const { data } = await sb.auth.getSession()
    return data.session?.user.id ?? null
  }

  async function chamarEntrar(apelido: string, pin: string): Promise<Perfil> {
    const { data, error } = await sb.rpc('entrar_com_apelido', { p_apelido: apelido, p_pin: pin })
    if (error) throw erroAmigavel(error)
    const linha = data as { id: string; apelido: string }
    return { id: linha.id, apelido: linha.apelido }
  }

  return {
    modo: 'supabase',

    async sessaoAtual() {
      const uid = await uidAtual()
      if (!uid) return null
      const { data, error } = await sb.from('perfis').select('id, apelido').eq('id', uid).maybeSingle()
      if (error) throw erroAmigavel(error)
      return data ? { id: data.id as string, apelido: data.apelido as string } : null
    },

    async entrar(apelido, pin) {
      if (!(await uidAtual())) {
        const { error } = await sb.auth.signInAnonymously()
        if (error) throw erroAmigavel(error)
      }
      try {
        return await chamarEntrar(apelido, pin)
      } catch (e) {
        // Sessao antiga presa a outro apelido: troca de sessao e tenta de novo
        if (e instanceof Error && /j[aá] pertence/i.test(e.message)) {
          await sb.auth.signOut()
          const { error } = await sb.auth.signInAnonymously()
          if (error) throw erroAmigavel(error)
          return chamarEntrar(apelido, pin)
        }
        throw e
      }
    },

    async sair() {
      await sb.auth.signOut()
    },

    async listarLigasAbertas() {
      const { data, error } = await sb
        .from('ligas_resumo')
        .select('*')
        .eq('status', 'lobby')
        .order('criado_em', { ascending: false })
        .limit(30)
      if (error) throw erroAmigavel(error)
      return (data as LinhaLiga[]).map(ligaDoBanco)
    },

    async listarMinhasLigas(perfilId) {
      const { data: meus, error: e1 } = await sb.from('clubes').select('liga_id').eq('dono_id', perfilId)
      if (e1) throw erroAmigavel(e1)
      const ids = Array.from(new Set((meus as Array<{ liga_id: string }>).map((m) => m.liga_id)))
      const filtro = ids.length > 0 ? `criador_id.eq.${perfilId},id.in.(${ids.join(',')})` : `criador_id.eq.${perfilId}`
      const { data, error } = await sb.from('ligas_resumo').select('*').or(filtro).order('criado_em', { ascending: false })
      if (error) throw erroAmigavel(error)
      return (data as LinhaLiga[]).map(ligaDoBanco)
    },

    async criarLiga(perfil, dados: NovaLiga) {
      const seed = novaSeedAleatoria()
      // Passo 5: os 64 clubes brasileiros reais e os seus elencos, com o preco da liga (Secao 9 do CLAUDE.md)
      let real
      try {
        const banco = await carregarBanco(BASE_DAS_LIGAS_NOVAS)
        real = comBase(BASE_DAS_LIGAS_NOVAS, () => ligaRealParaCriar(banco, seed, dados.modo === 'copa' && dados.copa ? dados.copa : null))
      } catch (erro) {
        throw erro instanceof Error ? erro : new Error('Não foi possível carregar os clubes reais.')
      }
      let liga: LinhaLiga | null = null
      for (let tentativa = 0; tentativa < 5 && !liga; tentativa++) {
        const { data, error } = await sb
          .from('ligas')
          .insert({
            codigo: gerarCodigoLiga(),
            nome: dados.nome,
            criador_id: perfil.id,
            formato: dados.formato,
            orcamento_inicial: dados.orcamentoInicial,
            seed,
            config: { base: BASE_DAS_LIGAS_NOVAS, ...(dados.modo === 'copa' && dados.copa ? { modo: 'copa', copa: dados.copa } : { modo: 'carreira', copas: true, economia: ECONOMIA_DAS_LIGAS_NOVAS }), duracao: duracaoNoConfig(dados.duracao), ...(dados.ritmoMercado && dados.ritmoMercado !== 'normal' ? { mercado: dados.ritmoMercado } : {}), ...(dados.modo !== 'copa' && dados.mataMataAB === false ? { mataMata: false } : {}) },
          })
          .select('*')
          .single()
        if (error && error.code !== '23505') throw erroAmigavel(error)
        if (data) liga = data as LinhaLiga
      }
      if (!liga) throw new Error('Não foi possível gerar um código único. Tente de novo.')
      const ligaCriada: LinhaLiga = liga

      const desfazer = async (erro: PostgrestError | Error) => {
        await sb.from('ligas').delete().eq('id', ligaCriada.id)
        return erro instanceof Error ? erro : erroAmigavel(erro)
      }
      const clubes = real.clubes.map((c) => ({
        liga_id: ligaCriada.id,
        divisao: c.divisao,
        vaga: c.vaga,
        real_id: c.realId,
        forca_real: c.forcaReal,
        nome: c.nome,
        sigla: c.sigla,
        estado: c.estado,
        cidade: c.cidade,
        lat: c.lat,
        lng: c.lng,
        fundacao: c.fundacao,
        lema: c.lema,
        nome_estadio: c.nomeEstadio,
        escudo: c.escudo,
        uniforme_titular: c.uniformeTitular,
        uniforme_reserva: c.uniformeReserva,
        estadio_arquibancada: c.estadio.arquibancada,
        estadio_gramado: c.estadio.gramado,
        estadio_ct: c.estadio.ct,
        estadio_iluminacao: c.estadio.iluminacao,
      }))
      const { error: erroClubes } = await sb.from('clubes').insert(clubes)
      if (erroClubes) throw await desfazer(erroClubes)
      // Os lotes vao juntos (teste de carga de 2026-12-28); espera todos antes de desfazer, para nenhum
      // lote ainda andando chegar depois da liga apagada
      const lotes: (typeof real.jogadores)[] = []
      for (let i = 0; i < real.jogadores.length; i += TAMANHO_LOTE) lotes.push(real.jogadores.slice(i, i + TAMANHO_LOTE))
      const gravados = await Promise.all(
        lotes.map((lote) =>
          sb.from('jogadores').insert(lote.map((j) => ({ ...linhaNovoJogador(ligaCriada.id, j), real_id: j.realId, clube_real: j.clubeReal }))),
        ),
      )
      const erroLote = gravados.find((g) => g.error)?.error
      if (erroLote) throw await desfazer(erroLote)
      // O navegador so grava jogadores livres: a funcao do banco entrega cada elenco ao seu clube real
      const { error: erroElencos } = await sb.rpc('distribuir_elencos_reais', { p_liga: ligaCriada.id })
      if (erroElencos) throw await desfazer(erroElencos)
      return ligaDoBanco(ligaCriada)
    },

    async buscarLigaPorCodigo(codigo) {
      const { data, error } = await sb
        .from('ligas_resumo')
        .select('*')
        .eq('codigo', codigo.trim().toUpperCase())
        .maybeSingle()
      if (error) throw erroAmigavel(error)
      return data ? ligaDoBanco(data as LinhaLiga) : null
    },

    async carregarLiga(ligaId) {
      const { data, error } = await sb.from('ligas_resumo').select('*').eq('id', ligaId).maybeSingle()
      if (error) throw erroAmigavel(error)
      return data ? ligaDoBanco(data as LinhaLiga) : null
    },

    async listarClubes(ligaId) {
      const [lista, meus] = await Promise.all([
        sb.from('clubes').select(`${COLUNAS_CLUBE_LEGIVEIS.join(', ')}, dono:perfis(apelido)`).eq('liga_id', ligaId).order('divisao').order('vaga'),
        sb.rpc('minhas_pranchetas', { p_liga: ligaId }),
      ])
      if (lista.error) throw erroAmigavel(lista.error)
      if (meus.error) throw erroAmigavel(meus.error)
      const planos = (meus.data ?? {}) as Record<string, { prancheta?: unknown; treino?: unknown } | undefined>
      return (lista.data as unknown as LinhaClube[]).map((c) => clubeDoBanco({ ...c, prancheta: planos[c.id]?.prancheta ?? null, treino: planos[c.id]?.treino ?? null }))
    },

    async assumirVaga(clubeId, dados: DadosVaga) {
      const { data, error } = await sb.rpc('assumir_vaga', {
        p_clube: clubeId,
        p_nome: dados.nome,
        p_sigla: dados.sigla,
        p_estado: dados.estado,
        p_cidade: dados.cidade,
        p_lat: dados.lat,
        p_lng: dados.lng,
        p_escudo: dados.escudo,
        p_uniforme_titular: dados.uniformeTitular,
        p_uniforme_reserva: dados.uniformeReserva,
      })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async assumirVagaAutomatica(ligaId, dados: DadosVaga) {
      const { data, error } = await sb.rpc('assumir_vaga_automatica', {
        p_liga: ligaId,
        p_nome: dados.nome,
        p_sigla: dados.sigla,
        p_estado: dados.estado,
        p_cidade: dados.cidade,
        p_lat: dados.lat,
        p_lng: dados.lng,
        p_escudo: dados.escudo,
        p_uniforme_titular: dados.uniformeTitular,
        p_uniforme_reserva: dados.uniformeReserva,
      })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async salvarIdentidade(clubeId, dados: DadosIdentidade) {
      const { data, error } = await sb.rpc('salvar_identidade_clube', {
        p_clube: clubeId,
        p_nome: dados.nome,
        p_sigla: dados.sigla,
        p_estado: dados.estado,
        p_cidade: dados.cidade,
        p_lat: dados.lat,
        p_lng: dados.lng,
        p_fundacao: dados.fundacao,
        p_lema: dados.lema,
        p_nome_estadio: dados.nomeEstadio,
        p_escudo: dados.escudo,
        p_escudo_receita: dados.receitaEscudo,
        p_uniforme_titular: dados.uniformeTitular,
        p_uniforme_reserva: dados.uniformeReserva,
      })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async iniciarObra(clubeId, setor) {
      const { data, error } = await sb.rpc('iniciar_obra', { p_clube: clubeId, p_setor: setor })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async pegarEmprestimo(clubeId, plano, valor) {
      const { data, error } = await sb.rpc('pegar_emprestimo', { p_clube: clubeId, p_plano: plano, p_valor: valor })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async definirIngresso(clubeId, ingresso) {
      const { data, error } = await sb.rpc('definir_ingresso', { p_clube: clubeId, p_ingresso: ingresso })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async quitarEmprestimo(clubeId) {
      const { data, error } = await sb.rpc('quitar_emprestimo', { p_clube: clubeId })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async listarExtrato(clubeId, temporada) {
      const { data, error } = await sb
        .from('extrato_financeiro')
        .select('id, temporada, rodada, tipo, descricao, valor, criado_em')
        .eq('clube_id', clubeId)
        .eq('temporada', temporada)
        .order('criado_em')
      if (error) throw erroAmigavel(error)
      return (data as LinhaExtrato[]).map(extratoDoBanco)
    },

    async listarPartidas(ligaId, temporada) {
      // 1036 jogos numa temporada de turno e returno: pagina (o Supabase devolve 1000 por vez)
      const todas: Partida[] = []
      for (let inicio = 0; ; inicio += TAMANHO_PAGINA) {
        const { data, error } = await sb
          .from('partidas')
          .select(COLUNAS_PARTIDA)
          .eq('liga_id', ligaId)
          .eq('temporada', temporada)
          .order('rodada')
          .order('divisao')
          .order('id')
          .range(inicio, inicio + TAMANHO_PAGINA - 1)
        if (error) throw erroAmigavel(error)
        const lote = (data as LinhaPartida[]).map(partidaDoBanco)
        todas.push(...lote)
        if (lote.length < TAMANHO_PAGINA) break
      }
      return todas
    },

    async salvarPrancheta(clubeId, prancheta) {
      const { error } = await sb.rpc('salvar_prancheta', { p_clube: clubeId, p_prancheta: prancheta })
      if (error) throw erroAmigavel(error)
    },

    async registrarPartida(partidaId, resultado: ResultadoParaGravar) {
      const { data, error } = await sb.rpc('registrar_partida', { p_partida: partidaId, p_resultado: resultado })
      if (error) throw erroAmigavel(error)
      return partidaDoBanco(data as LinhaPartida)
    },

    async concluirRodada(ligaId, rodada, resultadosIA) {
      const { data, error } = await sb.rpc('concluir_rodada', { p_liga: ligaId, p_rodada: rodada, p_resultados: resultadosIA })
      if (error) throw erroAmigavel(error)
      return Number(data)
    },

    ouvirPartidas(ligaId, aoMudar) {
      const aviso = comDebounce(aoMudar, 400)
      const canal = sb
        .channel(topicoProprio(`partidas-${ligaId}`))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'partidas', filter: `liga_id=eq.${ligaId}` }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ligas', filter: `id=eq.${ligaId}` }, aviso.disparar)
        .subscribe()
      return () => {
        aviso.cancelar()
        void sb.removeChannel(canal)
      }
    },

    async salaDaRodada(ligaId) {
      const { data, error } = await sb.rpc('sala_da_rodada', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
      return (data as SalaDaRodada | null) ?? null
    },

    async marcarProntoRodada(ligaId, pronto) {
      const { error } = await sb.rpc('marcar_pronto_rodada', { p_liga: ligaId, p_pronto: pronto })
      if (error) throw erroAmigavel(error)
    },

    async comecarRodadaSemQuemFalta(ligaId) {
      const { error } = await sb.rpc('comecar_rodada_sem_quem_falta', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    ouvirSalaDaRodada(ligaId, aoMudar) {
      const aviso = comDebounce(aoMudar, 250)
      const canal = sb
        .channel(topicoProprio(`sala-rodada-${ligaId}`))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rodada_prontos', filter: `liga_id=eq.${ligaId}` }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rodadas_sala', filter: `liga_id=eq.${ligaId}` }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'partidas', filter: `liga_id=eq.${ligaId}` }, aviso.disparar)
        .subscribe()
      return () => {
        aviso.cancelar()
        void sb.removeChannel(canal)
      }
    },

    async mercadoComprar(jogadorId) {
      const { error } = await sb.rpc('mercado_aberto_comprar', { p_jogador: jogadorId })
      if (error) throw erroAmigavel(error)
    },

    async mercadoOfertar(jogadorId, oferta) {
      const { data, error } = await sb.rpc('mercado_aberto_ofertar', { p_jogador: jogadorId, p_oferta: Math.round(oferta) })
      if (error) throw erroAmigavel(error)
      const r = data as { resultado: ResultadoProposta['resultado']; valor?: number | string; tentativas?: number }
      const tentativas = Number(r.tentativas ?? 0)
      if (r.resultado === 'aceita' || r.resultado === 'contraproposta') return { resultado: r.resultado, valor: Number(r.valor ?? 0), tentativas }
      return { resultado: r.resultado, tentativas }
    },

    async mercadoPechinchar(jogadorId) {
      const { data, error } = await sb.rpc('mercado_aberto_pechinchar', { p_jogador: jogadorId })
      if (error) throw erroAmigavel(error)
      const r = data as { dado: number; fator: number; pedido: number | string }
      return { dado: Number(r.dado), fator: Number(r.fator), pedido: Number(r.pedido) }
    },

    async minhasNegociacoes(ligaId) {
      const { data, error } = await sb.rpc('mercado_aberto_minhas_negociacoes', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
      return ((data ?? []) as Array<{ jogador_id: string; tentativas: number; pechincha: number | null; dado: number | null }>).map((n) => ({
        jogadorId: n.jogador_id,
        tentativas: Number(n.tentativas),
        pechincha: n.pechincha == null ? null : Number(n.pechincha),
        dado: n.dado == null ? null : Number(n.dado),
      }))
    },

    async mercadoVender(jogadorId) {
      const { data, error } = await sb.rpc('mercado_aberto_vender', { p_jogador: jogadorId })
      if (error) throw erroAmigavel(error)
      return String(data)
    },

    async pagarMulta(jogadorId) {
      const { error } = await sb.rpc('mercado_aberto_multa', { p_jogador: jogadorId })
      if (error) throw erroAmigavel(error)
    },

    async renovarContrato(jogadorId) {
      const { error } = await sb.rpc('mercado_aberto_renovar', { p_jogador: jogadorId })
      if (error) throw erroAmigavel(error)
    },

    async listarPropostasIA(ligaId) {
      const { data, error } = await sb
        .from('propostas_ia')
        .select('id, liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor, status, contra')
        .eq('liga_id', ligaId)
        .order('criada_em', { ascending: false })
        .limit(20)
      if (error) throw erroAmigavel(error)
      return (data ?? []).map((p) => ({
        id: p.id as string,
        ligaId: p.liga_id as string,
        temporada: Number(p.temporada),
        rodada: Number(p.rodada),
        jogadorId: p.jogador_id as string,
        jogadorNome: p.jogador_nome as string,
        posicao: p.posicao as Posicao,
        overall: Number(p.overall),
        clubeId: p.clube_id as string,
        compradorId: p.comprador_id as string,
        valor: Number(p.valor),
        status: p.status as PropostaIA['status'],
        contra: p.contra == null ? null : Number(p.contra),
      }))
    },

    async responderPropostaIA(propostaId, aceitar) {
      const { error } = await sb.rpc('proposta_ia_responder', { p_proposta: propostaId, p_aceitar: aceitar })
      if (error) throw erroAmigavel(error)
    },

    async contrapropostaIA(propostaId, valor) {
      const { data, error } = await sb.rpc('proposta_ia_contra', { p_proposta: propostaId, p_valor: valor })
      if (error) throw erroAmigavel(error)
      return data === 'aceita' ? 'aceita' : 'desiste'
    },

    async observarJogador(jogadorId, observar) {
      const { error } = await sb.rpc('observar_jogador', { p_jogador: jogadorId, p_observar: observar })
      if (error) throw erroAmigavel(error)
    },

    async listarDeOlho(ligaId) {
      const { data, error } = await sb.rpc('de_olho', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
      return ((data ?? []) as Array<{ jogador_id: string; jogador_nome: string; clube_id: string | null; clube_nome: string; tecnico: string; meu: boolean }>).map((o) => ({
        jogadorId: o.jogador_id,
        jogadorNome: o.jogador_nome,
        clubeId: o.clube_id,
        clubeNome: o.clube_nome,
        tecnico: o.tecnico,
        meu: o.meu,
      }))
    },

    async listarAvisos(ligaId) {
      const { data, error } = await sb
        .from('avisos_clube')
        .select('id, liga_id, clube_id, temporada, rodada, tipo, texto, criado_em')
        .eq('liga_id', ligaId)
        .order('criado_em', { ascending: false })
        .limit(30)
      if (error) throw erroAmigavel(error)
      return (data ?? []).map((a) => ({
        id: a.id as string,
        ligaId: a.liga_id as string,
        clubeId: a.clube_id as string,
        temporada: Number(a.temporada),
        rodada: a.rodada == null ? null : Number(a.rodada),
        tipo: a.tipo as AvisoClube['tipo'],
        texto: a.texto as string,
        criadoEm: a.criado_em as string,
      }))
    },

    async listarPropostasTroca(ligaId) {
      const { data, error } = await sb
        .from('propostas_troca')
        .select('id, liga_id, de_clube_id, para_clube_id, jogadores_oferecidos, jogadores_pedidos, dinheiro, status, criada_em')
        .eq('liga_id', ligaId)
        .order('criada_em', { ascending: false })
        .limit(60)
      if (error) throw erroAmigavel(error)
      return (data ?? []).map((p) => ({
        id: p.id as string,
        ligaId: p.liga_id as string,
        deClubeId: p.de_clube_id as string,
        paraClubeId: p.para_clube_id as string,
        oferecidos: (p.jogadores_oferecidos as string[] | null) ?? [],
        pedidos: (p.jogadores_pedidos as string[] | null) ?? [],
        dinheiro: Number(p.dinheiro),
        status: p.status as PropostaTroca['status'],
        criadaEm: p.criada_em as string,
      }))
    },

    async proporTroca(paraClubeId, oferecidos, pedidos, dinheiro) {
      const { data, error } = await sb.rpc('troca_propor', { p_para: paraClubeId, p_oferecidos: [...oferecidos], p_pedidos: [...pedidos], p_dinheiro: dinheiro })
      if (error) throw erroAmigavel(error)
      return String(data)
    },

    async responderTroca(propostaId, aceitar) {
      const { error } = await sb.rpc('troca_responder', { p_proposta: propostaId, p_aceitar: aceitar })
      if (error) throw erroAmigavel(error)
    },

    async cancelarTroca(propostaId) {
      const { error } = await sb.rpc('troca_cancelar', { p_proposta: propostaId })
      if (error) throw erroAmigavel(error)
    },

    async peneiraDaTemporada(ligaId) {
      const { data: u } = await sb.auth.getUser()
      if (!u.user) return null
      const { data: liga } = await sb.from('ligas').select('temporada_atual').eq('id', ligaId).maybeSingle()
      const { data: clube } = await sb.from('clubes').select('id').eq('liga_id', ligaId).eq('dono_id', u.user.id).maybeSingle()
      if (!liga || !clube) return null
      const { data, error } = await sb
        .from('peneiras_base')
        .select('temporada, nivel, investimento, cartas, escolhida')
        .eq('clube_id', clube.id)
        .eq('temporada', liga.temporada_atual)
        .maybeSingle()
      if (error) throw erroAmigavel(error)
      return data ? lerPeneira(data) : null
    },

    async abrirPeneira(ligaId, nivel) {
      const { error } = await sb.rpc('peneira_abrir', { p_liga: ligaId, p_nivel: nivel })
      if (error) throw erroAmigavel(error)
      const p = await this.peneiraDaTemporada(ligaId)
      if (!p) throw new Error('Não deu para abrir a Peneira. Tente de novo.')
      return p
    },

    async escolherNaPeneira(ligaId, indice) {
      const { error } = await sb.rpc('peneira_escolher', { p_liga: ligaId, p_indice: indice })
      if (error) throw erroAmigavel(error)
    },

    async listarLeiloesDivida(ligaId) {
      const { data, error } = await sb
        .from('leiloes_divida')
        .select('id, liga_id, temporada, rodada_aberta, jogador_id, vendedor_id, preco_minimo, lance_atual, lider_clube_id, status')
        .eq('liga_id', ligaId)
        .order('criado_em', { ascending: false })
        .limit(20)
      if (error) throw erroAmigavel(error)
      return (data as LinhaLeilaoDivida[]).map((l) => ({
        id: l.id,
        ligaId: l.liga_id,
        temporada: l.temporada,
        rodadaAberta: l.rodada_aberta,
        jogadorId: l.jogador_id,
        vendedorId: l.vendedor_id,
        precoMinimo: Number(l.preco_minimo),
        lanceAtual: Number(l.lance_atual),
        liderClubeId: l.lider_clube_id,
        status: l.status,
      }))
    },

    async darLanceDivida(leilaoId, clubeId, valor) {
      const { error } = await sb.rpc('lance_leilao_divida', { p_leilao: leilaoId, p_clube: clubeId, p_valor: valor })
      if (error) throw erroAmigavel(error)
    },

    async trazerClubeDoMundo(ligaId, realId) {
      const { data, error } = await sb.rpc('mundo_trazer_clube', { p_liga: ligaId, p_real_id: realId })
      if (error) throw erroAmigavel(error)
      return data as string
    },

    async listarTransferenciasIA(ligaId) {
      const { data, error } = await sb
        .from('transferencias_ia')
        .select('id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, de_id, para_id, valor, tipo')
        .eq('liga_id', ligaId)
        .order('criado_em', { ascending: false })
        .limit(60)
      if (error) throw erroAmigavel(error)
      return (data as LinhaTransferenciaIA[]).map((t) => ({
        id: t.id,
        temporada: t.temporada,
        rodada: t.rodada,
        jogadorId: t.jogador_id,
        jogadorNome: t.jogador_nome,
        posicao: t.posicao,
        overall: t.overall,
        deId: t.de_id,
        paraId: t.para_id,
        valor: Number(t.valor),
        tipo: t.tipo ?? 'ia',
      }))
    },

    async aoVivoEntrar(partidaId, versao) {
      const { data, error } = await sb.rpc('ao_vivo_entrar', { p_partida: partidaId, p_versao: versao })
      if (error) throw erroAmigavel(error)
      return lerRespostaAoVivo(data)
    },

    async aoVivoSincronizar(partidaId, comandos, selar, desde) {
      const { data, error } = await sb.rpc('ao_vivo_sincronizar', { p_partida: partidaId, p_comandos: comandos, p_selar: selar, p_desde: desde })
      if (error) throw erroAmigavel(error)
      return lerRespostaAoVivo(data)
    },

    async aoVivoAssumirAusente(partidaId) {
      const { data, error } = await sb.rpc('ao_vivo_assumir_ausente', { p_partida: partidaId })
      if (error) throw erroAmigavel(error)
      return lerRespostaAoVivo(data)
    },

    ouvirAoVivo(partidaId, aoMudar) {
      // Broadcast do Realtime (gratuito, sem tabela): so acorda a consulta do outro navegador
      const c = abrirCanalCompartilhado(`ao-vivo-${partidaId}`, { config: { broadcast: { self: false } } }, (canal) => {
        canal.on('broadcast', { event: 'mudou' }, () => aoMudar()).subscribe()
      })
      return {
        avisar: () => {
          void c.atual()?.send({ type: 'broadcast', event: 'mudou', payload: {} })
        },
        parar: c.fechar,
      }
    },

    async listarTrofeus(ligaId) {
      const { data, error } = await sb.from('trofeus').select('id, liga_id, clube_id, temporada, tipo, divisao, descricao').eq('liga_id', ligaId).order('temporada').order('divisao')
      if (error) throw erroAmigavel(error)
      return (data as LinhaTrofeu[]).map((t) => ({ id: t.id, ligaId: t.liga_id, clubeId: t.clube_id, temporada: t.temporada, tipo: t.tipo, divisao: t.divisao, descricao: t.descricao }))
    },

    async marcarAposentadoria(jogadorId, aposentar) {
      const { error } = await sb.rpc('marcar_aposentadoria', { p_jogador: jogadorId, p_aposentar: aposentar })
      if (error) throw erroAmigavel(error)
    },

    async escolherLegado(jogadorId, escolha) {
      const { error } = await sb.rpc('escolher_legado', { p_jogador: jogadorId, p_escolha: escolha })
      if (error) throw erroAmigavel(error)
    },

    async listarLegado(ligaId) {
      const { data, error } = await sb.from('legado_idolos').select('id, clube_id, nome, posicao, numero_camisa, temporadas, tipo, temporada').eq('liga_id', ligaId).order('temporada')
      if (error) throw erroAmigavel(error)
      return (data as LinhaLegado[]).map((l) => ({ id: l.id, clubeId: l.clube_id, nome: l.nome, posicao: l.posicao, numeroCamisa: l.numero_camisa, temporadas: l.temporadas, tipo: l.tipo, temporada: l.temporada }))
    },

    async listarRivalidades(ligaId) {
      const { data, error } = await sb.from('rivalidades').select('clube_a_id, clube_b_id, origem').eq('liga_id', ligaId)
      if (error) throw erroAmigavel(error)
      return (data as Array<{ clube_a_id: string; clube_b_id: string; origem: OrigemRivalidade }>).map((r) => ({ clubeAId: r.clube_a_id, clubeBId: r.clube_b_id, origem: r.origem }))
    },

    async preparosDoJogo(partidaId) {
      const { data, error } = await sb.rpc('preparos_do_jogo', { p_partida: partidaId })
      if (error) throw erroAmigavel(error)
      return lerPreparosDoJogo(data)
    },

    async responderEvento(partidaId, evento, aceito) {
      const { error } = await sb.rpc('preparo_evento', { p_partida: partidaId, p_evento: evento, p_aceito: aceito })
      if (error) throw erroAmigavel(error)
    },

    async salvarPreparo(partidaId, preparo) {
      const { error } = await sb.rpc('preparo_salvar', { p_partida: partidaId, p_transporte: preparo.transporte, p_ritual: preparo.ritual, p_coletiva: preparo.coletiva })
      if (error) throw erroAmigavel(error)
    },

    async confirmarVirada(ligaId) {
      const { error } = await sb.rpc('confirmar_virada', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async virarTemporada(ligaId) {
      const { data, error } = await sb.rpc('virar_temporada', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
      return Number(data)
    },

    async definirArquetipo(clubeId, arquetipo) {
      const { data, error } = await sb.rpc('definir_arquetipo', { p_clube: clubeId, p_arquetipo: arquetipo })
      if (error) throw erroAmigavel(error)
      return clubeDoBanco(data as LinhaClube)
    },

    async sairDaLiga(ligaId) {
      const { error } = await sb.rpc('sair_da_liga', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async apagarLiga(ligaId, codigo) {
      const { error } = await sb.rpc('apagar_liga', { p_liga: ligaId, p_codigo: codigo })
      if (error) throw erroAmigavel(error)
    },

    async listarJogadores(ligaId) {
      // Supabase devolve no maximo 1000 linhas por chamada: pede as paginas em grupos de 3 ao mesmo tempo
      // (uma liga tem ~2.000 jogadores; teste de carga de 2026-12-28) e segue enquanto a ultima vier cheia
      const pagina = async (n: number) => {
        const inicio = n * TAMANHO_PAGINA
        const { data, error } = await sb
          .from('jogadores')
          .select('*')
          .eq('liga_id', ligaId)
          .order('overall', { ascending: false })
          .order('id')
          .range(inicio, inicio + TAMANHO_PAGINA - 1)
        if (error) throw erroAmigavel(error)
        return (data as LinhaJogador[]).map(jogadorDoBanco)
      }
      const todos: Jogador[] = []
      for (let grupo = 0; ; grupo += PAGINAS_JUNTAS) {
        const lotes = await Promise.all(Array.from({ length: PAGINAS_JUNTAS }, (_, i) => pagina(grupo + i)))
        for (const lote of lotes) todos.push(...lote)
        if (lotes.some((lote) => lote.length < TAMANHO_PAGINA)) break
      }
      return todos
    },

    async importarJogadores(ligaId, jogadores: NovoJogador[], aoProgredir) {
      let feitos = 0
      for (let i = 0; i < jogadores.length; i += TAMANHO_LOTE) {
        const lote = jogadores.slice(i, i + TAMANHO_LOTE).map((j) => linhaNovoJogador(ligaId, j))
        const { error } = await sb.from('jogadores').insert(lote)
        if (error) throw erroAmigavel(error)
        feitos += lote.length
        aoProgredir?.(feitos, jogadores.length)
      }
      return feitos
    },

    async limparJogadoresLivres(ligaId) {
      const { data, error } = await sb
        .from('jogadores')
        .delete()
        .eq('liga_id', ligaId)
        .is('clube_id', null)
        .select('id')
      if (error) throw erroAmigavel(error)
      return (data ?? []).length
    },

    async abrirMercado(ligaId) {
      const { error } = await sb.rpc('abrir_mercado', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async estadoMercado(ligaId) {
      const { data, error } = await sb.rpc('estado_mercado', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
      return estadoMercadoDoBanco(data as LinhaEstadoMercado)
    },

    async marcarInteresse(jogadorId, marcar) {
      const { error } = await sb.rpc('marcar_interesse', { p_jogador: jogadorId, p_marcar: marcar })
      if (error) throw erroAmigavel(error)
    },

    async confirmarAlvos(ligaId) {
      const { error } = await sb.rpc('confirmar_alvos', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async avancarMercado(ligaId) {
      const { error } = await sb.rpc('avancar_mercado', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async darLance(leilaoId, valor) {
      const { error } = await sb.rpc('dar_lance', { p_leilao: leilaoId, p_valor: valor })
      if (error) throw erroAmigavel(error)
    },

    async encerrarCompras(ligaId) {
      const { error } = await sb.rpc('encerrar_compras', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async completarEEncerrarMercado(ligaId) {
      const { error } = await sb.rpc('completar_e_encerrar_mercado', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async marcarPronto(ligaId, pronto) {
      const { error } = await sb.rpc('marcar_pronto', { p_liga: ligaId, p_pronto: pronto })
      if (error) throw erroAmigavel(error)
    },

    async comecarSemQuemFalta(ligaId) {
      const { error } = await sb.rpc('comecar_sem_quem_falta', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async pausarMercado(ligaId) {
      const { error } = await sb.rpc('pausar_mercado', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async retomarMercado(ligaId) {
      const { error } = await sb.rpc('retomar_mercado', { p_liga: ligaId })
      if (error) throw erroAmigavel(error)
    },

    async definirLanceAutomatico(leilaoId, teto) {
      const { error } = await sb.rpc('definir_lance_automatico', { p_leilao: leilaoId, p_teto: teto ?? 0 })
      if (error) throw erroAmigavel(error)
    },

    ouvirMesa(ligaId, aoReceber) {
      // Um canal so por liga neste navegador, aberto ate a pagina fechar: o supabase-js devolve o mesmo
      // canal para o mesmo nome (fechar o de uma tela derrubaria o da outra, e reabrir logo depois de
      // fechar pegaria o canal ainda saindo). Cada tela so entra e sai da lista de quem ouve.
      let mesa = mesas.get(ligaId)
      if (!mesa) {
        const canal = sb.channel(`mesa-${ligaId}`, { config: { broadcast: { self: false } } })
        const nova = { canal, ouvintes: new Set<(m: unknown) => void>() }
        canal.on('broadcast', { event: 'mesa' }, (msg: { payload?: unknown }) => nova.ouvintes.forEach((fn) => fn(msg.payload))).subscribe()
        mesas.set(ligaId, nova)
        mesa = nova
      }
      const m = mesa
      m.ouvintes.add(aoReceber)
      return {
        enviar: (mensagem) => {
          void m.canal.send({ type: 'broadcast', event: 'mesa', payload: mensagem })
        },
        parar: () => {
          m.ouvintes.delete(aoReceber)
        },
      }
    },

    ouvirPresenca(ligaId, perfilId, aoMudar) {
      // Supabase Realtime Presence (gratuito): cada tela aberta "marca presenca" com o id do perfil
      const c = abrirCanalCompartilhado(
        `presenca-${ligaId}`,
        { config: { presence: { key: perfilId } } },
        (canal) => {
          canal
            .on('presence', { event: 'sync' }, () => aoMudar(Object.keys(canal.presenceState())))
            .subscribe((status) => {
              if (status === 'SUBSCRIBED') void canal.track({ desde: new Date().toISOString() })
            })
        },
        (canal) => void canal.untrack(),
      )
      return c.fechar
    },

    ouvirMercado(ligaId, aoMudar) {
      // lances chegam rapido: debounce curto para o relogio e o feed nao atrasarem
      const aviso = comDebounce(aoMudar, 80)
      const filtro = `liga_id=eq.${ligaId}`
      const canal = sb
        .channel(topicoProprio(`mercado-${ligaId}`))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mercado_rodadas', filter: filtro }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mercado_confirmacoes', filter: filtro }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'leiloes', filter: filtro }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'leilao_lances', filter: filtro }, aviso.disparar)
        .subscribe()
      return () => {
        aviso.cancelar()
        void sb.removeChannel(canal)
      }
    },

    ouvirLiga(ligaId, aoMudar) {
      const aviso = comDebounce(aoMudar, 400)
      const canal = sb
        .channel(topicoProprio(`liga-${ligaId}`))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ligas', filter: `id=eq.${ligaId}` }, aviso.disparar)
        // Sem ouvir a tabela jogadores (teste de carga de 2026-12-28): o fechamento da rodada mexe em ~1.600
        // jogadores e o Supabase confere a permissao de leitura de CADA linha para CADA tela aberta, o que
        // travava o banco gratuito. Toda mudanca de jogador que outra tela precisa ver (compra, venda, multa,
        // troca, Leilao da Divida, rodada, virada) tambem muda o clube (caixa, chegadas) ou a liga, que avisam.
        .on('postgres_changes', { event: '*', schema: 'public', table: 'clubes', filter: `liga_id=eq.${ligaId}` }, aviso.disparar)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'leiloes_divida', filter: `liga_id=eq.${ligaId}` }, aviso.disparar)
        .subscribe()
      return () => {
        aviso.cancelar()
        void sb.removeChannel(canal)
      }
    },
  }
}
