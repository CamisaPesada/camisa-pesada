// Tela 5: Prancheta Tatica. 3 planos (A comeca o jogo; B e C entram pelo tecnico ou pelo Auxiliar),
// instrucoes com o efeito em numeros, leitura do plano (pontos fortes e riscos), Capitao & Batedores
// e as regras do Auxiliar Tecnico. Clique em dois jogadores, ou arraste um ate o outro, para trocar
// (no campinho ou nas listas); titular por reserva abre a comparacao "Sai x Entra" antes de valer.
import { MarcaJogo } from '../../componentes/Marca'
import { LinhaDoGasto } from './LinhaDoGasto'
import { ArrowLeft, BatteryLow, CheckCircle2, Cross, Play, RotateCcw, ShieldAlert, Sparkles, Swords, UserCog } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Carregando } from '../../componentes/Carregando'
import { Tutor } from '../../componentes/Tutor'
import { useDadosLiga } from '../../contexto/useDadosLiga'
import { useFichasReais } from '../../contexto/useFichasReais'
import { useJogo } from '../../contexto/useJogo'
import { usePrancheta } from '../../contexto/usePrancheta'
import { usePartidas } from '../../contexto/usePartidas'
import { pedirFoco } from '../../contexto/useFocoPedido'
import { forcaDoTitular, forcaEstimadaDoRival } from '../../lib/motor/forcaDoTime'
import { proximoJogo } from '../../lib/temporada/rodada'
import { NOME_PLANO, DISPONIVEIS_PARA_JOGAR, completarComABase, jogadorParaPartida, perfilDoElenco, pouparNaPrancheta, titularesDaPrancheta, type Prancheta } from '../../lib/motor/amistoso'
import { ENERGIA_PARA_POUPAR } from '../../lib/motor/escalacao'
import { NOME_FAMILIARIDADE, familiaridade } from '../../lib/motor/jogador'
import { BALANCEAMENTO_MOTOR, forcaNaVaga, realocar, realocarComOrdem } from '../../lib/motor/partida'
import { lerPlano, type Tatica } from '../../lib/motor/tatica'
import type { JogadorPartida, RegraTroca } from '../../lib/motor/tipos'
import { FORMACOES, LISTA_FORMACOES, type Formacao } from '../../lib/prancheta'
import { ListaDoElenco, PainelDoJogador, type LinhaElenco } from './ElencoTatico'
import { InstrucoesTaticas } from './OpcoesTaticas'
import { PainelPlanoDeJogo } from './PainelPlanoDeJogo'
import { dominioDoPlano, lerTreino, pontosDoTreino, type TreinoTatico } from '../../lib/motor/planoDeJogo'
import { navegar } from '../../lib/rota'
import { COR_FAMILIARIDADE, nomeCurto } from '../../lib/campinho'
import { som } from '../../lib/som'
import { condicaoNaCompeticao, motivoFora, REGRAS_CONDICAO } from '../../lib/temporada/condicao'
import { NOME_POSICAO, type Clube } from '../../tipos/dominio'
import { PosicaoComLado, SeloLado } from '../../componentes/SeloLado'
import { useArrastar, type PropsPeca } from '../../contexto/useArrastar'
import { CompararTroca } from './CompararTroca'

interface PropsCampinho {
  titulares: readonly JogadorPartida[]
  tatica: Tatica
  planoA: boolean
  ordem: readonly string[] | null
  selecionado: string | null
  /** Props de cada vaga para clicar e arrastar. */
  peca: (id: string) => PropsPeca
  arrastando: string | null
}

function CampinhoTatico({ titulares, tatica, planoA, ordem, selecionado, peca, arrastando }: PropsCampinho) {
  // Nos planos B e C os mesmos 11, nas vagas que o tecnico arrumou (ou na arrumacao automatica)
  const alocados = planoA
    ? FORMACOES[tatica.formacao].map((vaga, i) => ({ jogador: titulares[i], vaga }))
    : realocarComOrdem(titulares, FORMACOES[tatica.formacao], ordem)
  return (
    <div className="campinho-pixel aspect-[4/5] w-full touch-none select-none" aria-label={`Campinho ${tatica.formacao}`}>
      <div className="campinho-area-topo" aria-hidden />
      {alocados.map(({ jogador: j, vaga }, i) => {
        if (!j) return null
        const fam = familiaridade(j.posicao, vaga.posicao, j.ficha)
        const forca = Math.round(forcaNaVaga(j, vaga.posicao))
        const escolhido = selecionado === j.id
        return (
          <button
            key={`${tatica.formacao}-${i}`}
            type="button"
            className={`vaga-campinho flex cursor-grab flex-col items-center border-2 px-0.5 py-0.5 text-center ${COR_FAMILIARIDADE[fam]} ${escolhido ? 'outline outline-4 outline-ouro-vivo' : ''} ${arrastando === j.id ? 'opacity-40' : ''}`}
            style={{ left: `${vaga.x}%`, top: `${vaga.y}%` }}
            {...peca(j.id)}
            aria-pressed={escolhido}
            aria-label={`${vaga.posicao}: ${j.nome}, força ${forca} (${NOME_FAMILIARIDADE[fam]})`}
            title={`${j.nome} • ${NOME_POSICAO[j.posicao]} jogando de ${NOME_POSICAO[vaga.posicao]} • ${NOME_FAMILIARIDADE[fam]}`}
          >
            <span className="flex items-baseline gap-1 leading-none">
              <span className="font-texto text-[10px] font-extrabold">{vaga.posicao}</span>
              <SeloLado realId={j.realId} className="selo-lado-mini" />
              <span className="titulo-pixel text-[18px]">{forca}</span>
            </span>
            <span className="w-full truncate font-texto text-[10px] font-extrabold leading-tight">{nomeCurto(j.nome)}</span>
          </button>
        )
      })}
    </div>
  )
}

