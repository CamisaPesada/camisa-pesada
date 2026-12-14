// Retrato 48x48 do NPC Tutor "Eurico Melamba" (decisao do dono em 2026-12-14):
// cartola das antigas, cabelo grisalho penteado para tras, oculos de aro fino,
// bigode, camisa xadrezinha, suspensorios pretos e charuto aceso com fumaca.
// Desenho original por primitivas, no padrao "16-bit caprichado" (Regra R1.8):
// luz do canto superior esquerdo, contorno escuro de 1px, sem borrao.
// Arquivo sem imports de proposito: pode ser testado e pre-visualizado isolado.

export const TAMANHO_RETRATO = 48
/** Quadros da animacao da fumaca do charuto (trocados a cada ~220ms). */
export const QUADROS_FUMACA = 4

const COR = {
  contorno: '#14121a',
  pele: '#e0a878',
  peleLuz: '#f0c49a',
  peleSombra: '#c08058',
  peleFunda: '#9a6040',
  cabelo: '#d8d8de',
  cabeloLuz: '#f4f4f8',
  cabeloSombra: '#a4a4b0',
  sobrancelha: '#5a5560',
  aro: '#9aa0ae',
  aroLuz: '#d4d8e2',
  lente: '#f2d6bc',
  brilho: '#ffffff',
  olho: '#1c1a28',
  bigode: '#b4b4bc',
  bigodeSombra: '#84848e',
  barba: '#b89a86',
  boca: '#5a1c20',
  camisa: '#e6e6f4',
  camisaLuz: '#f6f6fc',
  camisaSombra: '#c2c4dc',
  xadrez: '#cfd2ea',
  botao: '#f4ecd0',
  suspensorio: '#1e1e26',
  suspensorioLuz: '#3c3c48',
  presilha: '#b8bcc8',
  relogio: '#1e1e26',
  charuto: '#9a6232',
  charutoLuz: '#c08850',
  charutoSombra: '#6a3e1c',
  anel: '#e8b838',
  anelSombra: '#a87818',
  brasa: '#f08020',
  brasaViva: '#ffd040',
  cinza: '#9a98a0',
  fumaca: '#fbfbff',
  fumacaSombra: '#dcdce8',
} as const

type Grade = Array<string | null>

function criarDesenho() {
  const grade: Grade = new Array(TAMANHO_RETRATO * TAMANHO_RETRATO).fill(null)
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < TAMANHO_RETRATO && y < TAMANHO_RETRATO
  const px = (x: number, y: number, cor: string) => {
    if (dentro(x, y)) grade[y * TAMANHO_RETRATO + x] = cor
  }
  const ret = (x0: number, y0: number, x1: number, y1: number, cor: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(x, y, cor)
  }
  const elipse = (cx: number, cy: number, rx: number, ry: number, cor: (x: number, y: number) => string | null) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) {
          const c = cor(x, y)
          if (c) px(x, y, c)
        }
      }
    }
  }
  return { grade, px, ret, elipse, dentro }
}

