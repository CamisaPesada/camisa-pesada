// Painel lateral da partida: os 11 em campo (nota, energia, cartoes), postura rapida, planos A/B/C,
// cartas de grito tatico e a janela de substituicao / formacao.
import { ArrowRightLeft, ClipboardList, Hourglass, Megaphone, Repeat } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '../../componentes/Modal'
import { NOME_PLANO } from '../../lib/motor/amistoso'
import { BALANCEAMENTO_MOTOR, EFEITO_CARTA, NOME_CARTA, forcaNaVaga, type EmCampoPublico, type Motor } from '../../lib/motor/partida'
import { dominioDoPlano, pontosDoTreino } from '../../lib/motor/planoDeJogo'
import { NOME_POSTURA, POSTURAS, type Tatica } from '../../lib/motor/tatica'

const sinalPts = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n * 10) / 10).toString().replace('.', ',')}`
import type { CartaTatica, Comando, JogadorPartida, Lado } from '../../lib/motor/tipos'
import { LISTA_FORMACOES, type Formacao } from '../../lib/prancheta'
import { som } from '../../lib/som'
import { corEnergia, corNota } from './estilos'
import { PranchetaAoVivo } from './PranchetaAoVivo'
import { PosicaoComLado } from '../../componentes/SeloLado'

const CARTAS: readonly CartaTatica[] = ['blitz', 'cera', 'chuveirinho', 'anular_craque']

interface Props {
  motor: Motor
  lado: Lado
  comandar: (c: Comando) => string | null
  /** Pausa o relogio enquanto a janela de substituicao esta aberta. */
  aoAbrirTrocas: (aberta: boolean) => void
  avisar: (texto: string) => void
  /** Jogadores como a transmissao mostrou ate agora (sem o lance que ainda esta passando). */
  emCampoVisivel?: ReadonlyArray<Readonly<EmCampoPublico>>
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
function AvisoDeCusto({ motor, lado }: { motor: Motor; lado: Lado }) {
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
      <Hourglass size={13} className="mt-0.5 shrink-0" /> Trocar plano ou formação com a bola rolando: −{C.pontos} em tudo por {C.minutos}' (no intervalo, metade).
    </p>
  )
}

const mesmoPlano = (a: Tatica, b: Tatica) => a.formacao === b.formacao && a.estilo === b.estilo && a.linha === b.linha && a.marcacao === b.marcacao && a.foco === b.foco

export function JanelaTrocas({ motor, lado, comandar, aberta, aoFechar, avisar }: { motor: Motor; lado: Lado; comandar: Props['comandar']; aberta: boolean; aoFechar: () => void; avisar: Props['avisar'] }) {
  const treino = motor.treino(lado)
  const [sai, setSai] = useState<string | null>(null)
  const [entra, setEntra] = useState<string | null>(null)
  const emCampo = motor.emCampo(lado).filter((p) => !p.expulso)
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

export function PainelTime({ motor, lado, comandar, aoAbrirTrocas, avisar, emCampoVisivel, aoDestacar, somenteLeitura = false, fichas, olheiro = false, semVirada = false }: Props) {
  const [trocas, setTrocas] = useState(false)
  const [prancheta, setPrancheta] = useState(false)
  const tatica = motor.tatica(lado)
  const planos = motor.planos(lado)
  const treino = motor.treino(lado)
  const [planoPedido, setPlanoPedido] = useState<number | null>(null)
  // A lista segue a transmissao (o cartao e a nota aparecem quando o lance chega neles)
  const emCampo = emCampoVisivel ?? motor.emCampo(lado)
  const fase = motor.estado().fase
  const rolando = fase === 'primeiro_tempo' || fase === 'segundo_tempo' || fase === 'prorrogacao_1' || fase === 'prorrogacao_2'
  const ativas = motor.cartasAtivas(lado)
  const minuto = motor.estado().minuto
  const abrir = (v: boolean) => {
    setTrocas(v)
    aoAbrirTrocas(v)
  }
  const abrirPrancheta = (v: boolean) => {
    setPrancheta(v)
    aoAbrirTrocas(v)
  }
  const usarCarta = (c: CartaTatica) => {
    const motivo = comandar({ tipo: 'carta', time: lado, carta: c })
    if (motivo) {
      som.erro()
      avisar(motivo)
    } else som.confirmar()
  }
  return (
    <aside className="caixa-rpg space-y-3" aria-label="Seu time em campo">
      <div>
        <h2 className="titulo-pixel text-[22px] text-ouro">Em campo</h2>
        <ul className="mt-1 space-y-0.5" aria-label="Jogadores em campo">
          {emCampo.map((p) => (
            <li key={p.id} className={`flex items-center gap-1 font-texto text-[13px] ${p.expulso ? 'line-through opacity-60' : ''}`}>
              <span className="w-[4rem] shrink-0 text-[11px] font-extrabold text-apagado"><PosicaoComLado posicao={p.vaga.posicao} realId={p.realId} /></span>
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

      <div>
        <h3 className="font-texto text-[14px] font-extrabold">Planos da prancheta</h3>
        <div className="mt-1 flex flex-wrap gap-1">
          {NOME_PLANO.map((n, i) => {
            const p = planos[i]
            if (!p) return null
            const ativo = mesmoPlano(p, tatica)
            const pts = pontosDoTreino(treino, p)
            return (
              <button
                key={n}
                type="button"
                aria-pressed={ativo}
                title={treino ? `Domínio ${dominioDoPlano(treino, p)}/100 (${sinalPts(pts)} em tudo)` : undefined}
                className={`botao-pixel !px-2 !py-1 !text-[12px] ${ativo ? 'verde' : 'fantasma'}`}
                onClick={() => {
                  if (ativo || somenteLeitura) return
                  // Com a bola rolando a troca custa: confirma antes (no intervalo e antes do apito vai direto)
                  if (rolando) setPlanoPedido(i)
                  else comandar({ tipo: 'plano', time: lado, plano: i })
                }}
              >
                {n}
                {treino && <span className="ml-1 font-texto text-[11px] opacity-80">{sinalPts(pts)}</span>}
              </button>
            )
          })}
        </div>
        {planoPedido !== null && planos[planoPedido] && (
          <div className="mt-1 space-y-1 border-2 border-sombra bg-papel p-2 font-texto text-[12px]" role="alertdialog" aria-label="Confirmar troca de plano">
            <p>
              Trocar para o <b>{NOME_PLANO[planoPedido]}</b> ({planos[planoPedido].formacao})? O time fica <b>−{BALANCEAMENTO_MOTOR.trocaDePlano.pontos} em tudo por {BALANCEAMENTO_MOTOR.trocaDePlano.minutos}'</b>
              {treino ? <> e joga com o treino do plano: <b>{sinalPts(pontosDoTreino(treino, planos[planoPedido]))}</b> (o Plano A é o mais treinado).</> : '.'}
            </p>
            <div className="flex gap-1">
              <button
                type="button"
                className="botao-pixel verde !px-2 !py-1 !text-[12px]"
                onClick={() => {
                  comandar({ tipo: 'plano', time: lado, plano: planoPedido })
                  setPlanoPedido(null)
                }}
              >
                Trocar
              </button>
              <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[12px]" onClick={() => setPlanoPedido(null)}>
                Cancelar
              </button>
            </div>
          </div>
        )}
        <p className="mt-1 font-texto text-[12px] text-apagado">
          Agora: {tatica.formacao} • {NOME_POSTURA[tatica.postura]}
        </p>
        <AvisoDeCusto motor={motor} lado={lado} />
      </div>

      <div>
        <h3 className="flex items-center gap-1 font-texto text-[14px] font-extrabold">
          <Megaphone size={14} /> Cartas de grito ({motor.cargasRestantes(lado)}/3 neste tempo)
        </h3>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {CARTAS.map((c) => {
            const ativa = ativas.find((a) => a.carta === c)
            return (
              <button
                key={c}
                type="button"
                className={`flex min-h-[54px] flex-col items-start border-4 p-1 text-left font-texto text-[12px] leading-tight ${ativa ? 'border-ouro-vivo bg-ouro-vivo text-sombra' : 'border-sombra bg-painel-2'}`}
                title={EFEITO_CARTA[c]}
                disabled={!rolando || !!ativa || motor.cargasRestantes(lado) <= 0}
                onClick={() => usarCarta(c)}
              >
                <span className="font-extrabold">{NOME_CARTA[c]}</span>
                <span>{ativa ? `Valendo: ${Math.max(0, ativa.ate - minuto + 1)}'` : 'Usar'}</span>
              </button>
            )
          })}
        </div>
      </div>
      <JanelaTrocas motor={motor} lado={lado} comandar={comandar} aberta={trocas} aoFechar={() => abrir(false)} avisar={avisar} />
      {fichas && <PranchetaAoVivo motor={motor} lado={lado} fichas={fichas} comandar={comandar} avisar={avisar} aberta={prancheta} aoFechar={() => abrirPrancheta(false)} olheiro={olheiro} semVirada={semVirada} />}
        </>
      )}
    </aside>
  )
}
