// Ficha completa de um jogador do Mercado (item 30 do teste dos amigos em 2026-12-29: "no mercado nao da para
// ver a ficha como na Prancheta"): a mesma ficha da Prancheta (OVR, 6 atributos da funcao, forca em cada
// posicao, bola parada), com idade, contrato e salario. Tracos: so o Olheiro ve (regra dos tracos de sempre).
import { useMemo } from 'react'
import { Modal } from '../../../componentes/Modal'
import { useFichasReais } from '../../../contexto/useFichasReais'
import { formatarDinheiro } from '../../../lib/formatacao'
import { jogadorParaPartida } from '../../../lib/motor/amistoso'
import type { Jogador } from '../../../tipos/dominio'
import { PainelDoJogador } from '../../partida/ElencoTatico'

export function FichaDoMercado({ jogador, olheiro, temporada, aoFechar }: { jogador: Jogador | null; olheiro: boolean; temporada: number; aoFechar: () => void }) {
  const { fichas, erro } = useFichasReais(jogador !== null)
  const linha = useMemo(() => {
    if (!jogador || !fichas) return null
    const j = jogadorParaPartida(jogador, fichas, 'oficial')
    // Sem jogos no clube do tecnico: so o Olheiro ve os tracos (jogosNoClube indefinido esconde)
    return { jogador: { ...j, jogosNoClube: olheiro ? 0 : undefined }, vaga: null }
  }, [jogador, fichas, olheiro])
  const contrato = jogador?.contratoAte ? (jogador.contratoAte <= temporada ? 'último ano de contrato' : `contrato até a temporada ${jogador.contratoAte}`) : 'sem prazo de contrato'
  return (
    <Modal aberto={jogador !== null} titulo={jogador ? `Ficha de ${jogador.nome}` : 'Ficha'} aoFechar={aoFechar}>
      {erro && <p className="font-texto text-[14px] text-perigo">{erro}</p>}
      {!linha && !erro && <p className="font-texto text-[14px] text-apagado">Abrindo a ficha...</p>}
      {linha && jogador && (
        <PainelDoJogador
          linha={linha}
          aoFechar={aoFechar}
          olheiro={olheiro}
          dica={`${jogador.idade} anos • ${contrato} • salário ${formatarDinheiro(jogador.salario)} por rodada${olheiro ? '' : ' • os traços ficam escondidos (só o Olheiro vê no mercado)'}`}
        />
      )}
    </Modal>
  )
}
