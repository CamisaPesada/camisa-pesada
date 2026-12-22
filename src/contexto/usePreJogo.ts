// Pre-jogo RPG da partida (Marco 6): preparos dos dois lados, classicos e idolos da liga.
// O jogo oficial so monta os times depois que isto chega, para nascer igual nos dois navegadores.
import { useEffect, useState } from 'react'
import type { ExtrasDoPreJogo, PreparosDoJogo } from '../lib/temporada/preJogo'
import { useJogo } from './useJogo'

const TENTATIVAS_ATE_O_APITO = 10
const ESPERA_ENTRE_TENTATIVAS_MS = 1500
const MSG_APITO_NAO_SOOU = 'O apito ainda não soou no servidor. Tente de novo em instantes.'

/** `planos`: Prancheta e treino dos dois lados (o do rival so chega com a bola rolando). */
export type EstadoPreJogo =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; extras: ExtrasDoPreJogo; planos: PreparosDoJogo['pranchetas'] }
  | { tipo: 'erro'; msg: string }

/** `ativo` falso = nada e buscado (a bola ainda nao rolou, ou o jogo ja foi montado). */
export function useExtrasDoPreJogo(ligaId: string, partidaId: string, ativo: boolean, tentativa = 0): EstadoPreJogo {
  const { repo } = useJogo()
  const chave = `${ligaId}:${partidaId}:${tentativa}`
  const [estado, setEstado] = useState<{ chave: string; e: EstadoPreJogo }>({ chave: '', e: { tipo: 'carregando' } })
  useEffect(() => {
    if (!ativo) return
    let vivo = true
    let espera: ReturnType<typeof setTimeout> | undefined
    // O relogio do navegador pode passar da hora marcada um pouco antes do banco: enquanto o banco
    // ainda esconde o preparo do rival, espera e pergunta de novo (os dois lados precisam ver tudo)
    const tentar = (n: number) => {
      Promise.all([repo.preparosDoJogo(partidaId), repo.listarRivalidades(ligaId), repo.listarLegado(ligaId)]).then(
        ([preparos, rivalidades, legado]) => {
          if (!vivo) return
          if (!preparos.aberto && n < TENTATIVAS_ATE_O_APITO) {
            espera = setTimeout(() => tentar(n + 1), ESPERA_ENTRE_TENTATIVAS_MS)
            return
          }
          if (!preparos.aberto) setEstado({ chave, e: { tipo: 'erro', msg: MSG_APITO_NAO_SOOU } })
          else setEstado({ chave, e: { tipo: 'pronto', extras: { preparos, rivalidades, legado }, planos: preparos.pranchetas } })
        },
        (e: unknown) => {
          if (vivo) setEstado({ chave, e: { tipo: 'erro', msg: e instanceof Error ? e.message : 'Não deu para ler o pré-jogo.' } })
        },
      )
    }
    tentar(0)
    return () => {
      vivo = false
      if (espera) clearTimeout(espera)
    }
  }, [repo, ligaId, partidaId, ativo, chave])
  return estado.chave === chave ? estado.e : { tipo: 'carregando' }
}
