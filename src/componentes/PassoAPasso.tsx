// Passo a passo que desliza para a esquerda e para a direita (pedido do dono em 2026-12-29: "uma tela em que
// passasse para a esquerda e para a direita, como se fosse um passo a passo ate estar pronto para o jogo").
// Um passo por vez: setas, bolinhas, os nomes dos passos no alto (cada um com o check quando fica pronto),
// arrastar o dedo/mouse para o lado e as setas do teclado. Com "reduzir movimento" troca sem deslizar.
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { som } from '../lib/som'

export interface PassoDoAssistente {
  id: string
  nome: string
  icone: LucideIcon
  feito: boolean
  opcional?: boolean
  conteudo: ReactNode
}

interface Props {
  passos: readonly PassoDoAssistente[]
  /** Guarda o passo aberto na aba (volta no mesmo passo depois de ir a Prancheta e voltar). */
  chave: string
  rotulo: string
  /** Chamado quando um passo aparece na tela (o passo "so de olhar" ganha o check). */
  aoVer?: (id: string) => void
}

/** Distancia minima, em pixels, para o arrasto virar troca de passo. */
const ARRASTO_MINIMO = 56

function lerIndice(chave: string, passos: readonly PassoDoAssistente[]): number {
  try {
    const id = sessionStorage.getItem(`camisa:passo:${chave}`)
    const i = passos.findIndex((p) => p.id === id)
    if (i >= 0) return i
  } catch {
    // sem sessionStorage (aba anonima antiga): comeca do primeiro que falta
  }
  const falta = passos.findIndex((p) => !p.feito && !p.opcional)
  return falta >= 0 ? falta : 0
}

