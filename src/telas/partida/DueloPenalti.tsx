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

function Gol({ selecionada, aoEscolher, marcas }: { selecionada: Zona | null; aoEscolher?: (z: Zona) => void; marcas?: Partial<Record<Zona, string>> }) {
  return (
    <div className="relative mx-auto w-full max-w-md border-x-8 border-t-8 border-white bg-[repeating-linear-gradient(90deg,#ffffff22_0_6px,transparent_6px_12px),repeating-linear-gradient(0deg,#ffffff22_0_6px,transparent_6px_12px)] p-1 shadow-[0_6px_0_#1d4d26]">
      <div className="grid aspect-[3/1.4] grid-cols-[1fr_0.8fr_1fr] grid-rows-2 gap-1">
        {GRADE.map(({ zona, classe }) => (
          <button
            key={zona}
            type="button"
            disabled={!aoEscolher}
            className={`${classe} flex items-center justify-center border-2 font-texto text-[12px] font-extrabold transition-colors ${
              selecionada === zona ? 'border-ouro-vivo bg-ouro-vivo/80 text-sombra' : 'border-white/50 bg-white/10 text-white hover:bg-white/25'
            }`}
            aria-pressed={selecionada === zona}
            aria-label={NOME_ZONA[zona]}
            onClick={() => aoEscolher?.(zona)}
          >
            {marcas?.[zona] ?? NOME_ZONA[zona]}
          </button>
        ))}
      </div>
    </div>
  )
}

