// Montador do boneco do Estudio de Uniformes (decisao do dono em 2026-12-15: boneco "Futebol LPC").
// Le a folha original (ferramentas/boneco/hombre-lpc2.png, CC-BY-SA 3.0, ver ferramentas/boneco/LEIAME.md),
// separa cada pixel por MATERIAL (contorno, pele, braco, camisa, manga, calcao, meiao, chuteira) e grava
// src/dados/boneco.json. A cabeca careca e os cabelos sao arte feita a mao em texto (ferramentas/boneco/*.txt).
// O jogo troca as cores de cada material na hora (src/lib/boneco.ts), entao a camisa veste qualquer padrao.
// Rodar (na pasta do projeto):  node --experimental-strip-types ferramentas/montarBoneco.ts
// Deterministico: os mesmos arquivos geram sempre o mesmo JSON.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const PASTA = 'ferramentas/boneco'
const SAIDA = 'src/dados/boneco.json'

/** Quadros usados da folha: 0 = parado, 1..8 = passada (os quadros 9..11 sao de cabeceio, ficam para a partida). */
const QUADROS = [0, 1, 2, 3, 4, 5, 6, 7, 8]
const TAMANHO_QUADRO = 64
/** Recorte de cada quadro (mesmo para todos): sobra espaco para os cabelos altos. */
const RECORTE = { x: 14, y: 12, largura: 32, altura: 52 }
/** Onde a cabeca careca (26x20) fica no quadro 0 da folha original. */
const CABECA = { x: 18, y: 14 }
/** Ultima linha da cabeca na folha (o resto e corpo). */
const FIM_CABECA = 33
/** Cabelo e manga de baixo: altura da mao que fica sem manga longa. */
const ALTURA_MAO = 3
const LINHAS_DE_MANGA = 5

