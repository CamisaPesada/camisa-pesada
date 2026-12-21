// Campinho da Prancheta ao vivo: os 11 nas vagas da formacao e o banco embaixo. O tecnico arrasta um
// jogador do banco para uma vaga (substituicao) ou um jogador de campo para outra vaga (troca de
// posicao); as mudancas ficam PREPARADAS (pontilhadas no campinho) e so valem quando ele confirma.
// Sem arrastar tambem funciona: clique em um e depois no outro.
import { ArrowLeftRight, Check, RotateCcw, Undo2 } from 'lucide-react'
import { useRef, useState, type PointerEvent as EventoPonteiro } from 'react'
import { COR_FAMILIARIDADE, nomeCurto } from '../../lib/campinho'
import { familiaridade } from '../../lib/motor/jogador'
import { forcaNaVaga, type Motor } from '../../lib/motor/partida'
import type { Comando, JogadorPartida, Lado } from '../../lib/motor/tipos'
import { som } from '../../lib/som'
import { PosicaoComLado, SeloLado } from '../../componentes/SeloLado'

/** Uma mudanca preparada (ids de quem esta na vaga no momento em que ela foi feita). */
type Mudanca = { tipo: 'substituir'; sai: string; entra: string } | { tipo: 'trocar'; a: string; b: string }

interface Props {
  motor: Motor
  lado: Lado
  fichas: ReadonlyMap<string, JogadorPartida>
  /** Aplica um comando; devolve o motivo da recusa ou null. */
  comandar: (c: Comando) => string | null
  /** Resultado da confirmacao (texto e se deu erro). */
  aoConfirmar: (texto: string, erro: boolean) => void
  aoEscolher: (id: string | null) => void
}

/** Distancia (px) que separa um clique de um arrasto. */
const ARRASTO_MINIMO = 6

