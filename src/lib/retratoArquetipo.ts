// Retratos 64x64 dos 4 Arquetipos do Tecnico (Secao 3, item 3 do CLAUDE.md). Redesenhados a pedido
// do dono em 2026-12-28 ("que ela fique mais bonita"; antes 48x48): cabeca maior, olhos com branco,
// iris e brilho, rosto em 4 tons (luz do canto superior esquerdo), cabelo em mechas, roupa com
// dobras e contorno escuro de 1px so por fora. Cada tecnico tem um objeto que conta o bonus de longe:
// prancheta (Estrategista), telefone tijolao (Negociador), apito e joinha (Paizao), binoculo e bone
// (Olheiro). Desenho original por primitivas, sem arquivos.
import type { Arquetipo } from '../tipos/dominio'

export const TAMANHO_RETRATO_ARQUETIPO = 64
const T = TAMANHO_RETRATO_ARQUETIPO
const CONTORNO = '#14121a'
const BRANCO = '#f4f4fa'
const OLHO = '#1c1a28'

type Grade = Array<string | null>

export interface Pele {
  base: string
  luz: string
  sombra: string
  funda: string
  boca: string
  labio: string
}

export interface Tecido {
  base: string
  luz: string
  sombra: string
}

export const PELES = {
  parda: { base: '#c8885a', luz: '#dca274', sombra: '#a86a40', funda: '#844e2c', boca: '#5a2220', labio: '#a85a48' },
  clara: { base: '#ecc0a0', luz: '#f8d6b8', sombra: '#cc9c7c', funda: '#a8785c', boca: '#7a2a28', labio: '#d08a78' },
  negra: { base: '#8a5636', luz: '#a26c48', sombra: '#6c4026', funda: '#4e2c18', boca: '#3a1410', labio: '#7a3a2c' },
  morena: { base: '#d89a68', luz: '#eab484', sombra: '#b87a4c', funda: '#925a34', boca: '#6a2420', labio: '#b86a50' },
} satisfies Record<string, Pele>

/** Pele e roupa de cada tecnico (usadas tambem na animacao do aperto de maos). */
export const CORES_TECNICO: Record<Arquetipo, { pele: Pele; roupa: Tecido }> = {
  estrategista: { pele: PELES.parda, roupa: { base: '#2c4484', luz: '#4262aa', sombra: '#1c2c5a' } },
  negociador: { pele: PELES.clara, roupa: { base: '#3c3e4e', luz: '#585a6e', sombra: '#26283a' } },
  paizao: { pele: PELES.negra, roupa: { base: '#2a8a4a', luz: '#40a862', sombra: '#1c6434' } },
  olheiro: { pele: PELES.morena, roupa: { base: '#c89a3a', luz: '#e0b85a', sombra: '#9a7428' } },
}

// ---------------------------------------------------------------------------
// Ferramentas de desenho
// ---------------------------------------------------------------------------
function criarDesenho() {
  const grade: Grade = new Array(T * T).fill(null)
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < T && y < T
  const px = (x: number, y: number, cor: string) => {
    if (dentro(x, y)) grade[y * T + x] = cor
  }
  const ret = (x0: number, y0: number, x1: number, y1: number, cor: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(x, y, cor)
  }
  const elipse = (cx: number, cy: number, rx: number, ry: number, cor: (x: number, y: number, u: number, v: number) => string | null) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx
        const v = (y + 0.5 - cy) / ry
        if (u * u + v * v <= 1) {
          const c = cor(x, y, u, v)
          if (c) px(x, y, c)
        }
      }
    }
  }
  /** Linha de 1px (Bresenham). */
  const linha = (x0: number, y0: number, x1: number, y1: number, cor: string) => {
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let erro = dx + dy
    for (;;) {
      px(x0, y0, cor)
      if (x0 === x1 && y0 === y1) return
      const e2 = 2 * erro
      if (e2 >= dy) {
        erro += dy
        x0 += sx
      }
      if (e2 <= dx) {
        erro += dx
        y0 += sy
      }
    }
  }
  const cor = (x: number, y: number) => (dentro(x, y) ? grade[y * T + x] : null)
  /** Pinta so onde ja tem desenho (sombras e mechas por cima). */
  const sobre = (x: number, y: number, c: string) => {
    if (cor(x, y)) px(x, y, c)
  }
  return { grade, px, ret, elipse, linha, cor, sobre }
}

type Desenho = ReturnType<typeof criarDesenho>

/** Centro do rosto: entre as colunas 31 e 32. */
const CX = 31.5
const TOPO_ROSTO = 12
const QUEIXO = 42

/** Meia largura do rosto na linha y: oval em cima, mandibula afinando ate o queixo. */
function meiaLargura(y: number, largura: number): number {
  if (y < TOPO_ROSTO || y > QUEIXO) return 0
  if (y <= 28) return largura * Math.sqrt(Math.max(0, 1 - ((28 - y) / 17) ** 2))
  const t = (y - 28) / (QUEIXO - 28)
  return largura - (largura - 4.5) * t ** 1.7
}

