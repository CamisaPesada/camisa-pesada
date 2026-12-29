// Palco do Leilao ao vivo (opcao A "Palco de TV", decisao do dono em 2026-12-16): o jogador sob
// holofote com o uniforme do clube de origem, cronometro e barra do tempo do servidor, lance atual
// gigante com o escudo de quem ganha, escudos dos interessados, botao de lance e feed ao lado.
// Lance automatico: o interessado deixa "cobrir ate $ X" (teto secreto) e o banco cobre sozinho.
import { Gavel, Zap } from 'lucide-react'
import { useState } from 'react'
import { BonecoPixel } from '../../../componentes/BonecoPixel'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { formatarDinheiro } from '../../../lib/formatacao'
import {
  aparenciaDoJogador,
  arredondarTeto,
  incrementoLance,
  MSG_MERCADO,
  segundosRestantes,
  TEMPO_MERCADO,
  tetoAutomaticoValido,
  UNIFORME_TREINO,
} from '../../../lib/mercado'
import type { Clube, Jogador, LanceLeilao, LeilaoMercado } from '../../../tipos/dominio'
import { PosicaoComLado } from '../../../componentes/SeloLado'
import { TracosNaLista } from '../../../componentes/SeloTracos'

export interface LanceDisponivel {
  valor: number
  /** Motivo para nao poder dar o lance agora; null = pode. */
  bloqueio: string | null
}

interface Props {
  leilao: LeilaoMercado
  jogador: Jogador | null
  /** Posicao do leilao na fila desta rodada (1 = primeiro) e o total. */
  numero: number
  total: number
  rodada: number
  clubesPorId: ReadonlyMap<string, Clube>
  meuClube: Clube
  agora: number
  /** Relogio inicial do leilao no ritmo da liga (item 29). */
  abertura?: number
  lances: LanceLeilao[]
  fila: Array<{ leilao: LeilaoMercado; jogador: Jogador | null }>
  lance: LanceDisponivel
  enviando: boolean
  aoDarLance: () => void
  /** Caixa total do clube (o lance so sai do caixa quando o martelo bate). */
  caixa: number
  caixaLivre: number
  reserva: number
  /** Relogio parado (Mercado pausado pelo criador): hora da pausa. */
  pausadaEm: string | null
  /** Meus tetos secretos de lance automatico: leilaoId -> teto. */
  meusAutomaticos: Readonly<Record<string, number>>
  aoDefinirTeto: (leilaoId: string, teto: number | null) => void
}

function relogio(segundos: number): string {
  return `00:${String(segundos).padStart(2, '0')}`
}

