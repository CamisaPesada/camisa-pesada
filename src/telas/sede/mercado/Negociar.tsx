// Painel de negociacao com o clube da IA no Mercado Aberto (Fase 2, aprovado pelo dono em 2026-12-27):
// proposta com atalhos (-5%, -10%, -15%), contraproposta da IA, pechincha no d100 (o dado espera o toque,
// como na mesa) e o limite de 3 propostas por rodada. Regras em lib/negociacao.ts; o banco confere tudo de
// novo (mercado_aberto_ofertar e mercado_aberto_pechinchar). Mesmo visual das outras abas do Mercado.
import { Dices, HandCoins, Send } from 'lucide-react'
import { useState } from 'react'
import { RolagemNaMesa } from '../../../componentes/DadoD100'
import { useJogo } from '../../../contexto/useJogo'
import { arredondarDinheiro } from '../../../lib/economia'
import { formatarDinheiro } from '../../../lib/formatacao'
import { REGRAS_NEGOCIACAO, resultadoDaPechincha, type NegociacaoDoJogador, type ResultadoPechincha, type ResultadoProposta } from '../../../lib/negociacao'
import { som } from '../../../lib/som'
import type { Jogador } from '../../../tipos/dominio'

const mensagem = (e: unknown) => (e instanceof Error ? e.message : 'Não deu certo. Tente de novo.')

interface Props {
  j: Jogador
  pedido: number
  caixa: number
  conversa: NegociacaoDoJogador | undefined
  salarioDobrado: boolean
  /** Recarrega as conversas da rodada (depois de cada proposta e da pechincha revelada). */
  recarregar: () => void
}

/** Resposta da IA escrita para o tecnico. */
function textoDaResposta(r: ResultadoProposta, nome: string): string {
  const faltam = Math.max(0, REGRAS_NEGOCIACAO.tentativasPorRodada - r.tentativas)
  if (r.resultado === 'aceita') return `Negócio fechado: ${nome} chegou por ${formatarDinheiro(r.valor)}!`
  if (r.resultado === 'contraproposta') return `O clube não aceitou, mas topa por ${formatarDinheiro(r.valor)}. ${faltam > 0 ? `Ainda cabem ${faltam} proposta${faltam > 1 ? 's' : ''} nesta rodada.` : 'Última conversa desta rodada.'}`
  if (r.resultado === 'recusa') return faltam > 0 ? `Recusou: está longe do pedido. Ainda cabem ${faltam} proposta${faltam > 1 ? 's' : ''} nesta rodada.` : 'Recusou de vez nesta rodada.'
  return 'O clube cansou de negociar este jogador: tente na próxima rodada.'
}

