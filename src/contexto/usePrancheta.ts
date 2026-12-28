// Prancheta Tatica do clube: vale no amistoso, no jogo ao vivo do campeonato e no jogo pela Prancheta
// (contra outro amigo, ou quando o tecnico nao joga). Fica no banco (salvar_prancheta) para os outros
// navegadores jogarem com ela, e no navegador para abrir na hora mesmo sem internet.
import { useCallback, useEffect, useRef, useState } from 'react'
import { chavePrancheta, lerPrancheta, type Prancheta } from '../lib/motor/amistoso'
import type { Clube } from '../tipos/dominio'
import { useJogo } from './useJogo'

/** Espera o tecnico parar de mexer antes de mandar ao banco (cada clique na prancheta salva). */
const ESPERA_SALVAR_MS = 700

function ler(clube: Clube): Prancheta {
  // A do banco vale (e a mesma em todo aparelho); a do navegador e de antes do Marco 5c
  if (clube.prancheta) return lerPrancheta(clube.prancheta)
  try {
    return lerPrancheta(JSON.parse(localStorage.getItem(chavePrancheta(clube.id)) ?? 'null'))
  } catch {
    return lerPrancheta(null)
  }
}

/** O banco recusa mudar a prancheta com o classico da rodada ja rolando (auditoria OT-05). */
const TRAVADA = /prancheta fica travada/i

export function usePrancheta(clube: Clube): [Prancheta, (nova: Prancheta) => void, string | null] {
  const { repo } = useJogo()
  const [prancheta, setPrancheta] = useState<Prancheta>(() => ler(clube))
  const [aviso, setAviso] = useState<string | null>(null)
  const doBanco = clube.prancheta
  const pendenteRef = useRef<Prancheta | null>(null)
  const timerRef = useRef<number | null>(null)
  const clubeId = clube.id

  const enviar = useCallback(() => {
    const nova = pendenteRef.current
    pendenteRef.current = null
    timerRef.current = null
    // Sem conexao a prancheta continua no navegador; a proxima mudanca tenta de novo
    if (nova)
      void repo.salvarPrancheta(clubeId, nova).then(
        () => setAviso(null),
        (e: unknown) => {
          const msg = e instanceof Error ? e.message : ''
          if (!TRAVADA.test(msg)) return
          // Volta para a que vale no jogo (a do banco), para a tela nao mentir
          setAviso(msg)
          setPrancheta(lerPrancheta(doBanco ?? null))
        },
      )
  }, [repo, clubeId, doBanco])

  // Saindo da tela com mudanca pendente: manda na hora
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      enviar()
    },
    [enviar],
  )

  const salvar = useCallback(
    (nova: Prancheta) => {
      setPrancheta(nova)
      try {
        localStorage.setItem(chavePrancheta(clubeId), JSON.stringify(nova))
      } catch {
        // Navegador sem espaco/privado: o banco guarda
      }
      pendenteRef.current = nova
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(enviar, ESPERA_SALVAR_MS)
    },
    [clubeId, enviar],
  )
  return [prancheta, salvar, aviso]
}
