# Refinamento da base real: relê as paginas de elenco guardando o artigo de cada jogador e
# le os artigos (posicao, pe, nascimento, nacionalidade, altura) pela pagina de exportacao
# da Wikipedia (varios artigos por pedido). Textos da Wikipedia: licenca CC BY-SA 4.0.
# Uso: python3 -I coletar_artigos.py <pasta dados/coleta> <pasta de saida>
import html, json, re, sys, time, urllib.parse, urllib.request
UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
PAUSA, LOTE = 4, 50
REF = r"<ref[^>]*/>|<ref[^>]*>.*?(?:</ref>|$)"
REDIRECIONA = r"\s*#(?:REDIRECCI[OÓ]N|REDIRECIONAMENTO|REDIRECT)\s*\[\[([^\]#|]+)"

def pedir(req):
    for tentativa in range(5):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(30 * (tentativa + 1))
        except Exception:
            time.sleep(15 * (tentativa + 1))
    return None

def bruto(wiki, titulo):
    url = f"https://{wiki}.wikipedia.org/w/index.php?title=" + urllib.parse.quote(titulo.replace(" ", "_")) + "&action=raw"
    for _ in range(3):
        t = pedir(urllib.request.Request(url, headers={"User-Agent": UA}))
        if t is None: return None
        m = re.match(REDIRECIONA, t, re.I)
        if not m: return t
        url = f"https://{wiki}.wikipedia.org/w/index.php?title=" + urllib.parse.quote(m.group(1).strip().replace(" ", "_")) + "&action=raw"
    return None

def valor(texto, inicio):
    """Valor de um parametro de predefinicao a partir de `inicio`: vai ate a 1a barra "|", quebra
    de linha ou fecho "}}" que esteja fora de qualquer [[...]] ou {{...}} (os modelos vem aninhados)."""
    prof, i = 0, inicio
    while i < len(texto):
        par = texto[i:i + 2]
        if par in ("[[", "{{"):
            prof += 1; i += 2; continue
        if par in ("]]", "}}"):
            if prof == 0: break
            prof -= 1; i += 2; continue
        if prof == 0 and texto[i] in "|\n": break
        i += 1
    return texto[inicio:i].strip()

def parametros(texto, padrao):
    """{chave em minusculas: valor} dos parametros cujo nome casa com `padrao`."""
    saida = {}
    for m in re.finditer(r"\|\s*(" + padrao + r")\s*=", texto):
        chave = m.group(1).strip().lower()
        if chave not in saida: saida[chave] = valor(texto, m.end())
    return saida

IMAGEM = r"\[\[\s*(?:Imagem|Ficheiro|Arquivo|File|Image|Archivo)\s*:[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]"
MANTER_CONTEUDO = {"nowrap", "nobr", "small", "sm", "texto pequeno"}
MODELOS_BANDEIRA = {"bandeira", "band", "flagicon", "bandera", "bandera2", "flag"}

def alvo_e_texto(v):
    """Desmonta o valor de um campo de nome em
    {"artigo", "nome", "completo" (2o texto do modelo Tooltip), "nac" (bandeira {{BRAb}} ou {{bandeira|BRA}})}."""
    v = re.sub(REF, "", v or "", flags=re.S)
    v = re.sub(IMAGEM, "", v, flags=re.I)
    saida = {"artigo": None, "nome": "", "completo": None, "nac": None}
    while True:
        m = re.search(r"\{\{([^{}]*)\}\}", v)
        if not m: break
        partes = [x.strip() for x in m.group(1).split("|")]
        nome = partes[0].lower()
        troca = ""
        if nome in ("tooltip", "dica") and len(partes) > 1:
            troca = partes[1]
            if len(partes) > 2 and partes[2]: saida["completo"] = partes[2]
        elif nome in MANTER_CONTEUDO and len(partes) > 1:
            troca = partes[1]
        elif re.fullmatch(r"[A-Z]{3}[bnf]?", partes[0]):
            saida["nac"] = saida["nac"] or partes[0][:3]
        elif nome in MODELOS_BANDEIRA and len(partes) > 1:
            saida["nac"] = saida["nac"] or partes[1]
        v = v[:m.start()] + troca + v[m.end():]
    m = re.search(r"\[\[([^\]|]+)\|([^\]]+)\]\]", v)
    if m:
        saida["artigo"], nome = m.group(1).strip(), m.group(2)
    else:
        m = re.search(r"\[\[([^\]|]+)\]\]", v)
        if m: saida["artigo"], nome = m.group(1).strip(), m.group(1)
        else: nome = v
    nome = re.sub(r"'{2,}|<[^>]+>|[\[\]{}]|[¹²³⁰-⁹]", "", nome)
    saida["nome"] = re.sub(r"\s+", " ", nome).strip()
    return saida

