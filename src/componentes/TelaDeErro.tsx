// Rede de seguranca: se algum componente quebrar durante o desenho da tela,
// o jogador ve uma caixa RPG explicando o que fazer, e nao uma pagina em branco.
// Os dados ficam salvos no banco, entao recarregar sempre recupera o jogo (Regra R3.1).
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface Estado {
  erro: Error | null
}

export class TelaDeErro extends Component<Props, Estado> {
  override state: Estado = { erro: null }

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro }
  }

  override componentDidCatch(erro: Error, info: ErrorInfo) {
    // Fica no console do navegador (F12) para ajudar a achar a causa
    console.error('Erro na tela do jogo:', erro, info.componentStack)
  }

  private recarregar = () => {
    window.location.reload()
  }

  private voltarAoInicio = () => {
    window.location.hash = '#/'
    window.location.reload()
  }

  override render() {
    const { erro } = this.state
    if (!erro) return this.props.children
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="caixa-rpg w-full max-w-md space-y-4 p-5" role="alert">
          <h1 className="titulo-pixel text-[30px] text-ouro">Ops! Algo deu errado</h1>
          <p className="font-texto text-[14px] leading-relaxed">
            A tela travou, mas o seu clube está salvo. Recarregue a página para continuar de onde parou.
          </p>
          <p className="font-texto text-[12px] break-words text-apagado">Detalhe técnico: {erro.message}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="botao-pixel" onClick={this.recarregar}>
              Recarregar
            </button>
            <button type="button" className="botao-pixel fantasma" onClick={this.voltarAoInicio}>
              Voltar ao início
            </button>
          </div>
        </div>
      </main>
    )
  }
}
