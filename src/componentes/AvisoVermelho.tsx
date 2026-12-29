// Aviso do caixa no vermelho (Sede e aba Estadio & Caixa) com o Plano para sair do vermelho (item 28 do
// teste dos amigos, 2026-12-29): o que esta travado, quando o banco leva um jogador ao Leilao da Divida,
// quanto falta e os caminhos (vender, socorro, ingresso). Fora do vermelho, avisa quando a proxima rodada
// fora de casa ja deixaria o caixa negativo.
import { Landmark, ShoppingCart, Ticket, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { campeonatoEmAndamento } from '../lib/estadio/obras'
import { FATOR_VENDA_FORCADA, JUROS_ATRASO, folhaSalarial } from '../lib/financas'
import { formatarDinheiro } from '../lib/formatacao'
import { nomeDoIngresso, planoDoVermelho, type CaminhoDoVermelho } from '../lib/planoDoVermelho'
import { navegar, type AbaSede } from '../lib/rota'
import type { ClubeDaLiga, Jogador, LigaResumo } from '../tipos/dominio'

function Caminho({ icone, titulo, children, ligaId, aba, botao }: { icone: ReactNode; titulo: string; children: ReactNode; ligaId: string; aba: AbaSede; botao: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-2 border-borda bg-noite p-2">
      <span className="text-ouro" aria-hidden>
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <strong>{titulo}</strong> <span className="text-apagado">{children}</span>
      </span>
      <button type="button" className="chip-pixel !py-1 text-[13px]" onClick={() => navegar({ tela: 'sede', ligaId, aba })}>
        {botao}
      </button>
    </li>
  )
}

function TextoDoCaminho({ c, ligaId }: { c: CaminhoDoVermelho; ligaId: string }) {
  switch (c.tipo) {
    case 'vender':
      return (
        <Caminho icone={<ShoppingCart size={18} />} titulo="Vender um jogador." ligaId={ligaId} aba="mercado" botao="Meu elenco">
          A IA paga 80% do Preço Base: um jogador de {formatarDinheiro(c.precoBaseQueCobre)} ou mais cobre o buraco.
        </Caminho>
      )
    case 'socorro':
      return (
        <Caminho icone={<Landmark size={18} />} titulo="Empréstimo de socorro." ligaId={ligaId} aba="estadio" botao="Ir ao Banco">
          Até {formatarDinheiro(c.valor)} (o que falta + {formatarDinheiro(2_000_000)}), em {c.parcelas} parcelas de {formatarDinheiro(c.parcela)}, +20%.
        </Caminho>
      )
    case 'emprestimo':
      return (
        <Caminho icone={<Landmark size={18} />} titulo="Empréstimo antes do vermelho." ligaId={ligaId} aba="estadio" botao="Ir ao Banco">
          Ainda dá para pegar até {formatarDinheiro(c.limite)}; no vermelho o Banco só oferece o socorro, mais caro.
        </Caminho>
      )
    case 'ingresso':
      return (
        <Caminho icone={<Ticket size={18} />} titulo={`Ingresso ${nomeDoIngresso(c.ingresso)}.`} ligaId={ligaId} aba="estadio" botao="Mudar o ingresso">
          Rende {formatarDinheiro(c.renda)} por jogo em casa (hoje {formatarDinheiro(c.rendaHoje)}).
        </Caminho>
      )
  }
}

export function AvisoVermelho({ clube, liga, elenco }: { clube: ClubeDaLiga; liga: LigaResumo; elenco: readonly Jogador[] }) {
  if (liga.modo === 'copa') return null
  const plano = planoDoVermelho({
    caixa: clube.caixa,
    rodadasNoVermelho: clube.rodadasNoVermelho,
    divisao: clube.divisao,
    niveis: clube.estadio,
    obra: clube.obra ?? null,
    folha: folhaSalarial(
      elenco.map((j) => j.salario),
      clube.arquetipo,
    ),
    emprestimo: clube.emprestimo,
    economia: liga.economia ?? 1,
    ingresso: clube.ingresso,
    moral: clube.moral,
  })
  if (!plano) return null
  // O alerta antes do vermelho so faz sentido com rodadas para jogar
  if (plano.nivel === 'alerta' && !campeonatoEmAndamento(liga.status)) return null
  const vermelho = plano.nivel === 'vermelho'
  return (
    <section role={vermelho ? 'alert' : 'status'} aria-label="Plano para sair do vermelho" className={`border-4 bg-noite-2 p-3 font-texto text-[14px] ${vermelho ? 'border-perigo' : 'border-ouro'}`}>
      <p className={`titulo-pixel mb-1 flex items-center gap-2 text-[20px] ${vermelho ? 'text-perigo' : 'text-ouro'}`}>
        <TriangleAlert size={18} /> {vermelho ? `Caixa no vermelho: ${formatarDinheiro(clube.caixa)}` : 'O caixa vai para o vermelho'}
      </p>
      {vermelho ? (
        <>
          <p>
            Sem compras, obras ou empréstimo comum até sair do vermelho. Juros de atraso de {Math.round(JUROS_ATRASO * 100)}% por rodada.
          </p>
          <p className="mt-1 font-bold">
            {plano.rodadasAteVenda === 1 ? 'Na próxima rodada' : `Em ${plano.rodadasAteVenda} rodadas`} no vermelho, o banco leva o seu jogador mais caro
            (que não quebre os mínimos do elenco) a leilão entre os amigos. Você recebe na hora {Math.round(FATOR_VENDA_FORCADA * 100)}% do Preço Base e, se
            o lance vencedor passar disso, a diferença também.
          </p>
        </>
      ) : (
        <p>
          Com {formatarDinheiro(clube.caixa)} hoje, uma rodada fora de casa ({formatarDinheiro(plano.saldoFora)}) deixa o caixa em{' '}
          <strong className="text-perigo">{formatarDinheiro(clube.caixa + plano.saldoFora)}</strong>. Dá para se mexer antes.
        </p>
      )}
      <h4 className="titulo-pixel mt-3 text-[18px] text-ouro">Plano para sair do vermelho</h4>
      <p className="mb-2">
        Faltam <strong>{formatarDinheiro(plano.falta)}</strong>. Por rodada, hoje: em casa{' '}
        <span className={plano.saldoEmCasa < 0 ? 'text-perigo' : 'text-gramado'}>{formatarDinheiro(plano.saldoEmCasa)}</span>, fora{' '}
        <span className={plano.saldoFora < 0 ? 'text-perigo' : 'text-gramado'}>{formatarDinheiro(plano.saldoFora)}</span>.
      </p>
      <ol className="flex flex-col gap-2">
        {plano.caminhos.map((c) => (
          <TextoDoCaminho key={c.tipo} c={c} ligaId={liga.id} />
        ))}
      </ol>
    </section>
  )
}