export function PassoAPasso({ passos, chave, rotulo, aoVer }: Props) {
  const [indice, setIndiceCru] = useState(() => lerIndice(chave, passos))
  // 0 = ainda nao trocou de passo: o primeiro aparece parado (desliza so quando o tecnico troca)
  const [direcao, setDirecao] = useState<0 | 1 | -1>(0)
  const [arrasto, setArrasto] = useState(0)
  const inicio = useRef<{ x: number; y: number; id: number } | null>(null)
  const atual = Math.min(indice, passos.length - 1)
  const passo = passos[atual]

  const irPara = useCallback(
    (i: number) => {
      const alvo = Math.max(0, Math.min(passos.length - 1, i))
      if (alvo === atual) return
      som.clique()
      setDirecao(alvo > atual ? 1 : -1)
      setIndiceCru(alvo)
      try {
        sessionStorage.setItem(`camisa:passo:${chave}`, passos[alvo].id)
      } catch {
        // sem sessionStorage: so nao lembra o passo
      }
    },
    [atual, chave, passos],
  )

  const idAtual = passo?.id
  useEffect(() => {
    if (idAtual) aoVer?.(idAtual)
  }, [idAtual, aoVer])

  if (!passo) return null
  const anterior = atual > 0 ? passos[atual - 1] : null
  const seguinte = atual < passos.length - 1 ? passos[atual + 1] : null
  const proximoQueFalta = passos.find((p) => !p.feito && !p.opcional)?.id ?? null

  return (
    <section
      className="space-y-2"
      aria-label={rotulo}
      aria-roledescription="passo a passo"
      onKeyDown={(e) => {
        const alvo = e.target as HTMLElement
        if (alvo.closest('input, select, textarea')) return
        if (e.key === 'ArrowRight') irPara(atual + 1)
        if (e.key === 'ArrowLeft') irPara(atual - 1)
      }}
    >
      <ol className="flex flex-wrap items-center gap-1" aria-label="Passos">
        {passos.map((p, i) => {
          const Icone = p.feito ? Check : p.icone
          const aqui = i === atual
          return (
            <li key={p.id} className="flex items-center gap-1">
              {i > 0 && <span className={`h-[3px] w-2 sm:w-4 ${passos[i - 1].feito ? 'bg-gramado-vivo' : 'bg-borda'}`} aria-hidden />}
              <button
                type="button"
                onClick={() => irPara(i)}
                aria-current={aqui ? 'step' : undefined}
                aria-label={`${i + 1}. ${p.nome}: ${p.feito ? 'pronto' : p.opcional ? 'opcional' : 'falta'}`}
                className={`flex items-center gap-1 rounded border-2 px-1.5 py-0.5 font-texto text-[12px] font-extrabold ${
                  aqui ? 'outline outline-2 outline-offset-1 outline-ouro-vivo' : ''
                } ${p.feito ? 'border-gramado-escuro bg-gramado-vivo text-sombra' : p.id === proximoQueFalta ? 'border-ouro-escuro bg-ouro-vivo text-sombra' : 'border-borda'}`}
              >
                <Icone size={12} strokeWidth={3} aria-hidden />
                {p.nome}
              </button>
            </li>
          )
        })}
      </ol>

      <div
        className="relative touch-pan-y overflow-hidden rounded border-2 border-borda"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('input, select, textarea, canvas')) return
          inicio.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
        }}
        onPointerMove={(e) => {
          const i = inicio.current
          if (!i || i.id !== e.pointerId) return
          const dx = e.clientX - i.x
          if (Math.abs(dx) > Math.abs(e.clientY - i.y)) setArrasto(dx)
        }}
        onPointerUp={(e) => {
          const i = inicio.current
          inicio.current = null
          setArrasto(0)
          if (!i || i.id !== e.pointerId) return
          const dx = e.clientX - i.x
          if (Math.abs(dx) < ARRASTO_MINIMO || Math.abs(dx) < Math.abs(e.clientY - i.y)) return
          irPara(dx < 0 ? atual + 1 : atual - 1)
        }}
        onPointerCancel={() => {
          inicio.current = null
          setArrasto(0)
        }}
      >
        <div
          key={passo.id}
          className={`passo-desliza ${direcao > 0 ? 'vem-da-direita' : direcao < 0 ? 'vem-da-esquerda' : ''} space-y-3 p-3`}
          style={arrasto ? { transform: `translateX(${Math.max(-60, Math.min(60, arrasto / 3))}px)` } : undefined}
          role="group"
          aria-label={`Passo ${atual + 1} de ${passos.length}: ${passo.nome}`}
        >
          <h4 className="titulo-pixel flex items-center gap-2 text-[22px]">
            <span className="flex h-6 w-6 items-center justify-center border-2 border-sombra bg-ouro-vivo font-texto text-[13px] font-extrabold text-sombra" aria-hidden>
              {atual + 1}
            </span>
            {passo.nome}
            {passo.opcional && <span className="font-texto text-[12px] font-bold text-apagado">(opcional)</span>}
            {passo.feito && <Check size={16} strokeWidth={3} className="text-gramado" aria-label="pronto" />}
          </h4>
          {passo.conteudo}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[13px]" disabled={!anterior} onClick={() => irPara(atual - 1)} aria-label={anterior ? `Voltar: ${anterior.nome}` : 'Voltar'}>
          <ChevronLeft size={14} strokeWidth={3} /> {anterior ? anterior.nome : 'Voltar'}
        </button>
        <span className="flex flex-1 justify-center gap-1.5" aria-hidden>
          {passos.map((p, i) => (
            <span key={p.id} className={`h-2 w-2 border border-sombra ${i === atual ? 'bg-ouro-vivo' : p.feito ? 'bg-gramado-vivo' : 'bg-borda'}`} />
          ))}
        </span>
        <button type="button" className="botao-pixel !px-2 !py-1 !text-[13px]" disabled={!seguinte} onClick={() => irPara(atual + 1)} aria-label={seguinte ? `Próximo: ${seguinte.nome}` : 'Próximo'}>
          {seguinte ? seguinte.nome : 'Fim'} <ChevronRight size={14} strokeWidth={3} />
        </button>
      </div>
    </section>
  )
}
