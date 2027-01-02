// "Entrar com codigo" em 6 casas de pixel (prototipo da pagina inicial, aguarda aprovacao do dono).
// O campo de verdade fica por cima das casas, invisivel: colar, apagar e o teclado do celular funcionam.
// Com as 6 letras o jogo procura a liga: achou, as casas ficam verdes em onda (da esquerda para a direita,
// 30 ms cada) e aparece o nome da liga; nao achou, ficam vermelhas e tremem uma vez.
import { KeyRound, LogIn } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useJogo } from '../../contexto/useJogo'
import { navegar } from '../../lib/rota'
import { som } from '../../lib/som'
import type { Liga } from '../../tipos/dominio'

const TAMANHO = 6
const NOME_STATUS: Record<Liga['status'], string> = {
  lobby: 'Lobby aberto',
  mercado: 'Mercado Inicial',
  temporada: 'Temporada',
  mata_mata: 'Mata-Mata',
  entre_temporadas: 'Entre temporadas',
  encerrada: 'Encerrada',
}

type Busca = { estado: 'nada' } | { estado: 'buscando' } | { estado: 'achou'; liga: Liga } | { estado: 'nao' }
/** Resposta do banco para um codigo (a busca da tela e derivada dela e do codigo digitado agora). */
type Resposta = { codigo: string; liga: Liga | null }

export function CodigoDaLiga({ inicial }: { inicial?: string }) {
  const { repo, avisar } = useJogo()
  const [codigo, setCodigo] = useState(inicial ?? '')
  const [focado, setFocado] = useState(false)
  const [resposta, setResposta] = useState<Resposta | null>(null)
  const completo = codigo.length === TAMANHO

  const busca: Busca = !completo
    ? { estado: 'nada' }
    : resposta?.codigo !== codigo
      ? { estado: 'buscando' }
      : resposta.liga
        ? { estado: 'achou', liga: resposta.liga }
        : { estado: 'nao' }

  useEffect(() => {
    if (!completo) return
    let vivo = true
    repo.buscarLigaPorCodigo(codigo).then(
      (liga) => {
        if (!vivo) return
        if (liga) som.confirmar()
        else som.erro()
        setResposta({ codigo, liga })
      },
      (erro: unknown) => {
        if (vivo) avisar(erro instanceof Error ? erro.message : 'Erro ao buscar a liga.', 'erro')
      },
    )
    return () => {
      vivo = false
    }
  }, [codigo, completo, repo, avisar])

  const entrar = async (e: FormEvent) => {
    e.preventDefault()
    if (!completo) {
      avisar('Digite as 6 letras do código de convite.', 'erro')
      return
    }
    // Clique antes da busca terminar: pergunta de novo ao banco em vez de ignorar o clique
    const liga = busca.estado === 'achou' ? busca.liga : busca.estado === 'buscando' ? await repo.buscarLigaPorCodigo(codigo).catch(() => null) : null
    if (!liga) return
    som.clique()
    navegar({ tela: 'lobby', ligaId: liga.id, aba: 'vagas' })
  }

  const cor = busca.estado === 'achou' ? 'achou' : busca.estado === 'nao' ? 'nao' : ''
  return (
    <form onSubmit={(e) => void entrar(e)}>
      <label className="rotulo-pixel" htmlFor="codigo">
        Entrar com código
      </label>
      <div className="flex items-stretch gap-2">
        <div className={`relative flex-1 ${busca.estado === 'nao' ? 'casas-tremem' : ''}`}>
          <div aria-hidden="true" className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: TAMANHO }, (_, i) => {
              const letra = codigo[i] ?? ''
              const atual = focado && i === Math.min(codigo.length, TAMANHO - 1) && busca.estado === 'nada'
              return (
                <span
                  key={i}
                  data-cor={cor}
                  style={{ transitionDelay: cor === 'achou' ? `${i * 30}ms` : '0ms' }}
                  className={`casa-codigo titulo-pixel flex h-12 items-center justify-center border-4 text-[30px] leading-none ${atual ? 'border-ouro-vivo' : 'border-sombra'}`}
                >
                  {letra}
                  {atual && !letra && <span className="h-1 w-4 self-end mb-2 bg-ouro-vivo" />}
                </span>
              )
            })}
          </div>
          <input
            id="codigo"
            className="absolute inset-0 h-full w-full cursor-text opacity-0"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={TAMANHO}
            value={codigo}
            onFocus={() => setFocado(true)}
            onBlur={() => setFocado(false)}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, TAMANHO))}
          />
        </div>
        <button
          type="submit"
          className={`botao-pixel ${busca.estado === 'achou' ? 'verde' : 'azul'}`}
          aria-label="Entrar na liga pelo código"
        >
          {busca.estado === 'achou' ? (
            <>
              <LogIn size={16} strokeWidth={3} /> Entrar
            </>
          ) : (
            <KeyRound size={16} strokeWidth={3} />
          )}
        </button>
      </div>
      <p role="status" className="mt-2 min-h-[20px] font-texto text-[13px]">
        {busca.estado === 'buscando' && <span className="text-apagado">Procurando a liga...</span>}
        {busca.estado === 'achou' && (
          <span className="text-gramado">
            <strong>{busca.liga.nome}</strong> • {busca.liga.modo === 'copa' ? 'Copa Relâmpago' : 'Carreira'} • {NOME_STATUS[busca.liga.status]}
          </span>
        )}
        {busca.estado === 'nao' && <span className="text-perigo">Nenhuma liga com esse código. Confira com o seu amigo.</span>}
        {busca.estado === 'nada' && <span className="text-apagado">O código tem 6 letras e números, e vem no convite.</span>}
      </p>
    </form>
  )
}
