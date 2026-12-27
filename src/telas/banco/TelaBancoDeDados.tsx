// Passo 4: Banco de Dados dos clubes e jogadores reais (Opcao A com busca, decisao do dono em
// 2026-12-15). Computador: clubes | elenco | ficha lado a lado. Celular: clube num seletor e a
// ficha numa janela. Clube e jogador escolhidos ficam na URL (#/banco/<clube>/<jogador>).
import { MarcaJogo } from '../../componentes/Marca'
import { ArrowLeft, RefreshCw, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BotaoTema } from '../../componentes/BotaoTema'
import { Carregando } from '../../componentes/Carregando'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { FichaJogador } from '../../componentes/FichaJogador'
import { Modal } from '../../componentes/Modal'
import { Tutor } from '../../componentes/Tutor'
import { useBanco, useTelaLarga } from '../../contexto/useBanco'
import {
  GRUPOS_BANCO,
  NOME_GRUPO,
  NOME_PAIS,
  buscarJogadores,
  escudoDoClubeReal,
  grupoDoClube,
  ordenarElenco,
  type BancoMontado,
  type GrupoBanco,
  type LinhaJogador,
  type OrdemElenco,
} from '../../lib/bancoDeDados'
import { formatarDinheiro } from '../../lib/formatacao'
import { navegar } from '../../lib/rota'
import { EstadioClubeReal } from './EstadioClubeReal'
import { NOME_POSICAO } from '../../tipos/dominio'
import { PosicaoComLado } from '../../componentes/SeloLado'

function classeOvr(ovr: number): string {
  if (ovr >= 85) return 'text-ouro font-extrabold'
  if (ovr >= 75) return 'text-gramado font-bold'
  if (ovr >= 65) return 'text-celeste font-bold'
  return 'text-apagado'
}

const irPara = (clubeId: string, jogadorId: string | null = null) => navegar({ tela: 'banco', clubeId, jogadorId })

