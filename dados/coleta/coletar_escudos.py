# Escudos dos clubes reais, para virarem pixel art (decisao do dono em 2026-12-15).
# 1) le o nome do arquivo do escudo na ficha (infobox) do artigo do clube na Wikipedia
#    (pt e depois es para os brasileiros, es e depois pt para os estrangeiros);
# 2) baixa o arquivo original de upload.wikimedia.org (SVG ou PNG) para uma pasta FORA do repositorio
#    (as imagens originais nao vao para o GitHub; so a versao 32x32 em pixel art);
# 3) grava escudos_fontes.json (clube -> arquivo da Wikipedia), para credito e para refazer.
# Trabalha em LOTES: cada chamada pega no maximo N clubes ainda sem escudo, para quem chama
# converter e salvar o lote antes do proximo (nada se perde se a coleta parar no meio).
# Uso: python3 -I coletar_escudos.py <pasta da coleta> <pasta para as imagens> [--lote N] [--tentados <arquivo>]
#   --lote N: para depois de tentar N clubes (padrao: todos os que faltam)
#   --tentados: lista (fora do repositorio) dos clubes ja tentados nesta execucao, para um clube que
#               falhou nao ser pedido de novo no lote seguinte
# Saida: codigo 0 = tentou algum clube; codigo 3 = nao falta nenhum clube para tentar;
#        codigo 4 = a Wikipedia recusou varios clubes seguidos (limite de pedidos): parar e tentar mais tarde.
import hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
PAUSA, ESPERA_LIMITE = 2.5, 90   # a Wikipedia limita robos apressados (HTTP 429): espera e tenta de novo
CAMPOS = r"(?:imagem|img|escudo|logo|imagen principal|imagen|logo_clube)"
# Artigo certo quando o nome do clube leva a outro clube ou a uma pagina de desambiguacao
# (conferido a mao na Wikipedia em portugues em 2026-12-15)
ARTIGO_DO_ESCUDO = {
    "Athletic-MG": "Athletic Club (Minas Gerais)",           # "Athletic Club" e o de Bilbao
    "Barra-SC": "Barra Futebol Clube (Santa Catarina)",      # "Barra Futebol Clube" e desambiguacao
    "Nacional-AM": "Nacional Futebol Clube (Amazonas)",      # "Nacional" e desambiguacao
    "Ypiranga-RS": "Ypiranga Futebol Clube (Erechim)",       # "Ipiranga Futebol Clube" e outro clube
}
# A imagem da ficha nao e o escudo do clube: fica com o escudo desenhado pelo jogo
IMAGEM_NAO_E_ESCUDO = {
    "URU|Montevideo City Torque",   # logo do grupo dono do clube
    "BOL|Real Potosí",              # foto
}

class FalhaTemporaria(Exception):
    """A Wikipedia nao respondeu (limite de pedidos, rede): tentar de novo noutra execucao."""

def baixar(url, binario=False):
    # None = a pagina nao existe (404); FalhaTemporaria = nao deu para saber agora
    for tentativa in range(4):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                dados = r.read()
                return dados if binario else dados.decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code in (400, 404, 410): return None   # nao existe (ou miniatura maior que o original)
            time.sleep(ESPERA_LIMITE if e.code == 429 else 5 * (tentativa + 1))
        except Exception:
            time.sleep(5 * (tentativa + 1))
    raise FalhaTemporaria(url)

def arquivo_da_ficha(wiki, artigo):
    texto = baixar(f"https://{wiki}.wikipedia.org/w/index.php?title={urllib.parse.quote(artigo)}&action=raw&redirect=yes") or ""
    m = re.search(r"\|\s*" + CAMPOS + r"\s*=\s*([^\n|]+)", texto, re.I)
    # Alguns clubes guardam a ficha numa predefinicao propria ({{Info/Fluminense Football Club}})
    sub = re.search(r"\{\{\s*(Info/[^}|\n]+?)\s*\}\}", texto)
    if not m and sub:
        ficha = baixar(f"https://{wiki}.wikipedia.org/w/index.php?title={urllib.parse.quote(('Predefinição:' if wiki == 'pt' else 'Plantilla:') + sub.group(1))}&action=raw") or ""
        m = re.search(r"\|\s*" + CAMPOS + r"\s*=\s*([^\n|]+)", ficha, re.I)
    if m:
        nome = re.sub(r"^\[\[|\]\]$", "", m.group(1).strip())
        nome = re.sub(r"^(?:Ficheiro|Arquivo|Imagem|Archivo|Imagen|File|Image):", "", nome, flags=re.I).strip().strip('"').strip()
        if re.search(r"\.(svg|png|jpg|jpeg|gif)$", nome, re.I):
            return nome
    # Sem consulta a API (w/api.php): ela devolve HTTP 429 para robos e cada tentativa perde minutos
    return None

