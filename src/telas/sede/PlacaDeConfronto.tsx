// Placa de confronto do pre-jogo (pacote RPG, pedido do dono em 2026-12-28: "todos os visuais bonitos"):
// no classico e no mata-mata os dois escudos entram de cada lado e se chocam, com o retrospecto da
// temporada e a fala do Eurico. So mostra: nada muda no jogo.
import { Flame, Swords, Trophy } from 'lucide-react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { RetratoTutor } from '../../componentes/Tutor'
import { FRASES_CLASSICO, FRASES_DECISAO, frasePelaSeed } from '../../lib/rpg'
import type { Clube, Partida } from '../../tipos/dominio'

interface Props {
  partida: Partida
  clube: Clube
  rival: Clube
  /** Classico (rivalidade) ou decisao (mata-mata). */
  tipo: 'classico' | 'decisao'
  /** Jogos da temporada (o retrospecto e entre os dois). */
  partidas: readonly Partida[]
  /** Por que viraram rivais (ex.: "nasceu num mata-mata"). */
  origem?: string | null
}

export function PlacaDeConfronto({ partida, clube, rival, tipo, partidas, origem }: Props) {
  const entreOsDois = partidas.filter(
    (p) =>
      p.id !== partida.id &&
      p.status === 'encerrada' &&
      ((p.mandanteId === clube.id && p.visitanteId === rival.id) || (p.mandanteId === rival.id && p.visitanteId === clube.id)),
  )
  let v = 0
  let e = 0
  let d = 0
  for (const p of entreOsDois) {
    const meus = p.mandanteId === clube.id ? (p.golsMandante ?? 0) : (p.golsVisitante ?? 0)
    const deles = p.mandanteId === clube.id ? (p.golsVisitante ?? 0) : (p.golsMandante ?? 0)
    if (meus > deles) v++
    else if (meus < deles) d++
    else e++
  }
  const classico = tipo === 'classico'
  const frase = frasePelaSeed(partida.seed, classico ? FRASES_CLASSICO : FRASES_DECISAO)
  const Icone = classico ? Flame : Trophy
  return (
    <section
      aria-label={classico ? 'Clássico' : 'Jogo decisivo'}
      className={`relative overflow-hidden border-4 border-sombra px-3 py-3 text-center shadow-[4px_4px_0_var(--color-sombra)] ${
        classico ? 'bg-[linear-gradient(90deg,var(--color-perigo-escuro),var(--color-perigo-vivo),var(--color-perigo-escuro))]' : 'bg-[linear-gradient(90deg,var(--color-ouro-escuro),var(--color-ouro-vivo),var(--color-ouro-escuro))]'
      }`}
    >
      <p className={`flex items-center justify-center gap-2 font-titulo text-[24px] leading-none tracking-wider ${classico ? 'text-papel' : 'text-sombra'}`}>
        <Icone size={16} strokeWidth={3} aria-hidden /> {classico ? `CLÁSSICO • ${clube.sigla} x ${rival.sigla}` : 'DECISÃO'} <Icone size={16} strokeWidth={3} aria-hidden />
      </p>
      <div className="my-2 flex items-center justify-center gap-3 sm:gap-6">
        <span className="choque-esquerda flex flex-col items-center gap-1">
          <span className="border-4 border-sombra bg-papel p-1">
            <EscudoPixel escudo={clube.escudo} escala={3} titulo={clube.nome} />
          </span>
          <span className={`font-texto text-[13px] font-extrabold ${classico ? 'text-papel' : 'text-sombra'}`}>{clube.sigla}</span>
        </span>
        <span className="faisca-confronto flex h-12 w-12 items-center justify-center rotate-45 border-4 border-sombra bg-papel" aria-hidden>
          <Swords size={22} strokeWidth={3} className="-rotate-45 text-perigo" />
        </span>
        <span className="choque-direita flex flex-col items-center gap-1">
          <span className="border-4 border-sombra bg-papel p-1">
            <EscudoPixel escudo={rival.escudo} escala={3} titulo={rival.nome} />
          </span>
          <span className={`font-texto text-[13px] font-extrabold ${classico ? 'text-papel' : 'text-sombra'}`}>{rival.sigla}</span>
        </span>
      </div>
      <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-2 font-texto text-[13px]">
        {entreOsDois.length > 0 ? (
          <span className="border-2 border-sombra bg-papel px-2 py-0.5 font-bold text-tinta" aria-label="Retrospecto na temporada">
            Na temporada: <span className="text-gramado">{v}V</span> • <span className="text-ouro-escuro">{e}E</span> • <span className="text-perigo">{d}D</span>
          </span>
        ) : (
          <span className="border-2 border-sombra bg-papel px-2 py-0.5 font-bold text-tinta">Primeiro encontro da temporada</span>
        )}
        {classico && origem && <span className="border-2 border-sombra bg-papel px-2 py-0.5 text-tinta">{origem}</span>}
      </div>
      <div className="mx-auto mt-2 flex max-w-lg items-start justify-center gap-2 text-left">
        <span className="shrink-0">
          <RetratoTutor escala={1} />
        </span>
        <p className="balao-pixel entrar-devagar font-texto text-[13px]">
          <b>Eurico:</b> “{frase}”
        </p>
      </div>
    </section>
  )
}
