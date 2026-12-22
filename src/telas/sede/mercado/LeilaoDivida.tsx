// Leilao da Divida entre os amigos (Secao 4 da constituicao): o jogador que o banco tirou do clube no
// vermelho vai a leilao ate a rodada seguinte fechar. Regras em lib/financas.ts (problemaNoLanceDivida);
// o banco confere tudo de novo em lance_leilao_divida.
import { Gavel, Landmark, Trophy } from 'lucide-react'
import { CamisaPixel } from '../../../componentes/CamisaPixel'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { useJogo } from '../../../contexto/useJogo'
import { FATOR_VENDA_FORCADA, lanceMinimoDivida, problemaNoLanceDivida } from '../../../lib/financas'
import { formatarDinheiro } from '../../../lib/formatacao'
import { incrementoMinimoLance } from '../../../lib/arquetipos'
import { TracosNaLista } from '../../../componentes/SeloTracos'
import { INCREMENTO_LANCE } from '../../../lib/economia'
import { NOME_POSICAO, type Clube, type Jogador, type LeilaoDividaInfo, type LigaResumo } from '../../../tipos/dominio'
import { SeloLado } from '../../../componentes/SeloLado'

const STATUS_COM_LANCE: readonly string[] = ['temporada', 'mata_mata', 'entre_temporadas']

interface Props {
  liga: LigaResumo
  clube: Clube
  clubesPorId: ReadonlyMap<string, Clube>
  jogadores: readonly Jogador[]
  leiloes: readonly LeilaoDividaInfo[]
  recarregar: () => Promise<void>
  enviando: boolean
  executar: (a: () => Promise<unknown>, s: string) => Promise<void>
}