# Larguras de miniatura usadas nas paginas (ja ficam em cache). Gerar uma miniatura nova ou baixar o
# original e limitado pela Wikimedia (HTTP 429): por isso tenta varias larguras, sem esperar.
LARGURAS_MINIATURA = (250, 220, 200, 180, 150, 120, 100)

def miniatura(url):
    """Um pedido so: bytes, None (nao existe ou maior que o original) ou "limite" (recusado agora)."""
    time.sleep(PAUSA)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        return "limite" if e.code == 429 or e.code >= 500 else None
    except Exception:
        return "limite"

def miniaturas_da_pagina(wiki, artigo, nome):
    """Miniaturas do escudo que a propria pagina do artigo mostra (estao em cache), da maior para a menor.
    A imagem e achada pelo atributo resource (o nome escrito na ficha); o endereco ja aponta para o
    arquivo verdadeiro quando o nome da ficha e um redirecionamento de arquivo. As miniaturas sao
    pedidas em upload.wikimedia.org, que serve os mesmos caminhos de thumb.wikimedia.org."""
    html = baixar(f"https://{wiki}.wikipedia.org/wiki/{urllib.parse.quote(artigo.replace(' ', '_'))}") or ""
    urls = {}
    for tag in re.findall(r"<img\b[^>]*>", html):
        recurso = re.search(r'resource="[^"]*/(?:Ficheiro|Arquivo|Imagem|Archivo|Imagen|File|Image):([^"]+)"', tag)
        if not recurso or urllib.parse.unquote(recurso.group(1)).replace(" ", "_") != nome:
            continue
        enderecos = re.findall(r'\ssrc="([^"]+)"', tag)
        conjunto = re.search(r'srcset="([^"]+)"', tag)
        if conjunto:
            enderecos += [item.strip().split(" ")[0] for item in conjunto.group(1).split(",")]
        for u in enderecos:
            u = re.sub(r"^//(?:thumb|upload)\.wikimedia\.org/", "https://upload.wikimedia.org/", u.replace("&amp;", "&")).split("?")[0]
            largura = re.search(r"/(\d+)px-[^/]+$", u)
            urls[int(largura.group(1)) if largura else 10000] = u
        break
    return [urls[k] for k in sorted(urls, reverse=True)]

def original(wiki, arquivo, artigo=None):
    """Baixa o escudo pela miniatura PNG de tamanho padrao (SVG ja vem desenhado em PNG; 250 pixels
    sobram para virar 32x32). O endereco segue a regra da Wikimedia (md5 do nome do arquivo), sem
    consulta a API. Devolve (bytes, pagina do arquivo, extensao) ou (None, None, None)."""
    nome = arquivo.replace(" ", "_")
    nome = nome[0].upper() + nome[1:]
    h = hashlib.md5(nome.encode("utf-8")).hexdigest()
    q = urllib.parse.quote(nome)
    svg = nome.lower().endswith(".svg")
    extensao = "png" if svg else nome.rsplit(".", 1)[1].lower()
    # Arquivo local da Wikipedia do idioma (escudos com direitos reservados) ou do acervo comum (Commons):
    # a pagina do arquivo so existe na Wikipedia do idioma quando o arquivo e local
    local = baixar(f"https://{wiki}.wikipedia.org/w/index.php?title=File:{q}&action=raw") is not None
    pagina = f"https://{wiki if local else 'commons'}.wikipedia.org/wiki/File:{q}".replace("commons.wikipedia", "commons.wikimedia")
    recusado = False
    # 1o) as miniaturas que a pagina do clube ja mostra (em cache)
    for url in (miniaturas_da_pagina(wiki, artigo, nome) if artigo else []):
        dados = miniatura(url)
        if dados == "limite":
            recusado = True
        elif dados:
            return dados, pagina, "png" if svg else extensao
    # 2o) larguras padrao
    for acervo in ([wiki, "commons"] if local else ["commons", wiki]):
        for largura in LARGURAS_MINIATURA:
            dados = miniatura(f"https://upload.wikimedia.org/wikipedia/{acervo}/thumb/{h[0]}/{h[:2]}/{q}/{largura}px-{q}" + (".png" if svg else ""))
            if dados == "limite":
                recusado = True
            elif dados:
                return dados, pagina, extensao
        # imagem menor que as miniaturas: so o original serve
        if not svg:
            dados = miniatura(f"https://upload.wikimedia.org/wikipedia/{acervo}/{h[0]}/{h[:2]}/{q}")
            if dados == "limite":
                recusado = True
            elif dados:
                return dados, pagina, extensao
    if recusado: raise FalhaTemporaria(arquivo)
    return None, None, None

SEM_PENDENTES, WIKIPEDIA_BLOQUEANDO = 3, 4
FALHAS_SEGUIDAS_MAXIMAS = 2   # cada falha ja custou 4 tentativas com espera; mais que isso so gasta tempo
args = sys.argv[1:]
def opcao(nome):
    if nome not in args: return None
    i = args.index(nome)
    valor = args[i + 1]
    del args[i:i + 2]
    return valor
