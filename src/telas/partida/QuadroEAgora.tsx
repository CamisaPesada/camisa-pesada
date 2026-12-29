// "E agora?" logo abaixo do placar do pos-jogo oficial (caminho depois do apito, aprovado pelo dono em
// 2026-12-29): quantos jogos de tecnico faltam, quem esta jogando (com o placar ao vivo dos gols avisados)
// e que a rodada fecha sozinha. Os jogos chegam do banco em tempo real, entao a lista anda enquanto o
// tecnico olha o pos-jogo.
import { rotuloDoJogo } from '../../lib/temporada/fases'
import { ArrowRight, Newspaper, Table2 } from 'lucide-react'
import { JogosDosTecnicos, TrilhaDaRodada } from '../../componentes/RodadaEmAndamento'
import type { PlacarAoVivo } from '../../contexto/useMesa'
import { pedirFoco } from '../../contexto/useFocoPedido'
import { navegar } from '../../lib/rota'
import { etapaEnquantoEspera, rodadaDosTecnicos, textoDosQueFaltam } from '../../lib/rodadaEmAndamento'
import type { Clube, Partida } from '../../tipos/dominio'

interface Props {
  ligaId: string
  partida: Partida
  /** Jogos da temporada, ao vivo (o banco manda cada placar que entra). */
  partidas: readonly Partida[]
  clubes: readonly Clube[]
  meuClubeId: string
  aoVivo: ReadonlyMap<string, PlacarAoVivo>
  /** Placar do proprio jogo (antes de o banco gravar). */
  placar: [number, number]
}

export function QuadroEAgora({ ligaId, partida, partidas, clubes, meuClubeId, aoVivo, placar }: Props) {
  const humanos = new Set(clubes.filter((c) => c.donoId).map((c) => c.id))
  const r = rodadaDosTecnicos(partidas, partida.rodada, humanos, meuClubeId, true)
  const etapa = etapaEnquantoEspera(r)
  const sigla = (id: string) => clubes.find((c) => c.id === id)?.sigla ?? '???'
  const meuPlacar = `${sigla(partida.mandanteId)} ${placar[0]} x ${placar[1]} ${sigla(partida.visitanteId)}`
  const sozinho = r.jogos.length <= 1
  const texto = sozinho
    ? 'Você era o único técnico com jogo nesta rodada. Volte à Sede: ela calcula os jogos da IA, fecha a rodada e abre o seu próximo jogo.'
    : r.faltam > 0
      ? `${rotuloDoJogo(partida, partidas)}: ${textoDosQueFaltam(r.faltam)} terminar. Quando ${r.faltam === 1 ? 'ele acabar' : 'eles acabarem'}, a rodada fecha sozinha e o seu próximo jogo abre. Você não precisa clicar em nada.`
      : `Todos os técnicos jogaram (${rotuloDoJogo(partida, partidas)}). A rodada fecha assim que a Sede conferir os placares da IA, e o seu próximo jogo abre.`
  const sede = () => navegar({ tela: 'sede', ligaId, aba: 'time' })
  return (
    <section className="caixa-papel space-y-3 border-4 !border-ouro-escuro p-3 shadow-[0_0_0_3px_var(--color-ouro-vivo)]" aria-label="E agora?">
      <h3 className="titulo-pixel text-[24px] leading-none text-ouro">E agora?</h3>
      <TrilhaDaRodada etapa={etapa} meuPlacar={`${placar[0]} x ${placar[1]}`} />
      <p className="font-texto text-[15px]">{texto}</p>
      {!sozinho && <JogosDosTecnicos jogos={r.jogos} clubes={clubes} aoVivo={aoVivo} daIA={r.daIA} meuPlacar={placar} />}
      <p className="sr-only">Seu jogo: {meuPlacar}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="botao-pixel verde" onClick={sede}>
          Voltar à Sede <ArrowRight size={14} strokeWidth={3} />
        </button>
        <button type="button" className="botao-pixel azul" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'liga' })}>
          <Table2 size={14} strokeWidth={3} /> Ver a tabela
        </button>
        <button
          type="button"
          className="botao-pixel azul"
          onClick={() => {
            pedirFoco('gazeta')
            sede()
          }}
        >
          <Newspaper size={14} strokeWidth={3} /> Ler a Gazeta
        </button>
      </div>
    </section>
  )
}
