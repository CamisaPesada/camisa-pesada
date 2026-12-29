// Preco do ingresso nos jogos em casa (item 26 do teste dos amigos, 2026-12-29): Popular enche o estadio
// e anima o elenco (+2 de moral por jogo em casa), Normal e o de sempre, Caro rende mais por cabeca mas
// esvazia, e na fase ruim (moral abaixo de 50) a torcida some pela metade. Vale a partir da proxima rodada.
import { Ticket } from 'lucide-react'
import { useState } from 'react'
import { useJogo } from '../../contexto/useJogo'
import { INGRESSO, INGRESSOS, MORAL_FASE_RUIM, bilheteria, ingressoDoClube, precoDoIngresso, publicoPagante } from '../../lib/financas'
import { formatarDinheiro } from '../../lib/formatacao'
import { som } from '../../lib/som'
import type { ClubeDaLiga, PrecoIngresso } from '../../tipos/dominio'

const EFEITO: Readonly<Record<PrecoIngresso, string>> = {
  popular: `Estádio cheio: +${INGRESSO.popular.moralEmCasa} de moral a cada jogo em casa.`,
  normal: 'O preço de sempre, sem efeito na moral.',
  caro: `Rende mais por torcedor, mas na fase ruim (moral abaixo de ${MORAL_FASE_RUIM}) o público cai pela metade.`,
}

export function PainelIngresso({ clube }: { clube: ClubeDaLiga }) {
  const { repo, avisar } = useJogo()
  const [enviando, setEnviando] = useState(false)
  const atual = ingressoDoClube(clube.ingresso)
  const obra = clube.obra ?? null
  const escolher = async (i: PrecoIngresso) => {
    if (i === atual || enviando) return
    setEnviando(true)
    try {
      await repo.definirIngresso(clube.id, i)
      som.confirmar()
      avisar(`Ingresso ${INGRESSO[i].nome} a partir do próximo jogo em casa.`, 'sucesso')
    } catch (e) {
      som.erro()
      avisar(e instanceof Error ? e.message : 'Não foi possível mudar o ingresso.', 'erro')
    } finally {
      setEnviando(false)
    }
  }
  return (
    <section className="caixa-rpg h-fit" aria-label="Preço do ingresso">
      <h3 className="titulo-pixel mb-1 flex items-center gap-2 text-[22px] text-ouro">
        <Ticket size={20} /> Preço do ingresso
      </h3>
      <p className="mb-2 font-texto text-[13px] text-apagado">
        Vale nos jogos em casa a partir da próxima rodada. Moral do elenco hoje: {clube.moral}
        {clube.moral < MORAL_FASE_RUIM ? ' (fase ruim)' : ''}.
      </p>
      <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Escolher o preço do ingresso">
        {INGRESSOS.map((i) => {
          const jogo = { ingresso: i, moral: clube.moral }
          const publico = publicoPagante(clube.divisao, clube.estadio.arquibancada, obra, jogo)
          const renda = bilheteria(clube.divisao, clube.estadio.arquibancada, obra, jogo)
          return (
            <button
              key={i}
              type="button"
              className="chip-pixel flex flex-col items-start gap-0.5 !p-2 text-left"
              aria-pressed={atual === i}
              disabled={enviando}
              onClick={() => void escolher(i)}
            >
              <span className="font-bold">
                {INGRESSO[i].nome} • ${precoDoIngresso(clube.divisao, i)}
              </span>
              <span className="text-[12px]">{publico.toLocaleString('pt-BR')} torcedores</span>
              <span className="text-[12px] font-bold">{formatarDinheiro(renda)} por jogo</span>
              <span className="text-[12px] text-apagado">{EFEITO[i]}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
