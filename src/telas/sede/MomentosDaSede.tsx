// Momentos de RPG da Sede (pedido do dono em 2026-12-28, depois da auditoria de experiencia): barra de
// efeitos ativos, "Resultado da rodada" com os numeros subindo, "Subiu de nivel!" na virada e as
// conquistas do tecnico. So mostram o que o jogo ja tem (regras em lib/rpg.ts); nada muda no jogo.
import { FaixaDoCard } from '../../componentes/FaixaDoCard'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  BatteryLow,
  Construction,
  Crown,
  Flame,
  HeartPulse,
  Landmark,
  Link2,
  Lock,
  OctagonX,
  Shirt,
  Smile,
  Sparkles,
  Square,
  TrendingDown,
  type LucideIcon,
} from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { BarraPixel } from '../../componentes/BarraPixel'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { FogosPixel } from '../../componentes/FogosPixel'
import { RetratoTutor } from '../../componentes/Tutor'
import { TrilhaDaRodada } from '../../componentes/RodadaEmAndamento'
import { pedirFoco } from '../../contexto/useFocoPedido'
import { useConquistas, useFotoDaSede } from '../../contexto/useMemoriaDaSede'
import { formatarDinheiro } from '../../lib/formatacao'
import { CONQUISTAS, FRASES_POS_JOGO, conquistasDoTecnico, efeitosAtivos, frasePelaSeed, type EfeitoAtivo, type Evolucao, type ResumoDaRodada } from '../../lib/rpg'
import { som } from '../../lib/som'
import type { Clube, Jogador, LigaResumo, Partida, Trofeu } from '../../tipos/dominio'

const ICONES: Readonly<Record<EfeitoAtivo['icone'], LucideIcon>> = {
  moral: Smile,
  entrosamento: Link2,
  manto: Shirt,
  pressao: Flame,
  dm: HeartPulse,
  suspenso: OctagonX,
  pendurado: Square,
  cansado: BatteryLow,
  vermelho: TrendingDown,
  banco: Landmark,
  obra: Construction,
}

const COR_TOM: Readonly<Record<EfeitoAtivo['tom'], string>> = {
  bom: 'border-gramado-escuro bg-gramado-vivo/25',
  ruim: 'border-perigo-escuro bg-perigo-vivo/20',
  neutro: 'border-ouro-escuro bg-ouro/20',
}

/** Efeitos valendo agora, como os icones de status de um RPG: toque para ver o numero e a duracao. */
export function BarraDeEfeitos({ clube, elenco, liga, partidas }: { clube: Clube; elenco: readonly Jogador[]; liga: LigaResumo; partidas: readonly Partida[] }) {
  const efeitos = useMemo(() => efeitosAtivos(clube, elenco, liga, partidas), [clube, elenco, liga, partidas])
  const [aberto, setAberto] = useState<string | null>(null)
  if (!efeitos.length) return null
  const escolhido = efeitos.find((e) => e.id === aberto) ?? null
  return (
    <div className="mb-3" aria-label="Efeitos ativos">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 flex items-center gap-1 font-texto text-[12px] font-extrabold text-apagado">
          <Sparkles size={12} aria-hidden /> Efeitos ativos
        </span>
        {efeitos.map((e, i) => {
          const Icone = ICONES[e.icone]
          return (
            <button
              key={e.id}
              type="button"
              style={{ animationDelay: `${i * 60}ms` }}
              className={`entrar-devagar flex items-center gap-1 rounded border-2 px-1.5 py-0.5 font-texto text-[12px] font-bold ${COR_TOM[e.tom]} ${aberto === e.id ? 'ring-2 ring-ouro' : ''}`}
              aria-pressed={aberto === e.id}
              title={`${e.nome}: ${e.efeito}. ${e.duracao}.`}
              onClick={() => setAberto(aberto === e.id ? null : e.id)}
            >
              <Icone size={13} strokeWidth={2.5} aria-hidden />
              {e.nome}
            </button>
          )
        })}
      </div>
      {escolhido && (
        <p className="mt-1.5 font-texto text-[13px]" data-teste="efeito-aberto">
          <span className="font-extrabold">{escolhido.nome}:</span> {escolhido.efeito}. <span className="text-apagado">{escolhido.duracao}.</span>
        </p>
      )}
    </div>
  )
}