export function CampinhoAoVivo({ motor, lado, fichas, comandar, aoConfirmar, aoEscolher }: Props) {
  const [mudancas, setMudancas] = useState<Mudanca[]>([])
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [arrasto, setArrasto] = useState<{ id: string; x: number; y: number; x0: number; y0: number; ativo: boolean } | null>(null)
  const ignorarClique = useRef(false)

  const emCampo = motor.emCampo(lado).filter((p) => !p.expulso && !p.lesionado)
  const energia = new Map<string, number>([...emCampo.map((p) => [p.id, p.energia] as const), ...motor.banco(lado).map((j) => [j.id, j.energia] as const)])
  // Como fica o time com as mudancas preparadas (vaga -> jogador)
  const ocupantes = emCampo.map((p) => p.id)
  for (const m of mudancas) {
    if (m.tipo === 'substituir') ocupantes[ocupantes.indexOf(m.sai)] = m.entra
    else {
      const i = ocupantes.indexOf(m.a)
      const k = ocupantes.indexOf(m.b)
      ocupantes[i] = m.b
      ocupantes[k] = m.a
    }
  }
  const noCampo = new Set(ocupantes)
  const banco = motor.banco(lado).filter((j) => !noCampo.has(j.id))
  const original = new Map(emCampo.map((p, i) => [i, p.id]))
  const subsPreparadas = mudancas.filter((m) => m.tipo === 'substituir').length
  const subsRestantes = motor.substituicoesRestantes(lado)
  const nome = (id: string) => fichas.get(id)?.nome ?? ''

  const preparar = (de: string, para: string) => {
    if (de === para) return
    const deCampo = noCampo.has(de)
    const paraCampo = noCampo.has(para)
    if (!deCampo && !paraCampo) {
      setSelecionado(para)
      aoEscolher(para)
      return
    }
    let nova: Mudanca
    if (deCampo && paraCampo) nova = { tipo: 'trocar', a: de, b: para }
    else {
      if (subsPreparadas >= subsRestantes) {
        som.erro()
        aoConfirmar(subsRestantes === 0 ? 'Você não tem mais substituições.' : `Você só tem ${subsRestantes} substituição(ões).`, true)
        return
      }
      nova = deCampo ? { tipo: 'substituir', sai: de, entra: para } : { tipo: 'substituir', sai: para, entra: de }
    }
    som.clique()
    setMudancas((m) => [...m, nova])
    setSelecionado(null)
    aoEscolher(null)
  }

  const clicar = (id: string) => {
    if (ignorarClique.current) {
      ignorarClique.current = false
      return
    }
    if (selecionado && selecionado !== id) {
      preparar(selecionado, id)
      return
    }
    const novo = selecionado === id ? null : id
    setSelecionado(novo)
    aoEscolher(novo)
  }

  const apertar = (e: EventoPonteiro<HTMLElement>, id: string) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setArrasto({ id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, ativo: false })
  }
  const mover = (e: EventoPonteiro<HTMLElement>) => {
    if (!arrasto) return
    const ativo = arrasto.ativo || Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) > ARRASTO_MINIMO
    setArrasto({ ...arrasto, x: e.clientX, y: e.clientY, ativo })
  }
  const soltar = (e: EventoPonteiro<HTMLElement>) => {
    if (!arrasto) return
    if (arrasto.ativo) {
      ignorarClique.current = true
      const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-solta]')
      const para = alvo?.dataset.solta
      if (para) preparar(arrasto.id, para)
    }
    setArrasto(null)
  }

  const confirmar = () => {
    const feitas: string[] = []
    for (const m of mudancas) {
      const c: Comando = m.tipo === 'substituir' ? { tipo: 'substituir', time: lado, sai: m.sai, entra: m.entra } : { tipo: 'trocar_posicao', time: lado, a: m.a, b: m.b }
      const motivo = comandar(c)
      if (motivo) {
        som.erro()
        setMudancas([])
        aoConfirmar(`${feitas.length > 0 ? `${feitas.join(' ')} ` : ''}Parou aqui: ${motivo}`, true)
        return
      }
      feitas.push(m.tipo === 'substituir' ? `Entra ${nome(m.entra)}, sai ${nome(m.sai)}.` : `${nome(m.a)} e ${nome(m.b)} trocaram de posição.`)
    }
    som.confirmar()
    setMudancas([])
    aoConfirmar(feitas.join(' '), false)
  }

  // Props comuns de quem pode ser arrastado e receber um arrasto
  const peca = (id: string) => ({
    'data-solta': id,
    onPointerDown: (e: EventoPonteiro<HTMLElement>) => apertar(e, id),
    onPointerMove: mover,
    onPointerUp: soltar,
    onPointerCancel: () => setArrasto(null),
    onClick: () => clicar(id),
  })

  const formacao = motor.tatica(lado).formacao
  return (
    <div className="space-y-2">
      <p className="font-texto text-[12px] text-apagado">
        Arraste um reserva até uma vaga para substituir, ou um titular até outra vaga para trocar de posição (no celular, toque em um e depois no outro). Nada vale antes de você confirmar.
      </p>
      <div className="campinho-pixel aspect-[4/5] w-full touch-none select-none" aria-label={`Campinho ao vivo ${formacao}`}>
        <div className="campinho-area-topo" aria-hidden />
        {emCampo.map((p, i) => {
          const id = ocupantes[i]
          const j = fichas.get(id)
          if (!j) return null
          const fam = familiaridade(j.posicao, p.vaga.posicao, j.ficha)
          const forca = Math.round(forcaNaVaga(j, p.vaga.posicao))
          const mudou = original.get(i) !== id
          const en = energia.get(id) ?? 100
          return (
            <button
              key={p.vaga.posicao + i}
              type="button"
              {...peca(id)}
              className={`vaga-campinho flex cursor-grab flex-col items-center border-2 px-0.5 py-0.5 text-center ${COR_FAMILIARIDADE[fam]} ${mudou ? 'border-dashed outline-dashed outline-2 outline-ouro-vivo' : ''} ${selecionado === id ? 'outline outline-4 outline-ouro-vivo' : ''} ${arrasto?.ativo && arrasto.id === id ? 'opacity-40' : ''}`}
              style={{ left: `${p.vaga.x}%`, top: `${p.vaga.y}%` }}
              aria-pressed={selecionado === id}
              aria-label={`${p.vaga.posicao}: ${j.nome}, força ${forca}, energia ${en}${mudou ? ' (mudança preparada)' : ''}`}
            >
              <span className="flex items-baseline gap-1 leading-none">
                <span className="font-texto text-[10px] font-extrabold">{p.vaga.posicao}</span>
                <SeloLado realId={j.realId} className="selo-lado-mini" />
                <span className="titulo-pixel text-[18px]">{forca}</span>
              </span>
              <span className="w-full truncate font-texto text-[10px] font-extrabold leading-tight">{nomeCurto(j.nome)}</span>
              <span className="mt-0.5 h-1 w-full bg-sombra/30" aria-hidden>
                <span className={`block h-full ${en >= 70 ? 'bg-gramado-vivo' : en >= 45 ? 'bg-ouro-vivo' : 'bg-perigo-vivo'}`} style={{ width: `${en}%` }} />
              </span>
            </button>
          )
        })}
      </div>
      <section aria-label="Banco ao vivo" className="border-4 border-sombra bg-painel p-1.5">
        <h4 className="mb-1 font-texto text-[12px] font-extrabold uppercase text-apagado">
          Banco • trocas restantes {subsRestantes - subsPreparadas} de {subsRestantes}
        </h4>
        <div className="flex flex-wrap gap-1">
          {banco.length === 0 && <span className="font-texto text-[12px] text-apagado">Ninguém no banco.</span>}
          {banco.map((j) => {
            const en = energia.get(j.id) ?? 100
            return (
              <button
                key={j.id}
                type="button"
                {...peca(j.id)}
                className={`flex cursor-grab items-center gap-1 border-2 border-sombra bg-papel px-1.5 py-0.5 font-texto text-[12px] font-extrabold text-tinta ${selecionado === j.id ? 'outline outline-4 outline-ouro-vivo' : ''} ${arrasto?.ativo && arrasto.id === j.id ? 'opacity-40' : ''}`}
                aria-pressed={selecionado === j.id}
                aria-label={`Reserva ${j.posicao}: ${j.nome}, força ${Math.round(forcaNaVaga(j, j.posicao))}, energia ${en}`}
              >
                <span className="text-apagado"><PosicaoComLado posicao={j.posicao} realId={j.realId} /></span> {nomeCurto(j.nome)} <span className="titulo-pixel text-[16px] font-normal">{Math.round(forcaNaVaga(j, j.posicao))}</span>
              </button>
            )
          })}
        </div>
      </section>
      {mudancas.length > 0 && (
        <section aria-label="Mudanças preparadas" className="caixa-papel space-y-1 p-2">
          <h4 className="titulo-pixel !text-[20px] !text-tinta">Mudanças preparadas</h4>
          <ol className="space-y-0.5 font-texto text-[13px]">
            {mudancas.map((m, i) => (
              <li key={i} className="flex items-center gap-1">
                <ArrowLeftRight size={12} className="shrink-0" />
                {m.tipo === 'substituir' ? (
                  <span>
                    Entra <b>{nome(m.entra)}</b>, sai <b>{nome(m.sai)}</b>
                  </span>
                ) : (
                  <span>
                    <b>{nome(m.a)}</b> e <b>{nome(m.b)}</b> trocam de posição
                  </span>
                )}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="botao-pixel verde" onClick={confirmar}>
              <Check size={14} strokeWidth={3} /> Confirmar mudanças
            </button>
            <button type="button" className="botao-pixel fantasma" onClick={() => setMudancas((m) => m.slice(0, -1))}>
              <Undo2 size={14} /> Desfazer a última
            </button>
            <button type="button" className="botao-pixel fantasma" onClick={() => setMudancas([])}>
              <RotateCcw size={14} /> Limpar
            </button>
          </div>
        </section>
      )}
      {arrasto?.ativo && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 border-2 border-sombra bg-ouro-vivo px-2 py-0.5 font-texto text-[12px] font-extrabold text-sombra shadow-lg" style={{ left: arrasto.x, top: arrasto.y }} aria-hidden>
          {nomeCurto(nome(arrasto.id))}
        </div>
      )}
    </div>
  )
}
