// Converte cada .svg de uma pasta em .png (lado maior com 256 pixels, fundo transparente) usando o
// Chromium do Playwright, para o escudos_pixel.py ler. Uso: node rasterizar_svg.cjs <pasta>
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const LADO = 256
const pasta = process.argv[2]

;(async () => {
  const navegador = await chromium.launch()
  const pagina = await navegador.newPage({ viewport: { width: LADO, height: LADO } })
  // So os que ainda nao tem PNG (os lotes anteriores ja foram desenhados)
  const svgs = fs
    .readdirSync(pasta)
    .filter((n) => n.endsWith('.svg') && !fs.existsSync(path.join(pasta, n.replace(/\.svg$/, '.png'))))
    .sort()
  for (const nome of svgs) {
    const svg = fs.readFileSync(path.join(pasta, nome)).toString('base64')
    await pagina.setContent(
      `<html><body style="margin:0;background:transparent"><img id="e" src="data:image/svg+xml;base64,${svg}" style="max-width:${LADO}px;max-height:${LADO}px;display:block"></body></html>`,
    )
    const ok = await pagina.evaluate(() => {
      const img = document.getElementById('e')
      return img.decode().then(() => img.naturalWidth > 0).catch(() => false)
    })
    if (!ok) {
      console.log('FALHOU', nome)
      continue
    }
    await pagina.locator('#e').screenshot({ path: path.join(pasta, nome.replace(/\.svg$/, '.png')), omitBackground: true })
  }
  await navegador.close()
  console.log(svgs.length, 'svg convertidos')
})()
