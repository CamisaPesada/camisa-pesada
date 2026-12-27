export function Carregando({ texto = 'Carregando' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 p-8" role="status">
      <span className="inline-block h-4 w-4 bg-ouro-vivo piscar-pixel" />
      <span className="titulo-pixel text-[20px] text-apagado">{texto}...</span>
    </div>
  )
}
