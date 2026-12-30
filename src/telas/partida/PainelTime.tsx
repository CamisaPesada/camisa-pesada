import { emOrdemDeCampo } from '../../lib/prancheta'
// Painel lateral da partida: os 11 em campo (nota, energia, cartoes), postura rapida, planos A/B/C,
// janela de substituicao / formacao (planos e cartas de grito ficam embaixo do campo, BarraDeComando).
import { ArrowRightLeft, ClipboardList, Hourglass, Repeat } from 'lucide-react'
import { useMemo, useState } from 'react'
import { resumoDoJogador } from '../../lib/resumoJogador'
import { Modal } from '../../componentes/Modal'
import { BALANCEAMENTO_MOTOR, forcaNaVaga, type EmCampoPublico, type Motor } from '../../lib/motor/partida'
import { NOME_POSTURA, POSTURAS } from '../../lib/motor/tatica'
import type { Comando, JogadorPartida, Lado } from '../../lib/motor/tipos'
import { LISTA_FORMACOES, type Formacao } from '../../lib/prancheta'
import { som } from '../../lib/som'
import { corEnergia, corNota } from './estilos'
import { PranchetaAoVivo } from './PranchetaAoVivo'
import { PosicaoComLado } from '../../componentes/SeloLado'

interface Props {
  motor: Motor
  lado: Lado
  comandar: (c: Comando) => string | null
  /** Pausa o relogio enquanto a janela de substituicao esta aberta. */
  aoAbrirTrocas: (aberta: boolean) => void
  avisar: (texto: string) => void
  /** Jogadores como a transmissao mostrou ate agora (sem o lance que ainda esta passando). */
  emCampoVisivel?: ReadonlyArray<Readonly<EmCampoPublico>>
  /** Os 11 do rival como a transmissao mostrou (botao "Rival", item 13 do teste dos amigos). */
  rivalVisivel?: ReadonlyArray<Readonly<EmCampoPublico>>
  siglaRival?: string
  /** Tocar no nome destaca o jogador na transmissao. */
  aoDestacar?: (id: string) => void
  /** Jogo pela Prancheta (amigos x amigos): o tecnico so assiste; o Auxiliar Tecnico comanda. */
  somenteLeitura?: boolean
  /** Fichas de todos os jogadores do jogo (Prancheta ao vivo). */
  fichas?: ReadonlyMap<string, JogadorPartida>
  /** O tecnico e o Olheiro: ve os tracos na hora (Prancheta ao vivo). */
  olheiro?: boolean
  semVirada?: boolean
}

/** Custo de trocar o plano com a bola rolando (auditoria INV-01/02): o mesmo do motor (mudarTatica). */
export function AvisoDeCusto({ motor, lado }: { motor: Motor; lado: Lado }) {
  const ajuste = motor.ajuste(lado)
  const C = BALANCEAMENTO_MOTOR.trocaDePlano
  if (ajuste)
    return (
      <p className="flex items-start gap-1 font-texto text-[12px] font-bold text-perigo-escuro" role="status">
        <Hourglass size={13} className="mt-0.5 shrink-0" /> Time se ajustando: −{String(ajuste.pontos).replace('.', ',')} em tudo até os {ajuste.ate}'.
      </p>
    )
  return (
    <p className="flex items-start gap-1 font-texto text-[12px] text-apagado">
      <Hourglass size={13} className="mt-0.5 shrink-0" /> Trocar plano ou formação com a bola rolando: −{C.pontos} em tudo por {C.minutos}' (no intervalo é de graça).
    </p>
  )
}

