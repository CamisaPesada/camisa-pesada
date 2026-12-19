// Marca do jogo nas telas internas (pedido do dono em 2026-12-19: "muitas paginas ficam
// descaracterizadas, sem logo do jogo, sem rodape"; de forma discreta). A camisa do logo e a mesma
// do icone da aba (public/favicon.svg, gerado de src/lib/logo.ts).
import { navegar } from '../lib/rota'

/** Selo pequeno "CAMISA PESADA" no cabecalho; clicar leva para Minhas Ligas. */
export function MarcaJogo({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      className={`flex shrink-0 items-center gap-1.5 opacity-90 transition-opacity hover:opacity-100 ${className}`}
      onClick={() => navegar({ tela: 'entrada' })}
      title="Camisa Pesada: voltar para Minhas Ligas"
      aria-label="Camisa Pesada: voltar para Minhas Ligas"
    >
      <img src="/favicon.svg" alt="" width={22} height={22} aria-hidden />
      <strong className="titulo-pixel text-[20px] font-normal leading-none text-ouro">CAMISA PESADA</strong>
    </button>
  )
}

/** Rodape discreto de todas as telas. */
export function RodapeMarca() {
  return (
    <footer className="mt-8 border-t-4 border-sombra/40 px-3 py-4 text-center" aria-label="Rodapé">
      <p className="flex items-center justify-center gap-2">
        <img src="/favicon.svg" alt="" width={16} height={16} className="opacity-80" aria-hidden />
        <span className="titulo-pixel text-[18px] leading-none text-apagado">CAMISA PESADA</span>
      </p>
      <p className="mt-1 font-texto text-[12px] text-apagado">Futebol • RPG • online entre amigos. Jogo gratuito e sem fins comerciais.</p>
      <p className="font-texto text-[11px] text-apagado">Boneco &quot;Futebol LPC&quot; de asalinasci (CC-BY-SA 3.0) • Escudos reais em pixel art a partir da Wikipédia</p>
    </footer>
  )
}
