// Acesso ao estado global do jogo (repositorio, perfil, som, dicas, manual e avisos).
import { useContext } from 'react'
import { JogoContexto, type ValorJogo } from './jogoBase'

export function useJogo(): ValorJogo {
  const valor = useContext(JogoContexto)
  if (!valor) throw new Error('useJogo precisa estar dentro de <JogoProvider>')
  return valor
}
