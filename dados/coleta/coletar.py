# Coleta os elencos atuais dos clubes na Wikipedia em portugues (licenca CC BY-SA 4.0).
import json, re, sys, time, urllib.parse, urllib.request

UA = "CamisaPesadaPesquisa/1.0 (projeto amador sem fins lucrativos; github.com/CamisaPesada)"
SAIDA = sys.argv[1]
PAUSA = 4

CLUBES = [
  ("A","Flamengo","RJ","Clube de Regatas do Flamengo"),
  ("A","Palmeiras","SP","Sociedade Esportiva Palmeiras"),
  ("A","Cruzeiro","MG","Cruzeiro Esporte Clube"),
  ("A","Fluminense","RJ","Fluminense Football Club"),
  ("A","Santos","SP","Santos Futebol Clube"),
  ("A","Red Bull Bragantino","SP","Red Bull Bragantino"),
  ("A","Vasco da Gama","RJ","Club de Regatas Vasco da Gama"),
  ("A","Atlético-MG","MG","Clube Atlético Mineiro"),
  ("A","São Paulo","SP","São Paulo Futebol Clube"),
  ("A","Corinthians","SP","Sport Club Corinthians Paulista"),
  ("A","Mirassol","SP","Mirassol Futebol Clube"),
  ("A","Athletico-PR","PR","Club Athletico Paranaense"),
  ("A","Coritiba","PR","Coritiba Foot Ball Club"),
  ("A","Grêmio","RS","Grêmio Foot-Ball Porto Alegrense"),
  ("A","Bahia","BA","Esporte Clube Bahia"),
  ("A","Vitória","BA","Esporte Clube Vitória"),
  ("A","Novorizontino","SP","Grêmio Novorizontino"),
  ("A","Juventude","RS","Esporte Clube Juventude"),
  ("A","Vila Nova","GO","Vila Nova Futebol Clube"),
  ("A","Fortaleza","CE","Fortaleza Esporte Clube"),
  ("B","Botafogo","RJ","Botafogo de Futebol e Regatas"),
  ("B","Internacional","RS","Sport Club Internacional"),
  ("B","Remo","PA","Clube do Remo"),
  ("B","Chapecoense","SC","Associação Chapecoense de Futebol"),
  ("B","Maringá","PR","Maringá Futebol Clube"),
  ("B","Santa Cruz","PE","Santa Cruz Futebol Clube"),
  ("B","Ferroviária","SP","Associação Ferroviária de Esportes"),
  ("B","Inter de Limeira","SP","Associação Atlética Internacional (Limeira)"),
  ("B","Cuiabá","MT","Cuiabá Esporte Clube"),
  ("B","Ceará","CE","Ceará Sporting Club"),
  ("B","Criciúma","SC","Criciúma Esporte Clube"),
  ("B","Atlético-GO","GO","Atlético Clube Goianiense"),
  ("B","CRB","AL","Clube de Regatas Brasil"),
  ("B","Goiás","GO","Goiás Esporte Clube"),
  ("B","Sport","PE","Sport Club do Recife"),
  ("B","Operário-PR","PR","Operário Ferroviário Esporte Clube"),
  ("B","São Bernardo","SP","São Bernardo Futebol Clube"),
  ("B","Botafogo-SP","SP","Botafogo Futebol Clube (Ribeirão Preto)"),
  ("B","Athletic-MG","MG","Athletic Club"),
  ("B","Náutico","PE","Clube Náutico Capibaribe"),
  ("C","ABC","RN","ABC Futebol Clube"),
  ("C","América-MG","MG","América Futebol Clube (Belo Horizonte)"),
  ("C","Anápolis","GO","Anápolis Futebol Clube"),
  ("C","ASA","AL","Agremiação Sportiva Arapiraquense"),
  ("C","Avaí","SC","Avaí Futebol Clube"),
  ("C","Amazonas","AM","Amazonas Futebol Clube"),
  ("C","Barra-SC","SC","Barra Futebol Clube"),
  ("C","Botafogo-PB","PB","Botafogo Futebol Clube (João Pessoa)"),
  ("C","Brusque","SC","Brusque Futebol Clube"),
  ("C","Caxias","RS","Sociedade Esportiva e Recreativa Caxias do Sul"),
  ("C","Figueirense","SC","Figueirense Futebol Clube"),
  ("C","Floresta","CE","Floresta Esporte Clube"),
  ("C","Gama","DF","Sociedade Esportiva do Gama"),
  ("C","Goiatuba","GO","Goiatuba Esporte Clube"),
  ("C","Guarani","SP","Guarani Futebol Clube"),
  ("C","Ituano","SP","Ituano Futebol Clube"),
  ("C","Londrina","PR","Londrina Esporte Clube"),
  ("C","Maranhão","MA","Maranhão Atlético Clube"),
  ("C","Nacional-AM","AM","Nacional Futebol Clube"),
  ("C","Paysandu","PA","Paysandu Sport Club"),
  ("C","Ponte Preta","SP","Associação Atlética Ponte Preta"),
  ("C","Uberlândia","MG","Uberlândia Esporte Clube"),
  ("C","Volta Redonda","RJ","Volta Redonda Futebol Clube"),
  ("C","Ypiranga-RS","RS","Ypiranga Futebol Clube"),
]

