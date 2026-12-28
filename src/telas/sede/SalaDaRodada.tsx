// Sala da Rodada ("Hora marcada para todos", decisao do dono em 2026-12-19): com mais de um tecnico
// com jogo na rodada, ninguem joga antes de todos clicarem em "Estou pronto" (como a Sala do Mercado).
// Os jogos correm ao mesmo tempo, com contagem 3, 2, 1 igual para todos. Se alguem sumir, o criador
// comeca sem quem falta depois de 1 minuto de sala aberta (quem falta joga quando voltar).
import { navegar } from '../../lib/rota'
import { CheckCircle2, ClipboardList, Hourglass, Table2, Users } from 'lucide-react'
import { EnquantoEspera } from '../../componentes/EnquantoEspera'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import type { SalaNaTela } from '../../contexto/useSalaDaRodada'
import { usePulso } from '../../contexto/usePulso'
import { ESPERA_SEM_QUEM_FALTA_MS } from '../../lib/temporada/rodada'
import type { Clube } from '../../tipos/dominio'
import { ContagemLargada } from './mercado/SalaMercado'

interface Props {
  sala: SalaNaTela
  clubes: readonly Clube[]
  /** Clube de quem esta olhando (null: so assiste). */
  meuClubeId: string | null
  souCriador: boolean
  /** Ids dos perfis com o jogo aberto agora (null: sem a bolinha de online). */
  online?: ReadonlySet<string> | null
  /** Para o recado "so falta Fulano" (Chamar a galera). */
  liga: { id: string; nome: string }
}

function mmss(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

export function SalaDaRodadaPainel({ sala: s, clubes, meuClubeId, souCriador, online, liga }: Props) {
  // "Estou pronto" pulsa so na primeira Sala da Rodada do tecnico nesta liga
  const pulsoPronto = usePulso(liga.id, 'pronto_rodada')
  const sala = s.sala
  if (!sala) return <p className="font-texto text-[14px] text-apagado">Abrindo a Sala da Rodada...</p>
  const porId = new Map(clubes.map((c) => [c.id, c]))
  const prontos = new Set(sala.prontos)
  const esperados = sala.pendentes.map((id) => porId.get(id)).filter((c): c is Clube => !!c)
  const faltam = esperados.filter((c) => !prontos.has(c.id))
  const tenhoJogo = !!meuClubeId && sala.pendentes.includes(meuClubeId)
  const souPronto = !!meuClubeId && prontos.has(meuClubeId)
  const marcada = sala.comecaEm !== null
  const abertaEm = sala.abertaEm ? Date.parse(sala.abertaEm) : s.agora
  const esperaRestante = Math.max(0, Math.ceil((abertaEm + ESPERA_SEM_QUEM_FALTA_MS - s.agora) / 1000))

  return (
    <section className="caixa-rpg-escura space-y-3 p-3" aria-label="Sala da Rodada">
      <h4 className="titulo-pixel flex items-center gap-2 text-[22px] text-ouro">
        <Users size={18} strokeWidth={3} aria-hidden /> Sala da Rodada {sala.rodada}
      </h4>
      <p className="font-texto text-[14px]">
        Hora marcada para todos: os jogos da rodada só começam quando <strong>todos</strong> os técnicos clicarem em &quot;Estou pronto&quot;. Aí
        a bola rola ao mesmo tempo em todos os estádios.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2" aria-label="Técnicos da rodada">
        {esperados.map((c) => {
          const pronto = prontos.has(c.id)
          const conectado = online && c.donoId ? online.has(c.donoId) : null
          return (
            <li
              key={c.id}
              className={`flex items-center gap-2 border-4 p-2 ${pronto ? 'border-gramado bg-gramado-vivo/15' : 'border-sombra bg-noite-2'}`}
              aria-label={`${c.nome}: ${pronto ? 'pronto' : 'esperando'}`}
            >
              <EscudoPixel escudo={c.escudo} escala={1} titulo={c.nome} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-texto text-[14px] font-extrabold">{c.nome}</span>
                <span className="flex items-center gap-1 font-texto text-[12px] text-apagado">
                  {conectado !== null && <span className={`inline-block h-2.5 w-2.5 border-2 border-sombra ${conectado ? 'bg-gramado-vivo' : 'bg-bloqueado'}`} aria-hidden />}
                  {c.donoApelido ?? 'Técnico'}
                  {conectado !== null && ` • ${conectado ? 'online' : 'fora da Sede'}`}
                </span>
              </span>
              <span className={`flex items-center gap-1 font-texto text-[13px] font-extrabold ${pronto ? 'text-gramado' : 'text-apagado'}`}>
                {pronto ? <CheckCircle2 size={14} strokeWidth={3} aria-hidden /> : <Hourglass size={14} aria-hidden />}
                {pronto ? 'Pronto' : 'Esperando'}
              </span>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        {tenhoJogo && !marcada && (
          <button
            type="button"
            className={`botao-pixel grande ${souPronto ? 'fantasma' : `verde ${pulsoPronto.classe}`}`}
            aria-pressed={souPronto}
            disabled={s.ocupado}
            onClick={() => {
              pulsoPronto.usar()
              void s.marcarPronto(!souPronto)
            }}
          >
            <CheckCircle2 size={16} strokeWidth={3} /> {souPronto ? 'Pronto! (clique para desfazer)' : 'Estou pronto'}
          </button>
        )}
        <span className="font-texto text-[14px] font-extrabold" role="status">
          {marcada
            ? 'Todos prontos: a bola vai rolar!'
            : faltam.length === 0
              ? 'Todos prontos: começando...'
              : `Esperando ${faltam.length} técnico${faltam.length === 1 ? '' : 's'}: ${faltam.map((c) => c.sigla).join(', ')}`}
        </span>
      </div>
      {souCriador && !marcada && faltam.length > 0 && (
        <div className="space-y-1 border-t-4 border-sombra pt-2">
          <p className="font-texto text-[13px]">
            Alguém sumiu? Como criador da liga, depois de 1 minuto de Sala aberta você começa a rodada sem quem falta (quem faltou joga quando
            voltar, ou você joga por ele pela Prancheta).
          </p>
          <button
            type="button"
            className="botao-pixel vermelho"
            disabled={s.ocupado || (tenhoJogo && !souPronto) || esperaRestante > 0}
            onClick={() => void s.comecarSemQuemFalta()}
          >
            Começar sem quem falta{esperaRestante > 0 ? ` (em ${mmss(esperaRestante)})` : ''}
          </button>
          {tenhoJogo && !souPronto && <p className="font-texto text-[12px] text-apagado">Clique em &quot;Estou pronto&quot; antes.</p>}
        </div>
      )}
      {!marcada && faltam.length > 0 && (
        <EnquantoEspera
          lugar="rodada"
          comeco={sala.rodada}
          atalhos={
            <>
              <button type="button" className="botao-pixel azul !py-1" onClick={() => navegar({ tela: 'prancheta', ligaId: liga.id })}>
                <ClipboardList size={14} strokeWidth={3} /> Ajustar a Prancheta
              </button>
              <button type="button" className="botao-pixel fantasma !py-1" onClick={() => navegar({ tela: 'sede', ligaId: liga.id, aba: 'liga' })}>
                <Table2 size={14} strokeWidth={3} /> Ver a tabela
              </button>
            </>
          }
        />
      )}
      {s.erro && <p className="font-texto text-[14px] font-bold text-perigo">{s.erro}</p>}
      <ContagemLargada comecaEm={sala.comecaEm} agora={s.agora} titulo={`A rodada ${sala.rodada} começa em`} />
    </section>
  )
}
