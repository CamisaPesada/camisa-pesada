"""Lista as funcoes RPC que o site da main chama e gera um SQL que confere se elas
ainda existem, com os mesmos parametros, depois de aplicar o supabase_schema.sql novo
(Regra R3.17: o site antigo continua no ar entre o SQL novo e o Merge).

Uso: python3 rpcs_da_main.py <repoSupabase.ts da main>  > conferencia.sql
"""
import re
import sys

codigo = open(sys.argv[1], encoding="utf-8").read()
chamadas = {}
for m in re.finditer(r"\.rpc\(\s*'(\w+)'\s*(?:,\s*\{(.*?)\})?\s*\)", codigo, re.S):
    nome, corpo = m.group(1), m.group(2) or ""
    params = sorted(set(re.findall(r"\b(p_\w+)\s*:", corpo)))
    chamadas.setdefault(nome, set()).add(tuple(params))

if not chamadas:
    sys.exit("Nenhuma chamada .rpc(...) encontrada: o formato do repoSupabase.ts mudou?")

print("-- gerado por testes/banco/rpcs_da_main.py")
for nome in sorted(chamadas):
    for params in sorted(chamadas[nome]):
        lista = ", ".join(f"'{p}'" for p in params)
        print(f"select pg_temp.teste_rpc_compativel('{nome}', array[{lista}]::text[]);")
print("select 'Todas as RPCs da main continuam funcionando' as resultado;")
