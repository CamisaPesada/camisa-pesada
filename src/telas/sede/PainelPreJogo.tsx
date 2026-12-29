// Pre-jogo RPG no card da rodada (Secoes 6 e 7.5): banner de classico, viagem no Mapa do Brasil
// (onibus, voo comercial ou fretado), ritual unico da temporada, coletiva contra amigo e o olheiro.
// As escolhas ficam secretas no banco ate a bola rolar; cada clique ja salva.
import { Bus, CheckCircle2, ClipboardList, Dices, Eye, EyeOff, Map as IconeMapa, Mic, Plane, Sparkles, Users } from 'lucide-react'
import { ComoFunciona } from '../../componentes/ComoFunciona'
import { useVeterano } from '../../contexto/useMemoriaDaSede'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { PassoAPasso, type PassoDoAssistente } from '../../componentes/PassoAPasso'
import { PassoEscalacao, PassoPlano } from './PassosDaEscalacao'
import { useEscalacaoDoJogo } from '../../contexto/useEscalacaoDoJogo'
import type { FichaAtributos } from '../../lib/atributos'
import { useJogo } from '../../contexto/useJogo'
import { formatarDinheiro } from '../../lib/formatacao'
import { som } from '../../lib/som'
import {
  COLETIVAS,
  LISTA_COLETIVAS,
  LISTA_RITUAIS,
  LISTA_TRANSPORTES,
  PREPARO_VAZIO,
  RITUAIS,
  TRANSPORTES,
  TRANSPORTE_PADRAO,
  custoBicho,
  custoViagem,
  distanciaKm,
  energiaDaViagem,
  precisaViajar,
  problemaNoPreparo,
  saoRivais,
  type PreparoDoClube,
  type PreparosDoJogo,
  type Transporte,
} from '../../lib/temporada/preJogo'
import type { Clube, ClubeDaLiga, Divisao, Jogador, Partida, Rivalidade } from '../../tipos/dominio'
import { contextoDoAmistoso } from '../../lib/motor/amistoso'

import { importanciaDoJogo } from '../../lib/temporada/fases'
import type { EventoDePreJogo } from '../../lib/motor/eventosEspeciais'
import { dadoDoPreJogo, sorteioDoEventoDoJogo } from '../../lib/temporada/preJogo'
import { MapaViagem } from './MapaViagem'
import { divisaoDasContas } from '../../lib/competicoes'
import { EventoPreJogo } from './EventoPreJogo'
import { PlacaDeConfronto } from './PlacaDeConfronto'

interface Props {
  partida: Partida
  clube: ClubeDaLiga
  rival: Clube
  /** Copa Relampago: viagem e rituais por conta da organizacao (sem financas por rodada). */
  gratis?: boolean
  /** Final da Copa em campo neutro: o mandante ja com o estadio da final (mandanteNaFinal). */
  finalNeutra?: Clube | null
  /**
   * A Sala da Rodada ja comecou (correcao pedida pelo dono em 2026-12-28): o painel continua na tela, so que
   * travado, mostrando o que vale no jogo (antes sumia e o tecnico nao entendia por que).
   */
  travado?: boolean
  /** Jogos da temporada (retrospecto da placa de confronto). */
  partidas?: readonly Partida[]
  /** Jogadores da liga e as fichas reais: passos Escalacao e Plano (passo a passo de 2026-12-29). */
  jogadores?: readonly Jogador[]
  fichas?: ReadonlyMap<string, FichaAtributos> | null
  /** O ultimo passo ("Pronto"): os botoes de jogar ou a Sala da Rodada com o "Estou pronto". */
  final?: ReactNode
  /** O tecnico ja esta pronto (marcou na Sala ou o jogo ja comecou). */
  pronto?: boolean
}

const ORIGEM_RIVALIDADE: Record<Rivalidade['origem'], string> = {
  mata_mata: 'Rivalidade nascida num mata-mata',
  leilao: 'Rivalidade nascida no leilão',
  disputa_acirrada: 'Rivalidade de disputa acirrada',
}

type Lido = { partidaId: string; preparos: PreparosDoJogo; rivalidades: Rivalidade[] }

const SEM_JOGADORES: readonly Jogador[] = []