/** Tronco com ombros arredondados, luz a esquerda, sombra a direita e uma dobra de cada lado. */
function tronco(d: Desenho, tecido: Tecido, larguraPescoco = 9) {
  for (let y = 45; y < T; y++) {
    const t = Math.min(1, (y - 45) / 9)
    const meia = larguraPescoco + 21 * Math.sqrt(t)
    const x0 = Math.round(CX - meia)
    const x1 = Math.round(CX + meia)
    for (let x = x0; x <= x1; x++) d.px(x, y, x < x0 + 4 ? tecido.luz : x > x1 - 5 ? tecido.sombra : tecido.base)
  }
  // dobras do tecido perto das axilas
  d.linha(13, 57, 15, 63, tecido.sombra)
  d.linha(50, 57, 48, 63, tecido.luz)
}

/** Pescoco com a sombra funda do queixo. */
function pescoco(d: Desenho, p: Pele) {
  d.ret(25, 38, 38, 49, p.base)
  d.ret(25, 38, 26, 49, p.luz)
  d.ret(35, 38, 38, 49, p.sombra)
  d.ret(25, 41, 38, 43, p.sombra)
  d.ret(28, 41, 35, 41, p.funda)
  d.linha(30, 46, 31, 48, p.sombra) // tendao do pescoco
}

/** Rosto, orelhas e nariz: a base comum dos 4 tecnicos. */
function rosto(d: Desenho, p: Pele, largura = 12, corada = false) {
  // orelhas (atras do rosto)
  for (const lado of [-1, 1] as const) {
    const ox = CX + lado * (largura + 0.5)
    d.elipse(ox, 29, 2.4, 4, (x) => (lado < 0 ? (x <= ox - 1 ? p.sombra : p.base) : x >= ox ? p.funda : p.sombra))
    d.linha(Math.round(ox - lado * 0.5), 27, Math.round(ox - lado * 0.5), 31, p.funda)
  }
  for (let y = TOPO_ROSTO; y <= QUEIXO; y++) {
    const w = meiaLargura(y, largura)
    const x0 = Math.round(CX - w)
    const x1 = Math.round(CX + w) - 1
    for (let x = x0; x <= x1; x++) {
      const u = (x + 0.5 - CX) / Math.max(1, w)
      let c = p.base
      if (u > 0.5) c = p.sombra
      if (u > 0.85 && y > 22) c = p.funda
      if (u < -0.42 && y >= 24 && y <= 35) c = p.luz
      if (y >= QUEIXO - 1) c = p.sombra
      d.px(x, y, c)
    }
  }
  // macas do rosto e sombra da bochecha
  d.ret(21, 31, 24, 32, p.luz)
  d.linha(39, 31, 38, 35, p.sombra)
  if (corada) {
    d.ret(21, 33, 24, 34, '#d07a62')
    d.ret(39, 33, 41, 34, '#b8644e')
  }
  // nariz: ponte iluminada, lado direito em sombra, narinas
  d.ret(31, 28, 32, 34, p.base)
  d.px(31, 30, p.luz)
  d.px(31, 31, p.luz)
  d.linha(33, 29, 33, 34, p.sombra)
  d.ret(30, 35, 33, 35, p.sombra)
  d.px(30, 35, p.funda)
  d.px(33, 35, p.funda)
  d.ret(31, 34, 32, 34, p.luz)
  // sombra embaixo do labio e o queixo
  d.ret(29, 40, 34, 40, p.sombra)
}

/** Olhos com branco, iris de 2x2, brilho e a linha da palpebra. */
function olhos(d: Desenho, p: Pele, y = 27, iris = '#3a2418') {
  for (const x0 of [24, 36]) {
    d.ret(x0, y - 1, x0 + 3, y - 1, OLHO) // palpebra/cilios
    d.px(x0 - 1, y, OLHO)
    d.px(x0, y, BRANCO)
    d.px(x0 + 3, y, '#d8d4dc')
    d.ret(x0 + 1, y, x0 + 2, y + 1, iris)
    d.px(x0 + 1, y, OLHO) // pupila
    d.px(x0 + 2, y, '#fff') // brilho
    d.px(x0, y + 1, '#d8d4dc')
    d.px(x0 + 3, y + 1, p.sombra)
    d.ret(x0, y + 2, x0 + 3, y + 2, p.sombra) // olheira leve
  }
}

/** Sobrancelhas de 5px (inclinacao: -1 franzida, 0 reta, 1 erguida). */
function sobrancelhas(d: Desenho, cor: string, y = 23, esquerda = 0, direita = 0) {
  for (let i = 0; i < 5; i++) {
    d.px(23 + i, y + (esquerda < 0 ? Math.floor(i / 3) : esquerda > 0 ? -Math.floor((4 - i) / 3) : 0), cor)
    d.px(36 + i, y + (direita < 0 ? Math.floor((4 - i) / 3) : direita > 0 ? -Math.floor(i / 3) : 0), cor)
  }
  d.ret(23, y + 1, 25, y + 1, cor)
  d.ret(38, y + 1, 40, y + 1, cor)
}

