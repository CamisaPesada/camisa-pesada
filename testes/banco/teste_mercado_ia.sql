-- =====================================================================
-- Testes do Vai e vem da IA (mercado_ia_rodada) e do fechamento do Leilao da Divida
-- (leiloes_divida_fechar: na rodada seguinte e na virada; lances entre as temporadas).
-- Mesma conta de src/lib/mercadoIA.ts e src/dados/leilaoDividaLocal.ts.
-- Usuarios desta bateria: ...0121 e ...0122.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000121'),
  ('00000000-0000-0000-0000-000000000122');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000121');
select public.entrar_com_apelido('Ana Divida', '1111');
select teste.como('00000000-0000-0000-0000-000000000122');
select public.entrar_com_apelido('Bia Lance', '2222');

-- Liga com 2 tecnicos (ANA, BIA) e 4 clubes da IA:
--  * RIC (Serie A, $ 10M, goleiro titular OVR 50: precisa de goleiro)
--  * POB (Serie A, sem caixa: nao compra)
--  * VEN (Serie C, 3 goleiros: o melhor tem OVR 70 e custa $ 4M; um de 35 anos com OVR 75)
--  * MIN (Serie C, so 2 goleiros: nao pode liberar nenhum)
reset role;
insert into public.ligas (codigo, nome, criador_id, seed, status, rodada_atual) values ('VAI246', 'Liga Vai e Vem', '00000000-0000-0000-0000-000000000121', 77, 'temporada', 3);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, dono_id, eh_ia, caixa)
select l.id, dv, v, n, s, 'SP', 'São Paulo', -23.55, -46.63, teste.escudo(), teste.uniforme(), teste.uniforme(), d::uuid, d is null, cx
from public.ligas l, (values ('C', 1, 'Ana FC', 'ANA', '00000000-0000-0000-0000-000000000121', 20000000),
                             ('C', 2, 'Bia FC', 'BIA', '00000000-0000-0000-0000-000000000122', 20000000),
                             ('A', 1, 'Rico IA', 'RIC', null, 10000000),
                             ('A', 2, 'Pobre IA', 'POB', null, 0),
                             ('C', 3, 'Vendedor IA', 'VEN', null, 0),
                             ('C', 4, 'Minimo IA', 'MIN', null, 0)) as x(dv, v, n, s, d, cx)
where l.codigo = 'VAI246';
-- 18 jogadores de OVR 60 em todo clube (2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI, 2 ATA e mais 5)
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select c.liga_id, c.id, c.sigla || ' ' || g, (array['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'])[g],
       60, 60, 25, 1000000, 15000, 1000000, 'importado'
from public.clubes c join public.ligas l on l.id = c.liga_id, generate_series(1, 18) g where l.codigo = 'VAI246';
update public.jogadores set overall = 50 where nome in ('RIC 1', 'RIC 2');
-- Os goleiros que interessam: VEN tem um 3o goleiro bom e barato, um veterano melhor (velho demais)
-- e MIN tem um goleiro otimo (mas so 2 goleiros: nao vende)
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select c.liga_id, c.id, n, 'GOL', o, o, i, p, 30000, p, 'importado'
from public.clubes c, (values ('VEN', 'Goleiro Bom', 70, 26, 4000000), ('VEN', 'Goleiro Veterano', 75, 35, 6000000)) as x(s, n, o, i, p)
where c.sigla = x.s and c.liga_id = (select id from public.ligas where codigo = 'VAI246');
update public.jogadores set overall = 80 where nome = 'MIN 1';

-- 1. A IA negocia entre si depois da rodada
select public.mercado_ia_rodada((select id from public.ligas where codigo = 'VAI246'), 3);
select teste.afirmar((select c.sigla = 'RIC' from public.jogadores j join public.clubes c on c.id = j.clube_id where j.nome = 'Goleiro Bom'), 'Rico IA comprou o Goleiro Bom do Vendedor IA');
select teste.afirmar((select c.sigla = 'VEN' from public.jogadores j join public.clubes c on c.id = j.clube_id where j.nome = 'Goleiro Veterano'), 'Veterano de 35 anos nao entra no vai e vem');
select teste.afirmar((select c.sigla = 'MIN' from public.jogadores j join public.clubes c on c.id = j.clube_id where j.nome = 'MIN 1'), 'Quem ficaria sem o minimo da posicao nao vende');
select teste.afirmar((select caixa = 6000000 from public.clubes where sigla = 'RIC' and liga_id = (select id from public.ligas where codigo = 'VAI246')), 'Rico IA pagou o Preco Base ($ 4M)');
select teste.afirmar((select caixa = 4000000 from public.clubes where sigla = 'VEN' and liga_id = (select id from public.ligas where codigo = 'VAI246')), 'Vendedor IA recebeu $ 4M');
select teste.afirmar((select count(*) = 1 and bool_and(valor = 4000000 and rodada = 3 and posicao = 'GOL' and overall = 70)
  from public.transferencias_ia where liga_id = (select id from public.ligas where codigo = 'VAI246')), 'O negocio ficou no historico do vai e vem');