// ------------------------------------------------------------------ PNG (RGBA 8 bits, sem entrelacar)
function lerPng(caminho: string): { largura: number; altura: number; rgba: Uint8Array } {
  const dados = readFileSync(caminho)
  let pos = 8
  let largura = 0
  let altura = 0
  const partes: Buffer[] = []
  while (pos < dados.length) {
    const tamanho = dados.readUInt32BE(pos)
    const tipo = dados.toString('ascii', pos + 4, pos + 8)
    const corpo = dados.subarray(pos + 8, pos + 8 + tamanho)
    if (tipo === 'IHDR') {
      largura = corpo.readUInt32BE(0)
      altura = corpo.readUInt32BE(4)
      if (corpo[8] !== 8 || corpo[9] !== 6 || corpo[12] !== 0) throw new Error('PNG precisa ser RGBA 8 bits sem entrelacamento')
    } else if (tipo === 'IDAT') partes.push(corpo)
    pos += 12 + tamanho
  }
  const bruto = inflateSync(Buffer.concat(partes))
  const linha = largura * 4
  const rgba = new Uint8Array(largura * altura * 4)
  for (let y = 0; y < altura; y++) {
    const filtro = bruto[y * (linha + 1)]
    for (let i = 0; i < linha; i++) {
      const v = bruto[y * (linha + 1) + 1 + i]
      const a = i >= 4 ? rgba[y * linha + i - 4] : 0
      const b = y > 0 ? rgba[(y - 1) * linha + i] : 0
      const c = i >= 4 && y > 0 ? rgba[(y - 1) * linha + i - 4] : 0
      let p = 0
      if (filtro === 1) p = a
      else if (filtro === 2) p = b
      else if (filtro === 3) p = (a + b) >> 1
      else if (filtro === 4) {
        const e = a + b - c
        const pa = Math.abs(e - a)
        const pb = Math.abs(e - b)
        const pc = Math.abs(e - c)
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      rgba[y * linha + i] = (v + p) & 255
    }
  }
  return { largura, altura, rgba }
}

// ------------------------------------------------------------------ materiais
// '.' vazio | 'k' contorno | 'K' contorno preto | '0'..'4' pele (escuro -> claro) | '5'..'9' pele do braco
// 'A' 'B' 'C' camisa (claro, medio, escuro) | 'D' 'E' 'F' manga | 'l' 'm' 'n' calcao | 'o' 'p' 'q' meiao
// 'g' 'G' chuteira (escuro, claro)
const MATERIAL_DA_COR: Record<string, string> = {
  '40,23,22': 'k', '43,28,29': 'k', '37,24,25': 'k', '97,67,21': 'k', '0,0,0': 'K',
  '158,60,39': '0', '210,133,96': '1', '234,159,84': '2', '253,208,130': '3', '251,231,164': '4',
  '252,204,127': '3', '250,195,122': '3', '251,198,123': '3',
  '253,51,1': 'A', '212,0,0': 'B', '152,1,1': 'C',
  '1,151,253': 'l', '1,105,201': 'm', '1,51,151': 'n',
  '51,51,51': 'g', '102,102,102': 'G',
}
const ehPele = (m: string) => m >= '0' && m <= '4'
const ehCamisa = (m: string) => m === 'A' || m === 'B' || m === 'C'
const ehCalcao = (m: string) => m === 'l' || m === 'm' || m === 'n'
const ehContorno = (m: string) => m === 'k' || m === 'K'

type Grade = string[][]

function lerArte(caminho: string): string[] {
  const linhas = readFileSync(caminho, 'utf8').split('\n').filter((l) => l.length > 0)
  for (const l of linhas) if (l.length !== 26) throw new Error(`${caminho}: linha com ${l.length} colunas (esperado 26)`)
  return linhas
}

/** Pixels ate fimCabeca ficam vazios: a cabeca original sai (no jogo entra a careca + cabelo). */
function quadroDaFolha(folha: ReturnType<typeof lerPng>, indice: number, fimCabeca: number): Grade {
  const g: Grade = []
  for (let y = 0; y < TAMANHO_QUADRO; y++) {
    const linha: string[] = []
    for (let x = 0; x < TAMANHO_QUADRO; x++) {
      const p = (y * folha.largura + indice * TAMANHO_QUADRO + x) * 4
      if (folha.rgba[p + 3] === 0 || y <= fimCabeca) {
        linha.push('.')
        continue
      }
      const chave = `${folha.rgba[p]},${folha.rgba[p + 1]},${folha.rgba[p + 2]}`
      const m = MATERIAL_DA_COR[chave]
      if (!m) throw new Error(`Cor sem material no quadro ${indice} (${x},${y}): ${chave}`)
      linha.push(m)
    }
    g.push(linha)
  }
  return g
}

/** Desce/sobe a cabeca: compara o olho com o do quadro 0. */
function deslocamentoDaCabeca(folha: ReturnType<typeof lerPng>, indice: number): number {
  for (let y = 0; y < TAMANHO_QUADRO; y++) {
    const p = (y * folha.largura + indice * TAMANHO_QUADRO + 32) * 4
    if (folha.rgba[p] === 80 && folha.rgba[p + 1] === 212 && folha.rgba[p + 2] === 236) return y - 30
  }
  throw new Error(`Olho nao encontrado no quadro ${indice}`)
}

function componentes(g: Grade, aceita: (x: number, y: number) => boolean): Array<Array<[number, number]>> {
  const visto = new Set<string>()
  const lista: Array<Array<[number, number]>> = []
  for (let y = 0; y < g.length; y++) {
    for (let x = 0; x < g[y].length; x++) {
      if (!aceita(x, y) || visto.has(`${x},${y}`)) continue
      const comp: Array<[number, number]> = []
      const pilha: Array<[number, number]> = [[x, y]]
      visto.add(`${x},${y}`)
      while (pilha.length) {
        const [cx, cy] = pilha.pop() as [number, number]
        comp.push([cx, cy])
        for (const [vx, vy] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (vy < 0 || vy >= g.length || vx < 0 || vx >= g[vy].length) continue
          if (!aceita(vx, vy) || visto.has(`${vx},${vy}`)) continue
          visto.add(`${vx},${vy}`)
          pilha.push([vx, vy])
        }
      }
      lista.push(comp)
    }
  }
  return lista
}

interface QuadroMontado {
  linhas: string[]
  /** Deslocamento vertical da cabeca neste quadro (passada sobe e desce). */
  dy: number
  /** Caixa do tronco [x, y, largura, altura], base das listras e faixas do padrao. */
  tronco: [number, number, number, number]
}

function montarQuadro(folha: ReturnType<typeof lerPng>, indice: number): QuadroMontado {
  const dy = deslocamentoDaCabeca(folha, indice)
  const fimCabeca = FIM_CABECA + dy
  const g = quadroDaFolha(folha, indice, fimCabeca)

  // 1) limpa a nuca (o cabelo original descia ate o colarinho)
  for (const y of [fimCabeca + 1, fimCabeca + 2]) {
    const primeiro = g[y].findIndex((m) => m !== '.' && !ehContorno(m))
    if (primeiro < 1) continue
    for (let x = 0; x < primeiro - 1; x++) g[y][x] = '.'
    g[y][primeiro - 1] = 'k'
  }

  // 2) meiao: vermelho abaixo do calcao
  let topoCalcao = TAMANHO_QUADRO
  g.forEach((linha, y) => linha.forEach((m) => { if (ehCalcao(m)) topoCalcao = Math.min(topoCalcao, y) }))
  for (let y = topoCalcao + 3; y < TAMANHO_QUADRO; y++) {
    for (let x = 0; x < TAMANHO_QUADRO; x++) {
      const m = g[y][x]
      if (ehCamisa(m)) g[y][x] = m === 'A' ? 'o' : m === 'B' ? 'p' : 'q'
    }
  }

  // 3) bracos: pedacos de pele abaixo do pescoco que comecam acima do calcao (pernas comecam abaixo dele)
  const bracos = componentes(g, (x, y) => y > fimCabeca + 3 && ehPele(g[y][x])).filter(
    (comp) => Math.min(...comp.map(([, y]) => y)) < topoCalcao,
  )
  const meioTronco = (() => {
    const xs: number[] = []
    g.forEach((linha, y) => linha.forEach((m, x) => { if (ehCamisa(m) && y < topoCalcao) xs.push(x) }))
    return (Math.min(...xs) + Math.max(...xs)) / 2
  })()
  for (const comp of bracos) {
    const topo = Math.min(...comp.map(([, y]) => y))
    const fundo = Math.max(...comp.map(([, y]) => y))
    const xMin = Math.min(...comp.map(([x]) => x))
    const xMax = Math.max(...comp.map(([x]) => x))
    for (const [x, y] of comp) if (y <= fundo - ALTURA_MAO) g[y][x] = String(Number(g[y][x]) + 5)
    // manga: camisa logo acima do braco, do lado de fora do tronco
    const doLadoEsquerdo = (xMin + xMax) / 2 < meioTronco
    for (let y = topo - LINHAS_DE_MANGA; y < topo + 6; y++) {
      for (let x = xMin - 1; x <= xMax + 1; x++) {
        if (y < 0 || x < 0 || x >= TAMANHO_QUADRO) continue
        const m = g[y][x]
        if (!ehCamisa(m)) continue
        if (doLadoEsquerdo ? x > xMax : x < xMin) continue
        g[y][x] = m === 'A' ? 'D' : m === 'B' ? 'E' : 'F'
      }
    }
  }

  // 4) recorte e caixa do tronco
  const linhas: string[] = []
  for (let y = RECORTE.y; y < RECORTE.y + RECORTE.altura; y++) {
    linhas.push(g[y].slice(RECORTE.x, RECORTE.x + RECORTE.largura).join(''))
  }
  for (let y = 0; y < TAMANHO_QUADRO; y++) {
    for (let x = 0; x < TAMANHO_QUADRO; x++) {
      const dentro = y >= RECORTE.y && y < RECORTE.y + RECORTE.altura && x >= RECORTE.x && x < RECORTE.x + RECORTE.largura
      if (!dentro && g[y][x] !== '.') throw new Error(`Quadro ${indice}: pixel (${x},${y}) fora do recorte`)
    }
  }
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1
  linhas.forEach((l, y) => [...l].forEach((m, x) => {
    if (!ehCamisa(m)) return
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }))
  return { linhas, dy, tronco: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] }
}

