// Duelo Simultaneo do penalti: o batedor escolhe canto e execucao, o goleiro escolhe canto e postura,
// sem ver a escolha do outro. 10 segundos: quem nao escolhe a tempo fica com a escolha do Auxiliar.
// Depois do chute, a revelacao mostra as duas escolhas no desenho do gol.
import { Hand, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FichaAtributos } from '../../lib/atributos'
import {
  EFEITO_EXECUCAO,
  EFEITO_MIND_GAME,
  EFEITO_POSTURA_GOLEIRO,
  EXECUCOES,
  NOME_EXECUCAO,
  NOME_MIND_GAME,
  NOME_POSTURA_GOLEIRO,
  NOME_ZONA,
  POSTURAS_GOLEIRO,
  type EscolhaBatedor,
  type EscolhaGoleiro,
  type Execucao,
  type MindGame,
  type PosturaGoleiro,
  type ResultadoCobranca,
  type Zona,
} from '../../lib/motor/penaltis'

export const SEGUNDOS_PARA_ESCOLHER = 10

/** Grade do gol vista de tras do batedor: cantos altos e baixos dos lados, centro no meio. */
const GRADE: ReadonlyArray<{ zona: Zona; classe: string }> = [
  { zona: 'esq_alta', classe: 'col-start-1 row-start-1' },
  { zona: 'esq_baixa', classe: 'col-start-1 row-start-2' },
  { zona: 'centro', classe: 'col-start-2 row-span-2 row-start-1' },
  { zona: 'dir_alta', classe: 'col-start-3 row-start-1' },
  { zona: 'dir_baixa', classe: 'col-start-3 row-start-2' },
]

export interface PessoaDuelo {
  nome: string
  ficha: FichaAtributos
  energia: number
}

interface Props {
  modo: 'bater' | 'defender'
  titulo: string
  batedor: PessoaDuelo
  goleiro: PessoaDuelo
  /** Tendencia do batedor (dossie). */
  dossie: string
  aoBater: (e: EscolhaBatedor) => void
  aoDefender: (e: EscolhaGoleiro) => void
  /** O tempo acabou: segue com a escolha do Auxiliar. */
  aoEsgotar: () => void
  mindGame?: { disponivel: boolean; aoUsar: (m: MindGame) => void }
}

function Gol({ selecionada, aoEscolher, marcas, compacto, soMarcas }: { selecionada: Zona | null; aoEscolher?: (z: Zona) => void; marcas?: Partial<Record<Zona, string>>; compacto?: boolean; soMarcas?: boolean }) {
  return (
    <div className={`relative mx-auto w-full border-x-[6px] border-t-[6px] border-white/90 bg-[repeating-linear-gradient(90deg,#ffffff1f_0_6px,transparent_6px_12px),repeating-linear-gradient(0deg,#ffffff1f_0_6px,transparent_6px_12px)] p-1 ${compacto ? 'max-w-[300px]' : 'max-w-md'}`}>
      <div className={`grid grid-cols-[1fr_0.8fr_1fr] grid-rows-2 gap-1 ${compacto ? 'aspect-[3/1.05]' : 'aspect-[3/1.4]'}`}>
        {GRADE.map(({ zona, classe }) => (
          <button
            key={zona}
            type="button"
            disabled={!aoEscolher}
            className={`${classe} flex items-center justify-center border-2 px-0.5 text-center font-texto text-[11px] font-extrabold leading-tight transition-colors sm:text-[12px] ${
              selecionada === zona ? 'border-ouro-vivo bg-ouro-vivo/85 text-sombra' : 'border-white/60 bg-white/10 text-white hover:bg-white/30'
            }`}
            aria-pressed={selecionada === zona}
            aria-label={NOME_ZONA[zona]}
            onClick={() => aoEscolher?.(zona)}
          >
            {marcas?.[zona] ?? (soMarcas ? '' : NOME_ZONA[zona])}
          </button>
        ))}
      </div>
    </div>
  )
}

