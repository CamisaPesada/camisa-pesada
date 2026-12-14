// Contraste de cores pela formula da WCAG 2 (acessibilidade): 1 = nenhum, 21 = preto no branco.
// Texto comum precisa de pelo menos 4,5 para ser lido sem esforco.

export const CONTRASTE_MINIMO_TEXTO = 4.5

function canal(valor: number): number {
  const c = valor / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Luminancia relativa de uma cor "#rrggbb". */
export function luminancia(hex: string): number {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  if (!m) throw new Error(`Cor invalida: ${hex} (use #rrggbb)`)
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => canal(parseInt(h, 16)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Razao de contraste entre duas cores (ordem nao importa). */
export function razaoContraste(corA: string, corB: string): number {
  const [clara, escura] = [luminancia(corA), luminancia(corB)].sort((x, y) => y - x)
  return (clara + 0.05) / (escura + 0.05)
}
