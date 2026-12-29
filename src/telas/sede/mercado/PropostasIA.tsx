// Propostas dos clubes da IA pelos jogadores do meu clube (lib/propostasIA; banco em propostas_ia_*):
// aceitar, recusar ou 1 contraproposta (a IA aceita ate um teto escondido ou desiste). Valem ate a
// rodada seguinte fechar.
import { useFocoPedido } from '../../../contexto/useFocoPedido'
import { Bot, Check, Handshake, Hourglass, X } from 'lucide-react'
import { useState } from 'react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { formatarDinheiro } from '../../../lib/formatacao'
import type { PropostaIA } from '../../../lib/propostasIA'
import type { Clube, Jogador } from '../../../tipos/dominio'
import { PosicaoComLado } from '../../../componentes/SeloLado'

const TEXTO_STATUS: Record<PropostaIA['status'], string> = {
  aberta: 'esperando a sua resposta',
  aceita: 'vendido',
  recusada: 'você recusou',
  desistiu: 'a IA desistiu',
  expirada: 'expirou',
  cancelada: 'cancelada',
}

interface Props {
  propostas: readonly PropostaIA[]
  clubes: readonly Clube[]
  elenco: readonly Jogador[]
  enviando: boolean
  responder: (p: PropostaIA, aceitar: boolean) => void
  contrapropor: (p: PropostaIA, valor: number) => void
}

export function PropostasIA({ propostas, clubes, elenco, enviando, responder, contrapropor }: Props) {
  const [contra, setContra] = useState<Record<string, string>>({})
  const abertas = propostas.filter((p) => p.status === 'aberta')
  const antigas = propostas.filter((p) => p.status !== 'aberta').slice(0, 4)
  const foco = useFocoPedido<HTMLElement>('propostas_ia', undefined, propostas.length > 0)
  if (propostas.length === 0) return null
  return (
    <section ref={foco} className="space-y-2 border-4 border-ouro-vivo bg-painel p-3" aria-label="Propostas da IA">
      <p className="titulo-pixel flex items-center gap-2 text-[20px] text-ouro">
        <Bot size={18} /> Propostas da IA
      </p>
      {abertas.length === 0 && <p className="font-texto text-[13px] text-apagado">Nenhuma proposta aberta agora. Quem joga bem chama mais atenção.</p>}
      <ul className="space-y-2">
        {abertas.map((p) => {
          const comprador = clubes.find((c) => c.id === p.compradorId)
          const j = elenco.find((x) => x.id === p.jogadorId)
          const texto = contra[p.id] ?? ''
          const valorContra = Math.round(Number(texto) * 20) * 50_000
          const pct = j ? Math.round((p.valor / Math.max(1, j.precoBase)) * 100) : null
          return (
            <li key={p.id} className="space-y-2 border-2 border-sombra bg-noite-2/40 p-2 font-texto text-[14px]">
              <div className="flex flex-wrap items-center gap-2">
                {comprador && <EscudoPixel escudo={comprador.escudo} escala={1} titulo={comprador.nome} />}
                <span className="min-w-0 flex-1">
                  <strong>{comprador?.nome ?? 'Um clube da IA'}</strong> quer <strong>{p.jogadorNome}</strong> (<PosicaoComLado posicao={p.posicao} realId={j?.realId} />, OVR {p.overall}) por{' '}
                  <strong className="text-gramado">{formatarDinheiro(p.valor)}</strong>
                  {pct !== null && <span className="text-apagado"> • {pct}% do Preço Base</span>}
                </span>
              </div>
              <p className="flex flex-wrap items-center gap-2 text-[12px] text-apagado">
                <span className="selo-pixel ampulheta-pixel flex items-center gap-1 !bg-ouro-vivo !text-sombra">
                  <Hourglass size={12} strokeWidth={3} aria-hidden /> Vale até a próxima rodada fechar
                </span>
                Uma contraproposta só: se passar do que eles toparem pagar, desistem.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="botao-pixel verde !px-2 !py-1 !text-[13px]" disabled={enviando} onClick={() => responder(p, true)}>
                  <Check size={14} /> Vender
                </button>
                <button type="button" className="botao-pixel fantasma !px-2 !py-1 !text-[13px]" disabled={enviando} onClick={() => responder(p, false)}>
                  <X size={14} /> Recusar
                </button>
                {p.contra === null && (
                  <span className="flex items-center gap-1">
                    <label className="flex items-center gap-1 text-[13px]">
                      $
                      <input
                        type="text"
                        inputMode="decimal"
                        className="w-16 border-2 border-sombra bg-papel px-1 py-0.5 text-sombra"
                        placeholder={String(Math.round((p.valor * 1.15) / 100_000) / 10)}
                        value={texto}
                        onChange={(e) => setContra((c) => ({ ...c, [p.id]: e.target.value.replace(',', '.').replace(/[^\d.]/g, '') }))}
                        aria-label="Contraproposta em milhões"
                      />
                      M
                    </label>
                    <button
                      type="button"
                      className="botao-pixel azul !px-2 !py-1 !text-[13px]"
                      disabled={enviando || !(valorContra > p.valor)}
                      onClick={() => contrapropor(p, valorContra)}
                      title={valorContra > p.valor ? `Pedir ${formatarDinheiro(valorContra)}` : 'Digite um valor maior que a proposta, em milhões'}
                    >
                      <Handshake size={14} /> Contrapropor
                    </button>
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {antigas.length > 0 && (
        <ul className="space-y-0.5 font-texto text-[12px] text-apagado">
          {antigas.map((p) => (
            <li key={p.id}>
              {clubes.find((c) => c.id === p.compradorId)?.nome ?? 'IA'} por {p.jogadorNome}: {formatarDinheiro(p.contra ?? p.valor)} • {TEXTO_STATUS[p.status]}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
