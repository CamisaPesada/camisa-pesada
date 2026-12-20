# Lado de campo dos jogadores reais (esquerda, direita ou os dois): relê o artigo de cada
# jogador da base que tem artigo na Wikipedia e guarda o texto cru da posicao da ficha (com o
# alvo dos links, onde a Wikipedia em espanhol costuma dizer o lado) e o paragrafo de abertura.
# Textos da Wikipedia: licenca CC BY-SA 4.0. Nada e interpretado aqui; o montador
# ferramentas/montarLadosReais.ts decide o lado.
# O artigo que nao existe na Wikipedia em espanhol (elenco brasileiro com link vermelho) e
# procurado com o mesmo titulo na Wikipedia em portugues. Se o arquivo de saida ja existe, so
# busca o que falta (retomar depois de uma queda).
# Depois le a Wikipedia em ingles: o titulo em ingles vem do link entre idiomas do artigo pt/es
# (nunca por busca de nome, para nao pegar um homonimo) e fica guardado em "en" pelo titulo original.
# Uso: python3 -I coletar_lados.py <src/dados/baseReal.json> <arquivo de saida .json> [--so-ingles]
import json, os, re, sys, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coletar_artigos import REF, UA, exportar, parametros, pedir, CAMPOS_INFOBOX

def posicao_en(texto):
    campos = parametros(texto[:12000], r"[^|=\n{}\[\]]+?")
    return re.sub(REF, "", campos.get("position", "") or campos.get("positions", ""), flags=re.S).strip()

def titulos_em_ingles(wiki, titulos):
    """{titulo pt/es: titulo en} pelos links entre idiomas (50 por pedido, seguindo redirecionamentos)."""
    saida = {}
    titulos = sorted(titulos)
    for i in range(0, len(titulos), 50):
        lote = titulos[i:i + 50]
        url = f"https://{wiki}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(
            {"action": "query", "prop": "langlinks", "lllang": "en", "lllimit": "max", "redirects": "1", "format": "json", "titles": "|".join(lote)})
        resposta = pedir(urllib.request.Request(url, headers={"User-Agent": UA}))
        if not resposta: continue
        q = json.loads(resposta).get("query", {})
        volta = {t: t for t in lote}
        for m in q.get("normalized", []) + q.get("redirects", []):
            volta[m["to"]] = volta.get(m["from"], m["from"])
        for pg in q.get("pages", {}).values():
            for ll in pg.get("langlinks", []):
                saida[volta.get(pg["title"], pg["title"])] = ll["*"]
        print(f"  {wiki}->en: lote {i // 50 + 1} ({len(saida)} titulos)", flush=True)
    return saida

def abertura(texto):
    """Primeiro paragrafo de texto corrido (comeca com o nome em negrito), sem referencias."""
    m = re.search(r"^'''.*$", texto, re.M)
    if not m: return ""
    return re.sub(r"\s+", " ", re.sub(REF, "", m.group(0), flags=re.S))[:1200]

def posicao(wiki, texto):
    campos = parametros(texto[:12000], r"[^|=\n{}\[\]]+?")
    for g in CAMPOS_INFOBOX[wiki]["posição" if wiki == "pt" else "posición"]:
        achado = re.sub(REF, "", campos.get(g, ""), flags=re.S).strip()
        if achado: return achado
    return ""

if __name__ == "__main__":
    base = json.load(open(sys.argv[1]))["jogadores"]
    pedidos = {"pt": set(), "es": set()}
    for j in base:
        if j.get("artigo"):
            pedidos["pt" if j["fonte"] == "wikipedia-pt" else "es"].add(j["artigo"])
    saida = json.load(open(sys.argv[2])) if os.path.exists(sys.argv[2]) else {"pt": {}, "es": {}}
    def ler(wiki, titulos):
        faltam = sorted(t for t in titulos if t not in saida[wiki])
        for titulo, texto in exportar(wiki, faltam).items():
            saida[wiki][titulo] = {"posicao": posicao(wiki, texto), "abertura": abertura(texto)}
    if "--so-ingles" not in sys.argv:
        ler("pt", pedidos["pt"])
        ler("es", pedidos["es"])
        ler("pt", {t for t in pedidos["es"] if t not in saida["es"]})
    # Wikipedia em ingles, pelo titulo que achou o artigo (pt ou es)
    saida.setdefault("en", {})
    for wiki in ("pt", "es"):
        faltam = sorted(t for t in saida[wiki] if t not in saida["en"])
        ingles = titulos_em_ingles(wiki, faltam)
        textos = exportar("en", sorted(set(ingles.values())))
        for original, titulo in ingles.items():
            if titulo in textos:
                saida["en"][original] = {"titulo": titulo, "posicao": posicao_en(textos[titulo]), "abertura": abertura(textos[titulo])}
    json.dump(saida, open(sys.argv[2], "w"), ensure_ascii=False, indent=1, sort_keys=True)
    print("artigos em ingles:", len(saida["en"]))
    achados = sum(1 for w in ("pt", "es") for t in pedidos[w] if t in saida["es"] or t in saida["pt"])
    print("artigos lidos:", achados, "de", len(pedidos["pt"]) + len(pedidos["es"]))
