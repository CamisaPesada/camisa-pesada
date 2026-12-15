# Escudos dos clubes brasileiros pelo site oficial da CBF (fonte principal para quem nao tem escudo
# em pixel art ainda; a Wikipedia continua para os estrangeiros e como reserva).
# A CBF publica o escudo de cada clube em conteudo.cbf.com.br/clubes/<id do clube>/escudo.jpg (o mesmo
# endereco que o proprio site usa nas paginas de jogos). O JPG vem com fundo liso: o fundo ligado as
# bordas vira transparente antes de o escudos_pixel.py converter para 32x32.
# Uso: python3 -I coletar_escudos_cbf.py <pasta da coleta> <pasta para as imagens>
# Os ids da CBF ficam em clubes_cbf.json (conferidos com as listas de times da CBF de 2026).
import io, json, os, re, sys, time, urllib.request
from PIL import Image

UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
PAUSA = 1.5
FALHAS_SEGUIDAS_MAXIMAS = 3  # a CBF pode recusar maquinas fora do Brasil: desiste cedo e deixa para a Wikipedia
ENDERECO = "https://conteudo.cbf.com.br/clubes/{}/escudo.jpg"
DIFERENCA_DO_FUNDO = 60      # soma das diferencas R+G+B para um pixel contar como fundo (JPG tem ruido)
LADO_MINIMO = 24             # imagem menor que isso nao serve para escudo

def baixar(url):
    for tentativa in range(2):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=15) as r:
                return r.read()
        except Exception as e:
            print(f"   tentativa {tentativa + 1}: {e}", flush=True)
            time.sleep(3)
    return None

def sem_fundo(dados):
    """Abre o JPG e apaga o fundo: a cor mais comum da borda, espalhando a partir das bordas."""
    img = Image.open(io.BytesIO(dados)).convert("RGBA")
    w, h = img.size
    if min(w, h) < LADO_MINIMO: return None
    px = img.load()
    borda = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    contagem = {}
    for x, y in borda:
        r, g, b, _ = px[x, y]
        chave = (r // 16, g // 16, b // 16)
        contagem[chave] = contagem.get(chave, 0) + 1
    fundo = max(contagem, key=contagem.get)
    fundo = tuple(c * 16 + 8 for c in fundo)
    def e_fundo(x, y):
        r, g, b, _ = px[x, y]
        return abs(r - fundo[0]) + abs(g - fundo[1]) + abs(b - fundo[2]) <= DIFERENCA_DO_FUNDO
    pilha = [p for p in borda if e_fundo(*p)]
    visto = set(pilha)
    while pilha:
        x, y = pilha.pop()
        px[x, y] = (0, 0, 0, 0)
        for vx, vy in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= vx < w and 0 <= vy < h and (vx, vy) not in visto and e_fundo(vx, vy):
                visto.add((vx, vy))
                pilha.append((vx, vy))
    return img

coleta, destino = sys.argv[1], sys.argv[2]
os.makedirs(destino, exist_ok=True)
ids = json.load(open(os.path.join(coleta, "clubes_cbf.json")))["ids"]
caminho_fontes = os.path.join(coleta, "escudos_fontes.json")
fontes = json.load(open(caminho_fontes)) if os.path.exists(caminho_fontes) else {}
caminho_pixel = os.path.join(coleta, "escudos_pixel.json")
prontos = set(json.load(open(caminho_pixel))["escudos"]) if os.path.exists(caminho_pixel) else set()
baixados = falhas = falhas_seguidas = 0
for clube, ids_do_clube in ids.items():
    if clube in prontos: continue
    img = url = None
    for cbf_id in ids_do_clube:
        url = ENDERECO.format(cbf_id)
        dados = baixar(url)
        img = sem_fundo(dados) if dados else None
        if img: break
    if not img:
        falhas += 1
        falhas_seguidas += 1
        print(f"{clube:40s} FALHOU na CBF", flush=True)
        if falhas_seguidas >= FALHAS_SEGUIDAS_MAXIMAS:
            print("PARADA: a CBF nao esta respondendo a esta maquina; os clubes que faltam ficam para a Wikipedia", flush=True)
            break
        continue
    falhas_seguidas = 0
    nome = re.sub(r"[^a-z0-9]+", "-", clube.lower()).strip("-") + ".png"
    img.save(os.path.join(destino, nome))
    fontes[clube] = {"fonte": "cbf", "wiki": None, "artigo": None, "arquivo": url, "pagina": url, "imagem": nome}
    json.dump(dict(sorted(fontes.items())), open(caminho_fontes, "w"), ensure_ascii=False, indent=1)
    baixados += 1
    print(f"{clube:40s} CBF {url}", flush=True)
print(f"CBF: {baixados} escudos baixados, {falhas} falhas", flush=True)
