# Coleta elencos de clubes estrangeiros na Wikipedia em espanhol (licenca CC BY-SA 4.0).
import json, re, sys, time, urllib.parse, urllib.request
UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
PAUSA = 4

def baixar(titulo):
    url = "https://es.wikipedia.org/w/index.php?title=" + urllib.parse.quote(titulo.replace(" ", "_")) + "&action=raw"
    for tentativa in range(4):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                return r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if e.code == 429: time.sleep(30 * (tentativa + 1)); continue
            raise
    return None

def seguir(titulo):
    for _ in range(3):
        t = baixar(titulo)
        if t is None: return titulo, None
        m = re.match(r"\s*#(?:REDIRECCI[OÓ]N|REDIRECT)\s*\[\[([^\]#|]+)", t, re.I)
        if not m: return titulo, t
        titulo = m.group(1).strip()
    return titulo, None

def campo(bloco, *nomes):
    m = re.search(r"\|\s*(?:" + "|".join(nomes) + r")\s*=\s*((?:\{\{[^{}]*\}\}|\[\[[^\]]*\]\]|[^|{}\[\]])*)", bloco)
    return m.group(1).strip() if m else ""

def limpar(v):
    m = re.search(r"\[\[([^\]|]+)\|([^\]]+)\]\]", v)
    if m: return m.group(2).strip()
    m = re.search(r"\[\[([^\]]+)\]\]", v)
    if m: return m.group(1).strip()
    return re.sub(r"\{\{[^}]*\}\}|'''?|<[^>]+>|[¹²³⁰-⁹]", "", v).strip()

def jogadores(texto):
    lista = []
    for m in re.finditer(r"\{\{\s*Jugador de f[uú]tbol(?: con esquema)?\s*\|((?:\{\{[^{}]*\}\}|[^{}])*)\}\}", texto):
        b = "|" + m.group(1)
        nasc = re.search(r"\{\{\s*edad\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d{4})", b, re.I)
        lista.append({
            "num": limpar(campo(b, "num", "no", "número")), "pos": limpar(campo(b, "pos", "posición")), "nac": limpar(campo(b, "nac", "nat", "nacionalidad")),
            "nome": limpar(campo(b, "nombre", "name")),
            "nascimento": f"{nasc.group(3)}-{int(nasc.group(2)):02d}-{int(nasc.group(1)):02d}" if nasc else None,
        })
    return [j for j in lista if j["nome"]]

clubes = {}
SAIDA = "elencos_estrangeiros.json"
if len(sys.argv) > 2:
    # Modo lista: argv[1] = JSON [{pais, clube, artigo, ...}], argv[2] = arquivo de saida
    for c in json.load(open(sys.argv[1])):
        clubes[c["artigo"]] = dict(c)
    SAIDA = sys.argv[2]
else:
    for copa, lista in json.load(open("participantes.json")).items():
        for c in lista:
            if c["pais"] == "BRA": continue
            clubes.setdefault(c["artigo"], {"pais": c["pais"], "clube": c["nome"], "artigo": c["artigo"], "copas": []})["copas"].append(copa)

resultado = []
for item in clubes.values():
    item.update({"jogadores": [], "fonte": None, "erro": None})
    try:
        titulo, texto = seguir(item["artigo"])
        if texto is None:
            item["erro"] = "pagina nao encontrada"
        else:
            lista, fonte = jogadores(texto), titulo
            if not lista:
                for alvo in list(dict.fromkeys(re.findall(r"\{\{\s*(?:Extracto|Transcluir)\s*\|\s*([^|}]+)", texto)))[:3]:
                    _, t2 = seguir(alvo.strip())
                    if t2 and jogadores(t2): lista, fonte = jogadores(t2), alvo.strip(); break
            if not lista:
                for n in list(dict.fromkeys(re.findall(r"\{\{\s*((?:Plantilla|Equipo)[^{}|\n]*?)\s*(?:\||\}\})", texto)))[:3]:
                    if n.lower().startswith(("equipo de fútbol inicio", "equipo de fútbol fin", "equipo de futbol")): continue
                    _, t2 = seguir("Plantilla:" + n)
                    if t2 and jogadores(t2): lista, fonte = jogadores(t2), "Plantilla:" + n; break
            item["jogadores"], item["fonte"] = lista, fonte
            if not lista: item["erro"] = "elenco nao encontrado"
    except Exception as e:
        item["erro"] = repr(e)
    resultado.append(item)
    print(f'{item["pais"]} {item["clube"]:28s} {len(item["jogadores"]):3d}  {item["erro"] or ""}', flush=True)
    json.dump(resultado, open(SAIDA, "w"), ensure_ascii=False, indent=1)