/** Contorno escuro de 1px por fora do desenho. */
function contornar(grade: Grade): Grade {
  const final = [...grade]
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      if (grade[y * T + x]) continue
      const vizinho = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ].some(([vx, vy]) => vx >= 0 && vy >= 0 && vx < T && vy < T && grade[vy * T + vx])
      if (vizinho) final[y * T + x] = CONTORNO
    }
  }
  return final
}

// ---------------------------------------------------------------------------
// O Estrategista: jaqueta de treino azul de meio ziper, cabelo curto repartido,
// olhar concentrado, barba por fazer e a prancheta com o esquema tatico.
// ---------------------------------------------------------------------------
function estrategista(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: jaqueta } = CORES_TECNICO.estrategista
  tronco(d, jaqueta)
  // listras brancas nos ombros
  for (let i = 0; i < 9; i++) {
    d.px(14 - i, 48 + i, BRANCO)
    d.px(15 - i, 48 + i, '#c8cce0')
  }
  pescoco(d, p)
  // gola alta com friso branco e ziper
  d.ret(21, 44, 42, 48, jaqueta.base)
  d.ret(21, 44, 23, 48, jaqueta.luz)
  d.ret(40, 44, 42, 48, jaqueta.sombra)
  d.ret(21, 44, 29, 44, '#d8dae4')
  d.ret(34, 44, 42, 44, '#d8dae4')
  d.ret(31, 45, 32, T - 1, jaqueta.sombra)
  d.ret(30, 51, 33, 53, '#d8dae4') // puxador
  d.px(30, 51, BRANCO)
  rosto(d, p, 12)
  // cabelo curto preto, repartido a esquerda e penteado para a direita, com mechas
  const cab = { base: '#26222c', luz: '#46404e', sombra: '#141218', brilho: '#5c5666' }
  d.elipse(CX, 17, 13.6, 9.5, (_x, _y, u, v) => (v > 0.25 && Math.abs(u) < 0.82 ? null : u < -0.55 ? cab.luz : u > 0.6 ? cab.sombra : cab.base))
  d.ret(18, 18, 20, 27, cab.base) // costeletas
  d.ret(43, 18, 45, 27, cab.sombra)
  d.ret(18, 26, 19, 27, p.sombra)
  d.ret(44, 26, 45, 27, p.funda)
  // franja penteada caindo para a direita
  for (let x = 26; x <= 43; x++) d.px(x, 19 + Math.floor((x - 26) / 7), cab.base)
  d.ret(36, 20, 43, 20, cab.base)
  d.ret(25, 18, 29, 18, cab.base)
  d.linha(24, 11, 24, 17, p.sombra) // risca
  d.linha(25, 11, 25, 16, cab.sombra)
  for (const [x0, y0] of [[27, 10], [31, 9], [35, 10], [39, 12]] as const) d.linha(x0, y0, x0 + 3, y0 + 2, cab.brilho)
  d.linha(20, 12, 22, 10, cab.brilho)
  // sobrancelhas franzidas (concentrado) e olhos firmes
  sobrancelhas(d, cab.base, 23, -1, -1)
  olhos(d, p)
  // boca firme, sem sorriso
  d.ret(28, 38, 35, 38, p.boca)
  d.px(27, 37, p.sombra)
  d.px(36, 37, p.sombra)
  d.ret(29, 39, 34, 39, p.labio)
  // barba por fazer na mandibula e no queixo
  for (let y = 36; y <= QUEIXO; y++) {
    const w = meiaLargura(y, 12)
    for (let x = Math.round(CX - w); x <= Math.round(CX + w) - 1; x++) {
      if ((x + y) % 2 === 0 && (y >= 40 || x <= 25 || x >= 38) && !(y >= 37 && y <= 39 && x >= 27 && x <= 36)) d.sobre(x, y, p.funda)
    }
  }

  // prancheta de madeira com quadro verde, presa na frente do peito
  d.ret(39, 42, 61, T - 1, '#8a5a2a')
  d.ret(39, 42, 40, T - 1, '#b07a40')
  d.ret(41, 42, 61, 43, '#b07a40')
  d.ret(61, 44, 61, T - 1, '#6a4220')
  d.ret(42, 46, 59, T - 1, '#2e7d40')
  d.ret(42, 46, 43, T - 1, '#3a9450')
  d.ret(58, 47, 59, T - 1, '#24683a')
  // presilha metalica
  d.ret(45, 39, 55, 44, '#a8acb8')
  d.ret(45, 39, 55, 40, '#d8dce6')
  d.ret(48, 42, 52, 42, '#5a5e6a')
  // esquema: linhas do campo, X, O e a seta da jogada
  const giz = '#eef4e4'
  const amarelo = '#f8d030'
  d.linha(42, 54, 59, 54, '#4aa060')
  for (const [cx, cy] of [[46, 50], [54, 59]] as const) {
    d.linha(cx - 1, cy - 1, cx + 1, cy + 1, giz)
    d.linha(cx + 1, cy - 1, cx - 1, cy + 1, giz)
  }
  for (const [cx, cy] of [[54, 50], [46, 59]] as const) {
    d.ret(cx - 1, cy - 2, cx + 1, cy - 2, amarelo)
    d.ret(cx - 1, cy + 2, cx + 1, cy + 2, amarelo)
    d.ret(cx - 2, cy - 1, cx - 2, cy + 1, amarelo)
    d.ret(cx + 2, cy - 1, cx + 2, cy + 1, amarelo)
  }
  for (let i = 0; i < 7; i++) if (i % 3 !== 2) d.px(47 + i, 51 + i, giz)
  d.ret(52, 57, 53, 57, giz)
  d.px(53, 56, giz)
  // mao segurando a borda da prancheta
  d.ret(34, 52, 40, 58, p.base)
  d.ret(34, 52, 40, 52, p.luz)
  d.ret(34, 52, 34, 58, p.luz)
  for (const y of [54, 56, 58]) d.ret(35, y, 40, y, p.sombra)
  d.ret(28, 55, 33, T - 1, jaqueta.sombra) // manga do braco que segura
  d.ret(28, 55, 33, 55, jaqueta.base)
  d.ret(32, 56, 33, T - 1, '#14203f')
  return contornar(d.grade)
}

