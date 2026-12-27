// Extrai do mega patch de dados do Brasfoot (feito por fa, yzpeedro.github.io/brassfoot-patch, uso
// autorizado pelo autor) os clubes que existem na base real e grava dados/coleta/patch_brasfoot.json,
// no mesmo formato que o montador (ferramentas/montarBaseReal.ts) ja le.
//
// Fonte: a pasta teams/ do patch, que fica no repositorio PRIVADO CamisaPesada/camisa-pesada-patch
// (os arquivos do patch nunca entram neste repositorio publico; so o resultado convertido).
// Cada arquivo .ban e um clube gravado no formato de serializacao do Java: este leitor so le (nunca
// executa nada) e so aceita os tipos simples que os arquivos do patch usam.
// A tabela dados/coleta/patch_clubes.json liga cada clube da base ao arquivo do patch. Juniores ficam
// de fora (a base so tem o elenco principal).
//
// Rodar (na pasta do projeto):
//   node --experimental-strip-types ferramentas/extrairPatch.ts ../camisa-pesada-patch/patch/teams
// Deterministico: o mesmo patch gera sempre o mesmo arquivo.


import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clubeDoPatch, lerSerializado, type ClubeSaida } from './leitorPatch.ts'

const TABELA = 'dados/coleta/patch_clubes.json'
const SAIDA = 'dados/coleta/patch_brasfoot.json'
const FONTE = 'Mega patch de dados do Brasfoot (yzpeedro.github.io/brassfoot-patch), uso autorizado pelo autor; copiado em 27/12/2026'

const pasta = process.argv[2]
if (!pasta) throw new Error('Uso: node --experimental-strip-types ferramentas/extrairPatch.ts <pasta teams do patch>')
const tabela = JSON.parse(readFileSync(TABELA, 'utf8')) as Record<string, string | null>
const pedidos = [...new Set(Object.values(tabela).filter((r): r is string => r !== null))].sort()
const existentes = new Set(readdirSync(pasta).filter((a) => a.endsWith('.ban')).map((a) => a.slice(0, -4)))
const faltando = pedidos.filter((r) => !existentes.has(r))
if (faltando.length) throw new Error(`Clubes da tabela que nao existem no patch: ${faltando.join(', ')}`)

const clubes: Record<string, ClubeSaida> = {}
for (const ref of pedidos) {
  const arquivo = `${ref}.ban`
  clubes[ref] = clubeDoPatch(arquivo, lerSerializado(readFileSync(join(pasta, arquivo)), arquivo))
}
// Um clube por linha: as mudancas de cada janela aparecem claras no GitHub.
const corpo = pedidos.map((r) => `  ${JSON.stringify(r)}: ${JSON.stringify(clubes[r])}`).join(',\n')
writeFileSync(SAIDA, `{\n "fonte": ${JSON.stringify(FONTE)},\n "clubes": {\n${corpo}\n }\n}\n`)
const total = pedidos.reduce((s, r) => s + clubes[r].jogadores.length, 0)
console.log(`${pedidos.length} clubes, ${total} jogadores -> ${SAIDA}`)
