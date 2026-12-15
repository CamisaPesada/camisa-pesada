// Retratos 48x48 dos 4 Arquetipos do Tecnico (Secao 3, item 3 do CLAUDE.md), no mesmo
// padrao "16-bit caprichado" do Eurico (Regra R1.8): luz do canto superior esquerdo,
// contorno escuro de 1px e nada de borrao. Cada tecnico tem um objeto que conta o bonus
// de longe: prancheta (Estrategista), telefone tijolao (Negociador), apito e joinha
// (Paizao), binoculo e bone (Olheiro). Desenho original por primitivas, sem arquivos.
import type { Arquetipo } from '../tipos/dominio'

export const TAMANHO_RETRATO_ARQUETIPO = 48
const T = TAMANHO_RETRATO_ARQUETIPO
const CONTORNO = '#14121a'
const BRANCO = '#f4f4fa'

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

function criarDesenho() {
  const grade: Grade = new Array(T * T).fill(null)
  const px = (x: number, y: number, cor: string) => {
    if (x >= 0 && y >= 0 && x < T && y < T) grade[y * T + x] = cor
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
  const vazio = (x: number, y: number) => x < 0 || y < 0 || x >= T || y >= T || grade[y * T + x] === null
  return { grade, px, ret, elipse, vazio }
}

type Desenho = ReturnType<typeof criarDesenho>

/** Tronco que alarga ate sair do quadro, com luz a esquerda e sombra a direita. */
function tronco(d: Desenho, tecido: Tecido, larguraTopo = 11) {
  for (let y = 33; y < T; y++) {
    const meia = larguraTopo + Math.min(10, (y - 33) * 1.3)
    const x0 = Math.round(22 - meia)
    const x1 = Math.round(22 + meia)
    for (let x = x0; x < x1; x++) d.px(x, y, x < x0 + 3 ? tecido.luz : x > x1 - 4 ? tecido.sombra : tecido.base)
  }
}

/** Pescoco com a sombra do queixo. */
function pescoco(d: Desenho, p: Pele) {
  d.ret(18, 28, 26, 34, p.base)
  d.ret(18, 28, 19, 34, p.luz)
  d.ret(25, 28, 26, 34, p.sombra)
  d.ret(18, 29, 26, 30, p.sombra)
}

/** Rosto oval, orelhas e nariz: base comum dos 4 tecnicos. */
function rosto(d: Desenho, p: Pele, largura = 9.5) {
  const tom = (x: number, y: number) => (x >= 28 ? p.sombra : x <= 16 && y >= 12 && y <= 24 ? p.luz : p.base)
  d.elipse(12.5, 21, 1.8, 2.8, (x) => (x <= 11 ? p.sombra : p.base))
  d.elipse(31.5, 21, 1.8, 2.8, (x) => (x >= 32 ? p.funda : p.sombra))
  d.px(12, 21, p.funda)
  d.px(32, 21, p.funda)
  d.elipse(22, 19.5, largura, 10.5, tom)
  // queixo um pouco mais escuro embaixo
  d.ret(18, 29, 26, 29, p.sombra)
  // nariz
  d.ret(21, 21, 22, 24, p.base)
  d.ret(23, 21, 23, 24, p.sombra)
  d.ret(20, 24, 24, 24, p.sombra)
  d.px(21, 22, p.luz)
}

function olhosAbertos(d: Desenho, y = 19) {
  d.ret(17, y, 18, y + 1, '#1c1a28')
  d.ret(26, y, 27, y + 1, '#1c1a28')
  d.px(17, y, BRANCO)
  d.px(26, y, BRANCO)
}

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
// O Estrategista: jaqueta de treino azul, cabelo curto repartido, olhar
// concentrado e a prancheta com o esquema tatico desenhado.
// ---------------------------------------------------------------------------
function estrategista(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: jaqueta } = CORES_TECNICO.estrategista
  tronco(d, jaqueta)
  pescoco(d, p)
  // gola alta da jaqueta de meio ziper, com friso branco
  d.ret(15, 31, 29, 34, jaqueta.base)
  d.ret(15, 31, 17, 34, jaqueta.luz)
  d.ret(27, 31, 29, 34, jaqueta.sombra)
  d.ret(15, 31, 20, 31, '#d8dae4')
  d.ret(24, 31, 29, 31, '#d8dae4')
  d.ret(22, 32, 22, T - 1, jaqueta.sombra) // ziper
  d.ret(21, 38, 23, 39, '#d8dae4') // puxador

  // listras brancas nos ombros
  for (let i = 0; i < 6; i++) {
    d.px(10 - i, 34 + i, BRANCO)
    d.px(34 + i, 34 + i, BRANCO)
  }
  rosto(d, p, 9)
  // cabelo curto preto, repartido do lado esquerdo e penteado para a direita
  const cab = { base: '#24202a', luz: '#3e3846', sombra: '#141218' }
  d.elipse(22, 12, 10.5, 5.6, (x, y) => (y >= 13 && x >= 14 && x <= 30 ? null : x <= 15 ? cab.luz : x >= 28 ? cab.sombra : cab.base))
  d.ret(12, 12, 13, 18, cab.base) // costeletas
  d.ret(31, 12, 32, 18, cab.sombra)
  d.ret(19, 13, 30, 13, cab.base) // topete penteado para a direita
  d.ret(25, 14, 30, 14, cab.base)
  d.px(14, 13, cab.base)
  d.px(17, 9, p.funda) // risca do cabelo
  d.px(17, 10, p.funda)
  d.px(17, 11, p.funda)
  d.px(17, 12, p.funda)
  for (const [x, y] of [[20, 9], [23, 8], [26, 9], [28, 11]] as const) d.px(x, y, cab.luz)
  // sobrancelhas franzidas (concentrado)
  d.ret(15, 17, 19, 17, cab.base)
  d.px(20, 18, cab.base)
  d.ret(25, 17, 29, 17, cab.base)
  d.px(24, 18, cab.base)
  olhosAbertos(d)
  d.ret(16, 21, 19, 21, p.sombra)
  d.ret(25, 21, 28, 21, p.sombra)
  // boca firme
  d.ret(19, 26, 25, 26, p.boca)
  d.ret(20, 27, 24, 27, p.labio)
  // barba por fazer no queixo
  for (const [x, y] of [[18, 27], [26, 27], [19, 28], [21, 28], [23, 28], [25, 28]] as const) d.px(x, y, p.funda)

  // Prancheta de madeira com quadro verde, segurada na frente do peito
  d.ret(27, 30, 43, 47, '#8a5a2a')
  d.ret(27, 30, 27, 47, '#b07a40')
  d.ret(28, 30, 43, 30, '#b07a40')
  d.ret(29, 33, 41, 46, '#2e7d40')
  d.ret(29, 33, 29, 46, '#3a9450')
  // presilha metalica
  d.ret(32, 28, 38, 31, '#a8acb8')
  d.ret(32, 28, 38, 28, '#d8dce6')
  d.ret(34, 29, 36, 29, '#5a5e6a')
  // esquema: dois X, dois O e a seta da jogada
  const giz = '#eef4e4'
  for (const [cx, cy] of [[32, 36], [38, 42]] as const) {
    d.px(cx - 1, cy - 1, giz)
    d.px(cx + 1, cy - 1, giz)
    d.px(cx, cy, giz)
    d.px(cx - 1, cy + 1, giz)
    d.px(cx + 1, cy + 1, giz)
  }
  for (const [cx, cy] of [[38, 36], [32, 43]] as const) {
    d.ret(cx - 1, cy - 1, cx + 1, cy - 1, '#f8d030')
    d.ret(cx - 1, cy + 1, cx + 1, cy + 1, '#f8d030')
    d.px(cx - 1, cy, '#f8d030')
    d.px(cx + 1, cy, '#f8d030')
  }
  for (let i = 0; i < 4; i++) if (i % 2 === 0) d.px(33 + i, 37 + i, giz)
  d.ret(36, 41, 37, 41, giz)
  d.px(37, 40, giz)
  // mao esquerda segurando a borda da prancheta
  d.ret(24, 37, 28, 41, p.base)
  d.ret(24, 37, 28, 37, p.luz)
  d.ret(25, 39, 28, 39, p.sombra)
  d.ret(25, 41, 28, 41, p.sombra)
  d.ret(20, 39, 23, 47, jaqueta.sombra) // manga do braco que segura
  d.ret(20, 39, 23, 39, jaqueta.base)
  return contornar(d.grade)
}

