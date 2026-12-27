# Converte os escudos baixados por coletar_escudos.py em pixel art 32x32 com a PALETA_RETRO
# (24 cores, src/lib/paleta.ts), no formato do jogo (Escudo versao 2: 1024 letras a..x, "." vazio).
# Passos: recorta o desenho, reduz para caber em 30x30 pela media da area de cada pixel, troca cada
# cor pela mais proxima da paleta, fica so com as cores principais do escudo e desenha contorno preto.
# Uso: python3 -I escudos_pixel.py <escudos_fontes.json> <pasta das imagens> <saida escudos_pixel.json> [folha.png]
import json, os, sys
from PIL import Image, ImageDraw

PALETA = ["#101018", "#f4f4f4", "#7f7f8a", "#c8c8d0", "#b01818", "#e83838", "#6a1028", "#f08020", "#f8d030", "#c89028",
          "#186c30", "#38b048", "#0c4020", "#1838a8", "#3870e0", "#70b8f0", "#101848", "#6828a0", "#b070e0", "#e070a8",
          "#6a4020", "#e8c898", "#2a8a8a", "#a8e070"]
LETRAS = "abcdefghijklmnopqrstuvwx"
TAMANHO, DESENHO = 32, 30          # grade do jogo e espaco do desenho (sobra 1 pixel de contorno de cada lado)
ALFA_MINIMO = 128                  # pixel com menos opacidade que isso fica vazio
CORES_MAXIMAS = 6                  # cores por escudo (fora o contorno): menos ruido, cara de pixel art
CONTORNO = 0                       # indice do preto da paleta
# Escudos de traco fino escuro sobre fundo transparente: em 32x32 as linhas se fundem numa mancha.
# Com fundo branco atras do desenho os vazios continuam aparecendo.
FUNDO_BRANCO = {"Maringá"}
RGB = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in PALETA]

