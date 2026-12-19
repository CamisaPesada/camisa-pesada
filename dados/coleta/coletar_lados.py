# Lado de campo dos jogadores reais (esquerda, direita ou os dois): relê o artigo de cada
# jogador da base que tem artigo na Wikipedia e guarda o texto cru da posicao da ficha (com o
# alvo dos links, onde a Wikipedia em espanhol costuma dizer o lado) e o paragrafo de abertura.
# Textos da Wikipedia: licenca CC BY-SA 4.0. Nada e interpretado aqui; o montador
# ferramentas/montarLadosReais.ts decide o lado.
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
    saida = {"pt": {}, "es": {}}
    for wiki in ("pt", "es"):
        for titulo, texto in exportar(wiki, sorted(pedidos[wiki])).items():
            saida[wiki][titulo] = {"posicao": posicao(wiki, texto), "abertura": abertura(texto)}
    json.dump(saida, open(sys.argv[2], "w"), ensure_ascii=False, indent=1, sort_keys=True)
    print("artigos lidos:", {w: len(v) for w, v in saida.items()}, "de", {w: len(v) for w, v in pedidos.items()})
