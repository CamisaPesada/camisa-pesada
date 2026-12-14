import { useJogo } from '../contexto/useJogo'

const CORES = {
  sucesso: 'bg-gramado-vivo text-sombra',
  erro: 'bg-perigo-vivo text-white',
  info: 'bg-celeste-vivo text-sombra',
}

/** Notificacoes pixeladas empilhadas no topo da tela. */
export function Avisos() {
  const { avisos } = useJogo()
  return (
    <div className="pointer-events-none fixed left-1/2 top-3 z-[60] flex w-[min(92vw,480px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id} className={`entrar-pixel border-4 border-sombra px-4 py-3 font-texto text-[15px] shadow-[4px_4px_0_var(--sombra)] ${CORES[a.tipo]}`}>
          {a.texto}
        </div>
      ))}
    </div>
  )
}