def distancia(a, b):
    # "redmean": aproxima a diferenca de cor percebida pelo olho sem bibliotecas extras
    r = (a[0] + b[0]) / 2
    dr, dg, db = a[0] - b[0], a[1] - b[1], a[2] - b[2]
    return (2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db

def mais_proxima(cor, permitidas):
    return min(permitidas, key=lambda i: (distancia(cor, RGB[i]), i))

def converter(caminho, fundo_branco=False):
    img = Image.open(caminho).convert("RGBA")
    caixa = img.getchannel("A").point(lambda a: 255 if a >= ALFA_MINIMO else 0).getbbox()
    if caixa: img = img.crop(caixa)
    if fundo_branco:
        img = Image.alpha_composite(Image.new("RGBA", img.size, (255, 255, 255, 255)), img)
    w, h = img.size
    escala = DESENHO / max(w, h)
    nw, nh = max(1, round(w * escala)), max(1, round(h * escala))
    pequeno = img.resize((nw, nh), Image.Resampling.BOX)
    ox, oy = (TAMANHO - nw) // 2, (TAMANHO - nh) // 2
    grade = [-1] * (TAMANHO * TAMANHO)
    cores = {}
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = pequeno.getpixel((x, y))
            if a < ALFA_MINIMO: continue
            k = mais_proxima((r, g, b), range(len(PALETA)))
            grade[(oy + y) * TAMANHO + ox + x] = k
            cores[(oy + y) * TAMANHO + ox + x] = (r, g, b)
    # So as cores principais: as raras viram a principal mais parecida (com a cor original do pixel)
    contagem = {}
    for v in grade:
        if v >= 0: contagem[v] = contagem.get(v, 0) + 1
    principais = sorted(contagem, key=lambda k: (-contagem[k], k))[:CORES_MAXIMAS]
    for i, cor in cores.items():
        if grade[i] not in principais: grade[i] = mais_proxima(cor, principais)
    # Contorno preto por fora do desenho
    contorno = []
    for i, v in enumerate(grade):
        if v >= 0: continue
        x, y = i % TAMANHO, i // TAMANHO
        vizinhos = [(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        if any(0 <= vx < TAMANHO and 0 <= vy < TAMANHO and grade[vy * TAMANHO + vx] >= 0 for vx, vy in vizinhos):
            contorno.append(i)
    for i in contorno: grade[i] = CONTORNO
    return "".join(LETRAS[v] if v >= 0 else "." for v in grade)

def folha(escudos, caminho, ampliacao=4, colunas=12):
    nomes = sorted(escudos)
    celula = TAMANHO * ampliacao + 8
    linhas = (len(nomes) + colunas - 1) // colunas
    img = Image.new("RGB", (colunas * celula, linhas * (celula + 14)), "#e4efd8")
    d = ImageDraw.Draw(img)
    for n, chave in enumerate(nomes):
        cx, cy = (n % colunas) * celula + 4, (n // colunas) * (celula + 14) + 4
        for i, c in enumerate(escudos[chave]):
            if c == ".": continue
            x, y = i % TAMANHO, i // TAMANHO
            d.rectangle([cx + x * ampliacao, cy + y * ampliacao, cx + (x + 1) * ampliacao - 1, cy + (y + 1) * ampliacao - 1], fill=PALETA[LETRAS.index(c)])
        d.text((cx, cy + TAMANHO * ampliacao + 2), chave.split("|")[-1][:20], fill="#2b2118")
    img.save(caminho)

# So a folha de conferencia, a partir de um escudos_pixel.json pronto:
#   python3 -I escudos_pixel.py --folha <escudos_pixel.json> <folha.png>
if sys.argv[1] == "--folha":
    escudos = json.load(open(sys.argv[2]))["escudos"]
    folha(escudos, sys.argv[3])
    print(len(escudos), "escudos na folha", sys.argv[3])
    sys.exit(0)

# Escudos do mega patch do Brasfoot (uso autorizado pelo autor) dos clubes de fora (competicoes):
#   python3 -I escudos_pixel.py --patch <refs.json> <pasta teams/escudos> <escudos_patch.json> [folha.png]
# refs.json = lista dos arquivos do patch (sem .png); a saida e refeita do zero (deterministica)
if sys.argv[1] == "--patch":
    refs = json.load(open(sys.argv[2]))
    pasta, saida = sys.argv[3], sys.argv[4]
    escudos = {}
    for ref in sorted(set(refs)):
        png = f"{pasta}/{ref}.png"
        if not os.path.exists(png):
            print("SEM IMAGEM", ref)
            continue
        escudos[ref] = converter(png)
    json.dump({"_sobre": "Escudos do mega patch do Brasfoot (uso autorizado pelo autor) em pixel art 32x32 (PALETA_RETRO), gerados por escudos_pixel.py --patch; a imagem original nunca entra no repositorio.",
               "escudos": escudos}, open(saida, "w"), ensure_ascii=False, indent=1)
    if len(sys.argv) > 5: folha(escudos, sys.argv[5])
    print(len(escudos), "escudos ->", saida)
    sys.exit(0)

fontes = json.load(open(sys.argv[1]))
pasta, saida = sys.argv[2], sys.argv[3]
# Acumula: mantem os escudos ja convertidos em lotes anteriores e junta os desta pasta
escudos = json.load(open(saida))["escudos"] if os.path.exists(saida) else {}
novos = 0
for chave, f in sorted(fontes.items()):
    if not f["imagem"]: continue   # clube sem escudo na Wikipedia
    # SVG ja foi convertido em PNG por rasterizar_svg.cjs (mesmo nome, outra extensao)
    png = f"{pasta}/{f['imagem'].rsplit('.', 1)[0]}.png"
    if not os.path.exists(png): png = f"{pasta}/{f['imagem']}"   # miniatura JPG/GIF: o Pillow le direto
    if not os.path.exists(png):
        if chave not in escudos: print("SEM IMAGEM", chave, png)
        continue
    escudos[chave] = converter(png, chave in FUNDO_BRANCO)
    novos += 1
json.dump({"_sobre": "Escudos reais em pixel art 32x32 (PALETA_RETRO), gerados por escudos_pixel.py a partir dos arquivos de escudos_fontes.json.",
           "escudos": dict(sorted(escudos.items()))}, open(saida, "w"), ensure_ascii=False, indent=1)
print(novos, "convertidos agora")
if len(sys.argv) > 4: folha(escudos, sys.argv[4])
print(len(escudos), "escudos ->", saida)
