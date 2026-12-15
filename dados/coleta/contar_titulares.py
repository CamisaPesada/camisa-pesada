# Quantas vezes cada atleta entrou jogando nos ultimos 15 jogos de 2026 (sumulas da CBF), para
# os 64 clubes brasileiros da base. Decide quem e titular ("destaque") quando o patch do Brasfoot
# marca titular demais (ou de menos) num clube: a CBF e o juiz (Secao 9 do CLAUDE.md).
# Uso: python3 -I contar_titulares.py <saida titulares_2026.json>
import json, re, sys, time, urllib.request
UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
BASE = "https://www.cbf.com.br/futebol-brasileiro"
PAUSA, ULTIMOS_JOGOS = 2.5, 15

# clube da base -> (serie que disputou em 2026, ids do time na CBF)
ALVOS = {
    "Flamengo": ("serie-a", ["20016"]),
    "Palmeiras": ("serie-a", ["20002"]),
    "Cruzeiro": ("serie-a", ["59849"]),
    "Fluminense": ("serie-a", ["20014"]),
    "Santos": ("serie-a", ["20008"]),
    "Red Bull Bragantino": ("serie-a", ["20007"]),
    "Vasco da Gama": ("serie-a", ["60646"]),
    "Atlético-MG": ("serie-a", ["62194"]),
    "São Paulo": ("serie-a", ["20005"]),
    "Corinthians": ("serie-a", ["20001"]),
    "Mirassol": ("serie-a", ["20385"]),
    "Athletico-PR": ("serie-a", ["20052"]),
    "Coritiba": ("serie-a", ["61590"]),
    "Grêmio": ("serie-a", ["20013"]),
    "Bahia": ("serie-a", ["61377"]),
    "Vitória": ("serie-a", ["20018"]),
    "Novorizontino": ("serie-b", ["31514"]),
    "Juventude": ("serie-b", ["20027"]),
    "Vila Nova": ("serie-b", ["20079"]),
    "Fortaleza": ("serie-b", ["63238"]),
    "Botafogo": ("serie-a", ["60175"]),
    "Internacional": ("serie-a", ["20011"]),
    "Remo": ("serie-a", ["20022"]),
    "Chapecoense": ("serie-a", ["20086"]),
    "Maringá": ("serie-c", ["21918"]),
    "Santa Cruz": ("serie-c", ["20039"]),
    "Ferroviária": ("serie-c", ["20038"]),
    "Inter de Limeira": ("serie-c", ["20107"]),
    "Cuiabá": ("serie-b", ["20800"]),
    "Ceará": ("serie-b", ["20031"]),
    "Criciúma": ("serie-b", ["20019"]),
    "Atlético-GO": ("serie-b", ["62261"]),
    "CRB": ("serie-b", ["20032"]),
    "Goiás": ("serie-b", ["20028"]),
    "Sport": ("serie-b", ["20010"]),
    "Operário-PR": ("serie-b", ["20106"]),
    "São Bernardo": ("serie-b", ["31790"]),
    "Botafogo-SP": ("serie-b", ["56654"]),
    "Athletic-MG": ("serie-b", ["59896"]),
    "Náutico": ("serie-b", ["20023"]),
    "ABC": ("serie-d", ["20042"]),
    "América-MG": ("serie-b", ["59897"]),
    "Anápolis": ("serie-c", ["20164"]),
    "ASA": ("serie-d", ["20108"]),
    "Avaí": ("serie-b", ["20058"]),
    "Amazonas": ("serie-c", ["64052"]),
    "Barra-SC": ("serie-c", ["40387"]),
    "Botafogo-PB": ("serie-c", ["63524"]),
    "Brusque": ("serie-c", ["63843"]),
    "Caxias": ("serie-c", ["20062"]),
    "Figueirense": ("serie-c", ["59879"]),
    "Floresta": ("serie-c", ["35322"]),
    "Gama": ("serie-d", ["20098"]),
    "Goiatuba": ("serie-d", ["20101"]),
    "Guarani": ("serie-c", ["20024"]),
    "Ituano": ("serie-c", ["20281", "64742"]),
    "Londrina": ("serie-b", ["62726"]),
    "Maranhão": ("serie-c", ["20043"]),
    "Nacional-AM": ("serie-d", ["20050"]),
    "Paysandu": ("serie-c", ["20017"]),
    "Ponte Preta": ("serie-b", ["20037"]),
    "Uberlândia": ("serie-d", ["64223"]),
    "Volta Redonda": ("serie-c", ["20065"]),
    "Ypiranga-RS": ("serie-c", ["20379"]),
}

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

saida = sys.argv[1]
resultado = {}
for clube, (serie, ids) in ALVOS.items():
    jogos = {}
    for tid in ids:
        h = baixar(f"{BASE}/times/campeonato-brasileiro/{serie}/2026/{tid}")
        if not h: continue
        for jid, dia, mes, ano in re.findall(r'"id_jogo":"(\d+)","num_jogo":"\d+","rodada":"\d+"[^\[]*?"data":" ?(\d{2})/(\d{2})/(\d{4})"', dados(h)):
            jogos[jid] = f"{ano}-{mes}-{dia}"
    escolhidos = sorted(jogos.items(), key=lambda x: x[1], reverse=True)[:ULTIMOS_JOGOS]
    atletas, lidos = {}, 0
    for jid, dia in escolhidos:
        h = baixar(f"{BASE}/jogos/campeonato-brasileiro/{serie}/2026/{jid}")
        if not h: continue
        for time_id, arr in re.findall(r'\{"id":"(\d+)","nome":"[^"]*","url_escudo":"[^"]*","gols":"[^"]*","panaltis":"[^"]*","atletas":(\[[^\[\]]*\])', dados(h)):
            if time_id not in ids: continue
            lidos += 1
            for a in json.loads(arr):
                x = atletas.setdefault(a["id"], {"nome": re.sub(r"^\d+\s*-\s*", "", a.get("nome", "")).strip(),
                                                 "apelido": re.sub(r"^\d+\s*-\s*", "", a.get("apelido", "")).strip(), "jogos": 0, "titular": 0})
                x["jogos"] += 1
                if a.get("entrou_jogando") == "true": x["titular"] += 1
            break
    resultado[clube] = {"jogos_lidos": lidos, "atletas": sorted(atletas.values(), key=lambda a: (-a["titular"], -a["jogos"], a["nome"]))}
    print(f"{clube:18s} jogos={lidos:2d} atletas={len(atletas):3d}", flush=True)
    json.dump(resultado, open(saida, "w"), ensure_ascii=False, indent=1)
print("FIM", flush=True)
