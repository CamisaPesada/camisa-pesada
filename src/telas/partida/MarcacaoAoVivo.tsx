// Marcacao individual da Prancheta ao vivo: o tecnico escolhe um jogador do rival para ser marcado de
// perto, quem marca (ou o automatico), se dobra a marcacao e se chega junto. Cada escolha mostra o
// ganho e o preco em numeros (os mesmos do motor, BALANCEAMENTO_MOTOR.marcacaoIndividual).
import { Crosshair, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { BALANCEAMENTO_MOTOR, forcaNaVaga, type Motor } from '../../lib/motor/partida'
import type { Comando, JogadorPartida, Lado } from '../../lib/motor/tipos'
import { resumoDoJogador } from '../../lib/resumoJogador'
import { PosicaoComLado } from '../../componentes/SeloLado'

const MI = BALANCEAMENTO_MOTOR.marcacaoIndividual
const pct = (fator: number) => `${Math.round(Math.abs(fator - 1) * 100)}%`

interface Props {
  motor: Motor
  lado: Lado
  fichas: ReadonlyMap<string, JogadorPartida>
  executar: (c: Comando, ok: string) => boolean
}

export function MarcacaoAoVivo({ motor, lado, fichas, executar }: Props) {
  const rival = (1 - lado) as Lado
  const atual = motor.marcacao(lado)
  const [alvo, setAlvo] = useState<string | null>(atual?.alvoId ?? null)
  const [marcador, setMarcador] = useState<string>(atual && atual.marcadores.length === 1 ? atual.marcadores[0] : '')
  const [dobrar, setDobrar] = useState(atual ? atual.marcadores.length > 1 : false)
  const [chegarJunto, setChegarJunto] = useState(atual?.chegarJunto ?? false)

  const rivais = motor
    .emCampo(rival)
    .filter((p) => !p.expulso && !p.lesionado && p.vaga.posicao !== 'GOL')
    .flatMap((p) => {
      const j = fichas.get(p.id)
      return j ? [{ p, j, forca: Math.round(forcaNaVaga(j, p.vaga.posicao)) }] : []
    })
    .sort((a, b) => b.forca - a.forca)
  const meus = motor
    .emCampo(lado)
    .filter((p) => !p.expulso && !p.lesionado && p.vaga.posicao !== 'GOL')
    .flatMap((p) => {
      const j = fichas.get(p.id)
      return j ? [{ p, j, marca: Math.round((j.ficha.marcacao + j.ficha.desarme) / 2) }] : []
    })
    .sort((a, b) => b.marca - a.marca)
  const nome = (id: string) => fichas.get(id)?.nome ?? ''

  const aplicar = () => {
    if (!alvo) return
    const jeito = [dobrar ? 'dobrada' : null, chegarJunto ? 'chegando junto' : null].filter(Boolean).join(', ')
    executar(
      { tipo: 'marcacao_individual', time: lado, alvoId: alvo, marcadorId: marcador || null, dobrar, chegarJunto },
      `Marcação individual em ${nome(alvo)}${jeito ? ` (${jeito})` : ''}.`,
    )
  }
  const tirar = () => {
    if (executar({ tipo: 'marcacao_individual', time: lado, alvoId: null }, 'Marcação individual desfeita: todos de volta à zona.')) {
      setAlvo(null)
      setMarcador('')
      setDobrar(false)
      setChegarJunto(false)
    }
  }

  return (
    <div className="space-y-2">
      <section className={`border-4 p-2 ${atual ? 'border-ouro-vivo' : 'border-sombra'}`} aria-label="Marcação valendo">
        {atual ? (
          <p className="flex items-start gap-1 font-texto text-[13px]">
            <Crosshair size={14} className="mt-0.5 shrink-0" />
            <span>
              <b>{atual.marcadores.map(nome).join(' e ')}</b> {atual.marcadores.length > 1 ? 'marcam' : 'marca'} <b>{nome(atual.alvoId)}</b> de perto
              {atual.chegarJunto ? ', chegando junto' : ''}.
            </span>
          </p>
        ) : (
          <p className="font-texto text-[13px] text-apagado">Sem marcação individual: todos marcam por zona.</p>
        )}
      </section>

      <fieldset className="space-y-1">
        <legend className="font-texto text-[13px] font-extrabold">Quem marcar de perto (do rival)</legend>
        <div className="grid gap-1 sm:grid-cols-2" role="radiogroup" aria-label="Jogador do rival">
          {rivais.map(({ p, j, forca }) => {
            const r = resumoDoJogador(j.ficha, j.posicao)
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={alvo === p.id}
                onClick={() => setAlvo(p.id)}
                className={`flex items-center gap-2 border-2 px-1.5 py-1 text-left font-texto text-[12px] ${alvo === p.id ? 'border-ouro-vivo bg-ouro-vivo/25' : 'border-sombra bg-papel'} text-tinta`}
              >
                <span className="w-[4.75rem] shrink-0 font-extrabold text-apagado"><PosicaoComLado posicao={p.vaga.posicao} realId={j.realId} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{j.nome}</span>
                  <span className="block truncate text-apagado">{r.naLista.map((a) => `${a.sigla} ${a.valor}`).join(' • ')}</span>
                </span>
                <span className="titulo-pixel text-[18px]">{forca}</span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1 font-texto text-[13px] font-extrabold">
        Quem marca
        <select className="campo-pixel !py-1" value={marcador} onChange={(e) => setMarcador(e.target.value)} aria-label="Marcador">
          <option value="">Automático (o melhor marcador perto dele)</option>
          {meus.map(({ p, j, marca }) => (
            <option key={p.id} value={p.id}>
              {j.nome} ({p.vaga.posicao}, Marcação/Desarme {marca})
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-1 sm:grid-cols-2">
        <label className="flex cursor-pointer items-start gap-2 border-2 border-sombra bg-papel p-1.5 font-texto text-[12px] text-tinta has-[:checked]:border-ouro-vivo has-[:checked]:bg-ouro-vivo/25">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-ouro-vivo" checked={dobrar} onChange={(e) => setDobrar(e.target.checked)} />
          <span>
            <b>Dobrar a marcação</b>: um segundo marcador. O marcado perde mais {MI.dobrar} pontos e recebe {pct(MI.bolaNoMarcadoDobrado)} menos a bola (em vez de {pct(MI.bolaNoMarcado)}), mas dois saem da zona e os outros do rival acham espaço.
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2 border-2 border-sombra bg-papel p-1.5 font-texto text-[12px] text-tinta has-[:checked]:border-ouro-vivo has-[:checked]:bg-ouro-vivo/25">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-ouro-vivo" checked={chegarJunto} onChange={(e) => setChegarJunto(e.target.checked)} />
          <span>
            <b>Chegar junto</b> (marcação física): o marcado perde mais {MI.chegarJunto} pontos, cansa {pct(MI.cansacoDoMarcado)} mais e corre mais risco de lesão; o marcador faz {pct(MI.faltaChegarJunto)} mais faltas nele (cartão e pênalti!) e cansa {pct(MI.cansacoChegarJunto)} mais.
          </span>
        </label>
      </div>

      <p className="caixa-papel p-2 font-texto text-[12px]">
        <b>Efeito:</b> o marcado perde até {MI.pontos} pontos em tudo (mais com um marcador bom de Marcação e Desarme) e recebe {pct(MI.bolaNoMarcado)} menos a bola. <b>Preço:</b> o marcador sai da zona dele (vale {pct(MI.zonaDoMarcador)} menos na defesa do setor) e cansa {pct(MI.cansacoMarcador)} mais. Vale a pena contra o craque do rival; contra um jogador comum, os outros aproveitam o espaço.
      </p>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="botao-pixel verde" disabled={!alvo} onClick={aplicar}>
          <Crosshair size={14} strokeWidth={3} /> Marcar de perto
        </button>
        {atual && (
          <button type="button" className="botao-pixel fantasma" onClick={tirar}>
            <ShieldOff size={14} /> Tirar a marcação
          </button>
        )}
      </div>
    </div>
  )
}