function Atributos({ itens }: { itens: ReadonlyArray<[string, number]> }) {
  return (
    <span className="font-texto text-[11px] text-white/85 sm:text-[12px]">
      {itens.map(([n, v]) => `${n} ${Math.round(v)}`).join(' • ')}
    </span>
  )
}

/**
 * Comandos do duelo POR CIMA da transmissao (translucidos, sem rolar a tela): a camera ja esta atras
 * do batedor, entao esquerda e direita da grade sao as mesmas da cena.
 */
export function DueloPenalti(p: Props) {
  const [zona, setZona] = useState<Zona | null>(null)
  const [execucao, setExecucao] = useState<Execucao>('colocada')
  const [postura, setPostura] = useState<PosturaGoleiro>('antecipar')
  const [restam, setRestam] = useState(SEGUNDOS_PARA_ESCOLHER)
  const { aoEsgotar } = p

  useEffect(() => {
    if (restam <= 0) {
      aoEsgotar()
      return
    }
    const id = window.setTimeout(() => setRestam((r) => r - 1), 1000)
    return () => window.clearTimeout(id)
  }, [restam, aoEsgotar])

  const confirmar = () => {
    if (!zona) return
    if (p.modo === 'bater') p.aoBater({ zona, execucao })
    else p.aoDefender({ zona, postura })
  }
  const fb = p.batedor.ficha
  const fg = p.goleiro.ficha
  const cavadinhaArriscada = p.modo === 'bater' && execucao === 'cavadinha' && (fb.compostura < 70 || fb.tecnica < 65)
  const opcoes = p.modo === 'bater' ? EXECUCOES : POSTURAS_GOLEIRO
  const escolhida = p.modo === 'bater' ? execucao : postura

  return (
    <section
      className="absolute inset-0 flex flex-col justify-between gap-1 bg-[linear-gradient(to_bottom,#0008,transparent_30%,transparent_45%,#000b)] p-1.5 text-white sm:p-2"
      aria-label="Duelo de pênalti"
    >
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="titulo-pixel text-[20px] leading-none text-ouro-vivo drop-shadow-[2px_2px_0_#000] sm:text-[28px]">{p.titulo}</h2>
          <span className={`flex items-center gap-1 bg-sombra/80 px-1 font-texto text-[14px] font-extrabold sm:text-[16px] ${restam <= 3 ? 'text-perigo-vivo' : ''}`} role="timer" aria-label={`${restam} segundos`}>
            <Timer size={14} /> {restam}s
          </span>
        </div>
        <div className="h-1.5 w-full bg-white/25">
          <div className="h-full bg-ouro-vivo transition-[width] duration-1000 ease-linear" style={{ width: `${(restam / SEGUNDOS_PARA_ESCOLHER) * 100}%` }} />
        </div>
        <p className="hidden leading-tight sm:block">
          <b className={`font-texto text-[13px] ${p.modo === 'bater' ? 'text-ouro-vivo' : ''}`}>{p.batedor.nome}</b>{' '}
          <Atributos itens={[['Pênalti', fb.cobrancaDePenalti], ['Compostura', fb.compostura], ['Força', fb.forcaFisica], ['Energia', p.batedor.energia]]} />
          <span className="mx-1 font-texto text-[12px] text-white/70">x</span>
          <b className={`font-texto text-[13px] ${p.modo === 'defender' ? 'text-ouro-vivo' : ''}`}>{p.goleiro.nome}</b>{' '}
          <Atributos itens={[['Def. Pênalti', fg.defesaDePenalti], ['Reflexos', fg.reflexos], ['Impulsão', fg.impulsao], ['Energia', p.goleiro.energia]]} />
        </p>
        <p className="truncate font-texto text-[11px] text-white/85 sm:text-[12px]">Dossiê de {p.batedor.nome}: {p.dossie}</p>
      </div>

      <div className="space-y-1 bg-sombra/55 p-1 sm:p-1.5">
        <p className="text-center font-texto text-[11px] font-extrabold sm:text-[12px]">
          {p.modo === 'bater' ? 'Escolha o canto (visto de trás do batedor, como na tela)' : 'Para onde você pula? (visto de trás do batedor, como na tela)'}
        </p>
        <Gol selecionada={zona} aoEscolher={setZona} compacto />
        <div className="flex flex-wrap items-center justify-center gap-1" role="group" aria-label={p.modo === 'bater' ? 'Execução' : 'Postura'}>
          {opcoes.map((o) => (
            <button
              key={o}
              type="button"
              className="aba-pixel !px-2 !py-0.5 !text-[12px]"
              aria-pressed={escolhida === o}
              title={p.modo === 'bater' ? EFEITO_EXECUCAO[o as Execucao] : EFEITO_POSTURA_GOLEIRO[o as PosturaGoleiro]}
              onClick={() => (p.modo === 'bater' ? setExecucao(o as Execucao) : setPostura(o as PosturaGoleiro))}
            >
              {p.modo === 'bater' ? NOME_EXECUCAO[o as Execucao] : NOME_POSTURA_GOLEIRO[o as PosturaGoleiro]}
            </button>
          ))}
          {p.mindGame &&
            (['provocar', 'pedir_calma'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className="botao-pixel fantasma !px-1.5 !py-0.5 !text-[11px]"
                disabled={!p.mindGame?.disponivel}
                title={`Mind game (1 por rodada): ${EFEITO_MIND_GAME[m]}`}
                onClick={() => p.mindGame?.aoUsar(m)}
              >
                {NOME_MIND_GAME[m]}
              </button>
            ))}
          <button type="button" className="botao-pixel verde !px-3 !py-1 !text-[14px]" disabled={!zona} onClick={confirmar}>
            <Hand size={14} strokeWidth={3} /> {p.modo === 'bater' ? 'Bater!' : 'Pular!'}
          </button>
        </div>
        <p className="hidden text-center font-texto text-[11px] text-white/85 sm:block">
          {p.modo === 'bater' ? EFEITO_EXECUCAO[execucao] : EFEITO_POSTURA_GOLEIRO[postura]}
        </p>
        {cavadinhaArriscada && <p className="text-center font-texto text-[12px] font-bold text-ouro-vivo">Arriscado: falta frieza ou técnica para a cavadinha.</p>}
      </div>
    </section>
  )
}

