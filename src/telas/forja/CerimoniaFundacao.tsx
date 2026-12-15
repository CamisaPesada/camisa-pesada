// Cerimonia de Fundacao: o escudo e revelado com fanfarra 16-bit e o Eurico comenta.
import { Home, Users } from 'lucide-react'
import { useEffect } from 'react'
import { EscudoPixel } from '../../componentes/EscudoPixel'
import { RetratoTutor } from '../../componentes/Tutor'
import { NOME_TUTOR } from '../../contexto/dicas'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { DadosIdentidade } from '../../tipos/dominio'

export function CerimoniaFundacao({ ligaId, clube }: { ligaId: string; clube: DadosIdentidade }) {
  useEffect(() => {
    som.fanfarra()
  }, [])

  const fala2 = clube.lema
    ? `"${clube.lema}": isso tem que pesar na camisa!`
    : 'Agora é montar o elenco e honrar essas cores.'

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-3 py-8 text-center">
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
        <button type="button" className="botao-pixel grande verde pulso-pixel" onClick={() => navegar({ tela: 'sede', ligaId, aba: 'time' })}>
          <Home size={18} strokeWidth={3} /> Ir para a Sede
        </button>
        <button type="button" className="botao-pixel fantasma" onClick={() => navegar({ tela: 'lobby', ligaId, aba: 'vagas' })}>
          <Users size={16} strokeWidth={3} /> Ver o Lobby
        </button>
      </div>
    </main>
  )
}