function TabelaJogadores({
  linhas,
  banco,
  selecionado,
  mostrarClube,
}: {
  linhas: readonly LinhaJogador[]
  banco: BancoMontado
  selecionado: string | null
  mostrarClube: boolean
}) {
  return (
    <div className="overflow-x-auto">
      <table className="tabela-pixel w-full">
        <thead>
          <tr>
            <th>Pos</th>
            <th>Nome</th>
            {mostrarClube && <th>Clube</th>}
            <th className="hidden sm:table-cell">Idade</th>
            <th className="hidden md:table-cell">Função</th>
            <th>OVR</th>
            <th className="hidden sm:table-cell">Valor</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const j = l.jogador
            const ativo = j.id === selecionado
            const clube = banco.clube(j.clubeId)
            return (
              <tr
                key={j.id}
                onClick={() => irPara(j.clubeId, j.id)}
                className="cursor-pointer"
                style={ativo ? { background: 'var(--linha-destaque)', outline: '3px solid var(--sombra)', outlineOffset: '-3px' } : undefined}
              >
                <td title={NOME_POSICAO[j.posicao]}>
                  <PosicaoComLado posicao={j.posicao} realId={j.id} />
                </td>
                <td>
                  <button
                    type="button"
                    className="text-left font-texto font-bold hover:underline"
                    aria-current={ativo ? 'true' : undefined}
                    onClick={(e) => {
                      e.stopPropagation()
                      irPara(j.clubeId, j.id)
                    }}
                  >
                    {j.nome}
                    {j.estrela && <span className="text-ouro" title="Estrela"> ★</span>}
                  </button>
                </td>
                {mostrarClube && (
                  <td>
                    {clube && (
                      <span className="inline-flex items-center gap-1">
                        <EscudoPixel escudo={escudoDoClubeReal(clube)} escala={1} />
                        <span className="truncate">{clube.nome}</span>
                      </span>
                    )}
                  </td>
                )}
                <td className="hidden sm:table-cell">{l.idade}</td>
                <td className="hidden md:table-cell">{l.nomeFuncao}</td>
                <td className={classeOvr(l.ovr)}>{l.ovr}</td>
                <td className="hidden whitespace-nowrap sm:table-cell">{formatarDinheiro(l.valor)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Banco({ banco, clubeId, jogadorId }: { banco: BancoMontado; clubeId: string | null; jogadorId: string | null }) {
  const larga = useTelaLarga()
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<OrdemElenco>('ovr')
  const clube = (clubeId && banco.clube(clubeId)) || banco.clubesDoGrupo.A[0] || banco.base.clubes[0]
  // O grupo segue o clube escolhido (a busca pode levar a um clube de outro grupo)
  const grupo = grupoDoClube(clube)
  const elenco = useMemo(() => ordenarElenco(banco.elenco(clube.id), ordem), [banco, clube.id, ordem])
  const resultados = useMemo(() => buscarJogadores(busca, banco.linhas, (id) => banco.clube(id)?.nome ?? ''), [busca, banco])
  const buscando = busca.trim().length >= 2
  const selecionado = jogadorId ? banco.linhas.find((l) => l.jogador.id === jogadorId && l.jogador.clubeId === clube.id) ?? null : null
  const clubesDoGrupo = banco.clubesDoGrupo[grupo]

  const escolherGrupo = (g: GrupoBanco) => {
    const primeiro = banco.clubesDoGrupo[g][0]
    if (primeiro) irPara(primeiro.id)
  }
  const fecharFicha = () => irPara(clube.id)

  return (
    <div className="flex flex-col gap-4">
      <div className="caixa-rpg flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="flex flex-1 items-center gap-2">
          <Search size={18} strokeWidth={3} aria-hidden />
          <span className="sr-only">Buscar jogador ou clube</span>
          <input
            className="campo-pixel w-full"
            placeholder="Buscar jogador (ex.: Arrascaeta, Pedro Flamengo)"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          {busca && (
            <button type="button" className="botao-pixel fantasma !px-2" onClick={() => setBusca('')} aria-label="Limpar busca">
              <X size={14} strokeWidth={3} />
            </button>
          )}
        </label>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Grupo de clubes">
          {GRUPOS_BANCO.map((g) => (
            <button key={g} type="button" className="aba-pixel" aria-pressed={grupo === g} onClick={() => escolherGrupo(g)}>
              {NOME_GRUPO[g]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)_390px]">
        {/* Clubes: lista no computador, seletor no celular */}
        <nav className="caixa-rpg h-fit" aria-label={`Clubes: ${NOME_GRUPO[grupo]}`}>
          {larga ? (
            <ul className="max-h-[70vh] space-y-1 overflow-y-auto pr-1">
              {clubesDoGrupo.map((c, i) => {
                const novoPais = (grupo === 'estrangeiros' || grupo === 'mundo') && c.pais !== clubesDoGrupo[i - 1]?.pais
                return (
                  <li key={c.id}>
                    {novoPais && <p className="rotulo-pixel mt-2">{NOME_PAIS[c.pais] ?? c.pais}</p>}
                    <button
                      type="button"
                      aria-pressed={c.id === clube.id}
                      onClick={() => irPara(c.id)}
                      className={`flex w-full items-center gap-2 px-2 py-1 text-left font-texto text-[14px] ${
                        c.id === clube.id ? 'border-2 border-sombra bg-ouro-vivo font-extrabold text-sombra' : 'hover:bg-painel-2'
                      }`}
                    >
                      <EscudoPixel escudo={escudoDoClubeReal(c)} escala={1} />
                      <span className="flex-1 truncate">{c.nome}</span>
                      <span className={c.id === clube.id ? '' : classeOvr(banco.forca(c.id))} title="Força do time titular">
                        {banco.forca(c.id)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div>
              <label className="rotulo-pixel" htmlFor="banco-clube">
                Clube
              </label>
              <select id="banco-clube" className="campo-pixel w-full" value={clube.id} onChange={(e) => irPara(e.target.value)}>
                {clubesDoGrupo.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} ({banco.forca(c.id)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </nav>

        {/* Elenco do clube ou resultado da busca */}
        <section className="caixa-rpg min-w-0" aria-label={buscando ? 'Resultado da busca' : `Elenco do ${clube.nome}`}>
          {buscando ? (
            <>
              <h2 className="titulo-pixel mb-2 text-[30px]">Busca</h2>
              {resultados.length === 0 ? (
                <p className="font-texto text-[15px] text-apagado">Nenhum jogador encontrado com “{busca.trim()}”.</p>
              ) : (
                <TabelaJogadores linhas={resultados} banco={banco} selecionado={jogadorId} mostrarClube />
              )}
            </>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <EscudoPixel escudo={escudoDoClubeReal(clube)} escala={2} titulo={clube.nome} />
                <div className="min-w-0 flex-1">
                  <h2 className="titulo-pixel text-[30px] leading-none">{clube.nome}</h2>
                  <p className="font-texto text-[14px] text-apagado">
                    {[clube.estadio?.nome, clube.divisao ? `Série ${clube.divisao}` : NOME_PAIS[clube.pais] ?? clube.pais, `${elenco.length} jogadores`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex basis-full gap-1 sm:basis-auto" role="group" aria-label="Ordenar elenco">
                  <button type="button" className="aba-pixel" aria-pressed={ordem === 'ovr'} onClick={() => setOrdem('ovr')}>
                    OVR
                  </button>
                  <button type="button" className="aba-pixel" aria-pressed={ordem === 'posicao'} onClick={() => setOrdem('posicao')}>
                    Posição
                  </button>
                </div>
              </div>
              <EstadioClubeReal key={clube.id} clube={clube} banco={banco} />
              <TabelaJogadores linhas={elenco} banco={banco} selecionado={jogadorId} mostrarClube={false} />
            </>
          )}
        </section>

        {/* Ficha: ao lado no computador, em janela no celular */}
        {larga ? (
          <aside className="h-fit lg:sticky lg:top-4">
            {selecionado ? (
              <FichaJogador linha={selecionado} clube={clube} />
            ) : (
              <div className="caixa-rpg font-texto text-[15px] text-apagado">Clique num jogador para ver a ficha.</div>
            )}
          </aside>
        ) : (
          <Modal aberto={selecionado !== null} titulo="Ficha do jogador" aoFechar={fecharFicha}>
            {selecionado && <FichaJogador linha={selecionado} clube={clube} moldura={false} />}
          </Modal>
        )}
      </div>

      <details className="caixa-rpg font-texto text-[13px] text-apagado">
        <summary className="cursor-pointer font-bold">Fontes dos dados ({clube.nome}: {clube.fonte})</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {banco.base.creditos.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}

export function TelaBancoDeDados({ clubeId, jogadorId }: { clubeId: string | null; jogadorId: string | null }) {
  const [tentativa, setTentativa] = useState(0)
  const { banco, erro } = useBanco(tentativa)
  return (
    <main className="relative mx-auto min-h-screen max-w-[1500px] px-3 py-4 sm:px-6">
      <header className="mb-4 flex items-center gap-3">
        <button type="button" className="botao-pixel fantasma" onClick={() => navegar({ tela: 'entrada' })}>
          <ArrowLeft size={14} strokeWidth={3} /> Voltar
        </button>
        <MarcaJogo className="hidden md:flex" />
        <div className="min-w-0 flex-1">
          <h1 className="titulo-pixel text-[30px] sm:text-[40px] leading-none">Banco de Dados</h1>
          {banco && (
            <p className="font-texto text-[14px] text-apagado">
              {banco.base.clubes.length} clubes · {banco.linhas.length.toLocaleString('pt-BR')} jogadores reais
            </p>
          )}
        </div>
        <BotaoTema />
      </header>
      {erro ? (
        <div className="caixa-rpg flex flex-col items-start gap-3">
          <p className="font-texto text-[15px]">{erro}</p>
          <button type="button" className="botao-pixel" onClick={() => setTentativa((t) => t + 1)}>
            <RefreshCw size={14} strokeWidth={3} /> Tentar de novo
          </button>
        </div>
      ) : banco ? (
        <Banco banco={banco} clubeId={clubeId} jogadorId={jogadorId} />
      ) : (
        <Carregando texto="Abrindo o Banco de Dados" />
      )}
      <Tutor tela="banco" />
    </main>
  )
}