// ---------------------------------------------------------------------------
// O Negociador: terno, gravata vermelha, cabelo com gel, sobrancelha erguida,
// sorriso de canto e o telefone tijolao na orelha fechando negocio.
// ---------------------------------------------------------------------------
function negociador(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: terno } = CORES_TECNICO.negociador
  tronco(d, terno)
  pescoco(d, p)
  // camisa branca em V com gola e gravata vermelha com brilho
  for (let y = 44; y < T; y++) {
    const meia = Math.max(0, 8 - Math.floor((y - 44) / 2.2))
    if (meia > 0) d.ret(Math.round(CX - meia), y, Math.round(CX + meia) - 1, y, y < 47 ? BRANCO : '#dcdce8')
  }
  d.linha(24, 44, 29, 48, '#c4c4d4') // gola da camisa
  d.linha(39, 44, 34, 48, '#c4c4d4')
  d.ret(30, 45, 33, 48, '#c02828') // no da gravata
  d.ret(30, 45, 31, 46, '#e04848')
  for (let y = 49; y < T; y++) {
    const meia = Math.min(3, 1 + Math.floor((y - 49) / 4))
    d.ret(32 - meia, y, 31 + meia, y, '#a82020')
    d.px(32 - meia, y, '#d03a3a')
    if (y % 5 === 0) d.ret(32 - meia, y, 31 + meia, y, '#8a1818') // listras da gravata
  }
  // lapelas do paleto
  for (let y = 46; y < 60; y++) {
    const d0 = Math.floor((y - 46) / 2)
    d.px(22 + d0, y, terno.luz)
    d.px(23 + d0, y, terno.luz)
    d.px(41 - d0, y, terno.sombra)
    d.px(40 - d0, y, '#1c1e2c')
  }
  d.ret(14, 52, 19, 53, BRANCO) // lenco no bolso
  d.px(15, 51, BRANCO)
  d.px(18, 51, BRANCO)
  d.ret(14, 54, 19, 54, terno.sombra)
  d.px(22, 60, '#9a9caa') // botao
  rosto(d, p, 12)
  // cabelo castanho puxado para tras com gel: faixas de brilho
  const cab = { base: '#3a2418', luz: '#6a4a34', sombra: '#24160e', brilho: '#8e6a4e' }
  d.elipse(CX, 16.5, 13.6, 9.2, (_x, _y, u, v) => (v > 0.3 && Math.abs(u) < 0.8 ? null : u > 0.6 ? cab.sombra : cab.base))
  d.ret(18, 17, 20, 25, cab.base)
  d.ret(43, 17, 45, 25, cab.sombra)
  d.ret(27, 18, 36, 18, cab.base) // bico no meio da testa
  d.ret(29, 19, 34, 19, cab.base)
  for (const [x0, y0] of [[21, 13], [26, 11], [32, 10], [37, 11]] as const) {
    d.linha(x0, y0, x0 + 4, y0 - 2, cab.luz)
    d.linha(x0 + 1, y0 + 1, x0 + 5, y0 - 1, cab.brilho)
  }
  // sobrancelha esquerda erguida (desconfiado), direita reta
  sobrancelhas(d, cab.base, 23, 1, 0)
  d.px(23, 21, cab.base)
  olhos(d, p, 27, '#3a5a8a')
  // palpebras meio baixas de quem ja sabe o preco
  d.ret(36, 26, 39, 26, p.sombra)
  d.ret(36, 25, 39, 25, OLHO)
  // sorriso de canto (sobe para a direita)
  d.ret(28, 38, 34, 38, p.boca)
  d.px(35, 37, p.boca)
  d.px(36, 36, p.funda)
  d.px(27, 38, p.sombra)
  d.ret(29, 39, 33, 39, p.labio)
  d.px(36, 37, p.sombra) // covinha

  // braco direito erguido com o telefone tijolao na orelha
  for (let y = 36; y < T; y++) {
    const x0 = 45 + Math.floor((T - y) / 10)
    d.ret(x0, y, Math.min(T - 1, x0 + 11), y, y > 41 ? terno.sombra : terno.base)
    d.px(x0, y, terno.base)
    d.px(x0 + 1, y, terno.base)
  }
  d.ret(45, 37, 55, 39, BRANCO) // punho da camisa
  d.ret(45, 39, 55, 39, '#c4c4d4')
  d.ret(46, 40, 55, 41, '#e8b838') // relogio dourado
  d.px(49, 40, '#fff0a0')
  // mao segurando o aparelho
  d.ret(44, 26, 51, 36, p.base)
  d.ret(44, 26, 44, 36, p.luz)
  d.ret(51, 27, 51, 36, p.sombra)
  for (const y of [29, 32, 35]) d.ret(45, y, 50, y, p.sombra)
  // telefone: antena, corpo, visor verde e teclas
  d.ret(45, 9, 51, 29, '#26262e')
  d.ret(45, 9, 46, 29, '#3c3c48')
  d.ret(49, 3, 50, 8, '#26262e')
  d.ret(48, 2, 51, 2, '#4a4a58')
  d.ret(46, 11, 50, 15, '#7ad07a')
  d.ret(46, 11, 47, 12, '#b8f0b0')
  for (const [x, y] of [[46, 18], [48, 18], [50, 18], [46, 21], [48, 21], [50, 21], [46, 24], [48, 24], [50, 24]] as const) d.px(x, y, '#9aa0ae')
  return contornar(d.grade)
}

