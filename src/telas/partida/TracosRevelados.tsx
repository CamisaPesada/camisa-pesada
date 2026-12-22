// Pos-jogo oficial: o jogador completou 3 jogos pelo clube e o tecnico descobre os Tracos RPG dele,
// com um comentario do Eurico Melamba (o retrato e o mesmo do Tutor).
import { SeloTraco } from '../../componentes/SeloTracos'
import { RetratoTutor } from '../../componentes/Tutor'
import { NOME_TUTOR } from '../../contexto/dicas'
import { FALA_TRACO_REVELADO, INFO_TRACOS } from '../../lib/tracos'
import type { TracoRPG } from '../../tipos/dominio'

export function TracosRevelados({ revelados }: { revelados: ReadonlyArray<{ id: string; nome: string; tracos: readonly TracoRPG[] }> }) {
  if (revelados.length === 0) return null
  const primeiro = revelados[0]
  return (
    <section className="space-y-2" aria-label="Traços revelados">
      {revelados.map((r) => (
        <div key={r.id} className="border-4 border-ouro bg-ouro-vivo/20 p-2 text-center">
          <p className="font-texto text-[12px] font-extrabold uppercase tracking-wider">Traço revelado</p>
          <p className="titulo-pixel text-[26px] leading-tight text-ouro">{r.nome}</p>
          <div className="mt-1 flex flex-wrap justify-center gap-1">
            {r.tracos.map((t) => (
              <SeloTraco key={t} traco={t} completo />
            ))}
          </div>
          <ul className="mt-1 font-texto text-[13px]">
            {r.tracos.map((t) => (
              <li key={t}>{INFO_TRACOS[t].efeito}</li>
            ))}
          </ul>
        </div>
      ))}
      <div className="flex items-start gap-2 text-left">
        <div className="shrink-0 border-4 border-sombra bg-celeste-vivo p-1">
          <RetratoTutor escala={1} />
        </div>
        <p className="caixa-papel px-2 py-1 font-texto text-[13px]">
          <span className="font-extrabold">{NOME_TUTOR.toUpperCase()}</span>
          <br />
          {FALA_TRACO_REVELADO[primeiro.tracos[0]]}
        </p>
      </div>
    </section>
  )
}
