// Cena do Vestiario em pixel art (Fase B da Tela 6, pacote RPG de 2026-12-28): armarios nas cores do
// clube com camisas penduradas, quadro-negro com a formacao desenhada a giz, banco de madeira e luminaria.
// So desenho: nada muda no jogo. Desenhado por codigo na resolucao nativa (Regra R1.2).
import { ajustarCor, hexParaRgb } from './paleta'

export const LARGURA_VESTIARIO = 160
export const ALTURA_VESTIARIO = 64

type Cor = readonly [number, number, number]

const PAREDE: Cor = [212, 204, 182]
const PAREDE_JUNTA: Cor = [188, 178, 156]
const RODAPE: Cor = [96, 78, 60]
const PISO: Cor = [110, 98, 88]
const PISO_JUNTA: Cor = [84, 74, 66]
const MADEIRA: Cor = [150, 98, 52]
const MADEIRA_ESCURA: Cor = [104, 64, 32]
const MADEIRA_CLARA: Cor = [186, 130, 74]
const QUADRO: Cor = [38, 70, 52]
const QUADRO_ESCURO: Cor = [28, 52, 38]
const GIZ: Cor = [232, 236, 226]
const GIZ_FRACO: Cor = [150, 170, 152]
const CONTORNO: Cor = [24, 20, 28]
const LUZ: Cor = [255, 240, 170]

export interface OpcoesVestiario {
  /** Cores do uniforme do time: [primaria, secundaria, detalhes] em hex. */
  cores: readonly [string, string, string]
  /** Linhas da formacao do quadro, de tras para frente (4-4-2 = [4, 4, 2]). */
  linhas: readonly number[]
  /** Placar do time e do rival: muda o rabisco do quadro (seta de ataque se perde, muralha se ganha). */
  placar: readonly [number, number]
}

function rgb(hex: string): Cor {
  return hexParaRgb(hex)
}

