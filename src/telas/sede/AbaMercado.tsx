// Aba 2 da Sede: painel do mercado com Trava Anti-Falencia calculada ao vivo
// e vitrine dos atletas livres (marcacao de interesse abre com o Mercado Inicial).
import { Lock } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Dica } from '../../componentes/Dica'
import { JanelaFicha } from '../../componentes/JanelaFicha'
import { veOcultos } from '../../lib/arquetipos'
import { bloqueadoPelaTrava, ELENCO_MINIMO, reservaObrigatoria } from '../../lib/economia'
import { formatarDinheiro, formatarDinheiroCompleto } from '../../lib/formatacao'
import { INFO_TRACOS } from '../../lib/tracos'
import { NOME_POSICAO, POSICOES, type Clube, type Jogador, type LigaResumo, type Posicao } from '../../tipos/dominio'

interface Props {
  clube: Clube
  liga: LigaResumo
  elenco: Jogador[]
  livres: Jogador[]
}

function Indicador({ titulo, valor, dica, cor = 'text-texto', icone }: { titulo: string; valor: string; dica: string; cor?: string; icone?: ReactNode }) {
  return (
    <Dica texto={dica}>
      <span className="flex min-w-[150px] flex-col border-4 border-sombra bg-noite-2 px-3 py-2">
        <span className="titulo-pixel flex items-center gap-1 text-[20px] text-apagado">
          {icone}
          {titulo}
        </span>
        <span className={`font-texto text-[18px] ${cor}`}>{valor}</span>
      </span>
    </Dica>
  )
}

export function AbaMercado({ clube, liga, elenco, livres }: Props) {
  const [filtro, setFiltro] = useState<Posicao | 'TODOS'>('TODOS')
  const [ordem, setOrdem] = useState<'ovr' | 'preco'>('ovr')
  // Jogador real escolhido na vitrine (id da base real): abre a ficha
  const [ficha, setFicha] = useState<string | null>(null)
  const precosLivres = useMemo(() => livres.map((j) => j.precoBase).sort((a, b) => a - b), [livres])
  const reserva = reservaObrigatoria(elenco.length, precosLivres)
  const caixaLivre = clube.caixa - reserva
  const verTracos = veOcultos(clube.arquetipo)
  const mercadoAberto = liga.status === 'mercado'

  const vitrine = livres
    .filter((j) => filtro === 'TODOS' || j.posicao === filtro)
    .sort((a, b) => (ordem === 'ovr' ? b.overall - a.overall : b.precoBase - a.precoBase))

  return (
    <div className="space-y-6">
      <section className="caixa-rpg">
        <div className="flex flex-wrap gap-3">
          <Indicador
            titulo="Rodada de Mercado"
            valor={mercadoAberto ? '#1' : 'Fechado'}
            dica="As rodadas de mercado repetem até todos os técnicos terem 18 atletas."
            cor={mercadoAberto ? 'text-gramado' : 'text-apagado'}
          />
          <Indicador
            titulo="Elenco Atual"
            valor={`${elenco.length}/${ELENCO_MINIMO}`}
            dica={`Faltam ${Math.max(0, ELENCO_MINIMO - elenco.length)} atletas para o mínimo obrigatório.`}
            cor={elenco.length >= ELENCO_MINIMO ? 'text-gramado' : 'text-ouro'}
          />
          <Indicador
            titulo="Caixa Livre"
            valor={formatarDinheiro(caixaLivre)}
            dica={`Caixa total ${formatarDinheiroCompleto(clube.caixa)} menos a reserva obrigatória.`}
            cor={caixaLivre >= 0 ? 'text-gramado' : 'text-perigo'}
          />
          <Indicador
            titulo={`Reserva (${ELENCO_MINIMO} vagas)`}
            valor={formatarDinheiro(reserva)}
            dica={`Dinheiro travado para completar ${Math.max(0, ELENCO_MINIMO - elenco.length)} vagas pelo menor preço da liga. Nenhum lance pode usar este valor.`}
            cor="text-celeste"
            icone={<Lock size={10} />}
          />
        </div>
        <p className="mt-4 font-texto text-[15px] text-ouro">
          {mercadoAberto
            ? 'Mercado Inicial aberto!'
            : liga.status === 'lobby'
              ? 'Mercado Inicial fechado: ele abre quando o dono da liga der a largada, depois que todos assumirem suas vagas. Estude os alvos!'
              : 'Mercado entre rodadas: multas rescisórias, trocas e Peneira da Base.'}
        </p>
      </section>

      <section className="caixa-rpg">
        <div className="mb-3 flex flex-wrap items-center gap-1">
          {(['TODOS', ...POSICOES] as const).map((p) => (
            <button key={p} type="button" className="aba-pixel !border-b-4" aria-pressed={filtro === p} onClick={() => setFiltro(p)}>
              {p}
            </button>
          ))}
          <select className="campo-pixel ml-auto !w-auto" value={ordem} onChange={(e) => setOrdem(e.target.value as 'ovr' | 'preco')} aria-label="Ordenar">
            <option value="ovr">Ordenar: OVR</option>
            <option value="preco">Ordenar: Preço</option>
          </select>
        </div>
        {vitrine.length === 0 ? (
          <p className="font-texto text-[15px] text-apagado">
            Nenhum atleta livre {filtro !== 'TODOS' ? `na posição ${NOME_POSICAO[filtro]}` : 'ainda'}. Os jogadores chegam ao Leilão quando os amigos entram na Série C (ou o dono da liga importa uma lista no lobby).
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {vitrine.map((j) => {
              const bloqueado = bloqueadoPelaTrava(clube.caixa, elenco.length, j.precoBase, precosLivres)
              return (
                <Dica
                  key={j.id}
                  texto={
                    bloqueado
                      ? `Bloqueado pela trava anti-falência: comprar ${j.nome} deixaria você sem dinheiro para completar ${ELENCO_MINIMO} atletas.`
                      : `Preço base ${formatarDinheiroCompleto(j.precoBase)} • salário ${formatarDinheiro(j.salario)} por rodada.`
                  }
                >
                  <article
                    className={`relative w-full border-4 p-2 ${bloqueado ? 'border-apagado bg-bloqueado opacity-70' : 'border-sombra bg-noite-2'}`}
                    aria-label={j.nome}
                  >
                    {bloqueado && <Lock size={14} className="absolute right-2 top-2 text-apagado" aria-label="Bloqueado" />}
                    <p className="titulo-pixel text-[30px] text-ouro">{j.overall}</p>
                    <p className="truncate font-texto text-[15px]">{j.nome}</p>
                    <p className="font-texto text-[13px] text-apagado">
                      {j.posicao} • {j.idade} anos
                    </p>
                    <p className="font-texto text-[14px] text-gramado">{formatarDinheiro(j.precoBase)}</p>
                    <p className="font-texto text-[12px] text-apagado">
                      {verTracos
                        ? j.tracos.length > 0
                          ? j.tracos.map((t) => INFO_TRACOS[t].nome).join(', ')
                          : 'Sem traços'
                        : 'Traços: ???'}
                    </p>
                    {j.realId !== null && (
                      <button
                        type="button"
                        className="botao-pixel fantasma mt-2 !w-full !px-2 !py-1"
                        aria-label={`Ver a ficha de ${j.nome}`}
                        onClick={() => setFicha(j.realId)}
                      >
                        Ver ficha
                      </button>
                    )}
                  </article>
                </Dica>
              )
            })}
          </div>
        )}
      </section>
      {ficha !== null && <JanelaFicha realId={ficha} aoFechar={() => setFicha(null)} verOcultos={verTracos} />}
    </div>
  )
}
