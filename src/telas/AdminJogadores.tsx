// Tela 1 (parte 3): Admin de Jogadores — colar CSV, subir .csv/.json, previa com Preco Base
// e Salario calculados pelo OVR e botao "Gerar Elenco Ficticio de Teste (120 Atletas)".
import { AlertTriangle, FileUp, Sparkles, Trash2, Upload } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useJogo } from '../contexto/useJogo'
import { ELENCO_MINIMO, precoBasePorOvr, salarioPorRodada } from '../lib/economia'
import { formatarDinheiro, semAcentos } from '../lib/formatacao'
import { EXEMPLO_CSV, lerTextoJogadores, type ErroImportacao } from '../lib/importador'
import { gerarElencoFicticio, prepararJogadores } from '../lib/jogadores'
import { hashSeed } from '../lib/prng'
import { som } from '../lib/som'
import { NOME_POSICAO, POSICOES, type Jogador, type JogadorImportado, type LigaResumo, type Posicao } from '../tipos/dominio'

interface Props {
  liga: LigaResumo
  jogadores: Jogador[]
  souCriador: boolean
  aoMudar: () => Promise<void>
}

type Ordem = 'ovr' | 'preco' | 'nome'

/** Classe de cor do OVR (cores de texto do tema: legiveis no Dia e na Noite). */
function classeOvr(ovr: number): string {
  if (ovr >= 85) return 'text-ouro font-extrabold'
  if (ovr >= 75) return 'text-gramado font-bold'
  if (ovr >= 65) return 'text-celeste font-bold'
  return 'text-apagado'
}

function ResumoPorPosicao({ lista }: { lista: Array<{ posicao: Posicao; overall: number }> }) {
  const media = lista.length ? Math.round(lista.reduce((s, j) => s + j.overall, 0) / lista.length) : 0
  return (
    <div className="flex flex-wrap gap-2">
      {POSICOES.map((p) => (
        <span key={p} className="selo-pixel" title={NOME_POSICAO[p]}>
          {p} {lista.filter((j) => j.posicao === p).length}
        </span>
      ))}
      <span className="selo-pixel !bg-ouro-vivo !text-sombra">OVR médio {media || '-'}</span>
    </div>
  )
}