lote = int(opcao("--lote") or 0)
arquivo_tentados = opcao("--tentados")
coleta, destino = args
os.makedirs(destino, exist_ok=True)
alvos = [(c["clube"], "pt" if c.get("wiki", "pt") == "pt" else "es", c["artigo"], None) for c in json.load(open(os.path.join(coleta, "elencos_brasileiros.json")))]
alvos += [(c["clube"], "es", c["artigo"], c["pais"]) for c in json.load(open(os.path.join(coleta, "elencos_estrangeiros.json"))) if c["jogadores"]]
# Retoma de onde parou: pula quem ja tem escudo em pixel art no projeto, quem ja foi registrado
# sem escudo na Wikipedia (arquivo = null) e quem ja foi tentado nesta execucao.
saida = os.path.join(coleta, "escudos_fontes.json")
fontes = json.load(open(saida)) if os.path.exists(saida) else {}
caminho_pixel = os.path.join(coleta, "escudos_pixel.json")
prontos = set(json.load(open(caminho_pixel))["escudos"]) if os.path.exists(caminho_pixel) else set()
tentados = set(open(arquivo_tentados).read().split("\n")) - {""} if arquivo_tentados and os.path.exists(arquivo_tentados) else set()
def gravar():
    json.dump(dict(sorted(fontes.items())), open(saida, "w"), ensure_ascii=False, indent=1)
    if arquivo_tentados: open(arquivo_tentados, "w").write("\n".join(sorted(tentados)) + "\n")
feitos_no_lote = falhas_seguidas = 0
for clube, wiki, artigo, pais in alvos:
    chave = f"{pais}|{clube}" if pais else clube
    baixado = chave in fontes and fontes[chave]["arquivo"] and os.path.exists(os.path.join(destino, fontes[chave]["imagem"]))
    if chave in prontos or chave in tentados or baixado or (chave in fontes and fontes[chave]["arquivo"] is None):
        continue
    if chave in IMAGEM_NAO_E_ESCUDO:
        fontes[chave] = {"wiki": None, "artigo": artigo, "arquivo": None, "pagina": None, "imagem": None}
        gravar()
        continue
    if lote and feitos_no_lote >= lote:
        break
    feitos_no_lote += 1
    tentados.add(chave)
    # O artigo dos brasileiros aponta para a predefinicao de elenco; o clube e o artigo principal
    artigo = ARTIGO_DO_ESCUDO.get(chave) or re.sub(r"^(?:Predefinição|Plantilla):Elenco d[oa]s? ", "", artigo)
    # Brasileiros: primeiro a Wikipedia em portugues (a ficha em espanhol costuma puxar o escudo
    # do Wikidata, sem nome de arquivo); estrangeiros: espanhol e, se faltar, portugues
    arquivo = None
    try:
        for w in (["pt", "es"] if not pais else ["es", "pt"]):
            arquivo = arquivo_da_ficha(w, artigo)
            if arquivo:
                wiki = w
                artigo_usado = artigo
                break
        png, pagina, extensao = original(wiki, arquivo, artigo_usado) if arquivo else (None, None, None)
    except FalhaTemporaria:
        # nao registra: fica para a proxima execucao (costuma ser limite de pedidos da Wikipedia)
        print(f"{chave:40s} FALHOU (Wikipedia nao respondeu)", flush=True)
        gravar()
        falhas_seguidas += 1
        if falhas_seguidas >= FALHAS_SEGUIDAS_MAXIMAS:
            print("PARADA: a Wikipedia esta recusando os pedidos; o que ja foi baixado sera salvo", flush=True)
            sys.exit(WIKIPEDIA_BLOQUEANDO)
        continue
    falhas_seguidas = 0
    if not arquivo:
        # registrado para nao ser procurado de novo; o clube fica com o escudo desenhado pelo jogo
        fontes[chave] = {"wiki": None, "artigo": artigo, "arquivo": None, "pagina": None, "imagem": None}
        print(f"{chave:40s} SEM ESCUDO ({artigo})", flush=True)
        gravar()
        continue
    if not png:
        # o nome do arquivo esta na ficha, mas o arquivo nao existe em nenhum acervo
        fontes[chave] = {"wiki": wiki, "artigo": artigo, "arquivo": None, "pagina": None, "imagem": None}
        print(f"{chave:40s} SEM ARQUIVO {arquivo}", flush=True)
        gravar()
        continue
    nome = re.sub(r"[^a-z0-9]+", "-", chave.lower()).strip("-") + "." + extensao
    open(os.path.join(destino, nome), "wb").write(png)
    fontes[chave] = {"wiki": wiki, "artigo": artigo, "arquivo": arquivo, "pagina": pagina, "imagem": nome}
    print(f"{chave:40s} {arquivo}", flush=True)
    gravar()
print(f"LOTE: {feitos_no_lote} clubes tentados", flush=True)
sys.exit(0 if feitos_no_lote else SEM_PENDENTES)
