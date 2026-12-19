// Fichas congeladas dos jogadores reais (baixadas uma vez, so quando a tela de jogo abre).
import { useEffect, useState } from 'react'
import { carregarFichasReais } from '../dados/fichasReais'
import type { FichaAtributos } from '../lib/atributos'

export function useFichasReais(): { fichas: ReadonlyMap<string, FichaAtributos> | null; erro: string | null } {
  const [fichas, setFichas] = useState<ReadonlyMap<string, FichaAtributos> | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    let ativo = true
    carregarFichasReais().then(
      (f) => {
        if (ativo) setFichas(f)
      },
      () => {
        if (ativo) setErro('Não deu para baixar as fichas dos jogadores. Confira a internet e recarregue a página.')
      },
    )
    return () => {
      ativo = false
    }
  }, [])
  return { fichas, erro }
}
