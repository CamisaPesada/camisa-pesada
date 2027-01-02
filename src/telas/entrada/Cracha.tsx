// Credencial do tecnico na tela de login (prototipo da pagina inicial, aguarda aprovacao do dono):
// espelha o que se digita, sem animar cada tecla (digitar e acao de muitas vezes: emil-design-eng).
// So a passagem para "pronto" (apelido + PIN completos) ganha o carimbo LIBERADO, como estado.
import { iniciais, numeroDaCredencial } from '../../lib/cracha'

export function Cracha({ apelido, digitosDoPin }: { apelido: string; digitosDoPin: number }) {
  const nome = apelido.trim()
  const pronto = nome.length >= 2 && digitosDoPin === 4
  return (
    <div aria-hidden="true" className="relative mx-auto -mt-2 mb-6 w-full max-w-[22rem]">
      {/* cordao do cracha saindo do alto da caixa */}
      <div className="mx-auto flex h-5 w-10 justify-between">
        <span className="w-3 bg-perigo-vivo shadow-[inset_-2px_0_0_#0003]" />
        <span className="w-3 bg-ouro-vivo shadow-[inset_-2px_0_0_#0003]" />
      </div>
      <div className="relative overflow-hidden border-4 border-sombra bg-[#fbf6e6] text-[#2b1d12] shadow-[4px_4px_0_#0006]">
        {/* presilha */}
        <span className="absolute left-1/2 top-1.5 h-2 w-10 -translate-x-1/2 border-2 border-[#2b1d12] bg-[#cfc6ae]" />
        <div className="flex items-center justify-between bg-[#8e1c22] px-3 pb-1.5 pt-5 text-[#fbf6e6]">
          <span className="titulo-pixel text-[18px] leading-none tracking-wide">CREDENCIAL • TÉCNICO</span>
          <span className="titulo-pixel text-[18px] leading-none text-ouro-vivo">N. {numeroDaCredencial(nome)}</span>
        </div>
        <div className="flex items-center gap-3 p-3">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center border-4 border-[#2b1d12] bg-[#1f3a5a] shadow-[inset_0_-6px_0_#0004]">
            <span className={`titulo-pixel text-[34px] leading-none ${nome ? 'text-[#fbf6e6]' : 'text-[#7f95ad]'}`}>{iniciais(nome)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className={`titulo-pixel block truncate text-[30px] leading-none ${nome ? '' : 'text-[#a89f88]'}`}>{nome || 'Seu nome aqui'}</span>
            <span className="mt-1 block font-texto text-[12px] font-bold uppercase tracking-[0.12em] text-[#7a6a52]">Acesso ao gramado</span>
            <span className="mt-1.5 flex gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-3.5 w-3.5 border-2 border-[#2b1d12] ${i < digitosDoPin ? 'bg-[#2b1d12]' : 'bg-transparent'}`} />
              ))}
            </span>
          </span>
        </div>
        {/* tarja de codigo de barras em pixel */}
        <div className="flex h-6 gap-px bg-[#fbf6e6] px-3 pb-3">
          {Array.from({ length: 34 }, (_, i) => (
            <span key={i} className="h-full bg-[#2b1d12]" style={{ width: (i * 7 + nome.length) % 3 === 0 ? 3 : 1, opacity: (i * 5) % 4 === 0 ? 0 : 1 }} />
          ))}
        </div>
        {pronto && (
          <span className="carimbo-liberado titulo-pixel absolute bottom-3 right-3 border-4 border-[#1f7a38] bg-[#fbf6e6cc] px-2 text-[24px] leading-tight text-[#1f7a38]">
            LIBERADO
          </span>
        )}
      </div>
    </div>
  )
}
