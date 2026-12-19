// Ficha do jogador real (decisao do dono em 2026-12-15, Opcao A): OVR, melhor funcao, os 6 atributos
// que mais pesam nela e as caracteristicas como selos. Os 43 atributos continuam no motor.
import { Binoculars, Star } from 'lucide-react'
import { NOME_ATRIBUTO } from '../lib/atributos'
import type { ClubeReal } from '../lib/baseReal'
import { NOME_CARACTERISTICA, NOME_PAIS, escudoDoClubeReal, uniformeDoClubeReal, type LinhaJogador } from '../lib/bancoDeDados'
import { formatarDinheiro } from '../lib/formatacao'
import { NOME_POSICAO } from '../tipos/dominio'
import { BarraPixel } from './BarraPixel'
import { CamisaPixel } from './CamisaPixel'
import { EscudoPixel } from './EscudoPixel'
import { SeloLado } from './SeloLado'

const NOME_PE = { direito: 'Direito', esquerdo: 'Esquerdo', ambos: 'Ambos' } as const

/** Cor do numero (classes de texto do tema, legiveis no Dia e na Noite). */
function classeNota(valor: number): string {
  if (valor >= 85) return 'text-ouro font-extrabold'
  if (valor >= 75) return 'text-gramado font-bold'
  if (valor >= 65) return 'text-celeste font-bold'
  return 'text-apagado font-bold'
}

/**
 * `moldura` falso: dentro de uma janela (Modal), que ja e uma caixa. `verOcultos`: o arquetipo
 * Olheiro ve tambem os 4 atributos ocultos (Potencial, Regularidade, Jogos Grandes, Propensao a Lesao).
 */
export function FichaJogador({
  linha,
  clube,
  moldura = true,
  verOcultos = false,
}: {
  linha: LinhaJogador
  clube: ClubeReal
  moldura?: boolean
  verOcultos?: boolean
}) {
  const j = linha.jogador
  return (
    <article className={`${moldura ? 'caixa-rpg' : ''} flex flex-col gap-3`} aria-label={`Ficha de ${j.nome}`}>
      <div className="flex items-start gap-3">
        <CamisaPixel uniforme={uniformeDoClubeReal(clube)} escala={2} titulo={`Camisa do ${clube.nome}`} />
        <div className="min-w-0 flex-1">
          <h3 className="titulo-pixel break-words text-[30px] leading-none">{j.nome}</h3>
          {j.nomeCompleto && <p className="font-texto text-[13px] text-apagado">{j.nomeCompleto}</p>}
          <p className="mt-1 flex items-start gap-2 font-texto text-[14px]">
            <EscudoPixel escudo={escudoDoClubeReal(clube)} escala={1} titulo={clube.nome} />
            <span className="min-w-0 pt-0.5">
              {clube.nome} · {linha.idade} anos · {NOME_PAIS[j.nacionalidade] ?? j.nacionalidade}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center border-4 border-sombra bg-ouro-vivo px-3 py-1 text-sombra" title="Força na melhor função">
          <span className="font-texto text-[11px] font-extrabold">OVR</span>
          <span className="titulo-pixel text-[40px] leading-none">{linha.ovr}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="selo-pixel" title={NOME_POSICAO[j.posicao]}>
          {j.posicao}
          <SeloLado realId={j.id} />
        </span>
        <span className="selo-pixel">{linha.nomeFuncao}</span>
        {j.estrela && (
          <span className="selo-pixel !bg-ouro-vivo !text-sombra">
            <Star size={12} strokeWidth={3} className="inline" /> Estrela
          </span>
        )}
        {j.destaque && !j.estrela && <span className="selo-pixel">Titular</span>}
      </div>

      <ul className="space-y-1.5" aria-label="Atributos principais da função">
        {linha.principais.map(({ atributo, valor }) => (
          <li key={atributo} className="flex items-center gap-2 font-texto text-[14px]">
            <span className="w-32 shrink-0">{NOME_ATRIBUTO[atributo]}</span>
            <BarraPixel valor={valor} largura={130} />
            <span className={`w-7 text-right ${classeNota(valor)}`}>{valor}</span>
          </li>
        ))}
      </ul>

      {verOcultos && (
        <section className="border-4 border-dashed border-borda p-2" aria-label="Visão do Olheiro">
          <p className="mb-1 flex items-center gap-1 font-texto text-[13px] font-extrabold text-celeste">
            <Binoculars size={14} strokeWidth={3} /> Visão do Olheiro
          </p>
          <ul className="space-y-1.5">
            {linha.ocultos.map(({ atributo, valor }) => (
              <li key={atributo} className="flex items-center gap-2 font-texto text-[14px]">
                <span className="w-32 shrink-0">{NOME_ATRIBUTO[atributo]}</span>
                <BarraPixel valor={valor} largura={130} />
                <span className={`w-7 text-right ${classeNota(valor)}`}>{valor}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {j.caracteristicas.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Características">
          {j.caracteristicas.map((c) => (
            <span key={c} className="selo-pixel !bg-celeste-vivo !text-sombra">
              {NOME_CARACTERISTICA[c]}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-2 font-texto text-[14px]">
        <span>
          Pé {NOME_PE[j.pe ?? 'direito'].toLowerCase()} · pé ruim{' '}
          <span aria-label={`${linha.peRuim} de 5`} className="text-ouro">
            {'★'.repeat(linha.peRuim)}
            <span className="text-apagado">{'☆'.repeat(5 - linha.peRuim)}</span>
          </span>
        </span>
        <span className="font-extrabold">Valor {formatarDinheiro(linha.valor)}</span>
      </div>
    </article>
  )
}