def baixar(titulo):
    url = "https://pt.wikipedia.org/w/index.php?title=" + urllib.parse.quote(titulo.replace(" ", "_")) + "&action=raw"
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
    """Baixa a pagina seguindo redirecionamentos (#REDIRECIONAMENTO [[...]])."""
    for _ in range(3):
        texto = baixar(titulo)
        if texto is None: return titulo, None
        m = re.match(r"\s*#(?:REDIRECIONAMENTO|REDIRECT)\s*\[\[([^\]#|]+)", texto, re.I)
        if not m: return titulo, texto
        titulo = m.group(1).strip()
    return titulo, None

def limpar_nome(v):
    v = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", v, flags=re.S)
    m = re.search(r"\[\[([^\]|]+)\|([^\]]+)\]\]", v)
    if m: return m.group(2).strip(), m.group(1).strip()
    m = re.search(r"\[\[([^\]]+)\]\]", v)
    if m: return m.group(1).strip(), m.group(1).strip()
    return re.sub(r"\{\{[^}]*\}\}|'''?", "", v).strip(), None

def jogadores(texto):
    campos = {}
    for chave, valor in re.findall(r"\|\s*(c\d+_j\d+_[a-z]+)\s*=([^\n|]*(?:\[\[[^\]]*\]\][^\n|]*)*)", texto):
        campos[chave] = valor.strip()
    lista = []
    for chave in sorted({k.rsplit("_", 1)[0] for k in campos}, key=lambda k: [int(x) for x in re.findall(r"\d+", k)]):
        nome = campos.get(chave + "_nome", "")
        if not nome: continue
        apelido, artigo = limpar_nome(nome)
        lista.append({"num": campos.get(chave + "_num", ""), "pos": campos.get(chave + "_pos", ""), "nome": apelido, "artigo": artigo})
    return lista

SO = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
resultado = []
for serie, nome, uf, titulo in CLUBES:
    if SO and nome not in SO: continue
    item = {"serie": serie, "clube": nome, "uf": uf, "artigo": titulo, "jogadores": [], "atualizado": None, "fonte": None, "erro": None}
    try:
        titulo_final, texto = seguir(titulo)
        item["artigo"] = titulo_final
        if texto is None:
            item["erro"] = "pagina do clube nao encontrada"
        else:
            fonte_texto, fonte = texto, titulo_final
            lista = jogadores(texto)
            nomes = []
            for m in re.finditer(r"\{\{\s*([Ee]lenco[^{}|\n]*?)\s*(?:\||\}\})", texto):
                n = m.group(1).strip()
                if n.lower().startswith("elenco atual de futebol") or n in nomes: continue
                nomes.append(n)
            for n in nomes:
                if lista: break
                _, t2 = seguir("Predefinição:" + n)
                if t2:
                    open("brutos/" + re.sub(r"[^\w]+", "_", n) + ".txt", "w").write(t2)
                    l2 = jogadores(t2)
                    if l2: lista, fonte_texto, fonte = l2, t2, "Predefinição:" + n
            if not lista: open("brutos/" + re.sub(r"[^\w]+", "_", titulo_final) + ".txt", "w").write(texto)
            item["fonte"] = fonte
            item["jogadores"] = lista
            d = re.search(r"[ÚU]ltima atualiza[çc][ãa]o:?\s*([^<\n]+)", fonte_texto)
            item["atualizado"] = d.group(1).strip(" .") if d else None
            if not item["jogadores"]: item["erro"] = "elenco nao encontrado no formato padrao"
    except Exception as e:
        item["erro"] = repr(e)
    resultado.append(item)
    print(f'{serie} {nome:22s} {len(item["jogadores"]):3d} jogadores  atualizado={item["atualizado"]}  {item["erro"] or ""}', flush=True)
    json.dump(resultado, open(SAIDA, "w"), ensure_ascii=False, indent=1)