// ---------------------------------------------------------------------------
// O Paizao: careca brilhante, laterais e bigodao grisalhos, olhos sorrindo,
// agasalho verde, apito no peito e o joinha para o elenco.
// ---------------------------------------------------------------------------
function paizao(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: agasalho } = CORES_TECNICO.paizao
  tronco(d, agasalho, 10)
  // duas listras brancas descendo dos ombros
  for (let i = 0; i < 16; i++) {
    d.px(14 - Math.floor(i / 2), 48 + i, BRANCO)
    d.px(17 - Math.floor(i / 2), 48 + i, BRANCO)
  }
  pescoco(d, p)
  // gola do agasalho e ziper
  d.ret(20, 44, 43, 47, agasalho.base)
  d.ret(20, 44, 43, 44, agasalho.luz)
  d.ret(30, 44, 33, T - 1, '#dcdce6')
  d.ret(31, 44, 32, T - 1, '#a8acb8')
  rosto(d, p, 13, true)
  // careca: alto da cabeca redondo com brilho
  d.elipse(CX, 18, 13, 9, (_x, _y, u, v) => (v > 0.2 ? null : u < -0.3 && v < -0.3 ? p.luz : u > 0.55 ? p.sombra : p.base))
  d.ret(23, 11, 26, 11, '#c49270')
  d.ret(22, 12, 23, 13, '#c49270')
  d.ret(24, 12, 25, 12, '#e0b08a')
  d.linha(27, 21, 36, 21, p.sombra) // ruga da testa
  // laterais grisalhas
  const grisalho = { base: '#cfcfd6', luz: '#ececf2', sombra: '#a0a0ac' }
  for (let y = 19; y <= 31; y++) {
    const w = meiaLargura(y, 13)
    const esp = y < 21 ? 2 : y > 29 ? 2 : 3
    const xe = Math.round(CX - w)
    const xd = Math.round(CX + w) - 1
    for (let i = 0; i < esp; i++) {
      d.px(xe + i, y, i === 0 ? grisalho.luz : grisalho.base)
      d.px(xd - i, y, i === 0 ? grisalho.sombra : grisalho.base)
    }
  }
  // sobrancelhas grisalhas arqueadas (cara de bondade)
  d.ret(23, 24, 27, 24, grisalho.base)
  d.px(22, 25, grisalho.base)
  d.ret(36, 24, 40, 24, grisalho.sombra)
  d.px(41, 25, grisalho.sombra)
  // olhos sorrindo (arquinhos) e rugas de riso
  for (const x0 of [23, 36]) {
    d.px(x0, 28, OLHO)
    d.ret(x0 + 1, 27, x0 + 3, 27, OLHO)
    d.px(x0 + 4, 28, OLHO)
    d.ret(x0 + 1, 29, x0 + 3, 29, p.sombra)
  }
  d.linha(20, 28, 21, 29, p.funda)
  d.linha(43, 28, 42, 29, p.funda)
  d.px(20, 30, p.funda)
  d.px(43, 30, p.funda)
  // bigodao grisalho com as pontas viradas
  d.ret(24, 36, 39, 37, grisalho.base)
  d.ret(24, 36, 30, 36, grisalho.luz)
  d.ret(33, 37, 39, 37, grisalho.sombra)
  d.ret(22, 37, 23, 38, grisalho.base)
  d.ret(40, 37, 41, 38, grisalho.sombra)
  d.px(21, 37, grisalho.base)
  d.px(42, 37, grisalho.sombra)
  d.ret(30, 37, 33, 37, '#b8b8c2')
  // sorriso largo com dentes
  d.ret(26, 38, 37, 40, p.boca)
  d.ret(27, 38, 36, 38, BRANCO)
  d.ret(28, 40, 35, 40, '#c04858') // lingua
  d.ret(27, 41, 36, 41, p.labio)

  // cordao e apito
  for (let i = 0; i < 10; i++) {
    d.px(24 + Math.floor(i / 2), 46 + i, '#e8e8ee')
    d.px(39 - Math.floor(i / 2), 46 + i, '#e8e8ee')
  }
  d.ret(27, 56, 36, 59, '#c8ccd8')
  d.ret(27, 56, 36, 56, '#eef0f6')
  d.ret(27, 59, 36, 59, '#9a9eac')
  d.ret(32, 57, 33, 58, '#3a3e4a')
  d.ret(36, 57, 38, 59, '#a8acb8')

  // joinha (mao fechada, polegar para cima) no canto direito
  d.ret(49, 52, 60, T - 1, agasalho.sombra) // manga
  d.ret(49, 52, 60, 53, agasalho.base)
  d.ret(49, 55, 60, 56, BRANCO) // punho listrado
  d.ret(48, 41, 60, 51, p.base)
  d.ret(48, 41, 49, 51, p.luz)
  d.ret(60, 42, 60, 51, p.sombra)
  for (const y of [43, 46, 49]) d.ret(49, y, 59, y, p.sombra) // dedos dobrados
  d.ret(51, 30, 55, 41, p.base) // polegar
  d.ret(51, 30, 51, 41, p.luz)
  d.ret(55, 31, 55, 41, p.sombra)
  d.ret(52, 30, 54, 31, '#c08a64') // unha
  d.px(52, 30, '#dcae8a')
  return contornar(d.grade)
}

