// Contrato de Tecnico (passo 8 da Forja, opcao C escolhida pelo dono em 2026-12-15): papel com a
// foto 3x4 presa no clipe, o bonus em clausulas e o carimbo ASSINADO no contrato escolhido.
// Tambem aparece pequeno na Cerimonia de Fundacao e na Sede.
import { INFO_ARQUETIPO } from '../lib/arquetipos'
import type { Arquetipo } from '../tipos/dominio'
import { RetratoArquetipo } from './RetratoArquetipo'

interface Props {
  arquetipo: Arquetipo
  /** Contrato escolhido (borda dourada). */
  escolhido?: boolean
  /** Nome de quem assinou: com ele, o contrato ganha a assinatura e o carimbo. */
  assinatura?: string | null
  /** Sem esta funcao o contrato e so leitura (Cerimonia, Sede ou arquetipo ja definido). */
  aoEscolher?: () => void
  /** Pequeno: so foto, nome e selo (Cerimonia e Sede). */
  compacto?: boolean
}

function Selo({ arquetipo }: { arquetipo: Arquetipo }) {
  const info = INFO_ARQUETIPO[arquetipo]
  return (
    <span
      className={`inline-block border-2 px-2 py-0.5 font-texto text-[12px] font-extrabold ${
        info.jaVale ? 'border-[#1c6a2c] text-[#1c6a2c]' : 'border-[#6a5530] text-[#6a5530]'
      }`}
    >
      {info.vale}
    </span>
  )
}

export function ContratoTecnico({ arquetipo, escolhido = false, assinatura = null, aoEscolher, compacto = false }: Props) {
  const info = INFO_ARQUETIPO[arquetipo]
  const conteudo = (
    <>
      <p className="text-center font-texto text-[11px] font-extrabold tracking-[0.2em]">CONTRATO DE TÉCNICO</p>
      <div className="mt-2 flex gap-3">
        <div className="relative w-fit shrink-0 self-start border-2 border-[#3a2a14] bg-[#fffaf0] p-1" style={{ background: info.fundo }}>
          <span className="absolute -top-2 left-3 h-4 w-2 border-2 border-[#6a6e7a] bg-[#d8dce6]" aria-hidden />
          <RetratoArquetipo arquetipo={arquetipo} escala={2} />
        </div>
        <div className="min-w-0">
          <p className="titulo-pixel text-[26px] leading-none" style={{ color: info.cor }}>
            {info.nome}
          </p>
          <p className="font-texto text-[13px] italic opacity-90">"{info.lema}"</p>
          {compacto ? (
            <p className="mt-1 font-texto text-[13px] font-bold">{info.resumo}</p>
          ) : (
            <ol className="mt-1 space-y-0.5">
              {info.clausulas.map((c, n) => (
                <li key={c} className="font-texto text-[14px] leading-snug">
                  <b>Cláusula {n + 1}ª:</b> {c}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      {/* O carimbo fica ao lado da assinatura (nunca por cima dela) e desce de linha no celular. */}
      <div className="mt-3 flex min-h-[34px] flex-wrap items-end justify-between gap-x-2 gap-y-3">
        <Selo arquetipo={arquetipo} />
        <div className="ml-auto flex flex-wrap items-end justify-end gap-x-3 gap-y-2">
          {assinatura && (
            <span className="carimbo-assinado pointer-events-none px-2 text-[22px] leading-tight" aria-hidden>
              ASSINADO
            </span>
          )}
          <span className="min-w-[100px] border-b-2 border-[#3a2a14] px-1 text-center font-texto text-[14px] font-bold italic">
            {assinatura ?? ' '}
          </span>
        </div>
      </div>
    </>
  )
  const classe = `papel-contrato relative block w-full p-3 text-left ${escolhido ? 'escolhido' : ''}`
  if (!aoEscolher) {
    return (
      <article className={classe} aria-label={`Contrato de ${info.nome}${assinatura ? ', assinado' : ''}`}>
        {conteudo}
      </article>
    )
  }
  return (
    <button type="button" className={`${classe} cursor-pointer`} aria-pressed={escolhido} aria-label={`Contrato de ${info.nome}`} onClick={aoEscolher}>
      {conteudo}
    </button>
  )
}