def jogadores_pt(texto):
    campos = parametros(texto, r"c\d+_j\d+_[a-z]+")
    lista = []
    for chave in sorted({k.rsplit("_", 1)[0] for k in campos}, key=lambda k: [int(x) for x in re.findall(r"\d+", k)]):
        n = alvo_e_texto(campos.get(chave + "_nome", ""))
        if not n["nome"]: continue
        lista.append({"num": alvo_e_texto(campos.get(chave + "_num", ""))["nome"], "pos": alvo_e_texto(campos.get(chave + "_pos", ""))["nome"],
                      "nome": n["nome"], "artigo": n["artigo"], "completo": n["completo"], "nac": n["nac"]})
    return lista

def fecho(texto, inicio):
    """Posicao logo apos o "}}" que fecha o modelo aberto antes de `inicio`."""
    prof, i = 1, inicio
    while i < len(texto) and prof:
        if texto.startswith("{{", i): prof += 1; i += 2
        elif texto.startswith("}}", i): prof -= 1; i += 2
        else: i += 1
    return i

def jogadores_es(texto):
    lista = []
    for m in re.finditer(r"\{\{\s*Jugador de f[uú]tbol(?: con esquema)?\s*\|", texto):
        b = "|" + texto[m.end():fecho(texto, m.end()) - 2]
        campos = parametros(b, r"[a-zA-Zñúóé ]+?")
        def campo(*nomes):
            for n in nomes:
                if campos.get(n): return campos[n]
            return ""
        n = alvo_e_texto(campo("nombre", "name"))
        if not n["nome"]: continue
        nasc = re.search(r"\{\{\s*edad\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d{4})", b, re.I)
        nac = alvo_e_texto(campo("nac", "nat", "nacionalidad"))
        lista.append({"num": alvo_e_texto(campo("num", "no", "número"))["nome"], "pos": alvo_e_texto(campo("pos", "posición"))["nome"],
                      "nac": nac["nac"] or nac["nome"] or n["nac"], "nome": n["nome"], "artigo": n["artigo"], "completo": n["completo"],
                      "nascimento": f"{nasc.group(3)}-{int(nasc.group(2)):02d}-{int(nasc.group(1)):02d}" if nasc else None})
    return lista

# Nome de cada campo da ficha -> grafias encontradas nas fichas da Wikipedia
CAMPOS_INFOBOX = {
    "pt": {"nome completo": ["nome completo", "nome_completo", "nomecompleto"],
           "data de nascimento": ["data de nascimento", "nascimento_data", "data_nascimento", "datadenascimento", "nascimento"],
           "nacionalidade": ["nacionalidade"], "altura": ["altura"], "pé": ["pé", "pé preferido", "pe"],
           "posição": ["posição", "posicao"]},
    "es": {"nombre completo": ["nombre completo", "nombre_completo"],
           "fecha nacimiento": ["fecha nacimiento", "fecha de nacimiento", "fecha_nacimiento", "nacimiento"],
           "nacionalidad": ["nacionalidad"], "altura": ["altura"], "posición": ["posición", "posicion"]},
}

def infobox(wiki, texto):
    """Campos crus da ficha (primeiros 12 mil caracteres do artigo) e o 1o parenteses do
    paragrafo de abertura, onde a Wikipedia costuma dar a data de nascimento."""
    campos = parametros(texto[:12000], r"[^|=\n{}\[\]]+?")
    saida = {}
    for nome, grafias in CAMPOS_INFOBOX[wiki].items():
        for g in grafias:
            achado = re.sub(REF, "", campos.get(g, ""), flags=re.S).strip()
            if achado:
                saida[nome] = achado
                break
    abertura = re.search(r"^'''.*$", texto, re.M)
    if abertura:
        p = re.search(r"\(([^()]*(?:\([^()]*\)[^()]*)*)\)", re.sub(REF, "", abertura.group(0), flags=re.S))
        if p: saida["abertura"] = p.group(1).strip()[:300]
    return saida

