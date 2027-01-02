// Cartao "Continuar" (proposta C, prototipo da pagina inicial, aguarda aprovacao do dono): a liga com a
// bandeira nas cores do uniforme, o escudo, a camisa no cabide, o proximo jogo e o selo "Sua vez de jogar".
// O cartao aparece na hora com o nome da liga; o clube e o jogo entram quando os dados chegam (fade curto).
import { ChevronRight, Swords } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CamisaPixel } from '../../componentes/CamisaPixel'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { useJogo } from '../../contexto/useJogo'
import { resumoParaContinuar, type ResumoContinuar } from '../../lib/continuar'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { LigaResumo } from '../../tipos/dominio'
import { SeloModo } from './CriarLiga'

function useResumo(liga: LigaResumo): ResumoContinuar | null {
  const { repo, perfil } = useJogo()
  const [resumo, setResumo] = useState<ResumoContinuar | null>(null)
  useEffect(() => {
    if (!perfil) return
    let vivo = true
    const comJogos = liga.status === 'temporada' || liga.status === 'mata_mata'
    Promise.all([repo.listarClubes(liga.id), comJogos ? repo.listarPartidas(liga.id, liga.temporadaAtual) : Promise.resolve([])]).then(
      ([clubes, partidas]) => {
        if (vivo) setResumo(resumoParaContinuar(liga, clubes, partidas, perfil.id))
      },
      () => {
        // sem os detalhes o cartao continua funcionando com o nome da liga
      },
    )
    return () => {
      vivo = false
    }
  }, [repo, perfil, liga])
  return resumo
}

export function CartaoContinuar({ liga }: { liga: LigaResumo }) {
  const resumo = useResumo(liga)
  const clube = resumo?.clube ?? null
  const cores = clube?.uniformeTitular.cores ?? ['#2a3348', '#222a3c']
  const suaVez = resumo?.suaVez ?? false

  return (
    <button
      type="button"
      onClick={() => {
        som.clique()
        navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
      }}
      data-sua-vez={suaVez || undefined}
      className="cartao-continuar group relative flex w-full flex-col overflow-hidden border-4 border-sombra bg-noite-2 text-left shadow-[4px_4px_0_var(--sombra)] sm:flex-row"
    >
      {/* bandeira do clube (listras do uniforme titular) com o escudo */}
      <span
        aria-hidden="true"
        className="relative flex h-20 shrink-0 items-center justify-center border-b-4 border-sombra sm:h-auto sm:w-32 sm:border-b-0 sm:border-r-4"
        style={{ background: `repeating-linear-gradient(90deg, ${cores[0]} 0 16px, ${cores[1]} 16px 32px)` }}
      >
        {clube && (
          <span className="surgir-dados [filter:drop-shadow(3px_3px_0_rgba(0,0,0,0.5))]">
            <span className="sm:hidden">
              <EscudoPixel escudo={clube.escudo} escala={2} />
            </span>
            <span className="hidden sm:block">
              <EscudoPixel escudo={clube.escudo} escala={3} />
            </span>
          </span>
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <SeloModo modo={liga.modo} />
            <span className="truncate font-titulo text-[28px] leading-none text-texto">{liga.nome}</span>
          </span>
          <span className="mt-1 block truncate font-texto text-[14px] text-apagado">
            {clube ? <strong className="text-ouro">{clube.nome}</strong> : 'Carregando o seu clube...'}
            {' • '}código {liga.codigo}
          </span>

          {resumo?.proximo ? (
            <span className="surgir-dados mt-3 flex items-center gap-2 border-t-4 border-dotted border-borda pt-3">
              <Swords size={16} strokeWidth={2.5} className="shrink-0 text-apagado" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-texto text-[12px] font-bold uppercase tracking-[0.08em] text-apagado">{resumo.proximo.rotulo}</span>
                <span className="flex items-center gap-2 font-texto text-[15px] text-texto">
                  <EscudoPixel escudo={resumo.proximo.adversario.escudo} escala={1} />
                  <span className="truncate">
                    {resumo.proximo.emCasa ? 'em casa contra' : 'fora, contra'} <strong>{resumo.proximo.adversario.nome}</strong>
                  </span>
                </span>
              </span>
            </span>
          ) : (
            resumo && <span className="surgir-dados mt-3 block border-t-4 border-dotted border-borda pt-3 font-texto text-[14px] text-apagado">{resumo.chamada}</span>
          )}
        </span>

        <span className="flex shrink-0 items-end justify-between gap-3 sm:flex-col sm:items-end">
          {clube && (
            <span aria-hidden="true" className="surgir-dados hidden flex-col items-center sm:flex">
              {/* a camisa no cabide, como no convite da primeira temporada */}
              <span className="h-2 w-6 border-x-4 border-t-4 border-sombra" />
              <CamisaPixel uniforme={clube.uniformeTitular} escala={2} />
            </span>
          )}
          {suaVez && (
            <span className="surgir-dados selo-pixel !bg-ouro-vivo !text-sombra">
              <span className="mr-1 inline-block h-2 w-2 bg-perigo-vivo align-middle" /> {resumo?.chamada}
            </span>
          )}
          <span className="botao-pixel verde">
            Continuar <ChevronRight size={16} strokeWidth={3} className="seta-continuar" />
          </span>
        </span>
      </span>
    </button>
  )
}