export function Negociar({ j, pedido, caixa, conversa, salarioDobrado, recarregar }: Props) {
  const { repo, avisar } = useJogo()
  const [oferta, setOferta] = useState(() => arredondarDinheiro(pedido * 0.9))
  const [enviando, setEnviando] = useState(false)
  const [resposta, setResposta] = useState<ResultadoProposta | null>(null)
  const [pechincha, setPechincha] = useState<ResultadoPechincha | null>(null)
  const [revelada, setRevelada] = useState(false)
  const tentativas = conversa?.tentativas ?? 0
  const fechada = tentativas >= REGRAS_NEGOCIACAO.tentativasPorRodada
  const jaPechinchou = conversa?.pechincha != null || pechincha !== null

  const propor = async (valor: number) => {
    setEnviando(true)
    try {
      const r = await repo.mercadoOfertar(j.id, valor)
      setResposta(r)
      if (r.resultado === 'aceita') {
        som.confirmar()
        avisar(textoDaResposta(r, j.nome), 'sucesso')
      } else {
        som.erro()
        if (r.resultado === 'contraproposta') setOferta(r.valor)
      }
      recarregar()
    } catch (e) {
      som.erro()
      avisar(mensagem(e), 'erro')
    } finally {
      setEnviando(false)
    }
  }

  const pechinchar = async () => {
    setEnviando(true)
    try {
      setPechincha(await repo.mercadoPechinchar(j.id))
      setRevelada(false)
      // O pedido mudou: a contraproposta antiga nao vale mais
      setResposta(null)
    } catch (e) {
      som.erro()
      avisar(mensagem(e), 'erro')
    } finally {
      setEnviando(false)
    }
  }

  const atalhos = [5, 10, 15].map((p) => ({ p, valor: arredondarDinheiro((pedido * (100 - p)) / 100) }))
  const ofertaValida = Number.isFinite(oferta) && oferta >= 50_000 && oferta <= caixa
  const contra = resposta?.resultado === 'contraproposta' ? resposta.valor : null

  return (
    <div className="caixa-papel space-y-2 p-2 font-texto text-[13px]" aria-label={`Negociar ${j.nome}`}>
      <p>
        Pedido do clube: <strong>{formatarDinheiro(pedido)}</strong>
        {conversa?.pechincha != null && conversa.pechincha !== 100 && <span className="text-apagado"> (com a pechincha desta rodada)</span>} • Propostas nesta rodada: {tentativas}/{REGRAS_NEGOCIACAO.tentativasPorRodada}
        {salarioDobrado && <span className="text-perigo"> • o craque pede salário dobrado</span>}
      </p>
      {fechada ? (
        <p className="text-apagado">O clube cansou de negociar {j.nome}: tente na próxima rodada.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1">
            {atalhos.map(({ p, valor }) => (
              <button key={p} type="button" className="aba-pixel !py-0.5" aria-pressed={oferta === valor} onClick={() => setOferta(valor)}>
                -{p}% ({formatarDinheiro(valor)})
              </button>
            ))}
            <label className="flex items-center gap-1">
              <span className="text-apagado">$</span>
              <input
                className="campo-pixel !w-28 !py-1"
                type="number"
                min={0.05}
                step={0.05}
                value={Math.round(oferta / 10_000) / 100}
                onChange={(e) => setOferta(Math.round(Number(e.target.value) * 20) * 50_000)}
                aria-label="Sua proposta em milhões"
              />
              <span className="text-apagado">milhões</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className="botao-pixel verde !px-2 !py-0.5 !text-[13px]" disabled={enviando || !ofertaValida} onClick={() => void propor(oferta)}>
              <Send size={12} /> Fazer proposta de {formatarDinheiro(oferta)}
            </button>
            {contra !== null && (
              <button type="button" className="botao-pixel !px-2 !py-0.5 !text-[13px]" disabled={enviando || contra > caixa} onClick={() => void propor(contra)}>
                <HandCoins size={12} /> Aceitar {formatarDinheiro(contra)}
              </button>
            )}
            <button
              type="button"
              className="botao-pixel fantasma !px-2 !py-0.5 !text-[13px]"
              disabled={enviando || jaPechinchou}
              title={jaPechinchou ? 'Uma pechincha por jogador em cada rodada' : 'd100: 1-15 o clube se ofende (+10%), 16-60 nada, 61-90 -5%, 91-100 -12% nesta rodada'}
              onClick={() => void pechinchar()}
            >
              <Dices size={12} /> Pechinchar (d100)
            </button>
          </div>
        </>
      )}
      {resposta && resposta.resultado !== 'aceita' && <p className={resposta.resultado === 'contraproposta' ? 'text-texto' : 'text-perigo'}>{textoDaResposta(resposta, j.nome)}</p>}
      {pechincha && (
        <RolagemNaMesa
          rolagem={{ valor: pechincha.dado, de: 61, ate: 100 }}
          rolar
          texto={`${resultadoDaPechincha(pechincha.dado).texto}${revelada ? ` Pedido agora: ${formatarDinheiro(pechincha.pedido)}.` : ''}`}
          aoRevelar={() => {
            setRevelada(true)
            recarregar()
          }}
        />
      )}
    </div>
  )
}