// ------------------------------------------------------------------ poses de frente (pos-jogo e vestiario)
// Pedido do dono em 2026-12-28 ("e preguicoso sempre o bonequinho correndo de lado"): o mesmo boneco de
// frente parado, comemorando (bracos abertos e para cima) e triste (cabeca baixa, olhos fechados).
// Base: modelos masculinos da base LPC de Stephen Challener (Redshrike), CC-BY-SA 3.0, recortados em
// ferramentas/boneco/lpc-base-frente.png (quadros: 0 de frente, 1 bracos abertos, 2 bracos para cima).

/** Cores da base LPC -> material ('i' iris escura, 'j' iris clara, 'v' pupila, 'w' branco do olho). */
const MATERIAL_DA_BASE: Record<string, string> = {
  '40,24,32': 'k', '158,62,55': '0', '210,133,96': '1', '234,163,119': '2', '253,213,183': '3', '251,236,230': '4',
  '41,61,75': 'v', '81,135,179': 'i', '80,212,236': 'j', '242,248,249': 'w',
}
/** Recorte das poses no quadro 64x64 (sobra espaco para os bracos abertos). */
const RECORTE_POSE = { x: 6, y: 12, largura: 52, altura: 52 }

interface MoldePose {
  quadro: number
  /** Ultima linha da cabeca; linhas do pescoco (queixo: ate a linha, entre as colunas). */
  fimCabeca: number
  queixo: [number, number, number]
  ombro: number
  /** Ultima linha da manga curta e da camisa; ultima do calcao e do meiao (o resto e chuteira). */
  fimManga: number
  cintura: number
  fimCalcao: number
  fimMeiao: number
  /** Colunas do tronco e da cabeca. */
  tronco: [number, number]
  cabeca: [number, number]
  /** Topo da cabeca e linha da franja do cabelo. */
  topo: number
  franja: number
  /** Onde fica a mao em cada braco (o resto do braco veste a manga longa). */
  mao: 'baixo' | 'lado' | 'cima'
}

