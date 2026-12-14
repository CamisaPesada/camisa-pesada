// Barra Superior Fixa da Sede: escudo, nome, divisao, posicao, caixa, moral, ?, som e Modo Noite.
import { COR_SELO_DIVISAO, SOBEM_E_CAEM, divisaoAcima } from '../../lib/divisoes'
import { HelpCircle, Volume2, VolumeX } from 'lucide-react'
import { BarraPixel } from '../../componentes/BarraPixel'
import { BotaoTema } from '../../componentes/BotaoTema'
import { Dica } from '../../componentes/Dica'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { useJogo } from '../../contexto/useJogo'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../lib/formatacao'
import type { Clube, LigaResumo } from '../../tipos/dominio'

interface Props {
  clube: Clube
  liga: LigaResumo
  posicao: number | null
}

function textoMoral(moral: number): string {
  if (moral >= 80) return 'Elenco motivado: rende acima da média.'
  if (moral >= 60) return 'Clima bom no vestiário.'
  if (moral >= 40) return 'Elenco desconfiado: atenção aos resultados.'
  return 'Crise! Desempenho em campo cai.'
}

export function BarraSuperior({ clube, liga, posicao }: Props) {
  const { mudo, alternarMudo, abrirManual } = useJogo()
  return (
    <header className="relative z-30 border-b-4 sm:sticky sm:top-0 border-sombra bg-noite-2 shadow-[0_4px_0_var(--sombra)]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <EscudoPixel escudo={clube.escudo} escala={2} titulo={`Escudo do ${clube.nome}`} />
          <div className="min-w-0">
            <p className="titulo-pixel truncate text-[20px] text-ouro sm:text-[30px]">{clube.nome}</p>
            <p className="font-texto text-[13px] text-apagado">
              {clube.sigla} • {liga.nome}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
          <Dica texto={`Você disputa a Série ${clube.divisao}. ${divisaoAcima(clube.divisao) ? `Os ${SOBEM_E_CAEM} primeiros sobem para a Série ${divisaoAcima(clube.divisao)}.` : 'Elite do futebol: maior cota de TV.'}`}>
            <span className={`selo-pixel ${COR_SELO_DIVISAO[clube.divisao]}`}>
              Série {clube.divisao}
            </span>
          </Dica>
          <Dica texto={posicao ? `${posicao}º lugar na classificação da Série ${clube.divisao}.` : 'A tabela começa a valer na 1ª rodada.'}>
            <span className="selo-pixel">{posicao ? `${posicao}º lugar` : 'Pré-temporada'}</span>
          </Dica>
          <Dica texto={`Caixa: ${formatarDinheiroCompleto(clube.caixa)}`}>
            <span className="flex items-center gap-1 font-texto text-[16px] text-gramado">{formatarDinheiro(clube.caixa)}</span>
          </Dica>
          <Dica texto={`Moral ${clube.moral}/100. ${textoMoral(clube.moral)}`}>
            <span className="flex items-center gap-2">
              <span className="titulo-pixel text-[20px] text-apagado">MORAL</span>
              <BarraPixel valor={clube.moral} largura={96} />
            </span>
          </Dica>
          <button type="button" className="botao-pixel azul !px-2 !py-1" onClick={abrirManual} aria-label="Manual do Cartola" title="Manual do Cartola">
            <HelpCircle size={16} strokeWidth={3} />
          </button>
          <button
            type="button"
            className="botao-pixel fantasma !px-2 !py-1"
            onClick={alternarMudo}
            aria-label={mudo ? 'Ligar som' : 'Desligar som'}
            title={mudo ? 'Ligar som' : 'Desligar som'}
          >
            {mudo ? <VolumeX size={16} strokeWidth={3} /> : <Volume2 size={16} strokeWidth={3} />}
          </button>
          <BotaoTema />
        </div>
      </div>
    </header>
  )
}