export function JanelaTrocas({ motor, lado, comandar, aberta, aoFechar, avisar }: { motor: Motor; lado: Lado; comandar: Props['comandar']; aberta: boolean; aoFechar: () => void; avisar: Props['avisar'] }) {
  const treino = motor.treino(lado)
  const [sai, setSai] = useState<string | null>(null)
  const [entra, setEntra] = useState<string | null>(null)
  const emCampo = emOrdemDeCampo(motor.emCampo(lado).filter((p) => !p.expulso))
  const banco = motor.banco(lado)
  const vagaSai = emCampo.find((p) => p.id === sai)?.vaga.posicao
  const confirmar = () => {
    if (!sai || !entra) return
    const motivo = comandar({ tipo: 'substituir', time: lado, sai, entra })
    if (motivo) {
      som.erro()
      avisar(motivo)
      return
    }
    som.confirmar()
    setSai(null)
    setEntra(null)
  }
  return (
    <Modal aberto={aberta} titulo="Substituir / Formação" aoFechar={aoFechar} largura="lg">
      <div className="space-y-3">
        <p className="font-texto text-[14px]">
          Trocas restantes: <b>{motor.substituicoesRestantes(lado)}</b> • paradas restantes: <b>{motor.paradasRestantes(lado)}</b> (no intervalo não gasta parada)
        </p>
        <label className="flex items-center gap-2 font-texto text-[14px] font-extrabold">
          Formação
          <select
            className="campo-pixel !py-1"
            value={motor.tatica(lado).formacao}
            onChange={(e) => comandar({ tipo: 'tatica', time: lado, tatica: { formacao: e.target.value as Formacao } })}
            aria-label="Formação ao vivo"
          >
            {LISTA_FORMACOES.map((f) => (
              <option key={f} value={f}>
                {f}
                {treino ? ` • treino ${treino.formacoes[f]}` : ''}
              </option>
            ))}
          </select>
        </label>
        <AvisoDeCusto motor={motor} lado={lado} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <h3 className="titulo-pixel text-[20px]">Sai</h3>
            <ul className="space-y-1" aria-label="Quem sai">
              {emCampo.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`flex w-full items-center gap-2 border-2 px-1 text-left font-texto text-[13px] ${sai === p.id ? 'border-perigo-vivo bg-[#ffd9d4] text-tinta' : 'border-sombra bg-painel'}`}
                    onClick={() => setSai(p.id)}
                    aria-pressed={sai === p.id}
                  >
                    <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={p.vaga.posicao} realId={p.realId} /></span>
                    <span className="truncate">{p.nome}</span>
                    {p.amarelos > 0 && <span className="inline-block h-3 w-2 bg-ouro-vivo" title="Amarelo" />}
                    <span className="ml-auto flex items-center gap-1">
                      <span className="h-2 w-10 border border-sombra bg-[var(--barra-vazia)]">
                        <span className={`block h-full ${corEnergia(p.energia)}`} style={{ width: `${p.energia}%` }} />
                      </span>
                      <span className="w-8 text-right">{p.energia}%</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="titulo-pixel text-[20px]">Entra</h3>
            {banco.length === 0 ? (
              <p className="font-texto text-[13px] text-apagado">Banco vazio.</p>
            ) : (
              <ul className="space-y-1" aria-label="Quem entra">
                {banco.map((j) => (
                  <li key={j.id}>
                    <button
                      type="button"
                      className={`flex w-full items-center gap-2 border-2 px-1 text-left font-texto text-[13px] ${entra === j.id ? 'border-gramado-vivo bg-[#d6f5d6] text-tinta' : 'border-sombra bg-painel'}`}
                      onClick={() => setEntra(j.id)}
                      aria-pressed={entra === j.id}
                    >
                      <span className="w-[4.75rem] shrink-0 font-extrabold"><PosicaoComLado posicao={j.posicao} realId={j.realId} /></span>
                      <span className="truncate">{j.nome}</span>
                      <span className="ml-auto font-extrabold" title={vagaSai ? `Força na vaga de ${vagaSai}` : 'Força na posição'}>
                        {Math.round(forcaNaVaga(j, vagaSai ?? j.posicao))}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="botao-pixel fantasma" onClick={aoFechar}>
            Voltar ao jogo
          </button>
          <button type="button" className="botao-pixel verde" disabled={!sai || !entra} onClick={confirmar}>
            <ArrowRightLeft size={14} strokeWidth={3} /> Confirmar troca
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** Os 11 do rival (item 13): posicao, OVR, nome, gols, cartoes, nota e "cansado" (sem o numero da energia). */
function ListaDoRival({ jogadores, ovrs }: { jogadores: ReadonlyArray<Readonly<EmCampoPublico>>; ovrs: ReadonlyMap<string, number> }) {
  return (
    <ul className="mt-1 space-y-0.5" aria-label="Jogadores do rival em campo">
      {emOrdemDeCampo(jogadores).map((p) => (
        <li key={p.id} className={`flex items-center gap-1 font-texto text-[13px] ${p.expulso ? 'line-through opacity-60' : ''}`}>
          <span className="w-[4rem] shrink-0 text-[11px] font-extrabold text-apagado"><PosicaoComLado posicao={p.vaga.posicao} realId={p.realId} /></span>
          {ovrs.has(p.id) && <span className="w-6 shrink-0 border border-sombra bg-perigo/20 text-center text-[10px] font-extrabold">{ovrs.get(p.id)}</span>}
          <span className="min-w-0 flex-1 truncate">{p.nome}</span>
          {p.gols > 0 && <span title={`${p.gols} gol(s)`}>{'●'.repeat(Math.min(3, p.gols))}</span>}
          {p.amarelos > 0 && !p.expulso && <span className="inline-block h-3 w-2 bg-ouro-vivo" title="Amarelo: pendurado no jogo" />}
          {p.expulso && <span className="inline-block h-3 w-2 bg-perigo-vivo" title="Vermelho" />}
          {!p.expulso && p.energia < ENERGIA_CANSADO_RIVAL && (
            <span className="border border-sombra bg-ouro-vivo/40 px-1 text-[10px] font-extrabold" title="Cansado: rende menos e erra mais">
              cansado
            </span>
          )}
          <span className={`w-8 text-right ${corNota(p.nota)}`}>{p.nota.toFixed(1)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Abaixo disto o rival aparece como "cansado" (a mesma faixa amarela da barra de energia). */
const ENERGIA_CANSADO_RIVAL = 55

export function PainelTime({ motor, lado, comandar, aoAbrirTrocas, avisar, emCampoVisivel, rivalVisivel, siglaRival = 'Rival', aoDestacar, somenteLeitura = false, fichas, olheiro = false, semVirada = false }: Props) {
  const [trocas, setTrocas] = useState(false)
  const [prancheta, setPrancheta] = useState(false)
  const [verRival, setVerRival] = useState(false)
  // OVR ao lado do nome (item 36 do teste dos amigos), calculado uma vez por ficha
  const ovrs = useMemo(() => new Map([...(fichas?.values() ?? [])].map((j) => [j.id, resumoDoJogador(j.ficha, j.posicao).ovr])), [fichas])
  const tatica = motor.tatica(lado)
  // A lista segue a transmissao (o cartao e a nota aparecem quando o lance chega neles)
  const emCampo = emOrdemDeCampo(emCampoVisivel ?? motor.emCampo(lado))
  const fase = motor.estado().fase
  const abrir = (v: boolean) => {
    setTrocas(v)
    aoAbrirTrocas(v)
  }
  const abrirPrancheta = (v: boolean) => {
    setPrancheta(v)
    aoAbrirTrocas(v)
  }
  return (
    <aside className="caixa-rpg space-y-3" aria-label="Seu time em campo">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="titulo-pixel text-[22px] text-ouro">Em campo</h2>
          <span className="ml-auto flex gap-1" role="group" aria-label="Qual time ver">
            <button type="button" className="aba-pixel !px-2 !py-0.5 !text-[12px]" aria-pressed={!verRival} onClick={() => setVerRival(false)}>
              Meu time
            </button>
            <button type="button" className="aba-pixel !px-2 !py-0.5 !text-[12px]" aria-pressed={verRival} onClick={() => setVerRival(true)} title="Os 11 do rival: posição, nota, cartões e quem está cansado (a tática dele o auxiliar lê olhando o jogo)">
              {siglaRival}
            </button>
          </span>
        </div>
        {verRival && <ListaDoRival jogadores={rivalVisivel ?? motor.emCampo(lado === 0 ? 1 : 0)} ovrs={ovrs} />}
        <ul className={`mt-1 space-y-0.5 ${verRival ? 'hidden' : ''}`} aria-label="Jogadores em campo">
          {emCampo.map((p) => (
            <li key={p.id} className={`flex items-center gap-1 font-texto text-[13px] ${p.expulso ? 'line-through opacity-60' : ''}`}>
              <span className="w-[4rem] shrink-0 text-[11px] font-extrabold text-apagado"><PosicaoComLado posicao={p.vaga.posicao} realId={p.realId} /></span>
              {ovrs.has(p.id) && (
                <span className="w-6 shrink-0 border border-sombra bg-ouro-vivo/30 text-center text-[10px] font-extrabold" title={`OVR ${ovrs.get(p.id)}`} aria-label={`OVR ${ovrs.get(p.id)}`}>
                  {ovrs.get(p.id)}
                </span>
              )}
              {aoDestacar && !p.expulso ? (
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left underline decoration-dotted underline-offset-2 hover:text-ouro"
                  title="Mostrar em campo"
                  aria-label={`Mostrar ${p.nome} em campo`}
                  onClick={() => aoDestacar(p.id)}
                >
                  {p.nome}
                </button>
              ) : (
                <span className="min-w-0 flex-1 truncate">{p.nome}</span>
              )}
              {p.gols > 0 && <span title={`${p.gols} gol(s)`}>{'●'.repeat(Math.min(3, p.gols))}</span>}
              {p.amarelos > 0 && !p.expulso && <span className="inline-block h-3 w-2 bg-ouro-vivo" title="Amarelo" />}
              {p.enjoado && (
                <span className="rounded border border-sombra bg-[#7ed04a] px-1 text-[10px] font-extrabold text-[#102a08]" title="Passou mal no churrasco: perdeu energia e cansa mais rápido. Troque!">
                  enjoado
                </span>
              )}
              {p.expulso && <span className="inline-block h-3 w-2 bg-perigo-vivo" title="Vermelho" />}
              <span className={`w-8 text-right ${corNota(p.nota)}`}>{p.nota.toFixed(1)}</span>
              <span className="h-2 w-10 border border-sombra bg-[var(--barra-vazia)]" title={`Energia ${p.energia}%`}>
                <span className={`block h-full ${corEnergia(p.energia)}`} style={{ width: `${p.energia}%` }} />
              </span>
            </li>
          ))}
        </ul>
        {!somenteLeitura && fichas && (
          <button type="button" className="botao-pixel verde mt-2 w-full" onClick={() => abrirPrancheta(true)} disabled={fase === 'encerrada' || fase === 'penaltis'} title="Instruções, posições, trocas e batedores só para este jogo (pausa a partida)">
            <ClipboardList size={14} strokeWidth={3} /> Prancheta ao vivo
          </button>
        )}
        {!somenteLeitura && (
          <button type="button" className="botao-pixel azul mt-2 w-full" onClick={() => abrir(true)} disabled={fase === 'encerrada' || fase === 'penaltis'}>
            <Repeat size={14} strokeWidth={3} /> Substituir / Formação ({motor.substituicoesRestantes(lado)})
          </button>
        )}
      </div>
      {somenteLeitura && (
        <p className="border-4 border-dashed border-sombra p-2 font-texto text-[13px]">
          Jogo pela Prancheta: o seu Auxiliar Técnico comanda (troca quem cansou e muda de plano pelas regras dele). Agora: {tatica.formacao} • {NOME_POSTURA[tatica.postura]}
        </p>
      )}
      {!somenteLeitura && (
        <>

      <div>
        <h3 className="font-texto text-[14px] font-extrabold">Postura</h3>
        <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Postura ao vivo">
          {POSTURAS.map((p) => (
            <button
              key={p}
              type="button"
              className="aba-pixel !px-2 !text-[12px]"
              aria-pressed={tatica.postura === p}
              onClick={() => {
                som.clique()
                comandar({ tipo: 'tatica', time: lado, tatica: { postura: p } })
              }}
            >
              {NOME_POSTURA[p]}
            </button>
          ))}
        </div>
      </div>

      <p className="font-texto text-[12px] text-apagado">
        Agora: {tatica.formacao} • {NOME_POSTURA[tatica.postura]}. Planos e cartas de grito ficam embaixo do campo.
      </p>
      <JanelaTrocas motor={motor} lado={lado} comandar={comandar} aberta={trocas} aoFechar={() => abrir(false)} avisar={avisar} />
      {fichas && <PranchetaAoVivo motor={motor} lado={lado} fichas={fichas} comandar={comandar} avisar={avisar} aberta={prancheta} aoFechar={() => abrirPrancheta(false)} olheiro={olheiro} semVirada={semVirada} />}
        </>
      )}
    </aside>
  )
}