// ---------------------------------------------------------------------------
// O Negociador: terno, gravata vermelha, cabelo com gel, sorriso de canto e o
// telefone tijolao na orelha fechando negocio.
// ---------------------------------------------------------------------------
function negociador(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: terno } = CORES_TECNICO.negociador
  tronco(d, terno)
  pescoco(d, p)
  // camisa branca em V e gravata vermelha
  for (let y = 31; y < T; y++) {
    const meia = Math.max(0, 5 - Math.floor((y - 31) / 3))
    if (meia > 0) d.ret(22 - meia, y, 22 + meia, y, y < 33 ? BRANCO : '#dcdce8')
  }
  d.ret(21, 32, 23, 34, '#c02828') // no da gravata
  d.px(21, 32, '#e04848')
  for (let y = 35; y < T; y++) {
    const meia = y < 44 ? 1 + Math.floor((y - 35) / 5) : 2
    d.ret(22 - meia, y, 22 + meia, y, '#a82020')
    d.px(22 - meia, y, '#d03a3a')
  }
  // lapelas do paleto
  for (let y = 33; y < 43; y++) {
    const d0 = Math.floor((y - 33) / 2)
    d.px(16 + d0, y, terno.luz)
    d.px(28 - d0, y, terno.sombra)
  }
  d.ret(11, 38, 14, 39, BRANCO) // lenco no bolso
  d.ret(11, 40, 14, 40, terno.sombra)
  rosto(d, p, 9)
  // cabelo castanho escuro puxado para tras com gel (brilho em faixas)
  const cab = { base: '#3a2418', luz: '#6a4a34', sombra: '#24160e' }
  d.elipse(22, 11.5, 10.5, 5.8, (x, y) => (y >= 13 && x >= 15 && x <= 29 ? null : x >= 28 ? cab.sombra : cab.base))
  d.ret(12, 12, 13, 17, cab.base)
  d.ret(31, 12, 32, 17, cab.sombra)
  d.ret(21, 13, 23, 13, cab.base) // bico no meio da testa
  // brilho do gel: fios penteados para tras
  for (const x0 of [15, 19, 23]) for (let i = 0; i < 4; i++) d.px(x0 + i, 10 - Math.floor(i / 2), cab.luz)
  d.px(16, 9, '#8a6a50')
  // sobrancelha esquerda erguida (desconfiado), direita normal
  d.ret(15, 16, 19, 16, cab.base)
  d.px(19, 15, cab.base)
  d.ret(25, 17, 29, 17, cab.base)
  // olhos meio fechados de quem ja sabe o preco
  d.ret(16, 18, 19, 18, p.sombra)
  d.ret(25, 18, 28, 18, p.sombra)
  olhosAbertos(d)
  // sorriso de canto
  d.ret(19, 26, 24, 26, p.boca)
  d.px(25, 25, p.boca)
  d.px(26, 25, p.funda)
  d.ret(20, 27, 23, 27, p.labio)

  // braco direito erguido com o telefone tijolao na orelha
  for (let y = 26; y < T; y++) {
    const x0 = 33 + Math.floor((T - y) / 9)
    d.ret(x0, y, Math.min(T - 1, x0 + 8), y, y > 30 ? terno.sombra : terno.base)
    d.px(x0, y, terno.base)
  }
  d.ret(33, 27, 40, 28, BRANCO) // punho da camisa
  d.ret(33, 29, 40, 29, '#e8b838') // relogio dourado
  d.px(36, 29, '#fff0a0')
  // mao segurando o aparelho
  d.ret(32, 19, 37, 26, p.base)
  d.ret(32, 19, 32, 26, p.luz)
  d.ret(37, 20, 37, 26, p.sombra)
  d.ret(33, 22, 36, 22, p.sombra)
  d.ret(33, 24, 36, 24, p.sombra)
  // telefone (antena, corpo e visor verde)
  d.ret(33, 9, 37, 22, '#26262e')
  d.ret(33, 9, 33, 22, '#3c3c48')
  d.ret(36, 4, 36, 8, '#26262e')
  d.ret(35, 3, 37, 3, '#3c3c48')
  d.ret(34, 11, 36, 13, '#7ad07a')
  d.px(34, 11, '#b8f0b0')
  for (const [x, y] of [[34, 15], [36, 15], [34, 17], [36, 17]] as const) d.px(x, y, '#9aa0ae')
  return contornar(d.grade)
}