export function LeilaoDivida({ liga, clube, clubesPorId, jogadores, leiloes, recarregar, enviando, executar }: Props) {
  const { repo } = useJogo()
  const porId = new Map(jogadores.map((j) => [j.id, j]))
  const abertos = leiloes.filter((l) => l.status === 'aberto')
  const encerrados = leiloes.filter((l) => l.status !== 'aberto').slice(0, 6)
  const pct = Math.round(FATOR_VENDA_FORCADA * 100)
  const passo = incrementoMinimoLance(INCREMENTO_LANCE, clube.arquetipo)

  return (
    <div className="caixa-rpg space-y-3">
      <p className="font-texto text-[13px] text-apagado">
        Quando um clube fica 3 rodadas no vermelho, o banco leva o jogador mais caro dele a leilão entre os amigos. O lance mínimo é {pct}% do Preço Base; o maior lance
        leva quando a rodada seguinte fechar, e o que passar dos {pct}% vai para o clube endividado. Sem lances, o jogador fica livre no mercado.
      </p>
      {abertos.length === 0 ? (
        <p className="font-texto text-[14px]">Nenhum leilão da dívida aberto agora. Torça para continuar assim (ou para o rival se enrolar).</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {abertos.map((l) => {
            const j = porId.get(l.jogadorId)
            const vendedor = clubesPorId.get(l.vendedorId)
            const lider = l.liderClubeId ? clubesPorId.get(l.liderClubeId) : undefined
            const leilao = { ...l, aberto: true }
            const minimo = lanceMinimoDivida(leilao, clube.arquetipo)
            const opcoes = [minimo, minimo + passo, minimo + 4 * passo]
            const problema = (valor: number) =>
              problemaNoLanceDivida({ leilao, clubeId: clube.id, arquetipo: clube.arquetipo, temporadaEmAndamento: STATUS_COM_LANCE.includes(liga.status), caixa: clube.caixa, valor })
            const souVendedor = l.vendedorId === clube.id
            const souLider = l.liderClubeId === clube.id
            return (
              <article key={l.id} className="caixa-papel flex flex-col gap-2 p-3" aria-label={`Leilão da dívida: ${j?.nome ?? 'jogador'}`}>
                <header className="flex items-center gap-2 border-b-2 border-dashed border-tinta/40 pb-2">
                  <Landmark size={18} className="shrink-0 text-tinta" />
                  <span className="titulo-pixel flex-1 !text-[20px] !text-tinta">Dívida do {vendedor?.nome ?? 'clube'}</span>
                  {vendedor && <EscudoPixel escudo={vendedor.escudo} escala={1} />}
                </header>
                <div className="flex items-center gap-3">
                  {vendedor && <CamisaPixel uniforme={vendedor.uniformeTitular} escala={2} titulo={`Camisa do ${vendedor.nome}`} />}
                  <div className="min-w-0 flex-1 font-texto text-tinta">
                    <p className="truncate text-[16px] font-extrabold">{j?.nome ?? 'Jogador'}</p>
                    <p className="text-[12px]">{j && (<>{NOME_POSICAO[j.posicao]}<SeloLado realId={j.realId} /> • {j.idade} anos</>)}</p>
                    {j && clube.arquetipo === 'olheiro' && <TracosNaLista tracos={j.tracos} visao={{ revelado: true }} />}
                    <p className="text-[12px]">Lance mínimo: {formatarDinheiro(l.precoMinimo)}</p>
                  </div>
                  <span className="titulo-pixel !text-[40px] leading-none !text-tinta" title="OVR">
                    {j?.overall ?? '?'}
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-tinta/10 px-2 py-1 font-texto text-tinta">
                  <Gavel size={16} className="shrink-0" />
                  {lider ? (
                    <>
                      <EscudoPixel escudo={lider.escudo} escala={1} />
                      <span className="flex-1 text-[13px]">
                        <strong>{souLider ? 'Você' : lider.nome}</strong> lidera com
                      </span>
                      <span className="titulo-pixel !text-[20px] !text-tinta">{formatarDinheiro(l.lanceAtual)}</span>
                    </>
                  ) : (
                    <span className="flex-1 text-[13px]">Ninguém deu lance ainda.</span>
                  )}
                </div>
                <p className="font-texto text-[12px] text-tinta">Fecha quando a rodada {l.rodadaAberta + 1} fechar (ou na virada da temporada).</p>
                {souVendedor ? (
                  <p className="font-texto text-[13px] font-extrabold text-tinta">
                    É o seu jogador: você não dá lance, mas o que passar de {formatarDinheiro(l.precoMinimo)} volta para o seu caixa.
                  </p>
                ) : souLider ? (
                  <p className="flex items-center gap-1 font-texto text-[13px] font-extrabold text-tinta">
                    <Trophy size={14} /> Seu lance está na frente. Guarde o dinheiro em caixa até o leilão fechar.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {opcoes.map((valor, i) => {
                      const motivo = problema(valor)
                      return (
                        <button
                          key={valor}
                          type="button"
                          className={`botao-pixel ${i === 0 ? 'verde' : 'azul'} !px-2 !py-1 !text-[13px]`}
                          disabled={enviando || motivo !== null}
                          title={motivo ?? undefined}
                          onClick={() =>
                            void executar(async () => {
                              await repo.darLanceDivida(l.id, clube.id, valor)
                              await recarregar()
                            }, `Lance de ${formatarDinheiro(valor)} por ${j?.nome ?? 'jogador'}!`)
                          }
                        >
                          <Gavel size={12} /> {formatarDinheiro(valor)}
                        </button>
                      )
                    })}
                    {problema(minimo) && <p className="w-full font-texto text-[12px] text-tinta">{problema(minimo)}</p>}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
      {encerrados.length > 0 && (
        <ul className="space-y-1 font-texto text-[12px] text-apagado" aria-label="Leilões da dívida encerrados">
          {encerrados.map((l) => {
            const j = porId.get(l.jogadorId)
            const vendedor = clubesPorId.get(l.vendedorId)
            const lider = l.liderClubeId ? clubesPorId.get(l.liderClubeId) : undefined
            return (
              <li key={l.id}>
                {j?.nome ?? 'Jogador'} (dívida do {vendedor?.nome ?? '?'}):{' '}
                {l.status === 'vendido' && lider ? `${lider.nome} levou por ${formatarDinheiro(l.lanceAtual)}` : 'sem lances, ficou livre no mercado'}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