/** Desenha o corpo inteiro (sem fumaca). Devolve a grade de cores. */
function desenharCorpo(olhosFechados: boolean): Grade {
  const { grade, px, ret, elipse } = criarDesenho()
  const vazio = (x: number, y: number) => grade[y * TAMANHO_RETRATO + x] === null

  // --- Camisa (tronco largo, xadrezinho fino) ---
  for (let y = 33; y < TAMANHO_RETRATO; y++) {
    const meia = 11 + Math.min(10, (y - 33) * 1.3)
    for (let x = Math.round(20 - meia); x < Math.round(20 + meia); x++) {
      let cor: string = COR.camisa
      if ((x + 1) % 3 === 0 || y % 3 === 0) cor = COR.xadrez
      if (x < 20 - meia + 3) cor = COR.camisaLuz
      if (x > 20 + meia - 4) cor = COR.camisaSombra
      px(x, y, cor)
    }
  }
  // Botoes da camisa
  ret(20, 36, 20, 47, COR.camisaSombra)
  px(21, 39, COR.botao)
  px(21, 43, COR.botao)
  px(21, 47, COR.botao)

  // --- Suspensorios pretos (abrem um pouco para baixo) ---
  for (let y = 34; y < TAMANHO_RETRATO; y++) {
    const abre = Math.floor((y - 34) / 4)
    ret(11 - abre, y, 13 - abre, y, COR.suspensorio)
    px(11 - abre, y, COR.suspensorioLuz)
    ret(27 + abre, y, 29 + abre, y, COR.suspensorio)
  }
  ret(10, 40, 12, 40, COR.presilha) // presilhas metalicas
  ret(28, 40, 30, 40, COR.presilha)

  // --- Braco direito erguido segurando o charuto (lado direito do retrato) ---
  // manga da camisa (cotovelo fora do quadro)
  for (let y = 34; y < TAMANHO_RETRATO; y++) {
    const x0 = 34 + Math.floor((y - 34) / 3)
    for (let x = x0; x <= Math.min(47, x0 + 7); x++) px(x, y, (x + y) % 3 === 0 ? COR.xadrez : x > x0 + 4 ? COR.camisaSombra : COR.camisa)
  }
  // antebraco subindo ate a mao
  for (let y = 28; y <= 35; y++) {
    const x0 = 41 + Math.floor((35 - y) / 5)
    ret(x0, y, x0 + 4, y, COR.pele)
    px(x0, y, COR.peleLuz)
    px(x0 + 4, y, COR.peleSombra)
  }
  ret(41, 31, 46, 32, COR.relogio) // pulseira do relogio
  px(42, 31, COR.presilha)
  // mao fechada com os dedos segurando o charuto
  elipse(43.5, 25, 3.8, 4, (x, y) => (x <= 41 && y <= 25 ? COR.peleLuz : x >= 46 ? COR.peleSombra : COR.pele))
  ret(40, 24, 44, 24, COR.peleSombra) // dobras dos dedos
  ret(40, 26, 43, 26, COR.peleSombra)
  px(44, 22, COR.peleFunda)

  // --- Charuto grosso na diagonal, ponta acesa para cima ---
  for (let i = 0; i <= 7; i++) {
    const x = 44 - i
    const y = 23 - i
    px(x, y, COR.charuto)
    px(x + 1, y, COR.charutoSombra)
    px(x, y - 1, COR.charutoLuz)
    px(x - 1, y - 1, i === 7 ? COR.charutoLuz : COR.charuto)
  }
  ret(40, 18, 41, 19, COR.anel) // anel dourado do charuto
  px(42, 19, COR.anelSombra)
  ret(35, 14, 36, 15, COR.brasa) // brasa e cinza na ponta
  px(36, 14, COR.brasaViva)
  px(35, 16, COR.cinza)
  px(37, 16, COR.charutoSombra)

  // --- Pescoco grosso ---
  ret(14, 31, 26, 37, COR.peleSombra)

  // --- Gola aberta: duas pontas brancas e o decote em V ---
  for (let y = 33; y <= 39; y++) {
    const d = y - 33
    // ponta esquerda (luz) e direita (sombra)
    ret(11 + Math.floor(d / 2), y, 14 + d, y, d < 2 ? COR.camisaLuz : COR.camisa)
    ret(26 - d, y, 29 - Math.floor(d / 2), y, COR.camisaSombra)
    px(15 + d, y, COR.contorno)
    px(25 - d, y, COR.contorno)
  }
  for (let y = 33; y <= 38; y++) {
    const d = y - 33
    ret(16 + d, y, 24 - d, y, d < 2 ? COR.peleSombra : COR.peleFunda) // pele no decote
  }

  // --- Orelhas ---
  elipse(9, 21, 2, 3, (x) => (x <= 8 ? COR.peleSombra : COR.pele))
  elipse(31, 21, 2, 3, (x) => (x >= 32 ? COR.peleFunda : COR.peleSombra))
  px(9, 21, COR.peleFunda)
  px(31, 21, COR.peleFunda)

  // --- Rosto largo de senhor, bochechas cheias e papada ---
  elipse(20, 21, 10.5, 12, (x, y) => {
    if (x >= 27) return COR.peleSombra
    if (y >= 29 && (x <= 12 || x >= 26)) return COR.peleSombra // bochechas caidas
    if (x <= 13 && y >= 11 && y <= 24) return COR.peleLuz
    return COR.pele
  })
  ret(13, 32, 27, 33, COR.peleSombra) // papada
  ret(15, 34, 25, 34, COR.peleFunda)
  ret(11, 27, 12, 29, COR.peleSombra) // vincos das bochechas
  ret(28, 27, 29, 29, COR.peleFunda)

  // --- Cabelo grisalho penteado para tras: so no alto e nas laterais (testa alta) ---
  elipse(20, 9.5, 10.5, 4.5, (x, y) => {
    if (y >= 9 && x >= 13 && x <= 27) return null // testa aparece
    return x <= 14 ? COR.cabeloLuz : x >= 26 ? COR.cabeloSombra : COR.cabelo
  })
  ret(9, 9, 11, 19, COR.cabelo) // laterais grisalhas acima das orelhas
  ret(29, 9, 31, 19, COR.cabeloSombra)
  px(9, 9, COR.cabeloLuz)
  for (const [x, y] of [[13, 6], [16, 5], [19, 5], [22, 5], [25, 6], [12, 8], [28, 8]] as const) px(x, y, COR.cabeloSombra) // fios para tras
  // cantos entre o cabelo e a testa: completa com cabelo (sem buraco que vira contorno preto)
  for (let y = 9; y <= 12; y++) for (let x = 11; x <= 29; x++) if (vazio(x, y)) px(x, y, x <= 20 ? COR.cabelo : COR.cabeloSombra)
  ret(15, 10, 25, 11, COR.peleLuz) // testa alta e brilhante
  ret(17, 12, 23, 12, COR.peleSombra) // rugas da testa
  ret(18, 10, 22, 10, COR.pele)

  // --- Sobrancelhas grossas e escuras ---
  ret(12, 15, 17, 15, COR.sobrancelha)
  ret(23, 15, 28, 15, COR.sobrancelha)
  px(12, 16, COR.sobrancelha)
  px(28, 16, COR.sobrancelha)

  // --- Oculos de aro fino ---
  const lente = (x0: number) => {
    ret(x0, 17, x0 + 6, 21, COR.lente)
    ret(x0, 16, x0 + 6, 16, COR.aroLuz)
    ret(x0, 22, x0 + 6, 22, COR.aro)
    ret(x0 - 1, 17, x0 - 1, 21, COR.aro)
    ret(x0 + 7, 17, x0 + 7, 21, COR.aro)
    px(x0 + 1, 17, COR.brilho)
    px(x0 + 2, 17, COR.brilho)
  }
  lente(12)
  lente(21)
  ret(19, 17, 21, 17, COR.aro) // ponte
  ret(9, 18, 10, 18, COR.aro) // hastes
  ret(30, 18, 31, 18, COR.aro)
  if (olhosFechados) {
    ret(14, 19, 17, 19, COR.olho)
    ret(23, 19, 26, 19, COR.olho)
  } else {
    ret(15, 18, 16, 20, COR.olho)
    ret(24, 18, 25, 20, COR.olho)
    px(14, 19, COR.brilho)
    px(23, 19, COR.brilho)
    ret(13, 21, 18, 21, COR.peleSombra) // olheiras de quem viu muito classico
    ret(22, 21, 27, 21, COR.peleSombra)
  }

  // --- Nariz grande ---
  ret(19, 22, 21, 25, COR.pele)
  ret(22, 22, 22, 25, COR.peleSombra)
  ret(18, 25, 23, 26, COR.peleSombra)
  px(19, 23, COR.peleLuz)
  px(18, 26, COR.peleFunda)
  px(23, 26, COR.peleFunda)

  // --- Bigode grisalho, boca falando e cavanhaque por fazer ---
  ret(15, 27, 25, 28, COR.bigode)
  ret(15, 28, 25, 28, COR.bigodeSombra)
  px(14, 28, COR.bigodeSombra)
  px(26, 28, COR.bigodeSombra)
  ret(19, 29, 21, 29, COR.boca)
  px(20, 30, COR.peleFunda)
  ret(17, 31, 23, 32, COR.barba)
  px(16, 31, COR.barba)
  px(24, 31, COR.barba)

  // --- Contorno escuro externo de 1px ---
  const final = [...grade]
  for (let y = 0; y < TAMANHO_RETRATO; y++) {
    for (let x = 0; x < TAMANHO_RETRATO; x++) {
      if (grade[y * TAMANHO_RETRATO + x]) continue
      const vizinho = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < TAMANHO_RETRATO && vy < TAMANHO_RETRATO && grade[vy * TAMANHO_RETRATO + vx])
      if (vizinho) final[y * TAMANHO_RETRATO + x] = COR.contorno
    }
  }
  return final
}