export function PainelPreJogo({ partida, clube, rival, gratis = false, finalNeutra = null, travado = false, partidas = [], jogadores = SEM_JOGADORES, fichas = null, final = null, pronto = false }: Props) {
  const { repo } = useJogo()
  const divisaoDoCusto = divisaoDasContas(partida.divisao, clube.divisao)
  const [lido, setLido] = useState<Lido | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  useEffect(() => {
    let ativo = true
    Promise.all([repo.preparosDoJogo(partida.id), repo.listarRivalidades(partida.ligaId)]).then(
      ([preparos, rivalidades]) => {
        if (ativo) setLido({ partidaId: partida.id, preparos, rivalidades })
      },
      (e: unknown) => {
        if (ativo) setErro(e instanceof Error ? e.message : 'Não deu para abrir o pré-jogo.')
      },
    )
    return () => {
      ativo = false
    }
  }, [repo, partida.id, partida.ligaId])

  const souMandante = partida.mandanteId === clube.id
  const mandante = souMandante ? clube : rival
  const visitante = souMandante ? rival : clube
  // Final em campo neutro: ninguem viaja como visitante (a organizacao leva os dois), sem Caldeirao
  const km = finalNeutra ? 0 : distanciaKm(mandante, visitante)
  const estadioDoJogo = finalNeutra ?? mandante
  const atual = lido?.partidaId === partida.id ? lido : null
  const meu: PreparoDoClube = (souMandante ? atual?.preparos.mandante : atual?.preparos.visitante) ?? PREPARO_VAZIO
  const transporte = meu.transporte ?? TRANSPORTE_PADRAO
  const veiculo = transporte === 'onibus' ? 'onibus' : transporte === 'fretado' ? 'jatinho' : 'aviao'
  const classico = !!atual && saoRivais(atual.rivalidades, clube.id, rival.id)
  const amigos = !!rival.donoId
  const rivalidade = atual?.rivalidades.find((r) => (r.clubeAId === clube.id && r.clubeBId === rival.id) || (r.clubeAId === rival.id && r.clubeBId === clube.id))
  const origemDaRivalidade = classico && rivalidade ? ORIGEM_RIVALIDADE[rivalidade.origem] : null
  // Evento Aleatorio de Partida: a mesma conta que a partida faz antes do apito
  const sorteio = useMemo(() => {
    if (!atual) return null
    const base = importanciaDoJogo(partida)
    return sorteioDoEventoDoJogo(partida.seed, {
      humanos: [!!mandante.donoId, !!visitante.donoId],
      horario: contextoDoAmistoso(partida.seed, estadioDoJogo, false).clima.horario,
      importancia: classico && base === 'normal' ? 'classico' : base,
      estadioMandante: estadioDoJogo.estadio,
      campoNeutro: !!finalNeutra,
    })
  }, [atual, partida, mandante, visitante, classico, estadioDoJogo, finalNeutra])
  const ladoMeu = souMandante ? 0 : 1
  // O d100 do jogo aparece em todo jogo em que a festa, o churrasco ou a carta de estrada pode sair para mim
  const dadoMeu = useMemo(() => (sorteio ? dadoDoPreJogo(partida.seed, sorteio, ladoMeu, km) : null), [sorteio, partida.seed, ladoMeu, km])
  const eventoMeu = dadoMeu?.evento ?? null
  const [dadoRevelado, setDadoRevelado] = useState(false)
  // Mapa da viagem: depois de visto em 3 jogos, comeca recolhido (o tecnico abre quando quiser)
  const veteranoDoMapa = useVeterano('mapa_viagem', partida.id)
  const [mapaAberto, setMapaAberto] = useState(!veteranoDoMapa)
  // Filtrado uma vez por lista (o card redesenha a cada segundo com o relogio da Sala da Rodada)
  const elenco = useMemo(() => jogadores.filter((j) => j.clubeId === clube.id), [jogadores, clube.id])
  const elencoRival = useMemo(() => jogadores.filter((j) => j.clubeId === rival.id), [jogadores, rival.id])
  const escalacao = useEscalacaoDoJogo(clube, elenco, elencoRival, rival.id, fichas, partida.divisao)
  // Passos "so de olhar" (Escalacao e Plano) ganham o check quando o tecnico passa por eles (fica na aba)
  const chaveVistos = `camisa:passos-vistos:${partida.id}`
  const [vistos, setVistos] = useState<ReadonlySet<string>>(() => {
    try {
      return new Set<string>(JSON.parse(sessionStorage.getItem(chaveVistos) ?? '[]') as string[])
    } catch {
      return new Set<string>()
    }
  })
  const aoVer = useCallback(
    (id: string) =>
      setVistos((v) => {
        if (v.has(id)) return v
        const novo = new Set(v).add(id)
        try {
          sessionStorage.setItem(chaveVistos, JSON.stringify([...novo]))
        } catch {
          // sem sessionStorage: o check so vale nesta tela
        }
        return novo
      }),
    [chaveVistos],
  )

  const responderEvento = async (evento: EventoDePreJogo, aceito: boolean) => {
    if (!atual || travado) return
    setSalvando(true)
    setErro(null)
    try {
      await repo.responderEvento(partida.id, evento, aceito)
      som.confirmar()
      setLido({ ...atual, preparos: { ...atual.preparos, [souMandante ? 'mandante' : 'visitante']: { ...meu, evento: { id: evento, aceito } } } })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar a resposta.')
    } finally {
      setSalvando(false)
    }
  }

  const salvar = async (novo: PreparoDoClube) => {
    if (!atual || travado) return
    const problema = problemaNoPreparo(novo, {
      souMandante,
      km,
      rivalHumano: amigos,
      caixa: clube.caixa,
      divisao: divisaoDoCusto,
      rituaisUsados: atual.preparos.rituaisUsados,
    })
    if (problema) {
      setErro(problema)
      return
    }
    setSalvando(true)
    setErro(null)
    try {
      await repo.salvarPreparo(partida.id, novo)
      som.confirmar()
      setLido({ ...atual, preparos: { ...atual.preparos, [souMandante ? 'mandante' : 'visitante']: novo } })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar o pré-jogo.')
    } finally {
      setSalvando(false)
    }
  }

  if (!atual) return erro ? <p className="font-texto text-[14px] font-bold text-perigo">{erro}</p> : <p className="font-texto text-[13px] text-apagado">Abrindo o pré-jogo...</p>

  const blocoDado = (
    <>
      {dadoMeu && (
        <EventoPreJogo
          key={partida.id}
          aoMudarRevelado={setDadoRevelado}
          partidaId={partida.id}
          dado={dadoMeu}
          divisao={divisaoDoCusto}
          gratis={gratis}
          resposta={eventoMeu && meu.evento?.id === eventoMeu ? meu.evento.aceito : null}
          salvando={salvando || travado}
          aoResponder={(aceito) => {
            if (eventoMeu) void responderEvento(eventoMeu, aceito)
          }}
        />
      )}
    </>
  )

  const blocoViagem = (
    <div className="grid gap-3">
      {mapaAberto ? (
        <MapaViagem de={visitante} para={mandante} km={km} veiculo={veiculo} nomeTransporte={TRANSPORTES[transporte].nome} corDoClube={visitante.uniformeTitular.cores[0]} />
      ) : (
        <button type="button" className="flex items-center gap-2 border-2 border-borda px-2 py-1 text-left font-texto text-[13px] hover:border-ouro" onClick={() => setMapaAberto(true)}>
          <IconeMapa size={16} className="shrink-0 text-ouro" aria-hidden />
          <span className="flex-1">
            <span className="font-bold">
              {visitante.cidade} → {mandante.cidade}
            </span>{' '}
            • {TRANSPORTES[transporte].nome} • {km} km
          </span>
          <span className="font-bold text-celeste">Ver o mapa da viagem</span>
        </button>
      )}
      {souMandante ? (
        <p className="font-texto text-[14px]">
          O {rival.sigla} viaja {km} km de {visitante.cidade} até {mandante.cidade}. Você joga em casa, sem gastar com estrada.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          {LISTA_TRANSPORTES.map((t) => (
            <BotaoTransporte key={t} t={t} km={km} divisao={divisaoDoCusto} gratis={gratis} escolhido={transporte === t} padrao={meu.transporte === null && t === TRANSPORTE_PADRAO} desativado={salvando || travado} aoEscolher={() => void salvar({ ...meu, transporte: t })} />
          ))}
          <ComoFunciona chave="viagem" visita={partida.id} className="sm:col-span-3">
            <p className="font-texto text-[12px] text-apagado">Quem não escolhe vai de voo comercial. {gratis ? 'Na copa a organização paga a viagem' : 'O custo sai do caixa quando a rodada fecha'}; 35% das viagens têm uma carta de estrada, que sai no dado do jogo.</p>
          </ComoFunciona>
        </div>
      )}
    </div>
  )

  const blocoRitual = (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-3">
        {LISTA_RITUAIS.map((r) => {
          const usado = atual.preparos.rituaisUsados.includes(r)
          const proibido = r === 'caldeirao' && (!souMandante || !!finalNeutra)
          const escolhido = meu.ritual === r
          return (
            <button
              key={r}
              type="button"
              className={`rounded border-2 p-2 text-left font-texto text-[13px] transition ${escolhido ? 'border-ouro bg-ouro/15' : 'border-borda'} ${usado || proibido ? 'opacity-50' : 'hover:border-ouro'}`}
              disabled={salvando || travado || usado || proibido}
              aria-pressed={escolhido}
              onClick={() => void salvar({ ...meu, ritual: escolhido ? null : r })}
            >
              <span className="block font-bold">{RITUAIS[r].nome}</span>
              <span className="block">{RITUAIS[r].efeito}</span>
              {r === 'bicho_dobrado' && <span className="block text-apagado">{gratis ? 'Na copa, por conta da organização.' : `Custa ${formatarDinheiro(custoBicho(divisaoDoCusto))}.`}</span>}
              {usado && <span className="block font-bold text-apagado">Já usado nesta temporada.</span>}
              {proibido && <span className="block font-bold text-apagado">{finalNeutra ? 'Final em campo neutro: sem torcida da casa.' : 'Só em casa.'}</span>}
            </button>
          )
        })}
      </div>
      <ComoFunciona chave="ritual" visita={partida.id}>
        <p className="font-texto text-[12px] text-apagado">Cada ritual vale 1 vez por temporada. Clique de novo para desistir antes da bola rolar. Não usar nenhum também é uma escolha: guarde para um jogo grande.</p>
      </ComoFunciona>
    </div>
  )

  const blocoColetiva = (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-3">
        {LISTA_COLETIVAS.map((c) => {
          const escolhido = meu.coletiva === c
          return (
            <button
              key={c}
              type="button"
              className={`rounded border-2 p-2 text-left font-texto text-[13px] ${escolhido ? 'border-celeste bg-celeste/15' : 'border-borda hover:border-celeste'}`}
              disabled={salvando || travado}
              aria-pressed={escolhido}
              onClick={() => void salvar({ ...meu, coletiva: escolhido ? null : c })}
            >
              <span className="block font-bold">{COLETIVAS[c].nome}</span>
              <span className="block italic">{COLETIVAS[c].fala}</span>
              <span className="block text-apagado">Vence {COLETIVAS[COLETIVAS[c].vence].nome}.</span>
            </button>
          )
        })}
      </div>
      <ComoFunciona chave="coletiva" visita={partida.id}>
        <p className="font-texto text-[12px] text-apagado">Pedra-papel-tesoura psicológico: quem ganha leva +3 de moral no jogo e quem perde, -3. O {rival.sigla} só vê a sua fala quando a bola rolar.</p>
      </ComoFunciona>
    </div>
  )

  const olheiro = (
    <p className="flex items-center gap-2 font-texto text-[13px]">
      {atual.preparos.rivalFormacao ? (
        <>
          <Eye size={14} /> O olheiro viu o {rival.sigla} treinando no {atual.preparos.rivalFormacao}.
        </>
      ) : (
        <>
          <EyeOff size={14} /> Portões fechados: o {rival.sigla} fez Treino Secreto e o olheiro não viu nada.
        </>
      )}
    </p>
  )

  // Resumo do que vai valer, no ultimo passo
  const resumo: string[] = [
    ...(escalacao ? [`Titular ${escalacao.minhaForca}${escalacao.forcaRival !== null ? ` x ${escalacao.forcaRival} do ${rival.sigla}` : ''}`] : []),
    ...(escalacao ? [`Plano A: ${escalacao.prancheta.planos[0].formacao}`] : []),
    ...(precisaViajar(km) && !souMandante ? [TRANSPORTES[transporte].nome] : []),
    meu.ritual ? RITUAIS[meu.ritual].nome : 'Sem ritual',
    ...(amigos ? [meu.coletiva ? `Coletiva: ${COLETIVAS[meu.coletiva].nome}` : 'Sem coletiva'] : []),
  ]

  const passos: PassoDoAssistente[] = [
    { id: 'escalacao', nome: 'Escalação', icone: Users, feito: vistos.has('escalacao') && !escalacao?.titularFora, conteudo: <PassoEscalacao e={escalacao} clube={clube} rival={rival} ligaId={partida.ligaId} travado={travado} /> },
    { id: 'plano', nome: 'Plano', icone: ClipboardList, feito: vistos.has('plano'), conteudo: <PassoPlano e={escalacao} clube={clube} ligaId={partida.ligaId} /> },
    ...(dadoMeu ? [{ id: 'dado', nome: 'Dado', icone: Dices, feito: dadoRevelado, conteudo: blocoDado }] : []),
    ...(precisaViajar(km) ? [{ id: 'viagem', nome: 'Viagem', icone: Plane, feito: souMandante || meu.transporte !== null || vistos.has('viagem'), conteudo: blocoViagem }] : []),
    { id: 'ritual', nome: 'Ritual', icone: Sparkles, feito: meu.ritual !== null, opcional: true, conteudo: blocoRitual },
    ...(amigos ? [{ id: 'coletiva', nome: 'Coletiva', icone: Mic, feito: meu.coletiva !== null, opcional: true, conteudo: blocoColetiva }] : []),
    {
      id: 'pronto',
      nome: 'Pronto',
      icone: CheckCircle2,
      feito: pronto,
      conteudo: (
        <div className="space-y-3">
          <ul className="flex flex-wrap gap-1" aria-label="O que vale no jogo">
            {resumo.map((r) => (
              <li key={r} className="selo-pixel">
                {r}
              </li>
            ))}
          </ul>
          {olheiro}
          {final}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3" aria-label="Pré-jogo">
      {travado && <p className="border-2 border-dashed border-ouro px-2 py-1 font-texto text-[13px] font-bold">Pré-jogo fechado: a rodada já começou. Valem as escolhas marcadas.</p>}
      {(classico || importanciaDoJogo(partida) === 'mata_mata') && (
        <PlacaDeConfronto
          partida={partida}
          clube={clube}
          rival={rival}
          tipo={classico ? 'classico' : 'decisao'}
          partidas={partidas}
          origem={origemDaRivalidade}
        />
      )}
      {classico && <p className="font-texto text-[13px] text-apagado">Rivalidade em jogo: bilheteria em dobro para o mandante, nervos à flor da pele (mais cartões).</p>}
      {!dadoMeu && sorteio && <p className="font-texto text-[12px] text-apagado">Sem dado do jogo nesta partida: a Festa da Torcida só pode sair com você em casa, o Churrasco em clássico ou mata-mata e a carta de estrada em viagem de 100 km ou mais.</p>}
      {!precisaViajar(km) && (
        <p className="flex items-center gap-2 font-texto text-[12px] text-apagado">
          <Plane size={12} /> {finalNeutra ? 'Final em campo neutro: a organização leva os dois times, ninguém escolhe viagem.' : `Jogo perto (${km} km): ninguém viaja, sem custo de estrada.`}
        </p>
      )}
      <PassoAPasso passos={passos} chave={`prejogo:${partida.id}`} rotulo="Passo a passo do jogo" aoVer={aoVer} />
      {erro && <p className="font-texto text-[14px] font-bold text-perigo">{erro}</p>}
    </div>
  )
}

function BotaoTransporte({ t, km, divisao, gratis, escolhido, padrao, desativado, aoEscolher }: { t: Transporte; km: number; divisao: Divisao; gratis: boolean; escolhido: boolean; padrao: boolean; desativado: boolean; aoEscolher: () => void }) {
  const d = TRANSPORTES[t]
  const energia = energiaDaViagem(t, km)
  const Icone = t === 'onibus' ? Bus : Plane
  return (
    <button
      type="button"
      className={`flex items-center gap-2 rounded border-2 px-2 py-1 text-left font-texto text-[13px] ${escolhido ? 'border-ouro bg-ouro/15' : 'border-borda hover:border-ouro'}`}
      disabled={desativado}
      aria-pressed={escolhido}
      onClick={aoEscolher}
    >
      <Icone size={16} className="shrink-0" />
      <span className="flex-1">
        <span className="font-bold">{d.nome}</span>
        {padrao && <span className="text-apagado"> (padrão)</span>}
        <span className="block text-apagado">
          {gratis ? 'Pago pela organização' : formatarDinheiro(custoViagem(t, km, divisao))} • {energia ? `-${energia} de energia` : 'sem desgaste'}
          {d.moral ? ` • +${d.moral} de moral` : ''}
        </span>
      </span>
    </button>
  )
}
