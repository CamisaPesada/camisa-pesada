// Sininho da barra da Sede: um numero discreto com o que e novo e, ao tocar, a caixa de entrada.
// Tocar num aviso marca como lido e leva para a tela certa (aba do Mercado ou Sede & Time).
import { ArrowLeftRight, Bell, BellRing, Bot, CalendarClock, Eye, FileClock, Gavel, Newspaper, Receipt, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Sininho as DadosSininho } from '../contexto/useSininho'
import { pedirAbaDoMercado, type Notificacao, type TipoNotificacao } from '../lib/notificacoes'
import { navegar } from '../lib/rota'
import { pedirFoco } from '../contexto/useFocoPedido'
import { som } from '../lib/som'

const ICONE: Readonly<Record<TipoNotificacao, ReactNode>> = {
  troca: <ArrowLeftRight size={16} />,
  proposta_ia: <Bot size={16} />,
  contrato: <FileClock size={16} />,
  de_olho: <Eye size={16} />,
  leilao: <Gavel size={16} />,
  jogo: <CalendarClock size={16} />,
  gazeta: <Newspaper size={16} />,
  multa: <Receipt size={16} />,
  aviso: <Bell size={16} />,
}

export function Sininho({ ligaId, sininho }: { ligaId: string; sininho: DadosSininho }) {
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const { lista, naoLidas, lidas, marcarLida, marcarTodas } = sininho

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false)
    }
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  const abrir = (n: Notificacao) => {
    som.clique()
    marcarLida(n.id)
    setAberto(false)
    if (n.foco) pedirFoco(n.foco)
    if (n.destino === 'sede_time') navegar({ tela: 'sede', ligaId, aba: 'time' })
    else if (n.destino) {
      pedirAbaDoMercado(n.destino === 'mercado_trocas' ? 'trocas' : n.destino === 'mercado_comprar' ? 'comprar' : 'elenco')
      navegar({ tela: 'sede', ligaId, aba: 'mercado' })
    }
  }

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        className="botao-pixel fantasma relative !px-2 !py-1"
        onClick={() => {
          som.clique()
          setAberto((a) => !a)
        }}
        aria-expanded={aberto}
        aria-label={naoLidas > 0 ? `Avisos: ${naoLidas} novo${naoLidas === 1 ? '' : 's'}` : 'Avisos'}
        title="Avisos"
      >
        {naoLidas > 0 ? <BellRing size={16} strokeWidth={3} className="sininho-balanca" /> : <Bell size={16} strokeWidth={3} />}
        {naoLidas > 0 && (
          <span className="absolute -right-2 -top-2 min-w-[1.1rem] border-2 border-sombra bg-perigo px-0.5 text-center font-texto text-[10px] font-extrabold leading-[0.9rem] text-papel" aria-hidden>
            {naoLidas > 9 ? '9+' : naoLidas}
          </span>
        )}
      </button>
      {aberto && (
        <div className="caixa-papel absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1.5rem))] p-0 shadow-[4px_4px_0_0_rgba(0,0,0,0.45)]" role="dialog" aria-label="Caixa de avisos">
          <div className="flex items-center gap-2 border-b-4 border-sombra px-3 py-2">
            <p className="titulo-pixel flex-1 text-[22px]">Avisos</p>
            {naoLidas > 0 && (
              <button type="button" className="font-texto text-[12px] font-extrabold underline" onClick={marcarTodas}>
                Marcar tudo como lido
              </button>
            )}
            <button type="button" className="p-1" onClick={() => setAberto(false)} aria-label="Fechar avisos">
              <X size={14} strokeWidth={3} />
            </button>
          </div>
          {lista.length === 0 ? (
            <p className="px-3 py-4 font-texto text-[14px] text-apagado">Nada novo por aqui. Quando chegar proposta, troca ou contrato acabando, o sininho avisa.</p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto">
              {lista.map((n) => {
                const nova = !lidas.has(n.id)
                return (
                  <li key={n.id} className="border-b-2 border-sombra/30 last:border-b-0">
                    <button type="button" className={`flex w-full items-start gap-2 px-3 py-2 text-left font-texto ${nova ? 'bg-ouro-vivo/25' : 'opacity-75'} hover:bg-ouro-vivo/40`} onClick={() => abrir(n)}>
                      <span className={`mt-0.5 shrink-0 ${n.urgente ? 'text-perigo' : 'text-ouro'}`} aria-hidden>
                        {ICONE[n.tipo]}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-extrabold">
                          {n.titulo}
                          {nova && <span className="ml-1 inline-block h-2 w-2 bg-perigo align-middle" aria-label="novo" />}
                        </span>
                        <span className="block text-[13px] leading-snug">{n.texto}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