function Atributos({ itens }: { itens: ReadonlyArray<[string, number]> }) {
  return (
    <ul className="flex flex-wrap gap-1 font-texto text-[12px]">
      {itens.map(([n, v]) => (
        <li key={n} className="border-2 border-sombra bg-painel px-1">
          {n} <b>{Math.round(v)}</b>
        </li>
      ))}
    </ul>
  )
}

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

  return (
    <section className="caixa-rpg space-y-3" aria-label="Duelo de pênalti">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="titulo-pixel text-[28px] text-ouro">{p.titulo}</h2>
        <span className={`flex items-center gap-1 font-texto text-[16px] font-extrabold ${restam <= 3 ? 'text-perigo' : ''}`} role="timer" aria-label={`${restam} segundos`}>
          <Timer size={16} /> {restam}s
        </span>
      </div>
      <div className="h-2 w-full border-2 border-sombra bg-[var(--barra-vazia)]">
        <div className="h-full bg-ouro-vivo transition-[width] duration-1000 ease-linear" style={{ width: `${(restam / SEGUNDOS_PARA_ESCOLHER) * 100}%` }} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className={`border-4 p-2 ${p.modo === 'bater' ? 'border-ouro-vivo' : 'border-sombra'}`}>
          <p className="font-texto text-[13px] text-apagado">Batedor</p>
          <p className="font-texto text-[16px] font-extrabold">{p.batedor.nome}</p>
          <Atributos itens={[['Pênalti', fb.cobrancaDePenalti], ['Compostura', fb.compostura], ['Força', fb.forcaFisica], ['Energia', p.batedor.energia]]} />
          <p className="mt-1 font-texto text-[12px]">Dossiê: {p.dossie}</p>
        </div>
        <div className={`border-4 p-2 ${p.modo === 'defender' ? 'border-ouro-vivo' : 'border-sombra'}`}>
          <p className="font-texto text-[13px] text-apagado">Goleiro</p>
          <p className="font-texto text-[16px] font-extrabold">{p.goleiro.nome}</p>
          <Atributos itens={[['Def. Pênalti', fg.defesaDePenalti], ['Reflexos', fg.reflexos], ['Impulsão', fg.impulsao], ['Energia', p.goleiro.energia]]} />
        </div>
      </div>

      <div className="bg-[#2e7d32] p-3">
        <p className="mb-2 text-center font-texto text-[13px] font-extrabold text-white">
          {p.modo === 'bater' ? 'Escolha o canto (visto de trás do batedor)' : 'Para onde você pula? (visto de trás do batedor)'}
        </p>
        <Gol selecionada={zona} aoEscolher={setZona} />
      </div>

      {p.modo === 'bater' ? (
        <fieldset>
          <legend className="font-texto text-[14px] font-extrabold">Execução</legend>
          <div className="flex flex-wrap gap-1">
            {EXECUCOES.map((e) => (
              <button key={e} type="button" className="aba-pixel" aria-pressed={execucao === e} onClick={() => setExecucao(e)}>
                {NOME_EXECUCAO[e]}
              </button>
            ))}
          </div>
          <p className="mt-1 font-texto text-[13px] text-apagado">{EFEITO_EXECUCAO[execucao]}</p>
          {cavadinhaArriscada && <p className="font-texto text-[13px] font-bold text-perigo">Arriscado: falta frieza ou técnica para a cavadinha.</p>}
        </fieldset>
      ) : (
        <fieldset>
          <legend className="font-texto text-[14px] font-extrabold">Postura</legend>
          <div className="flex flex-wrap gap-1">
            {POSTURAS_GOLEIRO.map((g) => (
              <button key={g} type="button" className="aba-pixel" aria-pressed={postura === g} onClick={() => setPostura(g)}>
                {NOME_POSTURA_GOLEIRO[g]}
              </button>
            ))}
          </div>
          <p className="mt-1 font-texto text-[13px] text-apagado">{EFEITO_POSTURA_GOLEIRO[postura]}</p>
        </fieldset>
      )}

      {p.mindGame && (
        <div className="flex flex-wrap items-center gap-2 border-t-4 border-dashed border-sombra pt-2">
          <span className="font-texto text-[13px] font-extrabold">Mind game (1 por rodada):</span>
          {(['provocar', 'pedir_calma'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className="botao-pixel fantasma !px-2 !py-1 !text-[13px]"
              disabled={!p.mindGame?.disponivel}
              title={EFEITO_MIND_GAME[m]}
              onClick={() => p.mindGame?.aoUsar(m)}
            >
              {NOME_MIND_GAME[m]}
            </button>
          ))}
        </div>
      )}

      <button type="button" className="botao-pixel verde grande w-full" disabled={!zona} onClick={confirmar}>
        <Hand size={16} strokeWidth={3} /> {p.modo === 'bater' ? 'Bater!' : 'Pular!'}
      </button>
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

/** Revelacao: onde a bola foi e onde o goleiro pulou. */
export function RevelacaoPenalti({ batedor, goleiro, resultado, nome }: { batedor: EscolhaBatedor; goleiro: EscolhaGoleiro; resultado: ResultadoCobranca; nome: string }) {
  const marcas: Partial<Record<Zona, string>> = {}
  marcas[goleiro.zona] = `Goleiro (${NOME_POSTURA_GOLEIRO[goleiro.postura]})`
  marcas[batedor.zona] = batedor.zona === goleiro.zona ? `Bola + goleiro` : `Bola (${NOME_EXECUCAO[batedor.execucao]})`
  return (
    <div className="space-y-2 bg-[#2e7d32] p-3 text-center" role="status" aria-label="Resultado do pênalti">
      <p className={`titulo-pixel entrar-pixel text-[40px] drop-shadow-[3px_3px_0_#000] ${resultado === 'gol' ? 'text-ouro-vivo' : 'text-white'}`}>{TEXTO_RESULTADO[resultado]}</p>
      <Gol selecionada={batedor.zona} marcas={marcas} />
      <p className="font-texto text-[13px] text-white">
        {nome}: {NOME_EXECUCAO[batedor.execucao]} em {NOME_ZONA[batedor.zona]} • goleiro: {NOME_POSTURA_GOLEIRO[goleiro.postura]} em {NOME_ZONA[goleiro.zona]}
      </p>
    </div>
  )
}