export function PalcoLeilao(p: Props) {
  const { leilao, jogador, clubesPorId, meuClube } = p
  const origem = jogador?.clubeId ? (clubesPorId.get(jogador.clubeId) ?? null) : null
  const lider = leilao.liderClubeId ? (clubesPorId.get(leilao.liderClubeId) ?? null) : null
  const segundos = segundosRestantes(leilao.terminaEm, p.agora, p.pausadaEm)
  const fracao = Math.min(1, segundos / (p.abertura ?? TEMPO_MERCADO.leilaoAbertura))
  const souInteressado = leilao.interessados.includes(meuClube.id)
  const lancesDeste = p.lances.filter((l) => l.leilaoId === leilao.id)
  const urgente = segundos <= TEMPO_MERCADO.martelo

  return (
    <section className="caixa-rpg" aria-label="Palco do Leilão">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="titulo-pixel flex items-center gap-2 text-[30px] text-ouro">
          <Gavel size={22} strokeWidth={3} /> Leilão ao vivo
        </h2>
        <span className="font-texto text-[15px] text-apagado">
          Leilão {p.numero} de {p.total} • Rodada de Mercado #{p.rodada}
        </span>
      </div>
      <div className="mt-3 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="caixa-rpg-escura relative overflow-hidden p-5 text-center">
          <div
            className={`titulo-pixel text-[44px] leading-none ${urgente ? 'text-perigo' : 'text-texto'}`}
            role="timer"
            aria-label={`${segundos} segundos para o martelo`}
          >
            {relogio(segundos)}
          </div>
          <div className="mx-auto mt-1 h-3 w-2/3 border-2 border-sombra bg-painel-2">
            <div className={`h-full ${urgente ? 'bg-perigo-vivo' : 'bg-ouro-vivo'}`} style={{ width: `${Math.round(fracao * 100)}%` }} />
          </div>

          <div className="mt-4 flex flex-col items-center justify-center gap-6 sm:flex-row sm:items-end sm:gap-10">
            <div className="flex flex-col items-center">
              <div className="relative">
                <div className="holofote-palco absolute -inset-x-10 -top-4 bottom-0 bg-ouro-vivo opacity-30" aria-hidden />
                <BonecoPixel
                  uniforme={origem?.uniformeTitular ?? UNIFORME_TREINO}
                  aparencia={aparenciaDoJogador(leilao.jogadorId)}
                  escala={4}
                  titulo={jogador?.nome}
                />
              </div>
              <div className="h-4 w-44 border-4 border-sombra bg-painel-2" />
            </div>
            <div className="text-center sm:text-left">
              <div className="titulo-pixel text-[40px] leading-none">{jogador?.nome ?? 'Jogador'}</div>
              {jogador && (
                <div className="font-texto text-[16px] text-apagado">
                  <PosicaoComLado posicao={jogador.posicao} realId={jogador.realId} /> • {jogador.idade} anos • {origem ? `ex-${origem.nome}` : 'livre'}
                </div>
              )}
              {jogador && meuClube.arquetipo === 'olheiro' && (
                <div className="mt-1" aria-label="Traços (visão do Olheiro)">
                  <TracosNaLista tracos={jogador.tracos} visao={{ revelado: true }} />
                </div>
              )}
              {jogador && (
                <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <span className="selo-pixel bg-ouro-vivo text-sombra">OVR {jogador.overall}</span>
                  <span className="selo-pixel">Preço Base {formatarDinheiro(jogador.precoBase)}</span>
                </div>
              )}
              <div className="mt-4 font-texto text-[14px] text-apagado">{lider ? 'LANCE ATUAL' : 'ABRE POR'}</div>
              <div className="flex items-center justify-center gap-3 sm:justify-start">
                {lider && <EscudoPixel escudo={lider.escudo} escala={2} titulo={lider.nome} />}
                <span className="titulo-pixel text-[44px] text-ouro" aria-live="polite">
                  {formatarDinheiro(leilao.lanceAtual)}
                </span>
              </div>
              <div className="font-texto text-[15px] font-extrabold">
                {lider ? `${lider.id === meuClube.id ? 'Você' : lider.nome} está ganhando` : `Ninguém deu lance: abre pelo Preço Base`}
              </div>
            </div>
          </div>

          <ul className="mt-5 flex flex-wrap items-center justify-center gap-3" aria-label="Interessados">
            {leilao.interessados.map((id) => {
              const c = clubesPorId.get(id)
              if (!c) return null
              const ganhando = id === leilao.liderClubeId
              return (
                <li key={id} className={`flex flex-col items-center border-4 p-1 ${ganhando ? 'border-ouro-escuro bg-ouro-vivo' : 'border-sombra bg-painel'}`}>
                  <EscudoPixel escudo={c.escudo} escala={2} titulo={c.nome} />
                  <span className={`font-texto text-[13px] font-extrabold ${ganhando ? 'text-sombra' : ''}`}>{c.sigla}</span>
                </li>
              )
            })}
          </ul>

          {souInteressado ? (
            <>
              <button
                type="button"
                className="botao-pixel verde grande mt-5"
                disabled={p.enviando || p.lance.bloqueio !== null}
                onClick={p.aoDarLance}
              >
                {lider ? `Dar lance +${formatarDinheiro(incrementoLance(meuClube.arquetipo))}` : 'Abrir o leilão'} ({formatarDinheiro(p.lance.valor)})
              </button>
              {p.lance.bloqueio && <p className="mt-2 font-texto text-[15px] font-extrabold text-celeste">{p.lance.bloqueio}</p>}
              <p className="mt-2 font-texto text-[15px] font-extrabold" aria-live="polite">
                {lider?.id === meuClube.id ? (
                  <>
                    Se o martelo bater agora, sobra <span className="text-gramado">{formatarDinheiro(p.caixa - leilao.lanceAtual)}</span> no caixa
                  </>
                ) : (
                  <>
                    Se este lance vencer, sobra <span className="text-gramado">{formatarDinheiro(p.caixa - p.lance.valor)}</span> no caixa
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="mt-5 font-texto text-[15px] font-extrabold text-apagado">Você não marcou este jogador: assista ao vivo.</p>
          )}
          {souInteressado && (
            <FormLanceAutomatico
              key={leilao.id}
              leilao={leilao}
              precoBase={jogador?.precoBase ?? leilao.lanceAtual}
              teto={p.meusAutomaticos[leilao.id] ?? null}
              enviando={p.enviando}
              aoDefinir={(teto) => p.aoDefinirTeto(leilao.id, teto)}
            />
          )}
          <p className="mt-2 font-texto text-[14px] text-apagado">
            Seu caixa livre: {formatarDinheiro(p.caixaLivre)} • reserva travada: {formatarDinheiro(p.reserva)}
          </p>
        </div>

        <aside className="caixa-rpg-escura p-3">
          <h3 className="titulo-pixel text-[22px]">Lances ao vivo</h3>
          {lancesDeste.length === 0 ? (
            <p className="mt-2 font-texto text-[14px] text-apagado">Ainda sem lances. O primeiro abre pelo Preço Base.</p>
          ) : (
            <ul className="mt-2 space-y-2" aria-label="Lances ao vivo">
              {lancesDeste.slice(0, 8).map((l, i) => {
                const c = clubesPorId.get(l.clubeId)
                return (
                  <li key={l.id} className={`flex items-center gap-2 border-2 border-sombra p-1 ${i === 0 ? 'bg-ouro-vivo text-sombra' : 'bg-painel'}`}>
                    {c && <EscudoPixel escudo={c.escudo} escala={1} titulo={c.nome} />}
                    <span className="font-texto text-[15px] font-extrabold">{c?.sigla ?? '???'}</span>
                    {l.automatico && (
                      <span className="flex items-center font-texto text-[12px]" title="Lance automático">
                        <Zap size={12} strokeWidth={3} aria-hidden />
                        auto
                      </span>
                    )}
                    <span className="ml-auto font-texto text-[15px]">{formatarDinheiro(l.valor)}</span>
                  </li>
                )
              })}
            </ul>
          )}
          <h3 className="titulo-pixel mt-4 text-[22px]">Próximos na fila</h3>
          {p.fila.length === 0 ? (
            <p className="mt-1 font-texto text-[14px] text-apagado">Este é o último leilão da rodada.</p>
          ) : (
            <ul className="mt-1 font-texto text-[14px] text-apagado">
              {p.fila.map(({ leilao: l, jogador: j }) => (
                <li key={l.id} className="py-0.5">
                  {l.ordem}. {j ? `${j.nome} • ${j.posicao} • OVR ${j.overall}` : 'Jogador'}
                  {l.interessados.includes(meuClube.id) && (
                    <FormLanceAutomatico
                      leilao={l}
                      precoBase={j?.precoBase ?? l.lanceAtual}
                      teto={p.meusAutomaticos[l.id] ?? null}
                      enviando={p.enviando}
                      compacto
                      aoDefinir={(teto) => p.aoDefinirTeto(l.id, teto)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  )
}

/** "Cobrir ate $ X": o banco da os lances por voce pelo incremento minimo, ate o teto (secreto). */
function FormLanceAutomatico({
  leilao,
  precoBase,
  teto,
  enviando,
  compacto = false,
  aoDefinir,
}: {
  leilao: LeilaoMercado
  precoBase: number
  teto: number | null
  enviando: boolean
  compacto?: boolean
  aoDefinir: (teto: number | null) => void
}) {
  const sugestao = Math.max(precoBase, leilao.lanceAtual) + 2_000_000
  const [milhoes, setMilhoes] = useState(() => String(sugestao / 1_000_000).replace('.', ','))
  const valor = arredondarTeto(Math.round(Number(milhoes.replace(',', '.')) * 1_000_000) || 0)
  const valido = valor > 0 && tetoAutomaticoValido(leilao, precoBase, valor)
  if (teto !== null) {
    return (
      <div className={`flex flex-wrap items-center justify-center gap-2 ${compacto ? 'mt-1' : 'mt-3'}`}>
        <span className="flex items-center gap-1 font-texto text-[14px] font-extrabold text-celeste">
          <Zap size={14} strokeWidth={3} aria-hidden /> Lance automático: cobre até {formatarDinheiro(teto)}
        </span>
        <button type="button" className="botao-pixel fantasma !px-2 !py-1" disabled={enviando} onClick={() => aoDefinir(null)}>
          Desligar
        </button>
      </div>
    )
  }
  return (
    <form
      className={`flex flex-wrap items-center justify-center gap-2 ${compacto ? 'mt-1' : 'mt-3'}`}
      onSubmit={(e) => {
        e.preventDefault()
        if (valido) aoDefinir(valor)
      }}
    >
      <label className="flex items-center gap-1 font-texto text-[14px] font-extrabold">
        <Zap size={14} strokeWidth={3} aria-hidden /> Cobrir até $
        <input
          className="campo-pixel !w-20 !px-2 !py-1"
          inputMode="decimal"
          value={milhoes}
          onChange={(e) => setMilhoes(e.target.value)}
          aria-label={compacto ? 'Teto do lance automático deste leilão (em milhões)' : 'Teto do lance automático (em milhões)'}
        />
        M
      </label>
      <button type="submit" className="botao-pixel fantasma !px-2 !py-1" disabled={enviando || !valido} title={valido ? undefined : MSG_MERCADO.tetoInvalido}>
        Ligar lance automático
      </button>
    </form>
  )
}
