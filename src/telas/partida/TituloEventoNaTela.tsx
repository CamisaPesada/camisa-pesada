// Titulo grande do Evento Aleatorio de Partida por cima da transmissao (letreiro de TV em pixel art):
// icone do evento numa moldura da cor dele, o nome em Jersey 10 e o efeito em numeros embaixo, com uma
// barrinha que esvazia enquanto o titulo fica na tela. Nao recebe clique (o campo continua usavel).
import { Beef, Biohazard, Dog, Flame, Footprints, Ghost, Lightbulb, PartyPopper, Snowflake, Sparkles, Swords, Target, Wind, ZapOff, type LucideIcon } from 'lucide-react'
import { DadoD100 } from '../../componentes/DadoD100'
import { SEGUNDOS_TITULO, type IconeTitulo, type TituloEvento } from '../../lib/transmissao/tituloEvento'

const ICONES: Readonly<Record<IconeTitulo, LucideIcon>> = {
  festa: PartyPopper,
  chama: Flame,
  fantasma: Ghost,
  vento: Wind,
  churrasco: Beef,
  enjoo: Biohazard,
  alvo: Target,
  apagao: ZapOff,
  gelo: Snowflake,
  pressao: Swords,
  luz: Lightbulb,
  cachorro: Dog,
  bencao: Sparkles,
  pegadas: Footprints,
}

/** `aoLadoDoRadar`: o radar ocupa o canto de cima a esquerda; o titulo se centraliza no resto do campo. */
export function TituloEventoNaTela({ titulo, aoLadoDoRadar }: { titulo: TituloEvento; aoLadoDoRadar: boolean }) {
  const Icone = ICONES[titulo.icone]
  const { destaque, fundo } = titulo.cores
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-[12%] flex justify-center px-2 ${aoLadoDoRadar ? 'sm:pl-[21%]' : ''}`} role="status" aria-label={`${titulo.titulo}. ${titulo.detalhe}`}>
      <div
        className="titulo-evento flex max-w-[94%] items-stretch border-4 border-[#0b0b0b] shadow-[4px_4px_0_#000]"
        style={{ backgroundColor: fundo }}
      >
        <div className="flex items-center justify-center px-2 sm:px-3" style={{ backgroundColor: destaque }}>
          <Icone className="h-7 w-7 sm:h-9 sm:w-9" color={fundo} strokeWidth={2.75} aria-hidden />
        </div>
        <div className="min-w-0 border-l-4 border-[#0b0b0b] px-2 py-1 sm:px-3">
          <p className="titulo-pixel truncate text-[28px] uppercase leading-none drop-shadow-[2px_2px_0_#000] sm:text-[40px]" style={{ color: destaque }}>
            {titulo.titulo}
          </p>
          <p className="font-texto text-[12px] font-extrabold leading-tight text-white sm:text-[14px]">{titulo.detalhe}</p>
          <div className="mt-1 h-1 w-full bg-white/15">
            <div className="titulo-evento-tempo h-full" style={{ backgroundColor: destaque, animationDuration: `${SEGUNDOS_TITULO}s` }} />
          </div>
        </div>
        {titulo.dado && (
          <div className="flex shrink-0 flex-col items-center justify-center border-l-4 border-[#0b0b0b] px-1.5 py-0.5" title={`Dado da mesa: saiu ${titulo.dado.valor} no d100 (acontece com ${titulo.dado.de} a ${titulo.dado.ate})`}>
            <DadoD100 rolagem={titulo.dado} rolar tamanho={30} />
            <span className="font-texto text-[10px] font-extrabold leading-none text-white">
              {titulo.dado.de}-{titulo.dado.ate}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