const MOLDES: Record<string, MoldePose> = {
  frente: { quadro: 0, fimCabeca: 31, queixo: [35, 26, 37], ombro: 33, fimManga: 38, cintura: 46, fimCalcao: 53, fimMeiao: 58, tronco: [22, 41], cabeca: [22, 42], topo: 15, franja: 22, mao: 'baixo' },
  abraco: { quadro: 1, fimCabeca: 31, queixo: [35, 26, 37], ombro: 32, fimManga: 36, cintura: 46, fimCalcao: 53, fimMeiao: 58, tronco: [22, 41], cabeca: [22, 42], topo: 15, franja: 22, mao: 'lado' },
  vibra: { quadro: 2, fimCabeca: 31, queixo: [35, 26, 37], ombro: 32, fimManga: 36, cintura: 46, fimCalcao: 53, fimMeiao: 58, tronco: [22, 41], cabeca: [22, 42], topo: 15, franja: 22, mao: 'cima' },
}

function gradeDaBase(folha: ReturnType<typeof lerPng>, quadro: number): Grade {
  const g: Grade = []
  for (let y = 0; y < TAMANHO_QUADRO; y++) {
    const linha: string[] = []
    for (let x = 0; x < TAMANHO_QUADRO; x++) {
      const p = (y * folha.largura + quadro * TAMANHO_QUADRO + x) * 4
      if (folha.rgba[p + 3] === 0) {
        linha.push('.')
        continue
      }
      const chave = `${folha.rgba[p]},${folha.rgba[p + 1]},${folha.rgba[p + 2]}`
      const m = MATERIAL_DA_BASE[chave]
      if (!m) throw new Error(`Cor sem material na pose ${quadro} (${x},${y}): ${chave}`)
      linha.push(m)
    }
    g.push(linha)
  }
  return g
}

