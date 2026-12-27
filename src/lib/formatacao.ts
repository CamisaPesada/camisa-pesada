// Formatacao de dinheiro e numeros no padrao brasileiro do jogo ("$ 1,5M").

export function formatarDinheiro(valor: number): string {
  const sinal = valor < 0 ? '-' : ''
  const abs = Math.abs(valor)
  if (abs >= 1_000_000) {
    const milhoes = abs / 1_000_000
    const casas = milhoes >= 100 || Number.isInteger(milhoes) ? 0 : milhoes >= 10 ? 1 : 2
    let texto = milhoes.toFixed(casas)
    // So remove zeros da parte DECIMAL ("1.50" -> "1.5"); nunca de inteiros ("100" continua "100")
    if (texto.includes('.')) texto = texto.replace(/0+$/, '').replace(/\.$/, '')
    return `${sinal}$ ${texto.replace('.', ',')}M`
  }
  if (abs >= 1_000) {
    return `${sinal}$ ${Math.round(abs / 1_000)}mil`
  }
  return `${sinal}$ ${abs}`
}

export function formatarDinheiroCompleto(valor: number): string {
  return `${valor < 0 ? '-' : ''}$ ${Math.abs(valor).toLocaleString('pt-BR')}`
}

export function formatarNumero(valor: number): string {
  return valor.toLocaleString('pt-BR')
}

/** Remove acentos (busca/comparacao de textos digitados pelo usuario). */
export function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '')
}
