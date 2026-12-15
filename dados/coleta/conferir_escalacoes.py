# Quem entrou em campo nos ultimos 10 jogos de 2026 (sumulas da CBF), por clube. Serve de juiz
# para decidir qual elenco esta atual quando a Wikipedia e o patch do Brasfoot discordam.
import json, re, sys, time, urllib.request
UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
BASE = "https://www.cbf.com.br/futebol-brasileiro"
# Uso: python3 -I conferir_escalacoes.py <times_cbf_2026.json> <saida escalacoes_2026.json>
TIMES = json.load(open(sys.argv[1])); SAIDA = sys.argv[2]
# Clubes cuja pagina da Wikipedia pode estar velha e que jogaram as Series B ou C de 2026
# (Juventude e Sport entram como controle: pagina em portugues atualizada em 2026).
ALVOS = {"América-MG": ("serie-b", "América - MG"), "Atlético-GO": ("serie-b", "Atlético Goianiense Saf - GO"), "Avaí": ("serie-b", "Avaí - SC"),
 "Botafogo-SP": ("serie-b", "Botafogo - SP"), "Ceará": ("serie-b", "Ceará - CE"), "Criciúma": ("serie-b", "Criciúma - SC"), "Cuiabá": ("serie-b", "Cuiabá - MT"),
 "Fortaleza": ("serie-b", "Fortaleza SAF - CE"), "Goiás": ("serie-b", "Goiás - GO"), "Novorizontino": ("serie-b", "Gremio Novorizontino - Saf - SP"),
 "Londrina": ("serie-b", "Londrina SAF - PR"), "Operário-PR": ("serie-b", "Operário - PR"), "Ponte Preta": ("serie-b", "Ponte Preta - SP"),
 "Vila Nova": ("serie-b", "Vila Nova - GO"), "Amazonas": ("serie-c", "Amazonas SAF - AM"), "Brusque": ("serie-c", "Brusque - SC"),
 "Caxias": ("serie-c", "Caxias - RS"), "Ferroviária": ("serie-c", "Ferroviária - SP"), "Volta Redonda": ("serie-c", "Voltaço - RJ"),
 "Juventude": ("serie-b", "Juventude - RS"), "Sport": ("serie-b", "Sport Recife - PE")}
def baixar(url):
    for t in range(3):
        time.sleep(2.5)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r: return r.read().decode()
        except urllib.error.HTTPError: return None
        except Exception: time.sleep(10)
    return None
def dados(h): return "".join(json.loads('"' + c + '"') for c in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', h, re.S))
saida = {}
for clube, (serie, nome) in ALVOS.items():
    ids = [i for i, n in TIMES[serie].items() if n == nome]
    jogos = {}
    for tid in ids:
        h = baixar(f"{BASE}/times/campeonato-brasileiro/{serie}/2026/{tid}")
        if not h: continue
        for jid, d, m, a in re.findall(r'"id_jogo":"(\d+)","num_jogo":"\d+","rodada":"\d+"[^\[]*?"data":" ?(\d{2})/(\d{2})/(\d{4})"', dados(h)):
            jogos[jid] = f"{a}-{m}-{d}"
    nomes = {}
    for jid, dia in sorted(jogos.items(), key=lambda x: x[1], reverse=True)[:10]:
        h = baixar(f"{BASE}/jogos/campeonato-brasileiro/{serie}/2026/{jid}")
        if not h: continue
        for time_id, arr in re.findall(r'\{"id":"(\d+)","nome":"[^"]*","url_escudo":"[^"]*","gols":"[^"]*","panaltis":"[^"]*","atletas":(\[[^\[\]]*\])', dados(h)):
            if time_id not in ids: continue
            for a in json.loads(arr):
                nomes[a["id"]] = {"nome": re.sub(r"^\d+\s*-\s*", "", a.get("nome", "")).strip(), "apelido": re.sub(r"^\d+\s*-\s*", "", a.get("apelido", "")).strip(), "ultimo": dia}
    saida[clube] = list(nomes.values())
    print(f"{clube:15s} jogos={len(jogos)} atletas={len(nomes)}", flush=True)
    json.dump(saida, open(SAIDA, "w"), ensure_ascii=False, indent=1)
print("FIM", flush=True)