// ---------------------------------------------------------------------------
// O Olheiro: bone vermelho, binoculo nos olhos, corta-vento mostarda, barba
// por fazer e o caderninho de anotacoes no bolso.
// ---------------------------------------------------------------------------
function olheiro(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: casaco } = CORES_TECNICO.olheiro
  tronco(d, casaco)
  pescoco(d, p)
  d.ret(20, 44, 43, 47, casaco.base) // gola
  d.ret(20, 44, 43, 44, casaco.luz)
  d.ret(30, 45, 33, T - 1, casaco.sombra) // ziper
  d.ret(31, 45, 32, T - 1, '#5a4418')
  d.linha(19, 50, 26, 50, casaco.sombra) // costura do peito
  // caderninho e lapis no bolso do peito
  d.ret(17, 52, 25, 62, '#7a5a20')
  d.ret(18, 51, 24, 57, BRANCO)
  for (const y of [53, 55]) d.ret(19, y, 23, y, '#9aa6c8')
  d.ret(20, 46, 21, 51, '#f0c030')
  d.ret(20, 45, 21, 45, '#e8a0a0')
  rosto(d, p, 12)
  // barba por fazer na mandibula
  for (let y = 35; y <= QUEIXO; y++) {
    const w = meiaLargura(y, 12)
    for (let x = Math.round(CX - w); x <= Math.round(CX + w) - 1; x++) {
      if ((x + y) % 2 === 0 && (y >= 40 || x <= 25 || x >= 38)) d.sobre(x, y, p.sombra)
    }
  }
  // boca concentrada, meio aberta
  d.ret(29, 38, 34, 39, p.boca)
  d.ret(30, 38, 33, 38, '#8a3a34')
  d.ret(30, 40, 33, 40, p.labio)
  // bone vermelho com aba reta e estrela
  const bone = { base: '#c83030', luz: '#e05050', sombra: '#902020' }
  d.elipse(CX, 15, 13.8, 9, (_x, _y, u, v) => (v > 0.4 ? null : u < -0.5 ? bone.luz : u > 0.55 ? bone.sombra : bone.base))
  for (const xs of [24, 31, 39]) d.linha(xs, 8, xs + (xs < 31 ? -2 : xs > 32 ? 2 : 0), 18, bone.sombra) // gomos
  d.ret(14, 19, 49, 21, bone.base) // aba
  d.ret(14, 19, 49, 19, bone.luz)
  d.ret(14, 21, 49, 21, bone.sombra)
  d.ret(18, 22, 45, 22, p.funda) // sombra da aba no rosto
  d.ret(19, 23, 44, 23, p.sombra)
  d.ret(30, 6, 33, 6, bone.sombra) // botao do bone
  // estrela amarela na frente
  const estrela = '#f8d030'
  d.ret(31, 10, 32, 15, estrela)
  d.ret(28, 12, 35, 12, estrela)
  d.ret(29, 13, 34, 13, estrela)
  d.px(29, 15, estrela)
  d.px(34, 15, estrela)
  d.ret(30, 14, 33, 14, estrela)

  // binoculo na frente dos olhos: dois tubos com aro e lente azul
  const tubo = '#2a2a34'
  const tuboLuz = '#4a4a58'
  for (const cx of [25.5, 38.5]) {
    d.elipse(cx, 28, 5.6, 5.6, (x, y) => (x + 0.5 < cx - 2 && y + 0.5 < 27 ? tuboLuz : tubo))
    d.elipse(cx, 28, 3.6, 3.6, (x, y) => (x + 0.5 < cx && y + 0.5 < 28 ? '#8ab8f0' : '#3a6ab8'))
    d.elipse(cx, 28, 1.6, 1.6, () => '#24467a')
    d.px(Math.floor(cx) - 2, 26, BRANCO)
    d.px(Math.floor(cx) - 1, 26, '#cfe4ff')
  }
  d.ret(30, 26, 33, 30, tubo) // ponte do binoculo
  d.ret(31, 24, 32, 25, '#9aa0ae') // rodinha do foco
  // maos segurando o binoculo pelos lados
  for (const [x0, x1, luz] of [[13, 19, true], [44, 50, false]] as const) {
    d.ret(x0, 24, x1, 33, p.base)
    d.ret(luz ? x0 : x1, 24, luz ? x0 : x1, 33, luz ? p.luz : p.sombra)
    for (const y of [26, 29, 32]) d.ret(x0 + 1, y, x1 - 1, y, p.sombra)
  }
  // antebracos descendo ate o casaco
  for (let y = 34; y < 48; y++) {
    const abre = Math.floor((y - 34) / 3)
    d.ret(12 - abre, y, 19 - abre, y, y < 37 ? casaco.luz : casaco.base)
    d.px(19 - abre, y, casaco.sombra)
    d.ret(44 + abre, y, 51 + abre, y, casaco.sombra)
  }
  d.ret(12, 34, 19, 35, '#e8d8a0') // punho elastico
  d.ret(44, 34, 51, 35, '#b8a46a')
  return contornar(d.grade)
}

