// Passos 6 e 7 da Forja: Estudio de Uniformes (decisao do dono em 2026-12-15). O uniforme aparece
// completo "de album" (camisa, calcao e meiao) e muda na hora; o boneco correndo, ao lado, e a
// ilustracao de como fica no jogador. Tudo por escolhas: padrao, 3 cores, gola, manga, cor do
// calcao e do meiao, patrocinio.
import { Dices, Palette, Shield, Shuffle } from 'lucide-react'
import { useMemo } from 'react'
import { BonecoPixel } from '../../componentes/BonecoPixel'
import { CamisaPixel } from '../../componentes/CamisaPixel'
import { CalcaoPixel, MeiaoPixel } from '../../componentes/KitPixel'
import { indiceCalcao, indiceMeiao, type Aparencia } from '../../lib/boneco'
import { PALETA_RETRO } from '../../lib/paleta'
import { som } from '../../lib/som'
import {
  LISTA_GOLAS,
  LISTA_MANGAS,
  LISTA_PADROES,
  MAX_PATROCINIO,
  NOME_PADRAO,
  PATROCINIOS_FICTICIOS,
  uniformesParecidos,
} from '../../lib/uniforme'
import type { Gola, Manga, PadraoUniforme, Uniforme } from '../../tipos/dominio'
import { SeletorCor } from './PecasForja'

const NOME_GOLA: Record<Gola, string> = { redonda: 'Redonda', v: 'Em V', polo: 'Polo' }
const NOME_MANGA: Record<Manga, string> = { curta: 'Curta', longa: 'Longa' }
const NOME_INDICE = ['Primária', 'Secundária', 'Detalhes'] as const

interface Props {
  uniforme: Uniforme
  aoMudar: (u: Uniforme) => void
  /** No reserva: o titular, para avisar se ficaram parecidos. */
  titular?: Uniforme
  /** Cores do escudo (hex): botao "Usar as cores do escudo". */
  coresEscudo: [string, string, string]
  /** Jogador da ilustracao (no celular ele fica junto do uniforme; no computador, na coluna ao lado). */
  aparencia: Aparencia
  aoOutroJogador: () => void
}

const indicePaleta = (hex: string) => PALETA_RETRO.findIndex((c) => c.toLowerCase() === hex.toLowerCase())

