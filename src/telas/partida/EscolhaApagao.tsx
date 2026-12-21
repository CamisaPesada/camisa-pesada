// Apagao do Refletor (Evento Aleatorio de Partida): o gerador falhou e o tecnico tem 10 segundos para
// mandar o time esfriar o jogo ou pressionar no escuro. Sem resposta, o time esfria (o mais seguro).
import { Snowflake, Timer, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { EVENTOS_ESPECIAIS, LISTA_ESCOLHAS_APAGAO, NOME_ESCOLHA_APAGAO, type EscolhaApagao as Escolha } from '../../lib/motor/eventosEspeciais'

interface Props {
  aoEscolher: (e: Escolha) => void
  aoEsgotar: () => void
}

export function EscolhaApagao({ aoEscolher, aoEsgotar }: Props) {
  const [restam, setRestam] = useState<number>(EVENTOS_ESPECIAIS.apagao.segundos)
  const respondeu = useRef(false)
  useEffect(() => {
    if (respondeu.current) return
    if (restam <= 0) {
      respondeu.current = true
      aoEsgotar()
      return
    }
    const id = window.setTimeout(() => setRestam((r) => r - 1), 1000)
    return () => window.clearTimeout(id)
  }, [restam, aoEsgotar])

  const escolher = (e: Escolha) => {
    if (respondeu.current) return
    respondeu.current = true
    aoEscolher(e)
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/40 p-2" role="dialog" aria-label="Apagão do Refletor">
      <div className="entrar-pixel w-full max-w-md space-y-2 border-4 border-sombra bg-papel p-3 text-tinta shadow-[6px_6px_0_#000]">
        <div className="flex items-center gap-2">
          <h2 className="titulo-pixel flex-1 text-[26px] text-perigo">Apagão!</h2>
          <span className={`flex items-center gap-1 bg-sombra px-1 font-texto text-[14px] font-extrabold text-white ${restam <= 3 ? 'text-perigo-vivo' : ''}`} role="timer" aria-label={`${restam} segundos`}>
            <Timer size={14} /> {restam}s
          </span>
        </div>
        <p className="font-texto text-[14px] font-bold">{EVENTOS_ESPECIAIS.apagao.pergunta}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {LISTA_ESCOLHAS_APAGAO.map((e) => {
            const Icone = e === 'esfriar' ? Snowflake : Zap
            return (
              <button key={e} type="button" className={`botao-pixel ${e === 'esfriar' ? 'azul' : 'verde'} flex !h-auto flex-col !items-start gap-1 !py-2 text-left`} onClick={() => escolher(e)}>
                <span className="flex items-center gap-1 text-[15px]">
                  <Icone size={14} strokeWidth={3} /> {NOME_ESCOLHA_APAGAO[e].nome}
                </span>
                <span className="font-texto text-[12px] font-semibold normal-case">{NOME_ESCOLHA_APAGAO[e].efeito}</span>
              </button>
            )
          })}
        </div>
        <p className="font-texto text-[12px] text-apagado">Sem resposta em {EVENTOS_ESPECIAIS.apagao.segundos} segundos, o time esfria o jogo.</p>
      </div>
    </div>
  )
}