const semMovimento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Numero que conta ate o valor (0,9 s), como o dinheiro entrando no fim da batalha. */
function NumeroQueSobe({ para, formatar }: { para: number; formatar: (n: number) => string }) {
  const [mostrado, setMostrado] = useState(() => (semMovimento() ? para : 0))
  const alvo = useRef(para)
  useEffect(() => {
    alvo.current = para
    if (semMovimento()) return
    const inicio = performance.now()
    let quadro = 0
    const passo = (t: number) => {
      const p = Math.min(1, (t - inicio) / 900)
      setMostrado(Math.round(alvo.current * (1 - (1 - p) ** 3)))
      if (p < 1) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [para])
  return <>{formatar(mostrado)}</>
}

const NOME_RESULTADO = { vitoria: 'VITÓRIA', empate: 'EMPATE', derrota: 'DERROTA' } as const
const COR_RESULTADO = { vitoria: 'bg-gramado-vivo text-sombra', empate: 'bg-ouro-vivo text-sombra', derrota: 'bg-perigo-vivo text-white' } as const

function Mudanca({ rotulo, de, para }: { rotulo: string; de: number; para: number }) {
  const d = para - de
  return (
    <div className="flex flex-col gap-1 border-2 border-borda p-2">
      <span className="font-texto text-[12px] font-extrabold text-apagado">{rotulo}</span>
      <span className="flex items-center gap-2">
        <BarraPixel valor={para} largura={90} />
        <span className="font-titulo text-[20px] leading-none">{para}</span>
        {d !== 0 && <span className={`subir-numero font-texto text-[13px] font-extrabold ${d > 0 ? 'text-gramado' : 'text-perigo'}`}>{d > 0 ? `+${d}` : d}</span>}
      </span>
    </div>
  )
}

function CardResultadoDaRodada({ resumo, clube, clubes, aoSeguir }: { resumo: ResumoDaRodada; clube: Clube; clubes: readonly Clube[]; aoSeguir: () => void }) {
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const ultimo = resumo.jogos[resumo.jogos.length - 1]
  const [posAntes, posAgora] = resumo.posicao
  const subiu = posAntes !== null && posAgora !== null ? posAntes - posAgora : 0
  // Cada torneio com a sua contagem (pedido do dono em 2026-12-29): nada de numero do calendario na tela
  const titulo = resumo.jogos.length === 0 ? 'Seu clube folgou nesta semana' : resumo.jogos.length === 1 ? `${resumo.jogos[0].rotulo} encerrada` : `${resumo.jogos.length} jogos desde a sua última visita`
  return (
    <section className="caixa-rpg entrar-devagar space-y-3 !border-ouro-escuro" aria-label="Resultado da rodada">
      <FaixaDoCard icone={Award} cor="ouro" titulo={titulo} />
      <TrilhaDaRodada etapa="resultado" meuPlacar={ultimo ? `${ultimo.golsPro} x ${ultimo.golsContra}` : null} semMeuJogo={resumo.jogos.length === 0} />
      {resumo.jogos.length > 0 && (
        // Uma grade so para todos os jogos: selo, escudos e placar ficam nas mesmas colunas (alinhados um embaixo do outro)
        <div className="mx-auto grid w-fit grid-cols-[auto_auto_auto_auto] items-center justify-items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_auto_auto_auto_auto]">
          {resumo.jogos.map((j) => {
            const rival = porId.get(j.rivalId)
            return (
              <Fragment key={j.partida.id}>
                <span className={`selo-pixel justify-self-end !text-[13px] ${COR_RESULTADO[j.resultado]}`}>{NOME_RESULTADO[j.resultado]}</span>
                <EscudoPixel escudo={clube.escudo} escala={2} titulo={clube.nome} />
                <span className="titulo-pixel whitespace-nowrap text-center text-[30px] tabular-nums">
                  {j.golsPro} x {j.golsContra}
                </span>
                {rival ? <EscudoPixel escudo={rival.escudo} escala={2} titulo={rival.nome} /> : <span />}
                <span className="col-span-4 -mt-1 font-texto text-[13px] text-apagado sm:col-span-1 sm:mt-0 sm:justify-self-start">
                  {resumo.jogos.length > 1 ? `${j.rotulo} • ` : ''}
                  {j.emCasa ? 'em casa' : 'fora'} contra o {rival?.sigla ?? 'rival'}
                </span>
              </Fragment>
            )
          })}
        </div>
      )}
      {resumo.jogos.length === 0 && <p className="text-center font-texto text-[14px] text-apagado">O seu clube não jogou: os números abaixo são do resto da rodada (cota, salários e negócios).</p>}
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="flex flex-col gap-1 border-2 border-borda p-2">
          <span className="font-texto text-[12px] font-extrabold text-apagado">Caixa</span>
          <span className={`font-titulo text-[20px] leading-none ${resumo.caixa >= 0 ? 'text-gramado' : 'text-perigo'}`}>
            <NumeroQueSobe para={resumo.caixa} formatar={(n) => `${n >= 0 ? '+' : '-'}${formatarDinheiro(Math.abs(n))}`} />
          </span>
        </div>
        <Mudanca rotulo="Moral" de={resumo.moral[0]} para={resumo.moral[1]} />
        <Mudanca rotulo="Entrosamento" de={resumo.entrosamento[0]} para={resumo.entrosamento[1]} />
        <div className="flex flex-col gap-1 border-2 border-borda p-2">
          <span className="font-texto text-[12px] font-extrabold text-apagado">Na tabela</span>
          <span className="flex items-center gap-1 font-titulo text-[20px] leading-none">
            {posAgora ? <>{posAgora}<span className="font-texto text-[13px] font-extrabold">º lugar</span></> : '—'}
            {subiu > 0 && (
              <span className="subir-numero flex items-center font-texto text-[13px] font-extrabold text-gramado">
                <ArrowUp size={14} strokeWidth={3} /> {subiu}
              </span>
            )}
            {subiu < 0 && (
              <span className="subir-numero flex items-center font-texto text-[13px] font-extrabold text-perigo">
                <ArrowDown size={14} strokeWidth={3} /> {-subiu}
              </span>
            )}
          </span>
        </div>
      </div>
      {ultimo && (
        <div className="flex items-center gap-3">
          <span className="shrink-0">
            <RetratoTutor escala={1} />
          </span>
          <p className="balao-pixel font-texto text-[14px] italic">“{frasePelaSeed(ultimo.partida.seed, FRASES_POS_JOGO[ultimo.resultado])}” — Eurico</p>
        </div>
      )}
      <p className="font-texto text-[12px] text-apagado">O caixa soma tudo desde a sua última visita (jogo, salários, compras e vendas).</p>
      <button
        type="button"
        className="botao-pixel verde"
        onClick={() => {
          aoSeguir()
          pedirFoco('proximo_jogo')
        }}
      >
        Preparar o próximo jogo <ArrowRight size={14} strokeWidth={3} />
      </button>
    </section>
  )
}

function CardSubiuDeNivel({ evolucao, clube, temporada, aoSeguir }: { evolucao: readonly Evolucao[]; clube: Clube; temporada: number; aoSeguir: () => void }) {
  const subiram = evolucao.filter((e) => e.depois > e.antes)
  const cairam = evolucao.filter((e) => e.depois < e.antes)
  useEffect(() => {
    if (subiram.length) som.confirmar()
  }, [subiram.length])
  return (
    <section className="caixa-rpg entrar-devagar space-y-3 !border-ouro-escuro" aria-label="Subiu de nível">
      {subiram.length > 0 && <FogosPixel cores={clube.uniformeTitular.cores} semente={temporada} />}
      <h3 className="titulo-pixel flex items-center gap-2 text-[30px] text-ouro">
        <Crown size={20} /> SUBIU DE NÍVEL!
      </h3>
      <p className="font-texto text-[14px]">Temporada {temporada}: o elenco treinou, jogou e envelheceu um ano. Todos os atributos andam junto com o OVR.</p>
      {subiram.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Quem evoluiu">
          {subiram.map((e, i) => (
            <li key={e.id} className="entrar-devagar flex items-center gap-2 border-2 border-gramado-escuro bg-gramado-vivo/15 px-2 py-1" style={{ animationDelay: `${Math.min(i, 10) * 80}ms` }}>
              <span className="selo-pixel !bg-gramado-vivo !text-sombra">{e.posicao}</span>
              <span className="min-w-0 flex-1 truncate font-texto text-[14px] font-bold">{e.nome}</span>
              <span className="font-texto text-[12px] text-apagado">{e.idade} anos</span>
              <span className="font-titulo text-[20px] leading-none">
                {e.antes} → {e.depois}
              </span>
              <span className="font-texto text-[13px] font-extrabold text-gramado">+{e.depois - e.antes}</span>
            </li>
          ))}
        </ul>
      )}
      {cairam.length > 0 && (
        <div className="space-y-1">
          <p className="font-texto text-[13px] font-extrabold text-apagado">O tempo pesou para os veteranos:</p>
          <ul className="flex flex-wrap gap-2">
            {cairam.map((e) => (
              <li key={e.id} className="border-2 border-perigo-escuro bg-perigo-vivo/10 px-2 py-0.5 font-texto text-[13px]">
                {e.posicao} {e.nome} ({e.idade}) {e.antes} → {e.depois} <span className="font-extrabold text-perigo">{e.depois - e.antes}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" className="botao-pixel verde" aria-label="Fechar a evolução do elenco" onClick={aoSeguir}>
        Seguir
      </button>
    </section>
  )
}

/** "Resultado da rodada" e "Subiu de nivel" no alto da aba 1, comparando com a ultima visita. */
export function MomentosDaRodada({ liga, clube, clubes, elenco, partidas, posicao }: { liga: LigaResumo; clube: Clube; clubes: readonly Clube[]; elenco: readonly Jogador[]; partidas: readonly Partida[]; posicao: number | null }) {
  const { resumo, evolucao, guardar } = useFotoDaSede(liga, clube, elenco, partidas, posicao)
  // Nada para contar (rodada sem jogo do clube e sem mudanca, ou virada sem ninguem mudar): so guarda
  const vazio = (resumo && resumo.jogos.length === 0 && resumo.caixa === 0 && resumo.moral[0] === resumo.moral[1]) || (evolucao && evolucao.length === 0)
  useEffect(() => {
    if (vazio) guardar()
  })
  if (vazio) return null
  if (evolucao) return <CardSubiuDeNivel evolucao={evolucao} clube={clube} temporada={liga.temporadaAtual} aoSeguir={guardar} />
  if (resumo) return <CardResultadoDaRodada resumo={resumo} clube={clube} clubes={clubes} aoSeguir={guardar} />
  return null
}

/** Conquistas do tecnico (titulos de RPG, so enfeite) no cartao do clube. A estante abre todas (item 39):
 *  as ganhas em dourado e as que faltam em silhueta com o que e preciso para ganhar. */
export function ConquistasDoTecnico({ liga, clube, clubes, partidas, trofeus }: { liga: LigaResumo; clube: Clube; clubes: readonly Clube[]; partidas: readonly Partida[]; trofeus: readonly Trofeu[] }) {
  const calculadas = useMemo(() => conquistasDoTecnico(clube.id, trofeus, partidas, clubes), [clube.id, trofeus, partidas, clubes])
  const todas = useConquistas(liga.id, clube.id, calculadas)
  const ganhas = new Set(todas)
  const ids = Object.keys(CONQUISTAS)
  return (
    <div className="w-full text-left" aria-label="Conquistas do técnico">
      <p className="mb-1 flex items-center gap-1 font-texto text-[12px] font-extrabold text-apagado">
        <Award size={12} aria-hidden /> Conquistas ({todas.length}/{ids.length})
      </p>
      {todas.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {todas.map((id) => (
            <li key={id} className="flex items-center gap-1 rounded border-2 border-ouro-escuro bg-ouro/20 px-1.5 py-0.5 font-texto text-[12px] font-bold" title={CONQUISTAS[id].descricao}>
              <Award size={11} strokeWidth={3} className="text-ouro" aria-hidden /> {CONQUISTAS[id].nome}
            </li>
          ))}
        </ul>
      )}
      <details className="mt-1">
        <summary className="cursor-pointer font-texto text-[12px] font-extrabold text-celeste">
          Abrir a estante{todas.length < ids.length ? ` (faltam ${ids.length - todas.length})` : ''}
        </summary>
        <ul className="mt-1 grid gap-1 sm:grid-cols-2">
          {ids.map((id) => {
            const tem = ganhas.has(id)
            return (
              <li
                key={id}
                className={`flex items-start gap-2 border-2 px-2 py-1 font-texto text-[12px] ${tem ? 'border-ouro-escuro bg-ouro/20' : 'border-dashed border-borda bg-painel-2 text-apagado'}`}
              >
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 ${tem ? 'border-ouro-escuro bg-ouro text-sombra' : 'border-borda bg-painel'}`} aria-hidden>
                  {tem ? <Award size={12} strokeWidth={3} /> : <Lock size={11} strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className={`block font-extrabold ${tem ? 'text-texto' : ''}`}>{tem ? CONQUISTAS[id].nome : `${CONQUISTAS[id].nome} (falta)`}</span>
                  <span className="block leading-tight">{CONQUISTAS[id].descricao}</span>
                </span>
              </li>
            )
          })}
        </ul>
      </details>
    </div>
  )
}