function Alternativas<T extends string>({
  rotulo,
  opcoes,
  nomes,
  escolhido,
  aoEscolher,
}: {
  rotulo: string
  opcoes: readonly T[]
  nomes: Record<T, string>
  escolhido: T
  aoEscolher: (v: T) => void
}) {
  return (
    <fieldset>
      <legend className="rotulo-pixel">{rotulo}</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={o === escolhido}
            className={`botao-pixel ${o === escolhido ? 'verde' : 'fantasma'}`}
            onClick={() => {
              som.clique()
              aoEscolher(o)
            }}
          >
            {nomes[o]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Qual das 3 cores do uniforme vai no calcao (ou no meiao). */
function CorDaPeca({ rotulo, uniforme, escolhido, aoEscolher }: { rotulo: string; uniforme: Uniforme; escolhido: 0 | 1 | 2; aoEscolher: (i: 0 | 1 | 2) => void }) {
  return (
    <fieldset>
      <legend className="rotulo-pixel">{rotulo}</legend>
      <div className="flex flex-wrap gap-2">
        {([0, 1, 2] as const).map((i) => (
          <button
            key={i}
            type="button"
            aria-pressed={i === escolhido}
            className={`botao-pixel ${i === escolhido ? 'verde' : 'fantasma'}`}
            onClick={() => {
              som.clique()
              aoEscolher(i)
            }}
          >
            {/* amostra da tinta do uniforme (cor de desenho, nao do tema) */}
            <span className="inline-block h-4 w-4 border-2 border-black/40" style={{ background: uniforme.cores[i] }} />
            {NOME_INDICE[i]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function PassoUniforme({ uniforme, aoMudar, titular, coresEscudo, aparencia, aoOutroJogador }: Props) {
  const mudar = (parcial: Partial<Uniforme>) => aoMudar({ ...uniforme, ...parcial })
  const mudarCor = (i: 0 | 1 | 2, indice: number) => {
    const cores = [...uniforme.cores] as [string, string, string]
    cores[i] = PALETA_RETRO[indice]
    mudar({ cores })
  }
  const padroes = useMemo(
    () => LISTA_PADROES.map((padrao) => ({ padrao, amostra: { ...uniforme, padrao } })),
    [uniforme],
  )
  const parecido = titular ? uniformesParecidos(titular, uniforme) : false

  const proximoPatrocinio = () => {
    som.clique()
    const atual = PATROCINIOS_FICTICIOS.indexOf(uniforme.patrocinio)
    mudar({ patrocinio: PATROCINIOS_FICTICIOS[(atual + 1) % PATROCINIOS_FICTICIOS.length] })
  }

  return (
    <div className="space-y-5">
      {/* Uniforme completo "de album" */}
      <figure
        className="caixa-papel flex flex-col items-center gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-center sm:gap-x-6"
        aria-label="Uniforme completo"
      >
        <div className="flex items-end gap-3">
          <CamisaPixel uniforme={uniforme} escala={5} titulo={`Camisa: ${NOME_PADRAO[uniforme.padrao]}`} />
          <div className="flex flex-col items-center gap-2 lg:hidden">
            <BonecoPixel uniforme={uniforme} aparencia={aparencia} escala={3} titulo="Jogador com o uniforme (celular)" />
            <button type="button" className="botao-pixel fantasma !px-2 !py-1" onClick={aoOutroJogador}>
              <Shuffle size={12} strokeWidth={3} /> Outro
            </button>
          </div>
        </div>
        <div className="flex items-end gap-3 sm:flex-col sm:items-center">
          <CalcaoPixel uniforme={uniforme} escala={4} titulo={`Calção: ${NOME_INDICE[indiceCalcao(uniforme)]}`} />
          <MeiaoPixel uniforme={uniforme} escala={3} titulo={`Meião: ${NOME_INDICE[indiceMeiao(uniforme)]}`} />
        </div>
      </figure>

      {parecido && (
        <p className="border-4 border-sombra bg-ouro-vivo p-3 font-texto text-[14px] font-bold text-sombra">
          O reserva está parecido com o titular. Quando as camisas dos dois times se confundem, o visitante joga de reserva:
          escolha cores bem diferentes para nunca ficar sem uniforme.
        </p>
      )}

      <fieldset>
        <legend className="rotulo-pixel">Padrão da camisa</legend>
        <div role="group" aria-label="Padrão da camisa" className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
          {padroes.map(({ padrao, amostra }) => {
            const ativo = padrao === uniforme.padrao
            return (
              <button
                key={padrao}
                type="button"
                aria-pressed={ativo}
                onClick={() => {
                  som.clique()
                  mudar({ padrao: padrao as PadraoUniforme })
                }}
                className={`flex flex-col items-center gap-1 border-4 p-1 ${ativo ? 'border-sombra bg-ouro-vivo' : 'border-transparent bg-painel-2 hover:border-borda'}`}
              >
                <CamisaPixel uniforme={amostra} escala={2} />
                <span className={`text-center font-texto text-[12px] font-bold leading-tight ${ativo ? 'text-sombra' : 'text-texto'}`}>
                  {NOME_PADRAO[padrao]}
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <div>
        <div className="grid gap-x-6 xl:grid-cols-2">
          {([0, 1, 2] as const).map((i) => (
            <SeletorCor
              key={i}
              rotulo={`Cor ${NOME_INDICE[i].toLowerCase()}`}
              cor={indicePaleta(uniforme.cores[i])}
              aoEscolher={(c) => mudarCor(i, c)}
            />
          ))}
        </div>
        <button
          type="button"
          className="botao-pixel fantasma"
          onClick={() => {
            som.clique()
            mudar({ cores: coresEscudo })
          }}
        >
          <Shield size={14} strokeWidth={3} /> Usar as cores do escudo
        </button>
        {titular && (
          <button
            type="button"
            className="botao-pixel fantasma ml-2 mt-2"
            onClick={() => {
              som.clique()
              const [p, s, d] = titular.cores
              mudar({ cores: [s, p, d] })
            }}
          >
            <Palette size={14} strokeWidth={3} /> Inverter as cores do titular
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Alternativas rotulo="Gola" opcoes={LISTA_GOLAS} nomes={NOME_GOLA} escolhido={uniforme.gola} aoEscolher={(gola) => mudar({ gola })} />
        <Alternativas rotulo="Manga" opcoes={LISTA_MANGAS} nomes={NOME_MANGA} escolhido={uniforme.manga} aoEscolher={(manga) => mudar({ manga })} />
        <CorDaPeca rotulo="Cor do calção" uniforme={uniforme} escolhido={indiceCalcao(uniforme)} aoEscolher={(calcao) => mudar({ calcao })} />
        <CorDaPeca rotulo="Cor do meião" uniforme={uniforme} escolhido={indiceMeiao(uniforme)} aoEscolher={(meiao) => mudar({ meiao })} />
      </div>

      <div>
        <label className="rotulo-pixel" htmlFor="forja-patrocinio">
          Patrocínio (fictício, opcional)
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="forja-patrocinio"
            className="campo-pixel min-w-0 flex-1"
            maxLength={MAX_PATROCINIO}
            placeholder="Padaria do Bairro"
            value={uniforme.patrocinio}
            onChange={(e) => mudar({ patrocinio: e.target.value })}
          />
          <button type="button" className="botao-pixel fantasma" onClick={proximoPatrocinio}>
            <Dices size={14} strokeWidth={3} /> Sugerir
          </button>
        </div>
      </div>
    </div>
  )
}
