// Tracos RPG de um jogador do jeito que o tecnico pode ver (Secao 3, item 3): selos coloridos quando ja
// foram descobertos, "?" com bolinhas dos jogos que faltam no proprio elenco, nada para os outros.
import { Bone, Flag, Star, Waves, type LucideIcon } from 'lucide-react'
import { INFO_TRACOS, JOGOS_PARA_REVELAR_TRACOS, SIGLA_TRACO, type VisaoTracos } from '../lib/tracos'
import type { TracoRPG } from '../tipos/dominio'

const ICONE_TRACO: Record<TracoRPG, LucideIcon> = { copero: Star, lider: Flag, irregular: Waves, canela_vidro: Bone }

/** Fundo e borda de cada traco (cores do tema, legiveis no Dia e na Noite). */
const CLASSE_SELO_TRACO: Record<TracoRPG, string> = {
  copero: 'border-ouro bg-ouro-vivo/20 text-ouro',
  lider: 'border-celeste bg-celeste-vivo/20 text-celeste',
  irregular: 'border-rosa bg-rosa/10 text-rosa',
  canela_vidro: 'border-perigo bg-perigo-vivo/15 text-perigo',
}

export function SeloTraco({ traco, completo = false }: { traco: TracoRPG; completo?: boolean }) {
  const Icone = ICONE_TRACO[traco]
  return (
    <span className={`inline-flex items-center gap-0.5 border-2 px-1 font-texto text-[11px] font-extrabold leading-tight ${CLASSE_SELO_TRACO[traco]}`} title={`${INFO_TRACOS[traco].nome}: ${INFO_TRACOS[traco].efeito}`}>
      <Icone size={10} strokeWidth={3} aria-hidden="true" />
      {completo ? INFO_TRACOS[traco].nome : SIGLA_TRACO[traco]}
    </span>
  )
}

/** Bolinhas dos jogos ja feitos (●) e dos que faltam (○) para descobrir os tracos. */
export function SeloMisterio({ faltam }: { faltam: number }) {
  const feitos = JOGOS_PARA_REVELAR_TRACOS - faltam
  return (
    <span
      className="inline-flex items-center gap-0.5 border-2 border-dashed border-borda px-1 font-texto text-[11px] font-extrabold leading-tight text-apagado"
      title={`Traços: descobre em mais ${faltam} ${faltam === 1 ? 'jogo' : 'jogos'} pelo clube`}
      aria-label={`Traços desconhecidos: ${feitos} de ${JOGOS_PARA_REVELAR_TRACOS} jogos`}
    >
      ? <span className="tracking-[1px] text-gramado">{'●'.repeat(feitos)}{'○'.repeat(faltam)}</span>
    </span>
  )
}

/** So o icone do traco (listas apertadas, como a da Prancheta); o nome aparece ao passar o mouse. */
function IconeTraco({ traco }: { traco: TracoRPG }) {
  const Icone = ICONE_TRACO[traco]
  return (
    <span className={`inline-flex h-[16px] w-[16px] items-center justify-center border-2 ${CLASSE_SELO_TRACO[traco]}`} title={`${INFO_TRACOS[traco].nome}: ${INFO_TRACOS[traco].efeito}`} aria-label={INFO_TRACOS[traco].nome}>
      <Icone size={9} strokeWidth={3} aria-hidden="true" />
    </span>
  )
}

/** Versao curta para listas: selos, mistério ou "sem traços" (nada quando o tecnico nao pode saber). */
export function TracosNaLista({ tracos, visao, compacto = false }: { tracos: readonly TracoRPG[]; visao: VisaoTracos; compacto?: boolean }) {
  if (compacto) {
    if (!visao.revelado) {
      if (visao.faltam === null) return null
      const feitos = JOGOS_PARA_REVELAR_TRACOS - visao.faltam
      return (
        <span className="font-texto text-[9px] leading-none tracking-[1px] text-gramado" title={`Traços: descobre em mais ${visao.faltam} ${visao.faltam === 1 ? 'jogo' : 'jogos'} pelo clube`} aria-label={`Traços desconhecidos: ${feitos} de ${JOGOS_PARA_REVELAR_TRACOS} jogos`}>
          {'●'.repeat(feitos)}
          {'○'.repeat(visao.faltam)}
        </span>
      )
    }
    if (tracos.length === 0) return null
    return (
      <span className="inline-flex gap-0.5">
        {tracos.map((t) => (
          <IconeTraco key={t} traco={t} />
        ))}
      </span>
    )
  }
  if (!visao.revelado) return visao.faltam === null ? null : <SeloMisterio faltam={visao.faltam} />
  if (tracos.length === 0) return <span className="font-texto text-[11px] text-apagado">Sem traços</span>
  return (
    <span className="inline-flex gap-1">
      {tracos.map((t) => (
        <SeloTraco key={t} traco={t} />
      ))}
    </span>
  )
}

/** Versao da ficha: cada traco com o efeito escrito. */
export function TracosNaFicha({ tracos, visao }: { tracos: readonly TracoRPG[]; visao: VisaoTracos }) {
  if (!visao.revelado && visao.faltam === null) return null
  return (
    <section className="mt-2" aria-label="Traços RPG">
      <p className="font-texto text-[12px] font-extrabold">Traços RPG</p>
      {!visao.revelado ? (
        <p className="mt-0.5 flex items-center gap-1.5 font-texto text-[12px] text-apagado">
          <SeloMisterio faltam={visao.faltam ?? JOGOS_PARA_REVELAR_TRACOS} />
          Descobre em mais {visao.faltam} {visao.faltam === 1 ? 'jogo' : 'jogos'} pelo clube.
        </p>
      ) : tracos.length === 0 ? (
        <p className="font-texto text-[12px] text-apagado">Sem traços: joga sempre do mesmo jeito.</p>
      ) : (
        <ul className="mt-0.5 space-y-1">
          {tracos.map((t) => {
            const Icone = ICONE_TRACO[t]
            return (
              <li key={t} className={`border-l-4 bg-painel px-2 py-0.5 font-texto text-[12px] ${CLASSE_SELO_TRACO[t].split(' ').filter((c) => c.startsWith('border-') || c.startsWith('text-')).join(' ')}`}>
                <span className="flex items-center gap-1 font-extrabold">
                  <Icone size={11} strokeWidth={3} aria-hidden="true" /> {INFO_TRACOS[t].nome}
                </span>
                <span className="text-texto">{INFO_TRACOS[t].efeito}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
