// Lado de campo congelado dos jogadores reais (src/dados/ladosReais.json, montado por
// ferramentas/montarLadosReais.ts). Pedaco separado do jogo: so e baixado quando o primeiro selo
// de lado aparece na tela, e depois fica guardado para todas as telas.
import { useSyncExternalStore } from 'react'
import { lerCodigoLado, type ArquivoLados, type LadoDoJogador } from '../lib/ladoNatural'

type MapaLados = ReadonlyMap<string, LadoDoJogador>

let mapa: MapaLados | null = null
let carregando = false
const ouvintes = new Set<() => void>()

function carregar(): void {
  if (mapa || carregando) return
  carregando = true
  // Base v1 (ligas antigas) e base v2 (ligas novas, ids com prefixo v2-)
  Promise.all([import('./ladosReais.json'), import('./ladosReais2.json')]).then(
    (arquivos) => {
      const lidos = new Map<string, LadoDoJogador>()
      for (const m of arquivos) {
        const arquivo = m.default as unknown as ArquivoLados
        for (const [id, codigo] of Object.entries(arquivo.jogadores)) {
          const lado = lerCodigoLado(codigo)
          if (lado) lidos.set(id, lado)
        }
      }
      mapa = lidos
      carregando = false
      for (const avisar of ouvintes) avisar()
    },
    () => {
      // Falha de rede: o selo some e a proxima tela que pedir tenta de novo
      carregando = false
    },
  )
}

function assinar(avisar: () => void): () => void {
  ouvintes.add(avisar)
  carregar()
  return () => ouvintes.delete(avisar)
}

/** Lado do jogador real (null enquanto baixa, para ficticios e para quem nao tem lado, como goleiros). */
export function useLadoReal(realId: string | null | undefined): LadoDoJogador | null {
  const atual = useSyncExternalStore(assinar, () => mapa)
  if (!realId || !atual) return null
  return atual.get(realId) ?? null
}
