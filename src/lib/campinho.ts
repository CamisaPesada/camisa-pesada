// Pecas comuns dos campinhos (Prancheta da Sede e Prancheta ao vivo): cor da vaga pela familiaridade
// e o nome curto que cabe no botao da vaga.
import type { Familiaridade } from './motor/jogador'

/** Borda e fundo da vaga pela familiaridade de quem joga nela. */
export const COR_FAMILIARIDADE: Readonly<Record<Familiaridade, string>> = {
  natural: 'border-sombra bg-papel text-tinta',
  competente: 'border-celeste-vivo bg-papel text-tinta',
  improvisado: 'border-ouro-vivo bg-[#fff1c2] text-tinta',
  incompetente: 'border-perigo-vivo bg-[#ffd9d4] text-tinta',
  fora_do_oficio: 'border-perigo-escuro bg-perigo-vivo text-white',
}

/** Nome que cabe na vaga do campinho ("Garoto da Base 12" vira "Base 12"). */
export function nomeCurto(nome: string): string {
  const base = /^Garoto da Base (\d+)$/.exec(nome)
  if (base) return `Base ${base[1]}`
  const partes = nome.trim().split(/\s+/)
  const curto = partes.length > 1 && partes[0].length <= 3 ? `${partes[0]} ${partes[1]}` : partes[0]
  return curto.length > 10 ? `${curto.slice(0, 9)}.` : curto
}
