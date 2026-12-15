// Janela com a ficha de um jogador REAL (Opcao A: OVR, funcao, 6 atributos principais e
// caracteristicas), aberta a partir das telas da liga (Mercado). A ficha mostra o clube real
// de origem do jogador; os dados vem da base real carregada sob demanda.
import { useState } from 'react'
import { useBanco } from '../contexto/useBanco'
import { FichaJogador } from './FichaJogador'
import { Modal } from './Modal'

export function JanelaFicha({ realId, aoFechar, verOcultos = false }: { realId: string; aoFechar: () => void; verOcultos?: boolean }) {
  const [tentativa, setTentativa] = useState(0)
  const { banco, erro } = useBanco(tentativa)
  const linha = banco?.linha(realId)
  const clube = linha ? banco?.clube(linha.jogador.clubeId) : undefined
  return (
    <Modal aberto titulo="Ficha do jogador" aoFechar={aoFechar}>
      {linha && clube ? (
        <FichaJogador linha={linha} clube={clube} moldura={false} verOcultos={verOcultos} />
      ) : erro ? (
        <div className="flex flex-col items-start gap-3">
          <p className="font-texto text-[15px] text-perigo">{erro}</p>
          <button type="button" className="botao-pixel" onClick={() => setTentativa((t) => t + 1)}>
            Tentar de novo
          </button>
        </div>
      ) : banco ? (
        <p className="font-texto text-[15px] text-apagado">Este jogador não está mais no Banco de Dados.</p>
      ) : (
        <p className="font-texto text-[15px] text-apagado">Carregando a ficha...</p>
      )}
    </Modal>
  )
}
