// Sala do Mercado (decisao do dono em 2026-12-16): ninguem compra antes de todos estarem conectados.
// Cada tecnico ve quem esta online (bolinha verde, Realtime Presence) e clica em "Estou pronto"; o
// relogio da 1a rodada so comeca com todos prontos, com contagem 3, 2, 1 igual para todos. Se alguem
// sumir, o criador (pronto) pode comecar sem quem falta depois de 1 minuto. E a contagem em tela cheia.
import { CheckCircle2, Hourglass, Users } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { ChamarGalera } from '../../../componentes/ChamarGalera'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { baseDoJogo, linkDaSede, textoDeQuemFalta } from '../../../lib/convite'
import { SALA_MERCADO } from '../../../lib/mercado'
import { som } from '../../../lib/som'
import type { Clube } from '../../../tipos/dominio'

interface Props {
  humanos: Clube[]
  prontos: ReadonlySet<string>
  /** Ids dos perfis com o jogo aberto agora. */
  online: ReadonlySet<string>
  meuClube: Clube
  souCriador: boolean
  abertaEm: string
  agora: number
  enviando: boolean
  aoPronto: (pronto: boolean) => void
  aoComecarSemQuemFalta: () => void
  /** Para o recado "so falta Fulano" (Chamar a galera). */
  liga: { id: string; nome: string }
}

function mmss(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

export function SalaMercado(p: Props) {
  const souPronto = p.prontos.has(p.meuClube.id)
  const faltam = p.humanos.filter((c) => !p.prontos.has(c.id))
  const esperaRestante = Math.max(0, Math.ceil((Date.parse(p.abertaEm) + SALA_MERCADO.esperaParaComecarSemTodos * 1000 - p.agora) / 1000))
  return (
    <section className="caixa-rpg" aria-label="Sala do Mercado">
      <h2 className="titulo-pixel flex items-center gap-2 text-[32px] text-ouro">
        <Users size={24} strokeWidth={3} aria-hidden /> Sala do Mercado
      </h2>
      <p className="font-texto text-[16px]">
        O relógio da 1ª rodada só começa quando <strong>todos</strong> clicarem em &quot;Estou pronto&quot;: assim o tempo corre igual para
        todo mundo. Enquanto isso, estude a vitrine e monte a sua prancheta.
      </p>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Técnicos na Sala">
        {p.humanos.map((c) => {
          const pronto = p.prontos.has(c.id)
          const conectado = c.donoId !== null && p.online.has(c.donoId)
          return (
            <li
              key={c.id}
              className={`flex items-center gap-3 border-4 p-2 ${pronto ? 'border-gramado bg-gramado-vivo/15' : 'border-sombra bg-noite-2'}`}
              aria-label={`${c.nome}: ${conectado ? 'online' : 'desconectado'}, ${pronto ? 'pronto' : 'esperando'}`}
            >
              <EscudoPixel escudo={c.escudo} escala={2} titulo={c.nome} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-texto text-[16px] font-extrabold">{c.nome}</p>
                <p className="flex items-center gap-1 font-texto text-[13px] text-apagado">
                  <span className={`inline-block h-3 w-3 border-2 border-sombra ${conectado ? 'bg-gramado-vivo' : 'bg-bloqueado'}`} aria-hidden />
                  {c.donoApelido ?? 'Técnico'} • {conectado ? 'online' : 'desconectado'}
                </p>
              </div>
              <span className={`flex items-center gap-1 font-texto text-[14px] font-extrabold ${pronto ? 'text-gramado' : 'text-apagado'}`}>
                {pronto ? <CheckCircle2 size={16} strokeWidth={3} aria-hidden /> : <Hourglass size={16} aria-hidden />}
                {pronto ? 'Pronto' : 'Esperando'}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={`botao-pixel grande ${souPronto ? 'fantasma' : 'verde pulso-pixel'}`}
          aria-pressed={souPronto}
          disabled={p.enviando}
          onClick={() => p.aoPronto(!souPronto)}
        >
          <CheckCircle2 size={18} strokeWidth={3} /> {souPronto ? 'Pronto! (clique para desfazer)' : 'Estou pronto'}
        </button>
        <span className="font-texto text-[15px] font-extrabold">
          {faltam.length === 0
            ? 'Todos prontos: começando...'
            : `Esperando ${faltam.length} técnico${faltam.length === 1 ? '' : 's'}: ${faltam.map((c) => c.sigla).join(', ')}`}
        </span>
      </div>
      {faltam.length > 0 && (
        <div className="mt-3">
          <ChamarGalera
            rotulo="Chamar quem falta"
            texto={textoDeQuemFalta({ tipo: 'mercado' }, p.liga.nome, faltam.map((c) => c.donoApelido ?? c.nome), linkDaSede(baseDoJogo(), p.liga.id, 'mercado'))}
          />
        </div>
      )}

      {p.souCriador && faltam.length > 0 && (
        <div className="caixa-rpg-escura mt-4 p-3">
          <p className="font-texto text-[15px]">
            Alguém sumiu? Como criador da liga, depois de 1 minuto na Sala você pode começar sem quem falta (eles entram na rodada
            quando voltarem, com o relógio já correndo).
          </p>
          <button
            type="button"
            className="botao-pixel vermelho mt-2"
            disabled={p.enviando || !souPronto || esperaRestante > 0}
            onClick={p.aoComecarSemQuemFalta}
          >
            Começar sem quem falta{esperaRestante > 0 ? ` (em ${mmss(esperaRestante)})` : ''}
          </button>
          {!souPronto && <p className="mt-1 font-texto text-[13px] text-apagado">Clique em &quot;Estou pronto&quot; antes.</p>}
        </div>
      )}
    </section>
  )
}

/** Contagem 3, 2, 1 em tela cheia antes da 1a rodada (o mesmo comeca_em do servidor para todos). */
export function ContagemLargada({ comecaEm, agora, titulo = 'A 1ª rodada começa em' }: { comecaEm: string | null; agora: number; titulo?: string }) {
  const restante = comecaEm ? Math.ceil((Date.parse(comecaEm) - agora) / 1000) : 0
  const ultimo = useRef(0)
  useEffect(() => {
    if (restante < 1 || restante > 3 || ultimo.current === restante) return
    ultimo.current = restante
    som.tique()
  }, [restante])
  if (restante < 1 || restante > 5) return null
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70" role="status" aria-live="assertive">
      <p className="titulo-pixel text-[32px] text-papel">{titulo}</p>
      <p key={restante} className="contagem-pixel titulo-pixel text-[160px] leading-none text-ouro-vivo">
        {Math.min(restante, SALA_MERCADO.contagem)}
      </p>
    </div>
  )
}