/** Triste: a cabeca desce 2 pixels sobre o pescoco e os olhos fecham (um risco). */
function cabisbaixo(g: Grade): Grade {
  const t = g.map((l) => [...l])
  for (let y = 37; y >= 15; y--) {
    for (let x = 20; x < 44; x++) {
      const origem = y - 2 >= 15 ? g[y - 2][x] : '.'
      if (y <= 33 || (x >= 26 && x <= 37)) {
        if (origem !== '.' || y <= 33) t[y][x] = origem
      }
    }
  }
  for (const y of [15, 16]) for (let x = 20; x < 44; x++) t[y][x] = '.'
  for (let y = 30; y <= 33; y++) {
    for (let x = 20; x < 44; x++) if ('vijw'.includes(t[y][x])) t[y][x] = y === 32 ? 'k' : '2'
  }
  return t
}

interface PoseMontada {
  linhas: string[]
  /** Cabelo curto por cima da cabeca careca ('a'..'d' do escuro ao claro). */
  cabelo: string[]
  tronco: [number, number, number, number]
}

function montarPose(base: Grade, o: MoldePose): PoseMontada {
  const tomDe = (m: string) => (m === '0' || m === '1' ? 2 : m === '2' ? 1 : 0)
  const g = base.map((l) => [...l])
  const cabelo: Grade = base.map((l) => l.map(() => '.'))
  for (let y = 0; y < TAMANHO_QUADRO; y++) {
    for (let x = 0; x < TAMANHO_QUADRO; x++) {
      const m = base[y][x]
      if (!ehPele(m)) continue
      const t = tomDe(m)
      const naCabeca = x >= o.cabeca[0] && x <= o.cabeca[1]
      if (y <= o.fimCabeca) {
        if (!naCabeca) continue // maos levantadas
        // cabelo curto: franja recortada e costeletas encostadas no contorno
        const franja = o.franja + ([26, 27, 31, 35, 36].includes(x) ? 1 : 0) - ([29, 33].includes(x) ? 1 : 0)
        const perto = (d: number) => base[y][x + d] === 'k'
        if (y <= franja || (y <= o.franja + 1 && x % 2 === 0) || (y <= o.franja + 4 && (perto(-1) || perto(-2) || perto(1) || perto(2)))) {
          let tom = y - o.topo < 3 && (m === '3' || m === '4') ? 3 : m === '3' || m === '4' ? 2 : m === '2' ? 1 : 0
          if (y >= franja) tom = 0
          cabelo[y][x] = 'abcd'[tom]
        }
        continue
      }
      if (y < o.ombro) continue // pescoco
      if (y <= o.queixo[0] && x >= o.queixo[1] && x <= o.queixo[2]) continue
      if (y <= o.cintura) {
        if (x >= o.tronco[0] && x <= o.tronco[1]) g[y][x] = 'ABC'[t]
        else if (y <= o.fimManga && x >= o.tronco[0] - 6 && x <= o.tronco[1] + 6) g[y][x] = 'DEF'[t]
        continue
      }
      if (y <= o.fimCalcao) {
        if (x >= o.tronco[0] && x <= o.tronco[1]) g[y][x] = 'lmn'[t]
        continue
      }
      g[y][x] = y <= o.fimMeiao ? 'opq'[t] : t === 0 ? 'G' : 'g'
    }
  }
  // bracos: a pele que sobrou fora da cabeca e do pescoco; a mao (4 pixels da ponta) continua pele
  const ehBracoAqui = (x: number, y: number) =>
    ehPele(g[y][x]) && !(y <= o.fimCabeca && x >= o.cabeca[0] && x <= o.cabeca[1]) && y >= (o.mao === 'cima' ? 0 : o.ombro) &&
    !(y <= o.queixo[0] && x >= o.queixo[1] && x <= o.queixo[2]) && !(y < o.ombro && x >= o.tronco[0] && x <= o.tronco[1])
  for (const comp of componentes(g, ehBracoAqui)) {
    const xs = comp.map(([x]) => x)
    const ys = comp.map(([, y]) => y)
    const esquerdo = (Math.min(...xs) + Math.max(...xs)) / 2 < (o.tronco[0] + o.tronco[1]) / 2
    for (const [x, y] of comp) {
      const mao = o.mao === 'baixo' ? y > Math.max(...ys) - 4
        : o.mao === 'cima' ? y < Math.min(...ys) + 4
        : esquerdo ? x < Math.min(...xs) + 4 : x > Math.max(...xs) - 4
      if (!mao) g[y][x] = String(Number(g[y][x]) + 5)
    }
  }
  const recortar = (grade: Grade) => grade.slice(RECORTE_POSE.y, RECORTE_POSE.y + RECORTE_POSE.altura).map((l) => l.slice(RECORTE_POSE.x, RECORTE_POSE.x + RECORTE_POSE.largura).join(''))
  for (let y = 0; y < TAMANHO_QUADRO; y++) {
    for (let x = 0; x < TAMANHO_QUADRO; x++) {
      const dentro = y >= RECORTE_POSE.y && y < RECORTE_POSE.y + RECORTE_POSE.altura && x >= RECORTE_POSE.x && x < RECORTE_POSE.x + RECORTE_POSE.largura
      if (!dentro && g[y][x] !== '.') throw new Error(`Pose ${o.quadro}: pixel (${x},${y}) fora do recorte`)
    }
  }
  return {
    linhas: recortar(g),
    cabelo: recortar(cabelo),
    tronco: [o.tronco[0] - RECORTE_POSE.x, o.ombro - RECORTE_POSE.y, o.tronco[1] - o.tronco[0] + 1, o.cintura - o.ombro + 1],
  }
}