/** Pixels de fumaca do quadro pedido: fiapo que sobe ondulando da ponta do charuto. */
export function pixelsDaFumaca(quadro: number): Array<{ x: number; y: number; cor: string; alfa: number }> {
  const q = ((quadro % QUADROS_FUMACA) + QUADROS_FUMACA) % QUADROS_FUMACA
  const pontos: Array<{ x: number; y: number; cor: string; alfa: number }> = []
  for (let y = 0; y <= 12; y++) {
    const altura = 13 - y // 1 (perto da brasa) .. 13 (topo)
    if ((y + q * 3) % 7 === 0) continue // falhas que sobem a cada quadro
    const desvio = Math.round(Math.sin((y + q * 3) * 0.6) * (0.5 + altura * 0.18))
    const x = 35 + desvio
    const alfa = Math.max(110, 250 - altura * 11)
    pontos.push({ x, y, cor: COR.fumaca, alfa })
    if (altura > 3) pontos.push({ x: x + 1, y, cor: altura > 8 ? COR.fumacaSombra : COR.fumaca, alfa: alfa - 40 })
  }
  return pontos
}

function hexParaRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** RGBA 48x48 do Eurico Melamba no quadro de fumaca pedido. */
export function desenharEurico(olhosFechados: boolean, quadroFumaca: number): Uint8ClampedArray<ArrayBuffer> {
  const grade = desenharCorpo(olhosFechados)
  const dados = new Uint8ClampedArray(new ArrayBuffer(TAMANHO_RETRATO * TAMANHO_RETRATO * 4))
  grade.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados.set([r, g, b, 255], i * 4)
  })
  // Fumaca por cima, semitransparente, so onde nao ha desenho (nunca cobre o rosto)
  for (const p of pixelsDaFumaca(quadroFumaca)) {
    const i = (p.y * TAMANHO_RETRATO + p.x) * 4
    if (dados[i + 3] !== 0) continue
    const [r, g, b] = hexParaRgb(p.cor)
    dados.set([r, g, b, p.alfa], i)
  }
  return dados
}
