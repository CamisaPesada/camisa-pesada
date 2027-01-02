// Cracha de uma liga em "Suas credenciais" (pagina inicial, direcao Credencial aprovada pelo dono em
// 2027-01-02): pendurado na barra, com o cordao nas cores do uniforme titular do clube, a faixa do modo
// (Carreira ou Copa) com o codigo da liga, o escudo, o proximo jogo e a etiqueta SUA VEZ.
// O cracha aparece na hora com o nome da liga; o clube e o jogo entram quando os dados chegam (fade curto).
import { useEffect, useState, type CSSProperties } from 'react'
import { Barras, Cordao, Cracha } from '../../componentes/Credencial'
import { coresDoClube } from '../../lib/cracha'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { useJogo } from '../../contexto/useJogo'
import { resumoParaContinuar, type ResumoContinuar } from '../../lib/continuar'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { LigaResumo } from '../../tipos/dominio'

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
        // sem os detalhes o cracha continua funcionando com o nome da liga
      },
    )
    return () => {
      vivo = false
    }
  }, [repo, perfil, liga])
  return resumo
}

export function CredencialDaLiga({ liga, altura, style }: { liga: LigaResumo; altura: string; style: CSSProperties }) {
  const resumo = useResumo(liga)
  const clube = resumo?.clube ?? null
  const cores = coresDoClube(clube)
  const suaVez = resumo?.suaVez ?? false

  return (
    <li className="cred-item" style={style}>
      <button
        type="button"
        className="cred-botao-cracha"
        data-sua-vez={suaVez || undefined}
        onClick={() => {
          som.clique()
          navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
        }}
      >
        <Cordao cores={cores} altura={altura} />
        <Cracha
          cores={cores}
          faixa={[liga.modo === 'copa' ? 'COPA' : 'CARREIRA', liga.codigo]}
          etiqueta={suaVez ? 'SUA VEZ' : undefined}
          rodape={
            <>
              <Barras className="max-w-[110px]" />
              <span className={`cred-estado ${suaVez ? 'vez' : ''}`}>{suaVez ? 'Jogar ▸' : 'Abrir ▸'}</span>
            </>
          }
        >
          <span className="cred-corpo">
            {clube ? (
              <span className="surgir-dados">
                <EscudoPixel escudo={clube.escudo} escala={2} titulo={clube.nome} />
              </span>
            ) : (
              <span aria-hidden="true" className="block h-16 w-16 border-4 border-dashed border-[#c4bda5]" />
            )}
            <span className="min-w-0">
              <span className="cred-nome">{liga.nome}</span>
              <span className="cred-linha block">
                {clube ? <strong className="text-[#1d2216]">{clube.nome}</strong> : resumo ? 'Sem clube ainda' : 'Carregando...'}
              </span>
              {resumo && (
                <span className="surgir-dados cred-linha block">
                  {resumo.proximo ? (
                    <>
                      {resumo.proximo.rotulo}: {resumo.proximo.emCasa ? 'em casa contra' : 'fora, contra'} {resumo.proximo.adversario.nome}
                    </>
                  ) : (
                    resumo.chamada
                  )}
                </span>
              )}
            </span>
          </span>
        </Cracha>
      </button>
    </li>
  )
}
