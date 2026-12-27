// Mercado mundial (Fases 3-5, decisao do dono em 2026-12-27, "Tabela mundial"): os clubes de fora so
// entram na liga quando se classificam para uma copa ou quando um tecnico quer negociar com eles.
// "Trazer o elenco" cria o clube na liga (repo.trazerClubeDoMundo; banco em mundo_trazer_clube) e os
// jogadores dele passam a aparecer em "Clubes da IA", negociaveis como os de qualquer clube da IA.
import { Globe2, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { EscudoPixel } from '../../../componentes/EscudoPixel'
import { useJogo } from '../../../contexto/useJogo'
import { carregarMundoLocal } from '../../../dados/mundoLocal'
import { NOME_PAIS } from '../../../lib/bancoDeDados'
import type { ClubeDoMundo } from '../../../lib/mundo'
import { som } from '../../../lib/som'
import type { Clube, LigaResumo } from '../../../tipos/dominio'

/** Clubes mostrados de uma vez (os mais fortes primeiro). */
const LIMITE = 40

interface Props {
  liga: LigaResumo
  clubes: readonly Clube[]
  /** Abre a lista de jogadores do clube (ja na liga) em "Clubes da IA". */
  verElenco: (clubeId: string) => void
}

export function MercadoMundial({ liga, clubes, verElenco }: Props) {
  const { repo, avisar } = useJogo()
  const [mundo, setMundo] = useState<readonly ClubeDoMundo[] | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [pais, setPais] = useState('TODOS')
  const [busca, setBusca] = useState('')
  const [trazendo, setTrazendo] = useState<string | null>(null)
  useEffect(() => {
    let vivo = true
    carregarMundoLocal().then(
      (m) => vivo && setMundo(m.clubes),
      () => vivo && setFalhou(true),
    )
    return () => {
      vivo = false
    }
  }, [])
  const naLiga = useMemo(() => new Map(clubes.filter((c) => c.realId).map((c) => [c.realId as string, c])), [clubes])
  const paises = useMemo(() => [...new Set((mundo ?? []).map((c) => c.pais))].sort((a, b) => (NOME_PAIS[a] ?? a).localeCompare(NOME_PAIS[b] ?? b, 'pt-BR')), [mundo])
  if (falhou) return <p className="font-texto text-[14px] text-perigo">Não deu para abrir a tabela mundial. Recarregue a página.</p>
  if (!mundo) return <p className="font-texto text-[14px] text-apagado">Abrindo a tabela mundial...</p>
  const termo = busca.trim().toLowerCase()
  // Brasileiros jogam as Series: aqui so os de fora
  const lista = mundo
    .filter((c) => c.pais !== 'BRA' && (pais === 'TODOS' || c.pais === pais) && c.nome.toLowerCase().includes(termo))
    .sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome, 'pt-BR'))
    .slice(0, LIMITE)
  const trazer = async (c: ClubeDoMundo) => {
    setTrazendo(c.realId)
    try {
      const id = await repo.trazerClubeDoMundo(liga.id, c.realId)
      som.confirmar()
      avisar(`O elenco do ${c.nome} chegou ao mercado.`, 'sucesso')
      verElenco(id)
    } catch (e) {
      som.erro()
      avisar(e instanceof Error ? e.message : 'Não deu para trazer o clube.', 'erro')
    } finally {
      setTrazendo(null)
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className="campo-pixel !w-auto !py-1" value={pais} onChange={(e) => setPais(e.target.value)} aria-label="País">
          <option value="TODOS">Todos os países</option>
          {paises.map((p) => (
            <option key={p} value={p}>
              {NOME_PAIS[p] ?? p}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1">
          <Search size={14} />
          <input className="campo-pixel !w-40 !py-1" placeholder="Clube" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar clube" />
        </label>
      </div>
      <p className="font-texto text-[12px] text-apagado">
        Os clubes de fora só entram na liga quando alguém quer negociar ou quando se classificam para uma copa. Trazer o elenco é de graça; depois é só negociar como com qualquer clube da IA. Craque de clube grande de fora olha a sua divisão (como os da Série A).
      </p>
      <ul className="grid gap-1 md:grid-cols-2">
        {lista.map((c) => {
          const jaVeio = naLiga.get(c.realId)
          return (
            <li key={c.realId} className="flex items-center gap-2 border-2 border-sombra bg-painel px-2 py-1 font-texto text-[13px]">
              <EscudoPixel escudo={c.escudo} escala={1} />
              <span className="min-w-0 flex-1 truncate">
                <strong>{c.nome}</strong> <span className="text-apagado">• {NOME_PAIS[c.pais] ?? c.pais}</span>
              </span>
              <span className="titulo-pixel w-8 text-right text-[18px]" title="Força (média dos 11 melhores)">
                {c.forcaReal}
              </span>
              {jaVeio ? (
                <button type="button" className="botao-pixel fantasma !px-2 !py-0.5 !text-[12px]" onClick={() => verElenco(jaVeio.id)}>
                  Ver elenco
                </button>
              ) : (
                <button type="button" className="botao-pixel verde !px-2 !py-0.5 !text-[12px]" disabled={trazendo !== null} onClick={() => void trazer(c)}>
                  <Globe2 size={12} className="mr-1 inline" />
                  {trazendo === c.realId ? 'Trazendo...' : 'Trazer o elenco'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
