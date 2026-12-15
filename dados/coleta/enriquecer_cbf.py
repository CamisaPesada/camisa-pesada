# Completa cada atleta com data de nascimento, clube atual e numeros de 2026 (pagina do atleta na CBF).
import json, re, time, urllib.error, urllib.request
UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
PAUSA = 1.5

def baixar(url):
    for tentativa in range(4):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                return r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            return None  # pagina com erro no proprio site da CBF: o erro se repete, nao adianta tentar de novo
            time.sleep(5)
        except Exception:
            time.sleep(10 * (tentativa + 1))
    return None

def dados(html):
    return "".join(json.loads('"' + c + '"') for c in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html, re.S))

clubes = json.load(open("elencos_cbf.json"))
for c in clubes:
    for j in c["jogadores"]:
        if "nascimento" in j: continue
        h = baixar(f"https://www.cbf.com.br/futebol-brasileiro/atletas/campeonato-brasileiro/{c['serie_cbf_2026']}/2026/{j['cbf_id']}")
        j["nascimento"] = j["clube_atual_id"] = j["clube_atual"] = None
        if h:
            d = dados(h)
            m = re.search(r'"atleta_data_nascimento":"(\d{2})/(\d{2})/(\d{4})"', d)
            if m: j["nascimento"] = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
            m = re.search(r'"atleta_time_atual":\{"time_id":"(\d+)","time_nome":"[^"]*","time_nome_popular":"([^"]*)"', d)
            if m: j["clube_atual_id"], j["clube_atual"] = m.group(1), m.group(2)
            t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
            t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t))
            m = re.search(r"(\d+) Partidas (\d+) Gol", t)
            if m: j["partidas_ano"], j["gols_ano"] = int(m.group(1)), int(m.group(2))
        j["no_clube"] = j["clube_atual_id"] in c["cbf_ids"] if j["clube_atual_id"] else None
    fora = sum(1 for j in c["jogadores"] if j["no_clube"] is False)
    print(f'{c["clube"]:18s} atletas={len(c["jogadores"])} sairam={fora} sem_nasc={sum(1 for j in c["jogadores"] if not j["nascimento"])}', flush=True)
    json.dump(clubes, open("elencos_cbf.json", "w"), ensure_ascii=False, indent=1)
print("FIM", flush=True)