function Batedores({ prancheta, jogadores, aoMudar }: { prancheta: Prancheta; jogadores: readonly JogadorPartida[]; aoMudar: (p: Prancheta) => void }) {
  const papeis = [
    ['capitao', 'Capitão', (j: JogadorPartida) => j.ficha.lideranca, 'Liderança'],
    ['penalti', 'Pênaltis', (j: JogadorPartida) => j.ficha.cobrancaDePenalti, 'Pênalti'],
    ['falta', 'Faltas', (j: JogadorPartida) => j.ficha.cobrancaDeFalta, 'Falta'],
    ['escanteio', 'Escanteios', (j: JogadorPartida) => j.ficha.escanteio, 'Escanteio'],
  ] as const
  return (
    <section className="caixa-rpg" aria-label="Capitão e batedores">
      <h2 className="titulo-pixel mb-1 flex items-center gap-2 text-[24px] text-ouro">
        <Sparkles size={16} /> Capitão & Batedores
      </h2>
      <p className="mb-2 font-texto text-[13px] text-apagado">
        Automático = o melhor em campo na hora. Capitão com Liderança 65+ segura a moral depois de um gol sofrido.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {papeis.map(([papel, nome, valor, atributo]) => (
          <label key={papel} className="flex flex-col gap-1 font-texto text-[14px] font-extrabold">
            {nome}
            <select
              className="campo-pixel !py-1"
              value={prancheta.batedores[papel] ?? ''}
              onChange={(e) => aoMudar({ ...prancheta, batedores: { ...prancheta.batedores, [papel]: e.target.value || null } })}
            >
              <option value="">Automático</option>
              {[...jogadores]
                .sort((a, b) => valor(b) - valor(a))
                .map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nome} ({atributo} {valor(j)})
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
    </section>
  )
}

const CONDICOES: ReadonlyArray<[RegraTroca['condicao'], string]> = [
  ['perdendo', 'perdendo'],
  ['empatando', 'empatando'],
  ['vencendo', 'vencendo'],
]

function Auxiliar({ prancheta, aoMudar, treino }: { prancheta: Prancheta; aoMudar: (p: Prancheta) => void; treino: TreinoTatico | null }) {
  const a = prancheta.auxiliar
  const mudar = (parcial: Partial<Prancheta['auxiliar']>) => aoMudar({ ...prancheta, auxiliar: { ...a, ...parcial } })
  const mudarRegra = (i: number, parcial: Partial<RegraTroca>) => mudar({ trocas: a.trocas.map((r, k) => (k === i ? { ...r, ...parcial } : r)) })
  return (
    <section className="caixa-rpg" aria-label="Auxiliar técnico">
      <h2 className="titulo-pixel mb-1 flex items-center gap-2 text-[24px] text-ouro">
        <UserCog size={16} /> Auxiliar Técnico
      </h2>
      <p className="mb-2 font-texto text-[13px] text-apagado">Ele segue estas regras quando você não está olhando (e te ajuda ao vivo).</p>
      <div className="space-y-2 font-texto text-[14px]">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={a.substituirCansados} onChange={(e) => mudar({ substituirCansados: e.target.checked })} />
          Trocar quem estiver com energia abaixo de
          <select className="campo-pixel !w-auto !py-0.5" value={a.limiteEnergia} onChange={(e) => mudar({ limiteEnergia: Number(e.target.value) })} aria-label="Limite de energia">
            {[40, 45, 50, 55, 60, 65, 70].map((v) => (
              <option key={v} value={v}>
                {v}%
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={a.pouparAmarelados} onChange={(e) => mudar({ pouparAmarelados: e.target.checked })} />
          Poupar defensores amarelados (a partir dos 60')
        </label>
        <label className="flex items-center gap-2">
          Trocas que ele pode fazer sozinho
          <select className="campo-pixel !w-auto !py-0.5" value={a.maxSubstituicoes} onChange={(e) => mudar({ maxSubstituicoes: Number(e.target.value) })} aria-label="Trocas do auxiliar">
            {[0, 1, 2, 3, 4, 5].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div>
          <p className="font-extrabold">Troca de plano</p>
          {a.trocas.length === 0 && <p className="text-[13px] text-apagado">Nenhuma regra: o plano só muda quando você mandar.</p>}
          <ul className="space-y-1">
            {a.trocas.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-1 border-2 border-sombra bg-painel px-2 py-1 font-texto text-[13px]">
                Aos
                <select className="campo-pixel !w-auto !py-0.5" value={r.minuto} onChange={(e) => mudarRegra(i, { minuto: Number(e.target.value) })} aria-label="Minuto da regra">
                  {[30, 45, 55, 60, 65, 70, 75, 80, 85].map((m) => (
                    <option key={m} value={m}>
                      {m}'
                    </option>
                  ))}
                </select>
                se estiver
                <select className="campo-pixel !w-auto !py-0.5" value={r.condicao} onChange={(e) => mudarRegra(i, { condicao: e.target.value as RegraTroca['condicao'] })} aria-label="Situação da regra">
                  {CONDICOES.map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
                →
                <select className="campo-pixel !w-auto !py-0.5" value={r.plano} onChange={(e) => mudarRegra(i, { plano: Number(e.target.value) })} aria-label="Plano da regra">
                  {NOME_PLANO.map((n, k) => (
                    <option key={n} value={k}>
                      {n}
                    </option>
                  ))}
                </select>
                <button type="button" className="botao-pixel fantasma ml-auto !px-2 !py-0.5 !text-[12px]" onClick={() => mudar({ trocas: a.trocas.filter((_, k) => k !== i) })}>
                  Tirar
                </button>
                {/* A troca do Auxiliar custa igual a do tecnico (auditoria INV-03) */}
                <span className="basis-full text-[12px] text-apagado">
                  A troca deixa o time −{BALANCEAMENTO_MOTOR.trocaDePlano.pontos} em tudo por {BALANCEAMENTO_MOTOR.trocaDePlano.minutos}'
                  {treino && prancheta.planos[r.plano] && (() => {
                    const pts = pontosDoTreino(treino, prancheta.planos[r.plano])
                    return `; o ${NOME_PLANO[r.plano]} joga com ${pts > 0 ? '+' : pts < 0 ? '−' : ''}${String(Math.abs(Math.round(pts * 10) / 10)).replace('.', ',')} de treino (domínio ${dominioDoPlano(treino, prancheta.planos[r.plano])}).`
                  })()}
                </span>
              </li>
            ))}
          </ul>
          {a.trocas.length < 3 && (
            <button
              type="button"
              className="botao-pixel fantasma mt-1 !py-1 !text-[13px]"
              onClick={() => mudar({ trocas: [...a.trocas, { minuto: 60, condicao: 'perdendo', plano: 1 }] })}
            >
              + Nova regra
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

interface AvisoCondicao {
  id: string
  nome: string
  posicao: string
  realId: string | null
  texto: string
  fora: boolean
}

/** O proximo jogo visto da Prancheta: o rival e a forca estimada do time titular dele. */
interface RivalDaPrancheta {
  partidaId: string
  sigla: string
  forca: number
}

/** Forca do time titular (item 36 do teste dos amigos): a sua, na hora, contra a estimativa do proximo rival. */
function ForcaDoTitular({ minha, sigla, rival }: { minha: number; sigla: string; rival: RivalDaPrancheta | null }) {
  const maximo = Math.max(minha, rival?.forca ?? 0, 1)
  const barra = (valor: number, cor: string) => (
    <span className="relative h-3 flex-1 border-2 border-sombra bg-painel" aria-hidden>
      <span className={`absolute inset-y-0 left-0 ${cor}`} style={{ width: `${Math.max(4, (valor / maximo) * 100)}%` }} />
    </span>
  )
  return (
    <section className="caixa-rpg flex flex-wrap items-center gap-x-4 gap-y-1 !py-2" aria-label="Força do time titular">
      <span className="flex items-center gap-1 font-texto text-[13px] font-extrabold">
        <Swords size={14} aria-hidden /> Força do time titular
      </span>
      <span className="flex min-w-[180px] flex-1 items-center gap-2 font-texto text-[13px]">
        <span className="w-9 font-extrabold">{sigla}</span>
        {barra(minha, 'bg-gramado-vivo')}
        <span className="titulo-pixel w-8 text-right text-[22px]">{minha}</span>
      </span>
      {rival && (
        <span className="flex min-w-[180px] flex-1 items-center gap-2 font-texto text-[13px]" title="Estimativa: a Prancheta do rival é segredo até o apito.">
          <span className="w-9 font-extrabold">{rival.sigla}</span>
          {barra(rival.forca, 'bg-perigo')}
          <span className="titulo-pixel w-8 text-right text-[22px]">{rival.forca}</span>
        </span>
      )}
      <span className="w-full font-texto text-[11px] text-apagado">Média dos 11 do Plano A na vaga de cada um (fora da posição conta o desconto). Muda na hora a cada troca.{rival ? ` A do ${rival.sigla} é uma estimativa.` : ''}</span>
    </section>
  )
}

function Conteudo({ clube, elencoBase, avisos, semVirada, rival = null, ligaId }: { clube: Clube; elencoBase: readonly JogadorPartida[]; avisos: readonly AvisoCondicao[]; semVirada: boolean; rival?: RivalDaPrancheta | null; ligaId: string }) {
  const [prancheta, salvar, travada] = usePrancheta(clube)
  const [plano, setPlano] = useState(0)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [troca, setTroca] = useState<{ sai: string; entra: string } | null>(null)
  const elenco = useMemo(() => completarComABase(clube.id, elencoBase), [clube.id, elencoBase])
  const { titulares, reservas } = titularesDaPrancheta(elenco, prancheta)
  const tatica = prancheta.planos[plano]
  const ordemDoPlano = plano > 0 ? prancheta.vagasDosPlanos?.[plano] ?? null : null
  // Nao relacionados: quem esta disponivel e nao esta nos 11 nem no banco
  const relacionados = new Set([...titulares, ...reservas].map((j) => j.id))
  const foraDaLista = elenco.filter((j) => !j.indisponivel && !relacionados.has(j.id))
  const perfil = perfilDoElenco(titulares)
  const leitura = lerPlano(tatica, perfil)
  const treino = lerTreino(clube.treino)
  const daBase = elenco.length - elencoBase.length
  // Titulares na ordem do campinho, cada um com a vaga que ocupa no plano
  const alocadosNoPlano = plano === 0 ? FORMACOES[tatica.formacao].map((vaga, i) => ({ jogador: titulares[i], vaga })) : realocarComOrdem(titulares, FORMACOES[tatica.formacao], ordemDoPlano)
  const linhasTitulares: LinhaElenco[] = [...alocadosNoPlano]
    .filter((x) => x.jogador)
    .map((x) => ({ jogador: x.jogador, vaga: x.vaga.posicao }))
  // Poupar cansados: titulares abaixo de 70 e quem do banco descansado entraria na mesma posicao
  const cansados = titulares.filter((j) => j.energia < ENERGIA_PARA_POUPAR)
  const poupar = cansados.length > 0 ? pouparNaPrancheta(clube.id, elencoBase, prancheta) : null
  const reservaEscolhida = reservas.find((j) => j.id === selecionado)
  const escolhido: LinhaElenco | null = linhasTitulares.find((l) => l.jogador.id === selecionado) ?? (reservaEscolhida ? { jogador: reservaEscolhida, vaga: null } : null)

  const mudarTatica = (parcial: Partial<Tatica>) => {
    const planos = [...prancheta.planos] as Prancheta['planos']
    planos[plano] = { ...tatica, ...parcial }
    let ids = prancheta.titulares
    // Plano A com outra formacao: os mesmos 11 vao para as vagas novas
    if (plano === 0 && parcial.formacao && parcial.formacao !== tatica.formacao) {
      ids = realocar(titulares, FORMACOES[parcial.formacao]).map((x) => x.jogador.id)
    }
    let vagasDosPlanos = prancheta.vagasDosPlanos
    if (plano > 0 && parcial.formacao && parcial.formacao !== tatica.formacao && vagasDosPlanos?.[plano]) {
      vagasDosPlanos = vagasDosPlanos.map((x, i) => (i === plano ? null : x))
    }
    salvar({ ...prancheta, planos, titulares: ids, ...(vagasDosPlanos ? { vagasDosPlanos } : {}) })
  }

  const aplicar = (ids: string[]) => {
    som.clique()
    salvar({ ...prancheta, titulares: ids })
    setSelecionado(null)
  }

  // Titular com titular troca na hora; titular com reserva abre o "Sai x Entra"; reserva com reserva so escolhe
  const trocar = (de: string, para: string) => {
    const ids = titulares.map((j) => j.id)
    const a = ids.indexOf(de)
    const b = ids.indexOf(para)
    // Planos B e C: dois titulares trocam de vaga so neste plano (o Plano A nao muda)
    if (a >= 0 && b >= 0 && plano > 0) {
      const ordem = FORMACOES[tatica.formacao].map((vaga) => alocadosNoPlano.find((x) => x.vaga === vaga)?.jogador.id ?? '')
      const ia = ordem.indexOf(de)
      const ib = ordem.indexOf(para)
      ;[ordem[ia], ordem[ib]] = [ordem[ib], ordem[ia]]
      const vagasDosPlanos = [0, 1, 2].map((i) => (i === plano ? ordem : prancheta.vagasDosPlanos?.[i] ?? null))
      som.clique()
      salvar({ ...prancheta, vagasDosPlanos })
      setSelecionado(null)
      return
    }
    // Banco e nao relacionados: troca quem fica relacionado
    const bancoIds = reservas.map((j) => j.id)
    const foraIds = foraDaLista.map((j) => j.id)
    const noBanco = (id: string) => bancoIds.includes(id)
    const fora = (id: string) => foraIds.includes(id)
    if ((noBanco(de) && fora(para)) || (fora(de) && noBanco(para))) {
      const sai = noBanco(de) ? de : para
      const entra = noBanco(de) ? para : de
      som.clique()
      salvar({ ...prancheta, banco: bancoIds.map((id) => (id === sai ? entra : id)) })
      setSelecionado(null)
      return
    }
    if (a >= 0 && b >= 0) {
      ;[ids[a], ids[b]] = [ids[b], ids[a]]
      aplicar(ids)
      return
    }
    if (a < 0 && b < 0) {
      setSelecionado(para)
      return
    }
    setTroca(a >= 0 ? { sai: de, entra: para } : { sai: para, entra: de })
    setSelecionado(null)
  }

  const clicar = (id: string) => {
    if (!selecionado) setSelecionado(id)
    else if (selecionado === id) setSelecionado(null)
    else trocar(selecionado, id)
  }

  const { peca, arrasto } = useArrastar(trocar)
  const pecaDaLista = (id: string) => peca(id, clicar, false)
  const pecaDoCampo = (id: string) => peca(id, clicar)

  // A troca preparada: a vaga e onde o reserva vai jogar (no Plano A, a do titular que sai)
  const idsComTroca = troca ? titulares.map((j) => (j.id === troca.sai ? troca.entra : j.id)) : null
  const jogadorSai = troca ? titulares.find((j) => j.id === troca.sai) : undefined
  const jogadorEntra = troca ? [...reservas, ...foraDaLista].find((j) => j.id === troca.entra) : undefined
  const vagaDaTroca = (() => {
    if (!troca || !idsComTroca) return null
    const novos = idsComTroca.map((id) => (id === troca.entra ? jogadorEntra : titulares.find((j) => j.id === id))).filter((j): j is JogadorPartida => j !== undefined)
    const alocados = plano === 0 ? FORMACOES[tatica.formacao].map((vaga, i) => ({ jogador: novos[i], vaga })) : realocarComOrdem(novos, FORMACOES[tatica.formacao], ordemDoPlano?.map((id) => (id === troca.sai ? troca.entra : id)))
    return alocados.find((x) => x.jogador?.id === troca.entra)?.vaga.posicao ?? null
  })()
  const nomeArrastado = arrasto ? elenco.find((j) => j.id === arrasto.id)?.nome ?? '' : ''

  const minhaForca = forcaDoTitular(titulares, prancheta.planos[0].formacao)

  return (
    <div className="space-y-4">
      <ForcaDoTitular minha={minhaForca} sigla={clube.sigla} rival={rival} />
      {travada && (
        <p role="alert" className="border-4 border-sombra bg-papel px-3 py-2 font-texto text-[14px] font-bold text-perigo-escuro">
          {travada}
        </p>
      )}
      {troca && jogadorSai && jogadorEntra && vagaDaTroca && idsComTroca && (
        <CompararTroca
          sai={jogadorSai}
          entra={jogadorEntra}
          vaga={vagaDaTroca}
          aoCancelar={() => setTroca(null)}
          aoConfirmar={() => {
            aplicar(idsComTroca)
            setTroca(null)
          }}
        />
      )}
      {arrasto && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 border-2 border-sombra bg-ouro-vivo px-2 py-0.5 font-texto text-[12px] font-extrabold text-sombra shadow-lg" style={{ left: arrasto.x, top: arrasto.y }} aria-hidden>
          {nomeCurto(nomeArrastado)}
        </div>
      )}
      <nav className="flex flex-wrap gap-1" role="tablist" aria-label="Planos">
        {NOME_PLANO.map((n, i) => (
          <button key={n} type="button" role="tab" aria-selected={plano === i} className="aba-pixel" onClick={() => setPlano(i)}>
            {n}
            {i === 0 ? ' (começa e treina)' : ''}
          </button>
        ))}
      </nav>
      <div className="grid gap-4 lg:grid-cols-[minmax(300px,430px)_1fr]">
        <section className="caixa-rpg" aria-label="Escalação">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 font-texto text-[14px] font-extrabold">
              Formação
              <select className="campo-pixel !py-1" value={tatica.formacao} onChange={(e) => mudarTatica({ formacao: e.target.value as Formacao })} aria-label="Formação do plano">
                {LISTA_FORMACOES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                    {clube.treino ? ` • treino ${treino.formacoes[f]}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="botao-pixel fantasma !px-2 !py-1 !text-[13px]"
              onClick={() => {
                salvar({ ...prancheta, titulares: null })
                setSelecionado(null)
              }}
            >
              <RotateCcw size={12} strokeWidth={3} /> Auto-escalar
            </button>
          </div>
          <CampinhoTatico titulares={titulares} tatica={tatica} planoA={plano === 0} ordem={ordemDoPlano} selecionado={selecionado} peca={pecaDoCampo} arrastando={arrasto?.id ?? null} />
          <p className="mt-1 font-texto text-[12px] text-apagado">
            {plano === 0
              ? 'Clique num jogador para ver a ficha e em outro para trocar os dois, ou arraste um até o outro (nas listas, pela alça ⋮ no celular). Titular por reserva mostra a comparação antes de valer. O número é a força NA VAGA: borda azul = competente, amarela = improvisado, vermelha = fora de posição.'
              : 'Nos planos B e C jogam os mesmos 11 do Plano A: troque dois titulares para mudar a vaga de cada um só neste plano.'}
          </p>
          {escolhido && (
            <div className="mt-2">
              <PainelDoJogador linha={escolhido} olheiro={clube.arquetipo === 'olheiro'} semVirada={semVirada} aoFechar={() => setSelecionado(null)} dica="Clique em outro jogador (no campinho ou na lista), ou arraste, para trocar os dois de lugar." />
            </div>
          )}
          {cansados.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 border-2 border-ouro bg-ouro/10 px-2 py-1.5 font-texto text-[13px]" role="status">
              <BatteryLow size={16} strokeWidth={2.5} className="shrink-0 text-ouro" aria-hidden />
              <span className="min-w-0 flex-1">
                <strong>{cansados.length === 1 ? '1 titular cansado' : `${cansados.length} titulares cansados`}</strong> (abaixo de {ENERGIA_PARA_POUPAR} de energia: rendem menos e não recuperam tudo até a próxima rodada).
                {poupar && poupar.trocas.length === 0 && ' Sem reserva descansado na mesma posição.'}
              </span>
              {poupar && poupar.trocas.length > 0 && (
                <button
                  type="button"
                  className="botao-pixel !px-2 !py-1 !text-[13px]"
                  title={poupar.trocas.map((t) => `${nomeCurto(t.sai.nome)} sai, ${nomeCurto(t.entra.nome)} entra`).join(' · ')}
                  onClick={() => aplicar([...(poupar.prancheta.titulares ?? [])])}
                >
                  Poupar cansados ({poupar.trocas.length})
                </button>
              )}
            </div>
          ) : (
            <p className="mt-2 flex items-center gap-2 border-2 border-sombra/40 px-2 py-1 font-texto text-[12px] text-apagado" role="status">
              <BatteryLow size={14} className="shrink-0" aria-hidden />
              <span className="flex-1">Ninguém cansado agora (o botão Poupar cansados aparece quando um titular fica abaixo de {ENERGIA_PARA_POUPAR} de energia).</span>
              <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[12px]" disabled>
                Poupar cansados
              </button>
            </p>
          )}
          <ListaDoElenco titulo="Titulares" linhas={linhasTitulares.map((l) => ({ ...l, energia: l.jogador.energia }))} selecionado={selecionado} aoClicar={clicar} peca={pecaDaLista} arrastando={arrasto?.id ?? null} comEnergia olheiro={clube.arquetipo === 'olheiro'} />
          <ListaDoElenco titulo="Banco" linhas={reservas.map((j) => ({ jogador: j, vaga: null, energia: j.energia }))} selecionado={selecionado} aoClicar={clicar} peca={pecaDaLista} arrastando={arrasto?.id ?? null} comEnergia olheiro={clube.arquetipo === 'olheiro'} />
          {foraDaLista.length > 0 ? (
            <ListaDoElenco titulo="Não relacionados" linhas={foraDaLista.map((j) => ({ jogador: j, vaga: null, energia: j.energia }))} selecionado={selecionado} aoClicar={clicar} peca={pecaDaLista} arrastando={arrasto?.id ?? null} comEnergia olheiro={clube.arquetipo === 'olheiro'} />
          ) : (
            <section aria-label="Não relacionados">
              <h3 className="titulo-pixel mt-3 text-[20px]">Não relacionados (0)</h3>
              <p className="font-texto text-[12px] text-apagado">Todos os disponíveis cabem nos 11 e nos 9 do banco. Com mais de 20 disponíveis, os outros aparecem aqui e trocam com o banco.</p>
            </section>
          )}
          {elenco.some((j) => j.indisponivel) && (
            <p className="mt-2 font-texto text-[12px] text-apagado">
              Fora por lesão ou suspensão: <strong>{elenco.filter((j) => j.indisponivel).map((j) => j.nome).join(', ')}</strong>
            </p>
          )}
          {avisos.length > 0 && (
            <section className="mt-3 border-t-4 border-sombra pt-2" aria-label="Departamento médico e cartões">
              <h3 className="titulo-pixel flex items-center gap-1 text-[20px]">
                <Cross size={14} className="text-perigo" /> DM e cartões
              </h3>
              <ul className="mt-1 space-y-1 font-texto text-[13px]">
                {avisos.map((a) => (
                  <li key={a.id} className={`flex flex-wrap items-center gap-x-1.5 border-2 px-1 py-0.5 ${a.fora ? 'border-perigo bg-perigo/10' : 'border-sombra bg-painel'}`}>
                    <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={a.posicao} realId={a.realId} /></span>
                    <span className="min-w-0 flex-1 truncate">{a.nome}</span>
                    <span className={`w-full text-[12px] ${a.fora ? 'font-extrabold text-perigo-escuro' : 'text-apagado'}`}>{a.texto}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 font-texto text-[12px] text-apagado">
                Lesionados e suspensos ficam fora do jogo valendo pontos: a vaga vai para o melhor disponível. A energia volta entre as rodadas pelo nível do CT &amp; DM.
              </p>
            </section>
          )}
          {daBase > 0 && (
            <p className="mt-2 flex items-start gap-1 font-texto text-[12px] text-ouro">
              <ShieldAlert size={14} className="shrink-0" /> {daBase} Garoto{daBase === 1 ? '' : 's'} da Base (OVR 50) completa{daBase === 1 ? '' : 'm'} o elenco: {elencoBase.length < DISPONIVEIS_PARA_JOGAR ? 'faltam jogadores para os 11 e o banco' : 'falta gente disponível (lesões e suspensões)'}. Contrate no Mercado para tapar o buraco.
            </p>
          )}
        </section>

        <div className="space-y-4">
          <section className="caixa-rpg space-y-3" aria-label="Instruções">
            <h2 className="titulo-pixel text-[24px] text-ouro">Instruções do {NOME_PLANO[plano]}</h2>
            <InstrucoesTaticas tatica={tatica} aoMudar={mudarTatica} treino={treino} />
          </section>
          <PainelPlanoDeJogo tatica={tatica} treino={clube.treino ? treino : null} ehPlanoA={plano === 0} estrategista={clube.arquetipo === 'estrategista'} />
          <section className="caixa-papel p-4" aria-label="Leitura do plano">
            <h2 className="titulo-pixel !text-[24px] !text-tinta">Leitura do plano</h2>
            <p className="font-texto text-[12px]">
              Seu time: passe {perfil.passe} • velocidade {perfil.velocidade} • jogo aéreo {perfil.aereo} • resistência {perfil.resistencia}
            </p>
            <ul className="mt-2 space-y-1 font-texto text-[14px]">
              <LinhaDoGasto gasto={leitura.energia} />
              {leitura.fortes.map((f) => (
                <li key={f}>✔ {f}</li>
              ))}
              {leitura.riscos.map((r) => (
                <li key={r} className="font-bold text-perigo-escuro">
                  ⚠ {r}
                </li>
              ))}
            </ul>
          </section>
          <Batedores prancheta={prancheta} jogadores={[...titulares, ...reservas]} aoMudar={salvar} />
          <Auxiliar prancheta={prancheta} aoMudar={salvar} treino={treino} />
          {rival && (
            <button
              type="button"
              className="botao-pixel verde w-full justify-center"
              onClick={() => {
                // Volta ao card do jogo ja no ultimo passo do passo a passo (Pronto), com os botoes de jogar
                try {
                  sessionStorage.setItem(`camisa:passo:prejogo:${rival.partidaId}`, 'pronto')
                } catch {
                  // sem sessionStorage: abre no passo que faltar
                }
                pedirFoco('proximo_jogo')
                navegar({ tela: 'sede', ligaId, aba: 'time' })
              }}
            >
              <CheckCircle2 size={14} strokeWidth={3} /> Estou pronto: voltar ao jogo contra o {rival.sigla}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function TelaPrancheta({ ligaId }: { ligaId: string }) {
  const { perfil } = useJogo()
  const { liga, clubes, jogadores, carregando, erro } = useDadosLiga(ligaId)
  const { fichas, erro: erroFichas } = useFichasReais()
  const clube = clubes.find((c) => perfil && c.donoId === perfil.id) ?? null
  const emTemporada = liga?.status === 'temporada'
  const { partidas } = usePartidas(ligaId, emTemporada && liga ? liga.temporadaAtual : null)
  // Competicao do proximo jogo: a suspensao e os pendurados sao os dela (item 41)
  const competicao = useMemo(() => (clube && emTemporada ? proximoJogo(partidas, clube.id)?.divisao : undefined), [clube, emTemporada, partidas])
  const rival = useMemo<RivalDaPrancheta | null>(() => {
    if (!clube || !fichas || !emTemporada) return null
    const jogo = proximoJogo(partidas, clube.id)
    if (!jogo) return null
    const rivalId = jogo.mandanteId === clube.id ? jogo.visitanteId : jogo.mandanteId
    const doRival = jogadores.filter((j) => j.clubeId === rivalId)
    const sigla = clubes.find((c) => c.id === rivalId)?.sigla
    if (!sigla || doRival.length === 0) return null
    return { partidaId: jogo.id, sigla, forca: forcaEstimadaDoRival(rivalId, doRival.map((j) => jogadorParaPartida(j, fichas, 'oficial', jogo.divisao))) }
  }, [clube, fichas, emTemporada, partidas, jogadores, clubes])
  const elenco = useMemo(
    () => (clube && fichas ? jogadores.filter((j) => j.clubeId === clube.id).map((j) => jogadorParaPartida(j, fichas, 'oficial', competicao)) : []),
    [clube, fichas, jogadores, competicao],
  )
  const avisos = useMemo<AvisoCondicao[]>(
    () =>
      clube
        ? jogadores
            .filter((j) => j.clubeId === clube.id)
            .flatMap((j) => {
              const c = condicaoNaCompeticao(j, competicao)
              const motivo = motivoFora(c)
              if (motivo) return [{ id: j.id, nome: j.nome, posicao: j.posicao, realId: j.realId, texto: motivo, fora: true }]
              if (c.amarelosAcumulados === REGRAS_CONDICAO.amarelosParaSuspensao - 1) return [{ id: j.id, nome: j.nome, posicao: j.posicao, realId: j.realId, texto: 'Pendurado: o próximo amarelo suspende', fora: false }]
              return []
            })
            .sort((a, b) => Number(b.fora) - Number(a.fora))
        : [],
    [clube, jogadores, competicao],
  )
  if (carregando || (!fichas && !erroFichas)) return <Carregando texto="Abrindo a prancheta" />
  if (erro || erroFichas || !liga || !clube) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg max-w-md text-center">
          <p className="mb-4 font-texto text-[16px]">{erro ?? erroFichas ?? 'Você não comanda um clube nesta liga.'}</p>
          <button type="button" className="botao-pixel" onClick={() => navegar({ tela: 'entrada' })}>
            Voltar
          </button>
        </div>
      </main>
    )
  }
  return (
    <div className="min-h-screen pb-16">
      <main className="mx-auto max-w-7xl space-y-4 px-3 py-5 sm:px-6">
        <header className="flex flex-wrap items-center gap-3">
          <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
            <ArrowLeft size={12} strokeWidth={3} /> Sede
          </button>
          <MarcaJogo className="hidden md:flex" />
          <h1 className="titulo-pixel text-[34px] text-ouro">Prancheta Tática — {clube.sigla}</h1>
          <span className="font-texto text-[12px] text-apagado">Tudo salvo na hora, para qualquer aparelho.</span>
          {liga.status !== 'lobby' && liga.status !== 'mercado' && (
            <span className="selo-pixel" title="Entrosamento: (valor − 50) ÷ 10 em tudo em campo. Sobe a cada jogo e cai a cada reforço que chega.">
              Entrosamento {clube.entrosamento} ({clube.entrosamento >= 50 ? '+' : '−'}{String(Math.abs(clube.entrosamento - 50) / 10).replace('.', ',')})
            </span>
          )}
          <button type="button" className="botao-pixel verde ml-auto" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
            <Play size={14} strokeWidth={3} /> Testar num amistoso
          </button>
        </header>
        <Conteudo clube={clube} elencoBase={elenco} avisos={avisos} semVirada={liga?.modo === 'copa'} rival={rival} ligaId={ligaId} />
      </main>
      <Tutor tela="prancheta" />
    </div>
  )
}