// ---------------------------------------------------------------------------
// O Paizao: careca brilhante, bigodao grisalho, olhos sorrindo, agasalho verde,
// apito no peito e o joinha de quem passa a mao na cabeca do elenco.
// ---------------------------------------------------------------------------
function paizao(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: agasalho } = CORES_TECNICO.paizao
  tronco(d, agasalho, 12)
  pescoco(d, p)
  // gola do agasalho e ziper
  d.ret(14, 31, 30, 33, agasalho.base)
  d.ret(14, 31, 30, 31, agasalho.luz)
  d.ret(21, 31, 23, T - 1, '#dcdce6')
  d.ret(22, 31, 22, T - 1, '#a8acb8')
  // duas listras brancas descendo dos ombros
  for (let i = 0; i < 12; i++) {
    d.px(11 - Math.floor(i / 2), 34 + i, BRANCO)
    d.px(13 - Math.floor(i / 2), 34 + i, BRANCO)
  }
  rosto(d, p, 10)
  // careca com brilho e laterais grisalhas
  d.ret(17, 10, 19, 10, p.luz)
  d.px(16, 11, p.luz)
  d.px(17, 11, '#c49270')
  d.ret(18, 9, 19, 9, '#c49270')
  const grisalho = '#cfcfd6'
  d.ret(12, 15, 14, 22, grisalho)
  d.ret(30, 15, 32, 22, '#a8a8b2')
  d.px(13, 14, grisalho)
  d.px(31, 14, '#a8a8b2')
  // sobrancelhas grisalhas arqueadas (cara de bondade)
  d.ret(16, 16, 19, 16, grisalho)
  d.px(15, 17, grisalho)
  d.ret(25, 16, 28, 16, grisalho)
  d.px(29, 17, grisalho)
  // olhos sorrindo (arquinhos) e rugas de riso
  d.px(16, 20, '#1c1a28')
  d.ret(17, 19, 18, 19, '#1c1a28')
  d.px(19, 20, '#1c1a28')
  d.px(25, 20, '#1c1a28')
  d.ret(26, 19, 27, 19, '#1c1a28')
  d.px(28, 20, '#1c1a28')
  d.px(15, 21, p.funda)
  d.px(29, 21, p.funda)
  d.ret(15, 22, 17, 22, '#b0624a') // bochechas coradas
  d.ret(27, 22, 29, 22, '#b0624a')
  // bigodao grisalho com as pontas viradas
  d.ret(16, 24, 28, 25, grisalho)
  d.ret(16, 24, 21, 24, '#e8e8ee')
  d.px(15, 25, grisalho)
  d.px(29, 25, '#a8a8b2')
  d.px(14, 24, grisalho)
  d.px(30, 24, '#a8a8b2')
  d.ret(21, 25, 23, 25, '#a8a8b2')
  // sorriso largo com dentes
  d.ret(18, 26, 26, 27, p.boca)
  d.ret(19, 26, 25, 26, BRANCO)
  d.ret(19, 28, 25, 28, p.labio)

  // cordao e apito
  for (let i = 0; i < 8; i++) {
    d.px(17 + Math.floor(i / 2), 33 + i, '#e8e8ee')
    d.px(27 - Math.floor(i / 2), 33 + i, '#e8e8ee')
  }
  d.ret(19, 41, 25, 43, '#c8ccd8')
  d.ret(19, 41, 25, 41, '#eef0f6')
  d.px(24, 42, '#5a5e6a')
  d.ret(25, 42, 26, 43, '#a8acb8')

  // joinha (mao fechada e polegar para cima) no canto direito
  d.ret(36, 39, 44, T - 1, agasalho.sombra) // manga
  d.ret(36, 39, 44, 39, agasalho.base)
  d.ret(35, 31, 44, 38, p.base)
  d.ret(35, 31, 36, 38, p.luz)
  d.ret(44, 31, 44, 38, p.sombra)
  for (const y of [33, 35, 37]) d.ret(36, y, 43, y, p.sombra) // dedos dobrados
  d.ret(37, 23, 40, 31, p.base) // polegar
  d.ret(37, 23, 37, 31, p.luz)
  d.ret(40, 24, 40, 31, p.sombra)
  d.ret(38, 23, 39, 23, '#c08a64') // unha
  return contornar(d.grade)
}

