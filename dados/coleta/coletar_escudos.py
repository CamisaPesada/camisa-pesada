# Escudos dos clubes reais, para virarem pixel art (decisao do dono em 2026-12-15).
# 1) le o nome do arquivo do escudo na ficha (infobox) do artigo do clube na Wikipedia
#    (pt e depois es para os brasileiros, es e depois pt para os estrangeiros);
# 2) baixa o arquivo original de upload.wikimedia.org (SVG ou PNG) para uma pasta FORA do repositorio
#    (as imagens originais nao vao para o GitHub; so a versao 32x32 em pixel art);
# 3) grava escudos_fontes.json (clube -> arquivo da Wikipedia), para credito e para refazer.
# Uso: python3 -I coletar_escudos.py <pasta da coleta> <pasta para as imagens baixadas>
import hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
PAUSA, ESPERA_LIMITE = 2.5, 90   # a Wikipedia limita robos apressados (HTTP 429): espera e tenta de novo
CAMPOS = r"(?:imagem|img|escudo|logo|imagen principal|imagen|logo_clube)"

def baixar(url, binario=False):
    for tentativa in range(4):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                dados = r.read()
                return dados if binario else dados.decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(ESPERA_LIMITE if e.code == 429 else 5 * (tentativa + 1))
        except Exception:
            time.sleep(5 * (tentativa + 1))
    return None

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
        nome = re.sub(r"^(?:Ficheiro|Arquivo|Imagem|Archivo|Imagen|File|Image):", "", nome, flags=re.I).strip()
        if re.search(r"\.(svg|png|jpg|jpeg|gif)$", nome, re.I):
            return nome
    # Sem consulta a API (w/api.php): ela devolve HTTP 429 para robos e cada tentativa perde minutos
    return None

def original(wiki, arquivo):
    # Endereco do original pela regra da Wikimedia (md5 do nome do arquivo), sem gastar consulta a API:
    # tenta o acervo comum (commons) e depois o da Wikipedia do idioma. Devolve (bytes, pagina do arquivo).
    nome = arquivo.replace(" ", "_")
    nome = nome[0].upper() + nome[1:]
    h = hashlib.md5(nome.encode("utf-8")).hexdigest()
    for acervo in ("commons", wiki):
        dados = baixar(f"https://upload.wikimedia.org/wikipedia/{acervo}/{h[0]}/{h[:2]}/{urllib.parse.quote(nome)}", binario=True)
        if dados: return dados, f"https://{wiki}.wikipedia.org/wiki/File:{urllib.parse.quote(nome)}"
    return None, None

coleta, destino = sys.argv[1], sys.argv[2]
os.makedirs(destino, exist_ok=True)
alvos = [(c["clube"], "pt" if c.get("wiki", "pt") == "pt" else "es", c["artigo"], None) for c in json.load(open(os.path.join(coleta, "elencos_brasileiros.json")))]
alvos += [(c["clube"], "es", c["artigo"], c["pais"]) for c in json.load(open(os.path.join(coleta, "elencos_estrangeiros.json"))) if c["jogadores"]]
# Retoma de onde parou: clubes ja baixados (com a imagem ainda na pasta) nao sao pedidos de novo.
# O progresso fica na pasta das imagens (fora do repositorio); o arquivo do projeto so e gravado no fim.
saida = os.path.join(coleta, "escudos_fontes.json")
parcial = os.path.join(destino, "escudos_fontes.parcial.json")
fontes = {}
for arquivo_fontes in (saida, parcial):
    if os.path.exists(arquivo_fontes): fontes.update(json.load(open(arquivo_fontes)))
for clube, wiki, artigo, pais in alvos:
    chave = f"{pais}|{clube}" if pais else clube
    if chave in fontes and os.path.exists(os.path.join(destino, fontes[chave]["imagem"])):
        continue
    # O artigo dos brasileiros aponta para a predefinicao de elenco; o clube e o artigo principal
    artigo = re.sub(r"^(?:Predefinição|Plantilla):Elenco d[oa]s? ", "", artigo)
    # Brasileiros: primeiro a Wikipedia em portugues (a ficha em espanhol costuma puxar o escudo
    # do Wikidata, sem nome de arquivo); estrangeiros: espanhol e, se faltar, portugues
    arquivo = None
    for w in (["pt", "es"] if not pais else ["es", "pt"]):
        arquivo = arquivo_da_ficha(w, artigo)
        if arquivo:
            wiki = w
            break
    if not arquivo:
        print(f"{chave:40s} SEM ESCUDO ({artigo})", flush=True)
        continue
    png, pagina = original(wiki, arquivo)
    if not png:
        print(f"{chave:40s} FALHOU {arquivo}", flush=True)
        continue
    extensao = "svg" if arquivo.lower().endswith(".svg") else "png"
    nome = re.sub(r"[^a-z0-9]+", "-", chave.lower()).strip("-") + "." + extensao
    open(os.path.join(destino, nome), "wb").write(png)
    fontes[chave] = {"wiki": wiki, "artigo": artigo, "arquivo": arquivo, "pagina": pagina, "imagem": nome}
    print(f"{chave:40s} {arquivo}", flush=True)
    json.dump(fontes, open(parcial, "w"), ensure_ascii=False, indent=1)
json.dump(fontes, open(saida, "w"), ensure_ascii=False, indent=1)
print("FIM", flush=True)