function montarPoses(): Record<string, PoseMontada> {
  const folha = lerPng(`${PASTA}/lpc-base-frente.png`)
  const poses: Record<string, PoseMontada> = {}
  for (const [nome, molde] of Object.entries(MOLDES)) poses[nome] = montarPose(gradeDaBase(folha, molde.quadro), molde)
  const frente = MOLDES.frente
  poses.triste = montarPose(cabisbaixo(gradeDaBase(folha, frente.quadro)), { ...frente, fimCabeca: 33, queixo: [37, 26, 37], topo: 17, franja: 24 })
  return poses
}

function main(): void {
  const folha = lerPng(`${PASTA}/hombre-lpc2.png`)
  const quadros = QUADROS.map((i) => montarQuadro(folha, i))
  const cabelos: Record<string, string[]> = {}
  for (const arquivo of readdirSync(`${PASTA}/cabelos`).filter((a) => a.endsWith('.txt')).sort()) {
    cabelos[arquivo.replace('.txt', '')] = lerArte(`${PASTA}/cabelos/${arquivo}`)
  }
  const saida = {
    fonte: 'Futebol LPC (asalinasci, opengameart.org, CC-BY-SA 3.0) sobre a base LPC (Stephen Challener/Redshrike e outros); cabeca careca e cabelos refeitos para o Camisa Pesada. Poses de frente: base LPC de Stephen Challener (Redshrike), CC-BY-SA 3.0.',
    largura: RECORTE.largura,
    altura: RECORTE.altura,
    cabeca: { x: CABECA.x - RECORTE.x, y: CABECA.y - RECORTE.y, linhas: lerArte(`${PASTA}/cabeca_careca.txt`) },
    quadros,
    cabelos,
    pose: { largura: RECORTE_POSE.largura, altura: RECORTE_POSE.altura },
    poses: montarPoses(),
  }
  writeFileSync(SAIDA, JSON.stringify(saida) + '\n')
  console.log(`${SAIDA}: ${quadros.length} quadros ${RECORTE.largura}x${RECORTE.altura}, ${Object.keys(cabelos).length} cabelos`)
}

main()