// ---------------------------------------------------------------------------
// O Olheiro: bone vermelho, binoculo nos olhos, corta-vento mostarda e o
// caderninho de anotacoes no bolso.
// ---------------------------------------------------------------------------
function olheiro(): Grade {
  const d = criarDesenho()
  const { pele: p, roupa: casaco } = CORES_TECNICO.olheiro
  tronco(d, casaco)
  pescoco(d, p)
  d.ret(14, 31, 30, 33, casaco.base) // gola
  d.ret(14, 31, 30, 31, casaco.luz)
  d.ret(21, 32, 23, T - 1, casaco.sombra) // ziper
  d.ret(22, 32, 22, T - 1, '#5a4418')
  // caderninho e lapis no bolso do peito
  d.ret(13, 38, 18, 45, '#7a5a20')
  d.ret(14, 37, 17, 41, BRANCO)
  d.ret(14, 39, 17, 39, '#9aa6c8')
  d.ret(15, 34, 15, 37, '#f0c030')
  d.px(15, 33, '#e8a0a0')
  rosto(d, p, 9)
  // barba por fazer
  for (let y = 25; y <= 29; y++) for (let x = 15; x <= 29; x++) if ((x + y) % 2 === 0 && !d.vazio(x, y) && (y >= 27 || x <= 17 || x >= 27)) d.px(x, y, p.sombra)
  // boca concentrada (meio aberta)
  d.ret(20, 26, 24, 27, p.boca)
  d.ret(21, 28, 23, 28, p.labio)
  // bone vermelho com aba reta e estrela
  const bone = { base: '#c83030', luz: '#e05050', sombra: '#902020' }
  d.elipse(22, 11, 10.5, 6, (x, y) => (y > 13 ? null : x <= 15 ? bone.luz : x >= 28 ? bone.sombra : bone.base))
  d.ret(10, 14, 34, 15, bone.base) // aba
  d.ret(10, 14, 34, 14, bone.luz)
  d.ret(12, 16, 32, 16, bone.sombra) // sombra da aba no rosto
  d.ret(13, 16, 31, 16, p.funda)
  d.px(22, 6, bone.sombra) // botao do bone
  d.px(22, 9, '#f8d030')
  d.ret(21, 10, 23, 10, '#f8d030')
  d.ret(21, 11, 21, 11, '#f8d030')
  d.px(23, 11, '#f8d030')

  // binoculo na frente dos olhos: dois tubos pretos com lente azul
  const tubo = '#2a2a34'
  const tuboLuz = '#4a4a58'
  for (const cx of [17, 27]) {
    d.elipse(cx, 20, 4.2, 4.2, (x, y) => (x <= cx - 2 && y <= 19 ? tuboLuz : tubo))
    d.elipse(cx, 20, 2.5, 2.5, (x, y) => (x <= cx - 1 && y <= 19 ? '#8ab8f0' : '#3a6ab8'))
    d.px(cx - 1, 19, BRANCO)
  }
  d.ret(21, 19, 23, 21, tubo) // ponte do binoculo
  d.px(22, 18, '#9aa0ae') // rodinha do foco
  // maos segurando o binoculo pelos lados
  d.ret(9, 18, 13, 25, p.base)
  d.ret(9, 18, 9, 25, p.luz)
  d.ret(10, 20, 13, 20, p.sombra)
  d.ret(10, 22, 13, 22, p.sombra)
  d.ret(31, 18, 35, 25, p.base)
  d.ret(35, 18, 35, 25, p.sombra)
  d.ret(31, 20, 34, 20, p.sombra)
  d.ret(31, 22, 34, 22, p.sombra)
  // antebracos descendo ate o casaco
  for (let y = 26; y < 36; y++) {
    const abre = Math.floor((y - 26) / 3)
    d.ret(8 - abre, y, 13 - abre, y, y < 28 ? casaco.luz : casaco.base)
    d.ret(31 + abre, y, 36 + abre, y, casaco.sombra)
  }
  return contornar(d.grade)
}

const DESENHOS: Record<Arquetipo, () => Grade> = { estrategista, negociador, paizao, olheiro }

function hexParaRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const cache = new Map<Arquetipo, Uint8ClampedArray<ArrayBuffer>>()

/** RGBA 48x48 do retrato do arquetipo (fundo transparente). */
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
