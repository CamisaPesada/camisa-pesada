# Lado de campo dos jogadores reais (esquerda, direita ou os dois): relê o artigo de cada
# jogador da base que tem artigo na Wikipedia e guarda o texto cru da posicao da ficha (com o
# alvo dos links, onde a Wikipedia em espanhol costuma dizer o lado) e o paragrafo de abertura.
# Textos da Wikipedia: licenca CC BY-SA 4.0. Nada e interpretado aqui; o montador
# ferramentas/montarLadosReais.ts decide o lado.
# O artigo que nao existe na Wikipedia em espanhol (elenco brasileiro com link vermelho) e
# procurado com o mesmo titulo na Wikipedia em portugues. Se o arquivo de saida ja existe, so
# busca o que falta (retomar depois de uma queda).
# Uso: python3 -I coletar_lados.py <src/dados/baseReal.json> <arquivo de saida .json>
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coletar_artigos import REF, exportar, parametros, CAMPOS_INFOBOX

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
    ler("pt", pedidos["pt"])
    ler("es", pedidos["es"])
    ler("pt", {t for t in pedidos["es"] if t not in saida["es"]})
    json.dump(saida, open(sys.argv[2], "w"), ensure_ascii=False, indent=1, sort_keys=True)
    achados = sum(1 for w in ("pt", "es") for t in pedidos[w] if t in saida["es"] or t in saida["pt"])
    print("artigos lidos:", achados, "de", len(pedidos["pt"]) + len(pedidos["es"]))
