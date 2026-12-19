// Cores das barras de energia e das notas na partida (classes do tema, legiveis no Dia e na Noite).
export function corEnergia(e: number): string {
  if (e >= 70) return 'bg-gramado-vivo'
  if (e >= 50) return 'bg-ouro-vivo'
  return 'bg-perigo-vivo'
}

export function corNota(n: number): string {
  if (n >= 7.5) return 'text-gramado font-extrabold'
  if (n < 5.5) return 'text-perigo font-extrabold'
  return 'font-bold'
}