export function desenharVestiario(o: OpcoesVestiario): Uint8ClampedArray<ArrayBuffer> {
  const L = LARGURA_VESTIARIO
  const A = ALTURA_VESTIARIO
  const px = new Uint8ClampedArray(new ArrayBuffer(L * A * 4))
  const pintar = (x: number, y: number, c: Cor) => {
    if (x < 0 || y < 0 || x >= L || y >= A) return
    const i = (y * L + x) * 4
    px[i] = c[0]
    px[i + 1] = c[1]
    px[i + 2] = c[2]
    px[i + 3] = 255
  }
  const retangulo = (x: number, y: number, w: number, h: number, c: Cor) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) pintar(xx, yy, c)
  }
  const moldura = (x: number, y: number, w: number, h: number, c: Cor) => {
    for (let xx = x; xx < x + w; xx++) {
      pintar(xx, y, c)
      pintar(xx, y + h - 1, c)
    }
    for (let yy = y; yy < y + h; yy++) {
      pintar(x, yy, c)
      pintar(x + w - 1, yy, c)
    }
  }

  // Parede de azulejos (8x6) com a luz da luminaria no meio
  const chao = A - 12
  for (let y = 0; y < chao; y++) {
    for (let x = 0; x < L; x++) {
      const junta = y % 6 === 5 || (x + (Math.floor(y / 6) % 2) * 4) % 8 === 7
      const dist = Math.hypot((x - L / 2) / 1.6, y)
      const luz = Math.max(0, 1 - dist / 70) * 18
      const base = junta ? PAREDE_JUNTA : PAREDE
      pintar(x, y, [base[0] + luz, base[1] + luz, base[2] + luz * 0.5])
    }
  }
  retangulo(0, chao - 2, L, 2, RODAPE)
  // Piso em lajotas com perspectiva leve
  for (let y = chao; y < A; y++) {
    for (let x = 0; x < L; x++) {
      const linha = y - chao
      const larg = 10 + linha
      const junta = linha % 4 === 3 || (x + linha * 2) % larg === 0
      pintar(x, y, junta ? PISO_JUNTA : PISO)
    }
  }

  // Armarios nas cores do clube, 5 de cada lado
  const primaria = rgb(o.cores[0])
  const secundaria = rgb(o.cores[1])
  const detalhes = rgb(o.cores[2])
  const escura = rgb(ajustarCor(o.cores[0], -0.35))
  const clara = rgb(ajustarCor(o.cores[0], 0.25))
  const armario = (x: number, n: number, aberto: boolean) => {
    const y = 8
    const w = 11
    const h = chao - 2 - y
    retangulo(x, y, w, h, primaria)
    retangulo(x, y, 1, h, clara)
    retangulo(x + w - 2, y, 2, h, escura)
    moldura(x - 1, y - 1, w + 2, h + 2, CONTORNO)
    // Respiros e plaquinha do numero
    for (let k = 0; k < 3; k++) retangulo(x + 3, y + 3 + k * 2, 5, 1, escura)
    retangulo(x + 3, y + 11, 5, 3, detalhes)
    pintar(x + 4 + (n % 3), y + 12, CONTORNO)
    // Macaneta
    retangulo(x + w - 4, y + Math.floor(h / 2), 1, 3, GIZ_FRACO)
    if (aberto) {
      // Porta aberta: fundo escuro com a camisa pendurada no cabide
      retangulo(x + 1, y + 16, w - 3, h - 18, CONTORNO)
      const cx = x + 2
      const cy = y + 18
      retangulo(cx + 2, cy - 1, 3, 1, GIZ_FRACO) // cabide
      retangulo(cx, cy, 7, 2, secundaria) // ombros e mangas
      retangulo(cx + 1, cy + 2, 5, 7, primaria)
      retangulo(cx + 3, cy + 2, 1, 7, secundaria) // listra
      retangulo(cx + 2, cy, 3, 1, detalhes) // gola
    }
  }
  for (let i = 0; i < 5; i++) armario(3 + i * 12, i, i === 1 || i === 3)
  for (let i = 0; i < 5; i++) armario(L - 14 - i * 12, i + 5, i === 2)

  // Quadro-negro no meio, com moldura de madeira
  const qw = 34
  const qh = 24
  const qx = Math.floor((L - qw) / 2)
  const qy = 6
  retangulo(qx, qy, qw, qh, QUADRO)
  for (let x = qx; x < qx + qw; x += 3) pintar(x, qy + qh - 2, QUADRO_ESCURO)
  moldura(qx - 1, qy - 1, qw + 2, qh + 2, MADEIRA)
  moldura(qx - 2, qy - 2, qw + 4, qh + 4, MADEIRA_ESCURA)
  retangulo(qx + 2, qy + qh, qw - 4, 1, MADEIRA_CLARA) // calha do giz
  retangulo(qx + 5, qy + qh - 1, 3, 1, GIZ)
  // Campo a giz (de lado: o nosso gol na esquerda)
  moldura(qx + 2, qy + 2, qw - 4, qh - 4, GIZ_FRACO)
  for (let y = qy + 3; y < qy + qh - 3; y += 2) pintar(qx + Math.floor(qw / 2), y, GIZ_FRACO)
  // Jogadores em "x" por linha da formacao
  const linhas = o.linhas.length > 0 ? o.linhas : [4, 4, 2]
  const usavel = qw - 10
  linhas.forEach((qtd, li) => {
    const x = qx + 5 + Math.round(((li + 1) * usavel) / (linhas.length + 1))
    for (let k = 0; k < qtd; k++) {
      const y = qy + 4 + Math.round(((k + 0.5) * (qh - 8)) / qtd)
      pintar(x, y, GIZ)
      pintar(x - 1, y - 1, GIZ)
      pintar(x + 1, y + 1, GIZ)
      pintar(x - 1, y + 1, GIZ)
      pintar(x + 1, y - 1, GIZ)
    }
  })
  // Goleiro
  pintar(qx + 4, qy + Math.floor(qh / 2), GIZ)
  pintar(qx + 4, qy + Math.floor(qh / 2) - 1, GIZ)
  const [nos, eles] = o.placar
  if (nos <= eles) {
    // Seta de ataque pelo corredor (perdendo ou empatando: ir para cima)
    const y = qy + 6
    for (let x = qx + qw - 14; x < qx + qw - 5; x++) pintar(x, y, GIZ)
    pintar(qx + qw - 6, y - 1, GIZ)
    pintar(qx + qw - 6, y + 1, GIZ)
    pintar(qx + qw - 7, y - 2, GIZ)
    pintar(qx + qw - 7, y + 2, GIZ)
  } else {
    // Ganhando: a muralha a giz na frente da area
    for (let y = qy + 6; y < qy + qh - 6; y++) if (y % 2 === 0) pintar(qx + 9, y, GIZ)
  }

  // Luminaria pendurada
  retangulo(Math.floor(L / 2), 0, 1, 2, CONTORNO)
  retangulo(Math.floor(L / 2) - 3, 2, 7, 1, CONTORNO)
  retangulo(Math.floor(L / 2) - 2, 3, 5, 1, LUZ)

  // Banco comprido de madeira na frente, com toalha e garrafinha
  const by = chao + 3
  retangulo(14, by, L - 28, 2, MADEIRA_CLARA)
  retangulo(14, by + 2, L - 28, 1, MADEIRA_ESCURA)
  for (const x of [18, Math.floor(L / 2), L - 20]) retangulo(x, by + 3, 2, 5, MADEIRA_ESCURA)
  retangulo(40, by - 1, 8, 2, secundaria) // toalha dobrada
  retangulo(40, by - 1, 8, 1, rgb(ajustarCor(o.cores[1], 0.2)))
  retangulo(110, by - 4, 2, 4, [90, 160, 210]) // garrafinha
  pintar(110, by - 5, CONTORNO)
  pintar(111, by - 5, CONTORNO)
  // Chuteiras no chao
  retangulo(70, A - 4, 4, 2, CONTORNO)
  retangulo(75, A - 4, 4, 2, CONTORNO)
  pintar(70, A - 2, GIZ_FRACO)
  pintar(75, A - 2, GIZ_FRACO)
  return px
}

/** Linhas da formacao a partir do nome "4-4-2" (goleiro fora). */
export function linhasDaFormacao(nome: string): number[] {
  const partes = nome.split('-').map((p) => Number(p))
  return partes.every((n) => Number.isInteger(n) && n > 0) ? partes : [4, 4, 2]
}
