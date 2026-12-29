// Barra Superior Fixa da Sede: escudo, nome, divisao, posicao, caixa, moral, ?, som e Modo Noite.
import { MarcaJogo } from '../../componentes/Marca'
import { COR_SELO_DIVISAO, dicaDaDivisao } from '../../lib/divisoes'
import { ClipboardList, HelpCircle, Volume2, VolumeX } from 'lucide-react'
import { navegar } from '../../lib/rota'
import { BarraPixel } from '../../componentes/BarraPixel'
import { BotaoTema } from '../../componentes/BotaoTema'
import { Dica } from '../../componentes/Dica'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { useJogo } from '../../contexto/useJogo'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../lib/formatacao'
import type { ReactNode } from 'react'
import type { ClubeDaLiga, LigaResumo } from '../../tipos/dominio'
import { ENTROSAMENTO } from '../../lib/temporada/entrosamento'
import { MenuDoClube } from './MenuDoClube'

interface Props {
  clube: ClubeDaLiga
  liga: LigaResumo
  posicao: number | null
  /** Sininho dos avisos (so com o campeonato andando). */
  sininho?: ReactNode
}

function textoEntrosamento(e: number): string {
  const pts = (e - 50) / 10
  const E = ENTROSAMENTO
  return `Entrosamento ${e}/${E.teto} (${pts > 0 ? '+' : pts < 0 ? '−' : ''}${String(Math.abs(pts)).replace('.', ',')} em tudo em campo). Sobe +${E.porJogo} por rodada jogada; cada reforço que chega tira ${E.porChegada} (até ${E.chegadasQueContam} por rodada).`
}

function textoMoral(moral: number): string {
  if (moral >= 80) return 'Elenco motivado: rende acima da média.'
  if (moral >= 60) return 'Clima bom no vestiário.'
  if (moral >= 40) return 'Elenco desconfiado: atenção aos resultados.'
  return 'Crise! Desempenho em campo cai.'
}

export function BarraSuperior({ clube, liga, posicao, sininho }: Props) {
  const { mudo, alternarMudo, abrirManual } = useJogo()
  return (
    <header className="relative z-30 border-b-4 sm:sticky sm:top-0 border-sombra bg-noite-2 shadow-[0_4px_0_var(--sombra)]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <MarcaJogo className="hidden border-r-4 border-sombra/40 pr-3 lg:flex" />
          <EscudoPixel escudo={clube.escudo} escala={2} titulo={`Escudo do ${clube.nome}`} />
          <div className="min-w-0">
            <p className="titulo-pixel truncate text-[20px] text-ouro sm:text-[30px]">{clube.nome}</p>
            <p className="font-texto text-[13px] text-apagado">
              {clube.sigla} • {liga.nome}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
          {liga.copa ? (
            <Dica texto={`Copa Relâmpago: ${liga.copa.tamanho} clubes, grupos e mata-mata em jogo único.`}>
              <span className="selo-pixel !border-sombra !bg-ouro-vivo !text-sombra">Copa</span>
            </Dica>
          ) : (
            <Dica texto={dicaDaDivisao(clube.divisao)}>
              <span className={`selo-pixel ${COR_SELO_DIVISAO[clube.divisao]}`}>
                Série {clube.divisao}
              </span>
            </Dica>
          )}
          <Dica texto={posicao ? `${posicao}º lugar na classificação da Série ${clube.divisao}.` : 'A tabela começa a valer na 1ª rodada.'}>
            <span className="selo-pixel">{posicao ? `${posicao}º lugar` : liga.status === 'temporada' ? `Rodada ${liga.rodadaAtual}` : liga.status === 'encerrada' ? 'Encerrada' : 'Pré-temporada'}</span>
          </Dica>
          <Dica texto={`Caixa: ${formatarDinheiroCompleto(clube.caixa)}`}>
            <span className={`flex items-center gap-1 font-texto text-[16px] ${clube.caixa < 0 ? 'text-perigo' : 'text-gramado'}`}>{formatarDinheiro(clube.caixa)}</span>
          </Dica>
          <Dica texto={`Moral ${clube.moral}/100. ${textoMoral(clube.moral)}`}>
            <span className="flex items-center gap-2">
              <span className="titulo-pixel text-[20px] text-apagado">MORAL</span>
              <BarraPixel valor={clube.moral} largura={96} />
            </span>
          </Dica>
          {/* Entrosamento (auditoria INV-05): vale de -3 a +4 em tudo e cai a cada reforco */}
          {liga.status !== 'lobby' && liga.status !== 'mercado' && (
            <Dica texto={textoEntrosamento(clube.entrosamento)}>
              <span className="flex items-center gap-2">
                <span className="titulo-pixel text-[20px] text-apagado">ENTROS.</span>
                <BarraPixel valor={clube.entrosamento} largura={72} />
              </span>
            </Dica>
          )}
          {/* Prancheta a um toque de qualquer aba (item 35 do teste dos amigos), ao lado do sininho */}
          {clube.forjaConcluida && liga.status !== 'lobby' && (
            <button type="button" className="botao-pixel azul !px-2 !py-1" onClick={() => navegar({ tela: 'prancheta', ligaId: liga.id })} aria-label="Prancheta Tática" title="Prancheta Tática">
              <ClipboardList size={16} strokeWidth={3} />
              <span className="hidden text-[13px] lg:inline">Prancheta</span>
            </button>
          )}
          {sininho}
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
          <MenuDoClube ligaId={liga.id} />
        </div>
      </div>
    </header>
  )
}