def exportar(wiki, titulos):
    """{titulo pedido: texto} seguindo redirecionamentos (2 rodadas)."""
    resultado, pendentes = {}, sorted(set(titulos))
    apelidos = {t: t for t in pendentes}
    for _ in range(2):
        proximos = []
        for i in range(0, len(pendentes), LOTE):
            lote = pendentes[i:i + LOTE]
            dados = urllib.parse.urlencode({"pages": "\n".join(lote), "curonly": "1", "action": "submit"}).encode()
            xml = pedir(urllib.request.Request(f"https://{wiki}.wikipedia.org/w/index.php?title=" + ("Special:Export" if wiki == "en" else "Especial:Exportar"), data=dados, headers={"User-Agent": UA}))
            if not xml: continue
            for pg in re.findall(r"<page>.*?</page>", xml, re.S):
                titulo = html.unescape(re.search(r"<title>(.*?)</title>", pg).group(1))
                texto = html.unescape((re.search(r"<text[^>]*>(.*?)</text>", pg, re.S) or re.search(r"()", "")).group(1))
                m = re.match(REDIRECIONA, texto, re.I)
                origem = apelidos.get(titulo, titulo)
                if m:
                    destino = m.group(1).strip()
                    apelidos[destino] = origem
                    proximos.append(destino)
                else:
                    resultado[origem] = texto
            print(f"  {wiki}: lote {i // LOTE + 1} ({len(resultado)} artigos lidos)", flush=True)
        pendentes = sorted(set(proximos))
        if not pendentes: break
    return resultado

if __name__ == "__main__":
    ENTRADA, SAIDA = sys.argv[1], sys.argv[2]

    # 1) Brasileiros da Wikipedia em portugues e em espanhol
    brasileiros = json.load(open(f"{ENTRADA}/elencos_brasileiros.json"))
    for c in brasileiros:
        if not c["fonte"] or c["fonte"] == "Predefinição:Elenco de Futebol": continue
        if c["fonte"].startswith("es.wikipedia: "):
            texto, lista = bruto("es", c["fonte"][len("es.wikipedia: "):]), None
            if texto: lista = jogadores_es(texto)
            c["wiki"] = "es"
        else:
            texto, lista = bruto("pt", c["fonte"]), None
            if texto: lista = jogadores_pt(texto)
            c["wiki"] = "pt"
        if lista: c["jogadores"] = lista
        print(f'{c["serie"]} {c["clube"]:22s} {len(c["jogadores"]):3d} ({c.get("wiki")})', flush=True)
    json.dump(brasileiros, open(f"{SAIDA}/elencos_brasileiros.json", "w"), ensure_ascii=False, indent=1)

    # 2) Estrangeiros (Wikipedia em espanhol), guardando o artigo de cada jogador
    estrangeiros = json.load(open(f"{ENTRADA}/elencos_estrangeiros.json"))
    for c in estrangeiros:
        if not c["fonte"]: continue
        texto = bruto("es", c["fonte"])
        if texto:
            lista = jogadores_es(texto)
            if lista: c["jogadores"] = lista
        print(f'{c["pais"]} {c["clube"]:22s} {len(c["jogadores"]):3d}', flush=True)
    json.dump(estrangeiros, open(f"{SAIDA}/elencos_estrangeiros.json", "w"), ensure_ascii=False, indent=1)

    # 3) Artigos dos jogadores
    for wiki in ("pt", "es"):
        titulos = [j["artigo"] for c in brasileiros if c.get("wiki") == wiki for j in c["jogadores"] if j.get("artigo")]
        if wiki == "es": titulos += [j["artigo"] for c in estrangeiros for j in c["jogadores"] if j.get("artigo")]
        textos = exportar(wiki, titulos)
        fichas = {t: infobox(wiki, x) for t, x in sorted(textos.items())}
        json.dump(fichas, open(f"{SAIDA}/artigos_{wiki}.json", "w"), ensure_ascii=False, indent=1)
        print(f"{wiki}: {len(fichas)} fichas de {len(set(titulos))} artigos", flush=True)
    print("FIM", flush=True)
