# Elencos pelas escalacoes oficiais da CBF (sumulas dos ultimos jogos de 2026).
import collections, json, re, time, urllib.request
UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
BASE = "https://www.cbf.com.br/futebol-brasileiro"
PAUSA, ULTIMOS_JOGOS = 2.5, 15

# clube do jogo -> (serie da CBF em 2026, trecho do nome na lista de times da CBF)
ALVOS = {
    "Maringá": ("serie-c", ["Maringá FC SAF - PR"]), "Santa Cruz": ("serie-c", ["Santa Cruz - PE"]),
    "Inter de Limeira": ("serie-c", ["Inter de Limeira - SP"]), "São Bernardo": ("serie-b", ["São Bernardo SAF - SP"]),
    "Athletic-MG": ("serie-b", ["Athletic SAF - MG"]), "Náutico": ("serie-b", ["Náutico - PE"]),
    "ABC": ("serie-d", ["Abc F. C. - RN"]), "Anápolis": ("serie-c", ["Anápolis - GO"]), "ASA": ("serie-d", ["Asa - AL"]),
    "Barra-SC": ("serie-c", ["Barra Futebol Clube - SC"]), "Botafogo-PB": ("serie-c", ["Botafogo Pb Saf - PB"]),
    "Figueirense": ("serie-c", ["Figueirense - SC"]), "Floresta": ("serie-c", ["Floresta - CE"]), "Gama": ("serie-d", ["Gama - DF"]),
    "Goiatuba": ("serie-d", ["Goiatuba - GO"]), "Guarani": ("serie-c", ["Guarani - SP"]),
    "Ituano": ("serie-c", ["Ituano - SP", "ITUANO FC SAF - SP"]), "Maranhão": ("serie-c", ["Maranhão - MA"]),
    "Nacional-AM": ("serie-d", ["Nacional - AM"]), "Uberlândia": ("serie-d", ["Uberlândia Saf - MG"]), "Ypiranga-RS": ("serie-c", ["Ypiranga - RS"]),
}
# Numero de titular mais usado -> posicao estimada (convencao brasileira de 1 a 11)
POS_POR_NUMERO = {1: "GOL", 2: "LAT", 3: "ZAG", 4: "ZAG", 5: "VOL", 6: "LAT", 7: "ATA", 8: "MEI", 9: "ATA", 10: "MEI", 11: "ATA"}

def baixar(url):
    for tentativa in range(4):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                return r.read().decode("utf-8")
        except Exception:
            time.sleep(10 * (tentativa + 1))
    return None

def dados(html):
    return "".join(json.loads('"' + c + '"') for c in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S))

times = json.load(open("times.json"))
resultado = []
for clube, (serie, nomes) in ALVOS.items():
    ids = [i for i, n in times[serie].items() if n in nomes]
    jogos = {}
    for tid in ids:
        h = baixar(f"{BASE}/times/campeonato-brasileiro/{serie}/2026/{tid}")
        if not h: continue
        for jid, dia, mes, ano in re.findall(r'"id_jogo":"(\d+)","num_jogo":"\d+","rodada":"\d+"[^\[]*?"data":" ?(\d{2})/(\d{2})/(\d{4})"', dados(h)):
            jogos[jid] = (f"{ano}-{mes}-{dia}", tid)
    escolhidos = sorted(jogos.items(), key=lambda x: x[1][0], reverse=True)[:ULTIMOS_JOGOS]
    atletas = {}
    lidos = 0
    for jid, (dia, tid) in escolhidos:
        h = baixar(f"{BASE}/jogos/campeonato-brasileiro/{serie}/2026/{jid}")
        if not h: continue
        for time_id, arr in re.findall(r'\{"id":"(\d+)","nome":"[^"]*","url_escudo":"[^"]*","gols":"[^"]*","panaltis":"[^"]*","atletas":(\[[^\[\]]*\])', dados(h)):
            if time_id not in ids: continue
            lidos += 1
            for a in json.loads(arr):
                nome = re.sub(r"^\d+\s*-\s*", "", a.get("nome", "")).strip()
                apelido = re.sub(r"^\d+\s*-\s*", "", a.get("apelido", "")).strip()
                x = atletas.setdefault(a["id"], {"cbf_id": a["id"], "nome": nome, "apelido": apelido, "jogos": 0, "titular": 0,
                                                 "goleiro": False, "numeros_titular": collections.Counter(), "ultimo_jogo": dia})
                x["jogos"] += 1
                x["goleiro"] = x["goleiro"] or a.get("goleiro") == "true"
                if a.get("entrou_jogando") == "true":
                    x["titular"] += 1
                    if a.get("numero_camisa", "").isdigit(): x["numeros_titular"][int(a["numero_camisa"])] += 1
            break
    jogadores = []
    for x in atletas.values():
        num = x["numeros_titular"].most_common(1)[0][0] if x["numeros_titular"] else None
        pos = "GOL" if x["goleiro"] else POS_POR_NUMERO.get(num) if num else None
        jogadores.append({**{k: v for k, v in x.items() if k != "numeros_titular"}, "numero_titular_mais_usado": num,
                          "pos": pos, "pos_estimada": not x["goleiro"]})
    jogadores.sort(key=lambda j: (-j["titular"], -j["jogos"]))
    resultado.append({"clube": clube, "serie_cbf_2026": serie, "cbf_ids": ids, "jogos_lidos": lidos, "jogadores": jogadores})
    sem_pos = sum(1 for j in jogadores if not j["pos"])
    print(f"{clube:18s} ids={ids} jogos={lidos:2d} atletas={len(jogadores):3d} sem_posicao={sem_pos}", flush=True)
    json.dump(resultado, open("elencos_cbf.json", "w"), ensure_ascii=False, indent=1)
print("FIM", flush=True)