select teste.afirmar((select count(*) = 0 from public.jogadores j join public.clubes c on c.id = j.clube_id
  where c.dono_id is not null and c.liga_id = (select id from public.ligas where codigo = 'VAI246') and j.nome not like c.sigla || ' %'), 'Clubes dos tecnicos nunca entram no vai e vem');
-- Rodando de novo na mesma rodada, ninguem mais precisa (o RIC ja tem goleiro de 70)
select public.mercado_ia_rodada((select id from public.ligas where codigo = 'VAI246'), 3);
select teste.afirmar((select count(*) = 1 from public.transferencias_ia where liga_id = (select id from public.ligas where codigo = 'VAI246')), 'Sem reforco melhor, nada de negocio novo');

-- 2. Todos leem o historico; ninguem escreve nem chama a funcao
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000122');
select teste.afirmar((select count(*) = 1 from public.transferencias_ia), 'Os tecnicos leem o vai e vem');
select teste.esperar_erro($$insert into public.transferencias_ia (liga_id, temporada, rodada, jogador_nome, posicao, overall, de_id, para_id, valor)
  select liga_id, 1, 1, 'X', 'GOL', 1, de_id, para_id, 1 from public.transferencias_ia$$, 'permission denied');
select teste.esperar_erro($$select public.mercado_ia_rodada((select id from public.ligas where codigo = 'VAI246'), 3)$$, 'permission denied');

-- 3. Leilao da Divida entre as temporadas: aceita lance e fecha na virada, antes da IA completar
reset role;
update public.ligas set status = 'entre_temporadas' where codigo = 'VAI246';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select id, null, 'Craque Penhorado', 'ATA', 78, 78, 27, 8000000, 120000, 8000000, 'importado' from public.ligas where codigo = 'VAI246';
insert into public.leiloes_divida (liga_id, temporada, rodada_aberta, jogador_id, vendedor_id, preco_minimo)
select l.id, 1, 3, (select id from public.jogadores where nome = 'Craque Penhorado'), (select id from public.clubes where sigla = 'ANA' and liga_id = l.id), 6000000
from public.ligas l where l.codigo = 'VAI246';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000122');
select public.lance_leilao_divida((select id from public.leiloes_divida where jogador_id = (select id from public.jogadores where nome = 'Craque Penhorado')),
  (select id from public.clubes where sigla = 'BIA' and liga_id = (select id from public.ligas where codigo = 'VAI246')), 7000000);
select teste.afirmar((select lance_atual = 7000000 from public.leiloes_divida where jogador_id = (select id from public.jogadores where nome = 'Craque Penhorado')), 'Lance aceito entre as temporadas');
reset role;
select public.leiloes_divida_fechar((select id from public.ligas where codigo = 'VAI246'), null);
select teste.afirmar((select c.sigla = 'BIA' from public.jogadores j join public.clubes c on c.id = j.clube_id where j.nome = 'Craque Penhorado'), 'Na virada o lider leva o jogador');
select teste.afirmar((select caixa = 13000000 from public.clubes where sigla = 'BIA' and liga_id = (select id from public.ligas where codigo = 'VAI246')), 'Bia pagou $ 7M');
select teste.afirmar((select caixa = 21000000 from public.clubes where sigla = 'ANA' and liga_id = (select id from public.ligas where codigo = 'VAI246')), 'Ana recebeu o $ 1M acima do minimo');
select teste.afirmar((select status = 'vendido' from public.leiloes_divida where jogador_id = (select id from public.jogadores where nome = 'Craque Penhorado')), 'Leilao fechado como vendido');
set role authenticated;
select 'Vai e vem da IA: todos os testes passaram' as resultado;
