# Extrai da planilha DADOS.xlsx (patch de dados do Brasfoot feito por fa, uso autorizado pelo autor)
# so os clubes que existem na base real, ligados pela tabela `patch_clubes.json` (id do clube -> codigo
# do clube no patch). Juniores ficam de fora (a base so tem o elenco principal).
# "Status" (0/1) e "Hash" (0 a 10) sao o destaque e o potencial da especificacao de forca do dono
# (a planilha anota que o Hash e limitado a 10 para estrelas acima de 8, a mesma regra do potencial).
# Uso: python3 -I extrair_patch.py <DADOS.xlsx> <patch_clubes.json> <saida patch_brasfoot.json>
import json, sys
import openpyxl

PLANILHA, TABELA, SAIDA = sys.argv[1], sys.argv[2], sys.argv[3]

def linhas(aba):
    it = aba.iter_rows(values_only=True)
    cabecalho = next(it)
    return [dict(zip(cabecalho, r)) for r in it]

def texto(v):
    v = (v or "").strip() if isinstance(v, str) else v
    return None if v in (None, "", "-", "N/D") else v

livro = openpyxl.load_workbook(PLANILHA, read_only=True, data_only=True)
tabela = json.load(open(TABELA))
pedidos = {ref for ref in tabela.values() if ref}
clubes = {}
for c in linhas(livro["Clubes"]):
    ref = c["Código do clube (fileRef)"]
    if ref not in pedidos: continue
    clubes[ref] = {
        "nome": c["Nome do clube"], "pais": c["País"], "uf": texto(c["UF"]),
        "cores": [texto(c["Cor 1"]), texto(c["Cor 2"])], "estadio": texto(c["Estádio"]),
        "capacidade": c["Capacidade"] or None, "nivel": c["Nível"], "reputacao": c["Reputação"], "jogadores": [],
    }
for j in linhas(livro["Jogadores e Atributos"]):
    ref = j["Código do clube"]
    if ref not in clubes or j["Lista"] != "Elenco": continue
    clubes[ref]["jogadores"].append({
        "nome": j["Nome do jogador"].strip(), "idade": j["Idade"] or None, "posicao": j["Posição"], "pe": j["Lado/pé preferido"],
        "nacionalidade": j["Nacionalidade"], "caracteristicas": [x for x in (texto(j["Característica 1"]), texto(j["Característica 2"])) if x],
        "estrela": j["Estrela"] == "Sim", "destaque": j["Status (bruto)"] == 1, "potencial": j["Hash (bruto, 0-10)"],
    })
faltando = sorted(pedidos - set(clubes))
if faltando: raise SystemExit(f"Clubes da tabela que nao existem na planilha: {faltando}")
json.dump({"fonte": "Patch de dados do Brasfoot (yzpeedro.github.io/brassfoot-patch), uso autorizado pelo autor",
           "clubes": dict(sorted(clubes.items()))}, open(SAIDA, "w"), ensure_ascii=False, indent=1)
print(f"{len(clubes)} clubes, {sum(len(c['jogadores']) for c in clubes.values())} jogadores -> {SAIDA}")