const DESENHOS: Record<Arquetipo, () => Grade> = { estrategista, negociador, paizao, olheiro }

function hexParaRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const cache = new Map<Arquetipo, Uint8ClampedArray<ArrayBuffer>>()

/** RGBA 64x64 do retrato do arquetipo (fundo transparente). */
export function desenharRetratoArquetipo(arquetipo: Arquetipo): Uint8ClampedArray<ArrayBuffer> {
  const pronto = cache.get(arquetipo)
  if (pronto) return pronto
  const grade = DESENHOS[arquetipo]()
  const dados = new Uint8ClampedArray(new ArrayBuffer(T * T * 4))
  grade.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados.set([r, g, b, 255], i * 4)
  })
  cache.set(arquetipo, dados)
  return dados
}

// ---------------------------------------------------------------------------
// Dirigente da IA na Mesa de negociacao (pacote RPG de 2026-12-28): presidente de clube de terno nas
// cores do clube, rosto sorteado pela semente do clube (pele, cabelo, bigode, oculos) e a cara que
// muda com a conversa (neutro, sorriso, bravo). Mesmas ferramentas dos tecnicos; so desenho.
// ---------------------------------------------------------------------------
export type HumorDirigente = 'neutro' | 'sorriso' | 'bravo'

function clarear(hex: string, f: number): string {
  const [r, g, b] = hexParaRgb(hex)
  const m = (c: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f))))
  return `#${[m(r), m(g), m(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

function dirigente(semente: number, corTerno: string, corGravata: string, humor: HumorDirigente): Grade {
  const d = criarDesenho()
  const s = Math.abs(Math.trunc(semente))
  const peles = [PELES.clara, PELES.parda, PELES.morena, PELES.negra]
  const p = peles[s % peles.length]
  const terno: Tecido = { base: corTerno, luz: clarear(corTerno, 0.25), sombra: clarear(corTerno, -0.4) }
  tronco(d, terno, 10)
  pescoco(d, p)
  // camisa branca e gravata na segunda cor do clube
  for (let y = 44; y < T; y++) {
    const meia = Math.max(0, 7 - Math.floor((y - 44) / 2.4))
    if (meia > 0) d.ret(Math.round(CX - meia), y, Math.round(CX + meia) - 1, y, y < 47 ? BRANCO : '#dcdce8')
  }
  d.ret(30, 45, 33, 48, corGravata)
  for (let y = 49; y < T; y++) {
    const meia = Math.min(3, 1 + Math.floor((y - 49) / 4))
    d.ret(32 - meia, y, 31 + meia, y, clarear(corGravata, -0.15))
    d.px(32 - meia, y, clarear(corGravata, 0.2))
  }
  for (let y = 46; y < 60; y++) {
    const d0 = Math.floor((y - 46) / 2)
    d.px(22 + d0, y, terno.luz)
    d.px(41 - d0, y, terno.sombra)
  }
  // broche do clube na lapela
  d.ret(17, 51, 19, 53, corGravata)
  d.px(18, 52, '#ffe070')
  rosto(d, p, 13, s % 3 === 0)
  // cabelo: 0 careca com laterais grisalhas, 1 grisalho penteado, 2 preto com entradas
  const tipo = Math.floor(s / 4) % 3
  const cabelo = tipo === 1 ? { base: '#b8b8c4', luz: '#e0e0ea', sombra: '#8a8a98' } : tipo === 0 ? { base: '#a8a8b4', luz: '#d0d0dc', sombra: '#7a7a88' } : { base: '#2a2228', luz: '#4a3c44', sombra: '#18121a' }
  if (tipo === 0) {
    d.ret(18, 20, 21, 28, cabelo.base)
    d.ret(42, 20, 45, 28, cabelo.sombra)
    d.ret(28, 13, 31, 13, p.luz) // brilho da careca
  } else {
    d.elipse(CX, 15.5, 13.8, 7.6, (_x, _y, u, v) => (v > 0.35 && Math.abs(u) < 0.75 ? null : u > 0.6 ? cabelo.sombra : cabelo.base))
    d.ret(18, 16, 20, 26, cabelo.base)
    d.ret(43, 16, 45, 26, cabelo.sombra)
    for (const x0 of [22, 28, 34]) d.linha(x0, 11, x0 + 5, 10, cabelo.luz)
    if (tipo === 2) {
      d.ret(22, 17, 25, 19, p.base) // entradas
      d.ret(38, 17, 41, 19, p.base)
    }
  }
  const brava = humor === 'bravo'
  sobrancelhas(d, tipo === 2 ? cabelo.base : cabelo.sombra, 23, brava ? -1 : humor === 'sorriso' ? 1 : 0, brava ? -1 : humor === 'sorriso' ? 1 : 0)
  olhos(d, p, 27, '#4a3020')
  if (Math.floor(s / 12) % 2 === 0) {
    // oculos de aro dourado
    for (const x0 of [22, 35]) {
      d.ret(x0, 25, x0 + 6, 25, '#c89a2a')
      d.ret(x0, 29, x0 + 6, 29, '#c89a2a')
      d.ret(x0, 25, x0, 29, '#c89a2a')
      d.ret(x0 + 6, 25, x0 + 6, 29, '#c89a2a')
    }
    d.ret(29, 26, 34, 26, '#c89a2a')
  }
  const bigode = Math.floor(s / 24) % 2 === 0
  if (bigode) {
    d.ret(27, 35, 36, 36, cabelo.sombra)
    d.ret(28, 35, 35, 35, cabelo.base)
  }
  // boca pelo humor
  if (humor === 'sorriso') {
    d.ret(28, 38, 35, 38, p.boca)
    d.px(27, 37, p.boca)
    d.px(36, 37, p.boca)
    d.ret(29, 39, 34, 39, BRANCO)
    d.ret(29, 40, 34, 40, p.labio)
  } else if (brava) {
    d.ret(28, 39, 35, 39, p.boca)
    d.px(27, 40, p.boca)
    d.px(36, 40, p.boca)
    d.ret(29, 38, 34, 38, p.sombra)
    d.px(31, 21, p.funda) // ruga na testa
    d.px(32, 21, p.funda)
  } else {
    d.ret(28, 38, 35, 38, p.boca)
    d.ret(29, 39, 34, 39, p.labio)
  }
  return contornar(d.grade)
}

/** RGBA 64x64 do dirigente (fundo transparente). */
export function desenharRetratoDirigente(semente: number, corTerno: string, corGravata: string, humor: HumorDirigente): Uint8ClampedArray<ArrayBuffer> {
  const grade = dirigente(semente, corTerno, corGravata, humor)
  const dados = new Uint8ClampedArray(new ArrayBuffer(T * T * 4))
  grade.forEach((cor, i) => {
    if (!cor) return
    const [r, g, b] = hexParaRgb(cor)
    dados.set([r, g, b, 255], i * 4)
  })
  return dados
}
