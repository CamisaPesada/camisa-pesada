// Fichas congeladas dos jogadores reais (baixadas uma vez, so quando a tela de jogo abre).
import { useEffect, useState } from 'react'
import { carregarFichasReais } from '../dados/fichasReais'
import type { FichaAtributos } from '../lib/atributos'

/** `ativo` false: nao baixa nada (a Sede so precisa das fichas com o campeonato rolando). */
export function useFichasReais(ativo = true): { fichas: ReadonlyMap<string, FichaAtributos> | null; erro: string | null } {
  const [fichas, setFichas] = useState<ReadonlyMap<string, FichaAtributos> | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    if (!ativo) return
    let vivo = true
    carregarFichasReais().then(
      (f) => {
        if (vivo) setFichas(f)
      },
      () => {
        if (vivo) setErro('Não deu para baixar as fichas dos jogadores. Confira a internet e recarregue a página.')
      },
    )
    return () => {
      vivo = false
    }
  }, [ativo])
  return { fichas, erro }
}