const TEXTO_RESULTADO: Readonly<Record<ResultadoCobranca, string>> = {
  gol: 'GOL!',
  defesa: 'DEFENDEU!',
  fora: 'PRA FORA!',
  trave: 'NA TRAVE!',
  travessao: 'NO TRAVESSÃO!',
}

/** Revelacao, por cima da transmissao: onde a bola foi e onde o goleiro pulou. */
export function RevelacaoPenalti({ batedor, goleiro, resultado, nome }: { batedor: EscolhaBatedor; goleiro: EscolhaGoleiro; resultado: ResultadoCobranca; nome: string }) {
  const marcas: Partial<Record<Zona, string>> = {}
  marcas[goleiro.zona] = 'Goleiro'
  marcas[batedor.zona] = batedor.zona === goleiro.zona ? 'Bola + goleiro' : 'Bola'
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-[linear-gradient(to_bottom,#000a,transparent)] p-2 pb-8" role="status" aria-label="Resultado do pênalti">
      <div className="min-w-0 space-y-1">
        <p className={`titulo-pixel entrar-pixel text-[34px] leading-none drop-shadow-[3px_3px_0_#000] sm:text-[48px] ${resultado === 'gol' ? 'text-ouro-vivo' : 'text-white'}`}>{TEXTO_RESULTADO[resultado]}</p>
        <p className="font-texto text-[12px] font-bold text-white drop-shadow-[1px_1px_0_#000] sm:text-[13px]">
          {nome}: {NOME_EXECUCAO[batedor.execucao]} em {NOME_ZONA[batedor.zona]}
          <br />
          Goleiro: {NOME_POSTURA_GOLEIRO[goleiro.postura]} em {NOME_ZONA[goleiro.zona]}
        </p>
      </div>
      <div className="w-[38%] min-w-[130px] max-w-[220px] shrink-0 opacity-90">
        <Gol selecionada={batedor.zona} marcas={marcas} compacto soMarcas />
      </div>
    </div>
  )
}
