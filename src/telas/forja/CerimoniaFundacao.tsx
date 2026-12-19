// Cerimonia de Fundacao: o escudo, os uniformes e o contrato do tecnico sao revelados com fanfarra
// 16-bit e fogos de artificio em pixel art nas cores do clube, e o Eurico comenta.
import { Home, Users } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { BonecoPixel } from '../../componentes/BonecoPixel'
import { CamisaPixel } from '../../componentes/CamisaPixel'
import { ContratoTecnico } from '../../componentes/ContratoTecnico'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { FogosPixel } from '../../componentes/FogosPixel'
import { RetratoTutor } from '../../componentes/Tutor'
import { NOME_TUTOR } from '../../contexto/dicas'
import { INFO_ARQUETIPO } from '../../lib/arquetipos'
import type { Aparencia } from '../../lib/boneco'
import { hashSeed } from '../../lib/prng'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { Arquetipo, DadosIdentidade } from '../../tipos/dominio'
import { usePulso } from '../../contexto/usePulso'

/** O que a Forja entrega para a festa. */
export interface Fundacao {
  clube: DadosIdentidade
  aparencia: Aparencia
  arquetipo: Arquetipo
  /** Apelido do tecnico, que assina o contrato. */
  assinatura: string
}

export function CerimoniaFundacao({ ligaId, fundacao }: { ligaId: string; fundacao: Fundacao }) {
  const pulsoSede = usePulso(ligaId, 'ir_sede')
  const { clube, aparencia, arquetipo, assinatura } = fundacao
  useEffect(() => {
    // a Cerimonia abre do topo (o botao Fundar fica no fim da Forja, com a pagina rolada)
    window.scrollTo(0, 0)
    som.fanfarra()
  }, [])
  // Fogos nas cores do clube (titular) com dourado
  const coresFogos = useMemo(() => [...clube.uniformeTitular.cores.slice(0, 2), '#f8d030'], [clube.uniformeTitular])
  const sementeFogos = useMemo(() => hashSeed(clube.nome, clube.sigla, 'fogos'), [clube.nome, clube.sigla])

  const info = INFO_ARQUETIPO[arquetipo]
  const fala2 = `Com ${info.nome} no comando, ${info.falaEurico}`

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-3 py-8 text-center">
      <FogosPixel cores={coresFogos} semente={sementeFogos} />
      <p className="titulo-pixel text-[24px] text-apagado">Cerimônia de Fundação</p>
      <div className="entrar-pixel caixa-papel flex flex-col items-center gap-4 px-6 py-8 sm:px-10">
        <span className="hidden sm:block">
          <EscudoPixel escudo={clube.escudo} escala={8} titulo={`Escudo do ${clube.nome}`} />
        </span>
        <span className="sm:hidden">
          <EscudoPixel escudo={clube.escudo} escala={6} titulo={`Escudo do ${clube.nome}`} />
        </span>
        <h1 className="titulo-pixel text-[40px] leading-none text-ouro sm:text-[56px]">{clube.nome}</h1>
        <p className="font-texto text-[16px] font-bold">
          {clube.sigla} • {clube.cidade}/{clube.estado} • Fundado em {clube.fundacao}
        </p>
        <p className="font-texto text-[15px] text-apagado">Estádio: {clube.nomeEstadio}</p>
        {clube.lema && <p className="font-texto text-[16px] italic text-celeste">"{clube.lema}"</p>}
        <div className="flex items-end justify-center gap-4 border-t-4 border-dashed border-borda pt-4 sm:gap-6" aria-label="Uniformes do clube">
          <figure className="flex flex-col items-center gap-1">
            <CamisaPixel uniforme={clube.uniformeTitular} escala={3} titulo="Uniforme titular" />
            <figcaption className="font-texto text-[13px] font-bold text-apagado">Titular</figcaption>
          </figure>
          <BonecoPixel uniforme={clube.uniformeTitular} aparencia={aparencia} escala={3} titulo="Jogador com o uniforme titular" />
          <figure className="flex flex-col items-center gap-1">
            <CamisaPixel uniforme={clube.uniformeReserva} escala={3} titulo="Uniforme reserva" />
            <figcaption className="font-texto text-[13px] font-bold text-apagado">Reserva</figcaption>
          </figure>
        </div>
        <div className="w-full max-w-md border-t-4 border-dashed border-borda pt-4">
          <ContratoTecnico arquetipo={arquetipo} escolhido assinatura={assinatura} compacto />
        </div>
      </div>

      <div className="flex items-end gap-3 text-left">
        <div className="flutuar-pixel shrink-0 border-4 border-sombra bg-celeste-vivo p-1 shadow-[4px_4px_0_var(--sombra)]">
          <RetratoTutor escala={2} />
        </div>
        <div className="caixa-papel mb-2 px-4 py-3">
          <p className="titulo-pixel mb-1 !text-[20px] !text-perigo-escuro">{NOME_TUTOR.toUpperCase()}</p>
          <p className="font-texto text-[15px] leading-snug">
            Nasce o {clube.nome}, orgulho de {clube.cidade}!
            <br />
            {fala2}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className={`botao-pixel grande verde ${pulsoSede.classe}`}
          onClick={() => {
            pulsoSede.usar()
            navegar({ tela: 'sede', ligaId, aba: 'time' })
          }}
        >
          <Home size={18} strokeWidth={3} /> Ir para a Sede
        </button>
        <button type="button" className="botao-pixel fantasma" onClick={() => navegar({ tela: 'lobby', ligaId, aba: 'vagas' })}>
          <Users size={16} strokeWidth={3} /> Ver o Lobby
        </button>
      </div>
    </main>
  )
}
