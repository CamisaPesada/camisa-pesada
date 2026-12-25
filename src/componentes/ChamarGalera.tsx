// Chamar a galera: abre o WhatsApp com o recado pronto (o tecnico escolhe a conversa) ou copia o recado
// para colar em qualquer lugar. Textos em lib/convite.ts.
import { Copy, Send } from 'lucide-react'
import { useJogo } from '../contexto/useJogo'
import { linkWhatsApp } from '../lib/convite'

export function ChamarGalera({ texto, rotulo = 'Chamar a galera' }: { texto: string; rotulo?: string }) {
  const { avisar } = useJogo()
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      avisar('Recado copiado! Cole no grupo dos amigos.', 'sucesso')
    } catch {
      avisar(texto, 'info')
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={rotulo}>
      <a className="botao-pixel verde !px-3 !py-2 !text-[13px]" href={linkWhatsApp(texto)} target="_blank" rel="noopener noreferrer" title="Abre o WhatsApp com o recado pronto: é só escolher a conversa">
        <Send size={14} strokeWidth={3} aria-hidden /> {rotulo} no WhatsApp
      </a>
      <button type="button" className="botao-pixel fantasma !px-2 !py-2 !text-[13px]" title="Copiar o recado para colar em qualquer conversa" onClick={() => void copiar()}>
        <Copy size={14} strokeWidth={3} aria-hidden /> Copiar recado
      </button>
    </div>
  )
}
