import { useJogo } from '../contexto/JogoContexto'

const CORES = {
  sucesso: 'bg-gramado text-sombra',
  erro: 'bg-perigo text-white',
  info: 'bg-celeste text-sombra',
}

/** Notificacoes pixeladas empilhadas no topo da tela. */
export function Avisos() {
  const { avisos } = useJogo()
  return (
    <div className="pointer-events-none fixed left-1/2 top-3 z-[60] flex w-[min(92vw,480px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id} className={`entrar-pixel border-4 border-sombra px-4 py-3 font-pixel text-[15px] shadow-[4px_4px_0_#05060d] ${CORES[a.tipo]}`}>
          {a.texto}
        </div>
      ))}
    </div>
  )
}