export function AdminJogadores({ liga, jogadores, souCriador, aoMudar }: Props) {
  const { repo, avisar } = useJogo()
  const [texto, setTexto] = useState('')
  const [ficticios, setFicticios] = useState<JogadorImportado[] | null>(null)
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Posicao | 'TODOS'>('TODOS')
  const [ordem, setOrdem] = useState<Ordem>('ovr')
  const arquivoRef = useRef<HTMLInputElement>(null)
  const podeEditar = souCriador && liga.status === 'lobby'

  // Previa: ou o elenco ficticio, ou o texto colado/arquivo lido
  const previa = useMemo(() => {
    const jaNoBanco = new Set(jogadores.map((j) => `${semAcentos(j.nome).toLowerCase()}|${j.posicao}`))
    const base = ficticios
      ? { validos: ficticios, erros: [] as ErroImportacao[] }
      : texto.trim()
        ? lerTextoJogadores(texto)
        : { validos: [] as JogadorImportado[], erros: [] as ErroImportacao[] }
    const validos: JogadorImportado[] = []
    const erros = [...base.erros]
    base.validos.forEach((j, i) => {
      if (jaNoBanco.has(`${semAcentos(j.nome).toLowerCase()}|${j.posicao}`)) {
        erros.push({ linha: i + 1, conteudo: `${j.nome} (${j.posicao})`, motivo: 'Já existe no banco desta liga' })
      } else validos.push(j)
    })
    return { validos, erros }
  }, [texto, ficticios, jogadores])

  const totalPrevia = previa.validos.reduce((s, j) => s + precoBasePorOvr(j.overall), 0)

  const lerArquivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    if (arquivo.size > 2_000_000) {
      avisar('Arquivo grande demais (máximo 2 MB).', 'erro')
      return
    }
    const conteudo = await arquivo.text()
    setFicticios(null)
    setNomeArquivo(arquivo.name)
    setTexto(conteudo)
    som.clique()
    e.target.value = ''
  }

  const gerarFicticio = () => {
    setTexto('')
    setNomeArquivo(null)
    setFicticios(gerarElencoFicticio(hashSeed(liga.seed, 'ficticio', jogadores.length)))
    som.moeda()
  }

  const importar = async () => {
    if (previa.validos.length === 0) return
    const origem = ficticios ? 'ficticio' : 'importado'
    const prontos = prepararJogadores(liga.seed, previa.validos, origem, jogadores.length)
    setEnviando(`Gravando 0/${prontos.length}`)
    try {
      const total = await repo.importarJogadores(liga.id, prontos, (feitos, de) => setEnviando(`Gravando ${feitos}/${de}`))
      avisar(`${total} atletas entraram no banco da liga!`, 'sucesso')
      setTexto('')
      setFicticios(null)
      setNomeArquivo(null)
      await aoMudar()
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Erro ao importar.', 'erro')
    } finally {
      setEnviando(null)
    }
  }

  const limpar = async () => {
    const livres = jogadores.filter((j) => !j.clubeId).length
    if (livres === 0) return
    if (!window.confirm(`Apagar os ${livres} jogadores livres do banco desta liga?`)) return
    try {
      const apagados = await repo.limparJogadoresLivres(liga.id)
      avisar(`${apagados} jogadores removidos do banco.`, 'info')
      await aoMudar()
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : 'Erro ao limpar.', 'erro')
    }
  }

  const listaBanco = jogadores
    .filter((j) => filtro === 'TODOS' || j.posicao === filtro)
    .sort((a, b) =>
      ordem === 'nome' ? a.nome.localeCompare(b.nome) : ordem === 'preco' ? b.precoBase - a.precoBase : b.overall - a.overall,
    )
  const humanosNecessarios = liga.vagasHumanas * ELENCO_MINIMO

  return (
    <div className="space-y-6">
      {podeEditar ? (
        <section className="caixa-rpg">
          <h2 className="titulo-pixel mb-4 text-[30px]">Importar Jogadores</h2>
          <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
            <div>
              <label className="rotulo-pixel" htmlFor="csv">
                Cole aqui o CSV / Excel / JSON (nome, posição, overall)
              </label>
              <textarea
                id="csv"
                className="campo-pixel h-44 resize-y font-texto text-[14px]"
                placeholder={EXEMPLO_CSV}
                value={texto}
                onChange={(e) => {
                  setFicticios(null)
                  setNomeArquivo(null)
                  setTexto(e.target.value)
                }}
              />
              <p className="mt-2 font-texto text-[13px] text-apagado">
                Aceita separador ; , ou TAB (copie direto do Excel/Google Planilhas). Posições: GOL, ZAG, LAT, VOL, MEI,
                ATA. Overall de 50 a 95.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <input ref={arquivoRef} type="file" accept=".csv,.json,.txt,text/csv,application/json" className="hidden" onChange={lerArquivo} />
              <button type="button" className="botao-pixel azul w-full" onClick={() => arquivoRef.current?.click()}>
                <FileUp size={16} strokeWidth={3} /> Subir .csv ou .json
              </button>
              {nomeArquivo && <p className="font-texto text-[13px] text-celeste">Arquivo: {nomeArquivo}</p>}
              <button type="button" className="botao-pixel grande pulso-pixel w-full !text-[15px] sm:!text-[19px]" onClick={gerarFicticio}>
                <Sparkles size={18} strokeWidth={3} /> Gerar Elenco Fictício de Teste (120 Atletas)
              </button>
              <p className="font-texto text-[13px] text-apagado">
                Traços RPG, idade e potencial oculto são sorteados na importação pela seed da liga.
              </p>
            </div>
          </div>

          {(previa.validos.length > 0 || previa.erros.length > 0) && (
            <div className="mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="titulo-pixel text-[20px] text-ouro">
                  Prévia: {previa.validos.length} válidos{previa.erros.length > 0 ? ` • ${previa.erros.length} com problema` : ''}
                </h3>
                <span className="font-texto text-[14px] text-apagado">Valor total: {formatarDinheiro(totalPrevia)}</span>
              </div>
              <ResumoPorPosicao lista={previa.validos} />
              {previa.erros.length > 0 && (
                <ul className="mt-3 max-h-32 space-y-1 overflow-y-auto border-4 border-perigo-escuro bg-sombra p-2">
                  {previa.erros.map((e, i) => (
                    <li key={i} className="font-texto text-[13px] text-perigo">
                      <AlertTriangle size={12} className="inline" /> Linha {e.linha}: {e.motivo} — <span className="text-apagado">{e.conteudo}</span>
                    </li>
                  ))}
                </ul>
              )}
              {previa.validos.length > 0 && (
                <>
                  <div className="mt-3 max-h-80 overflow-y-auto border-4 border-sombra">
                    <table className="tabela-pixel">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Nome</th>
                          <th>Pos</th>
                          <th>OVR</th>
                          <th>Preço Base</th>
                          <th>Salário/rodada</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previa.validos.map((j, i) => {
                          const preco = precoBasePorOvr(j.overall)
                          return (
                            <tr key={`${j.nome}-${i}`}>
                              <td className="text-apagado">{i + 1}</td>
                              <td>{j.nome}</td>
                              <td>{j.posicao}</td>
                              <td className={classeOvr(j.overall)}>{j.overall}</td>
                              <td>{formatarDinheiro(preco)}</td>
                              <td>{formatarDinheiro(salarioPorRodada(preco))}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <button type="button" className="botao-pixel grande verde mt-4 w-full" disabled={enviando !== null} onClick={importar}>
                    <Upload size={18} strokeWidth={3} /> {enviando ?? `Importar ${previa.validos.length} atletas para a liga`}
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      ) : (
        <p className="caixa-rpg-escura font-texto text-[15px] text-apagado">
          {souCriador
            ? 'A liga já começou: o banco de jogadores está travado.'
            : `Somente o dono da liga (${liga.criadorApelido}) importa jogadores. Aqui você pode estudar o banco antes do Mercado Inicial.`}
        </p>
      )}

      <section className="caixa-rpg">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="titulo-pixel text-[30px]">Banco da Liga ({jogadores.length})</h2>
          {podeEditar && jogadores.length > 0 && (
            <button type="button" className="botao-pixel vermelho" onClick={limpar}>
              <Trash2 size={14} strokeWidth={3} /> Limpar livres
            </button>
          )}
        </div>
        <ResumoPorPosicao lista={jogadores} />
        {liga.vagasHumanas > 0 && jogadores.length < humanosNecessarios && (
          <p className="mt-3 font-texto text-[14px] text-ouro">
            <AlertTriangle size={12} className="inline" /> {liga.vagasHumanas} técnico(s) precisam de pelo menos{' '}
            {humanosNecessarios} atletas para fechar elencos de {ELENCO_MINIMO}.
          </p>
        )}
        {jogadores.length === 0 ? (
          <p className="mt-4 font-texto text-[15px] text-apagado">Nenhum atleta ainda.</p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-1">
              {(['TODOS', ...POSICOES] as const).map((p) => (
                <button key={p} type="button" className="aba-pixel !border-b-4" aria-pressed={filtro === p} onClick={() => setFiltro(p)}>
                  {p}
                </button>
              ))}
              <select className="campo-pixel ml-auto !w-auto" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} aria-label="Ordenar por">
                <option value="ovr">Ordenar: OVR</option>
                <option value="preco">Ordenar: Preço</option>
                <option value="nome">Ordenar: Nome</option>
              </select>
            </div>
            <div className="mt-3 max-h-[480px] overflow-y-auto border-4 border-sombra">
              <table className="tabela-pixel">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Pos</th>
                    <th>OVR</th>
                    <th>Idade</th>
                    <th>Preço Base</th>
                    <th>Salário</th>
                    <th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {listaBanco.map((j) => (
                    <tr key={j.id}>
                      <td>{j.nome}</td>
                      <td>{j.posicao}</td>
                      <td className={classeOvr(j.overall)}>{j.overall}</td>
                      <td>{j.idade}</td>
                      <td>{formatarDinheiro(j.precoBase)}</td>
                      <td>{formatarDinheiro(j.salario)}</td>
                      <td className={j.clubeId ? 'text-ouro' : 'text-gramado'}>{j.clubeId ? 'Contratado' : 'Livre'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
