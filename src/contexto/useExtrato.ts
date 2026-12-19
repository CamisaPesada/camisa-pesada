// Extrato do clube na temporada (arquivo .ts: so componentes ficam em .tsx, Regra R5.6).
import { useEffect, useState } from 'react'
import { useJogo } from './useJogo'
import type { LancamentoExtrato } from '../tipos/dominio'

/**
 * Busca de novo sempre que a "versao" muda (o caixa do clube, por exemplo). Padrao da
 * Regra R3.11: so aplica o resultado se a tela ainda esta aberta e a busca e a mais recente.
 */
export function useExtrato(clubeId: string, temporada: number, versao: string): LancamentoExtrato[] | null {
  const { repo } = useJogo()
  const [linhas, setLinhas] = useState<LancamentoExtrato[] | null>(null)
  useEffect(() => {
    let ativo = true
    repo.listarExtrato(clubeId, temporada).then(
      (l) => {
        if (ativo) setLinhas(l)
      },
      () => {
        if (ativo) setLinhas([])
      },
    )
    return () => {
      ativo = false
    }
  }, [repo, clubeId, temporada, versao])
  return linhas
}
