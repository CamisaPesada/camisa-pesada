-- =====================================================================
-- Testes do Mercado durante e entre temporadas (mercado_aberto_comprar, mercado_aberto_vender,
-- mercado_aberto_multa, mercado_aberto_renovar, troca_propor/responder/cancelar e a Peneira da
-- Base). Mesma conta de src/lib/mercadoAberto.ts e src/dados/mercadoAbertoLocal.ts.
-- Usuarios desta bateria: ...0101 a ...0103.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000101'),
  ('00000000-0000-0000-0000-000000000102'),
  ('00000000-0000-0000-0000-000000000103');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000101');
select public.entrar_com_apelido('Dani Mercado', '1111');
select teste.como('00000000-0000-0000-0000-000000000102');
select public.entrar_com_apelido('Edu Mercado', '2222');
select teste.como('00000000-0000-0000-0000-000000000103');
select public.entrar_com_apelido('Fred Sem Clube', '3333');

-- Liga em temporada: Dani e Edu (Serie C), dois clubes da IA na Serie C, cada um com 19 jogadores
reset role;
insert into public.ligas (codigo, nome, criador_id, seed, status, rodada_atual) values ('MERC24', 'Liga Mercado', '00000000-0000-0000-0000-000000000101', 77, 'temporada', 1);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, dono_id, eh_ia, caixa, arquetipo)
select l.id, 'C', v, n, s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme(), d::uuid, d is null, cx, arq
from public.ligas l, (values (1, 'Dani FC', 'DAN', '00000000-0000-0000-0000-000000000101', 30000000::bigint, 'negociador'),
                             (2, 'Edu FC', 'EDU', '00000000-0000-0000-0000-000000000102', 30000000::bigint, null),
                             (3, 'Robo Um', 'RBU', null, 50000000::bigint, null),
                             (4, 'Robo Dois', 'RBD', null, 50000000::bigint, null)) as x(v, n, s, d, cx, arq)
where l.codigo = 'MERC24';
-- 19 por clube: 3 GOL, 4 ZAG, 3 LAT, 3 VOL, 3 MEI, 3 ATA
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
select l.id, c.id, c.sigla || ' ' || p.pos || ' ' || g, p.pos, 60, 65, 25, 2000000, 30000, 2000000
from public.ligas l
join public.clubes c on c.liga_id = l.id
join (values ('GOL', 3), ('ZAG', 4), ('LAT', 3), ('VOL', 3), ('MEI', 3), ('ATA', 3)) as p(pos, n) on true
cross join lateral generate_series(1, p.n) g
where l.codigo = 'MERC24';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado)
select id, null, 'Livre Bom', 'ATA', 70, 72, 27, 6000000, 90000, 6000000 from public.ligas where codigo = 'MERC24';
create temporary table mj as
select j.id, j.nome, j.clube_id from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'MERC24';
create temporary table mc as
select c.id, c.sigla from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'MERC24';
grant select on mj, mc to authenticated;
set role authenticated;

-- 1. Livre pelo Preco Base (Negociador 95%); quem nao tem clube nao compra
select teste.como('00000000-0000-0000-0000-000000000103');
select teste.esperar_erro($$select public.mercado_aberto_comprar((select id from mj where nome = 'Livre Bom'))$$, 'Só técnicos com clube');
select teste.como('00000000-0000-0000-0000-000000000101');
select public.mercado_aberto_comprar((select id from mj where nome = 'Livre Bom'));
select teste.afirmar((select caixa = 30000000 - 5700000 from public.clubes where id = (select id from mc where sigla = 'DAN')), 'Negociador paga 95% do Preco Base no livre');

-- 2. Da IA por 125% (Negociador 95% disso): 2M x 1,25 = 2,5M x 0,95 = 2,4M (arredondado em 50 mil)
select public.mercado_aberto_comprar((select id from mj where nome = 'RBU ATA 1'));
select teste.afirmar((select caixa = 50000000 + 2400000 from public.clubes where id = (select id from mc where sigla = 'RBU')), 'Clube da IA recebe 125% (95% para o Negociador)');
-- A IA ficou com 18 e 2 ATA: vender mais um atacante quebraria o minimo
select teste.esperar_erro($$select public.mercado_aberto_comprar((select id from mj where nome = 'RBU ATA 2'))$$, 'clube da IA não vende');

-- 3. Vender para a IA: 80% do Preco Base para o clube da IA com menos gente na posicao (RBU tem 2 ATA)
select teste.afirmar((select public.mercado_aberto_vender((select id from mj where nome = 'DAN ATA 1')) = (select id from mc where sigla = 'RBU')), 'Quem compra e a IA com menos atacantes');
select teste.afirmar((select count(*) = 20 from public.jogadores where clube_id = (select id from mc where sigla = 'DAN')), 'Dani com 20 depois de comprar 2 e vender 1');

-- 4. Multa rescisoria: 2,5x o valor de mercado; renovar protege
select teste.esperar_erro($$select public.mercado_aberto_multa((select id from mj where nome = 'DAN MEI 1'))$$, 'outros técnicos');
select teste.esperar_erro($$select public.mercado_aberto_multa((select id from mj where nome = 'RBD MEI 1'))$$, 'outros técnicos');
select teste.como('00000000-0000-0000-0000-000000000102');
select public.mercado_aberto_renovar((select id from mj where nome = 'EDU MEI 1'));
select teste.afirmar((select salario = 39000 from public.jogadores where id = (select id from mj where nome = 'EDU MEI 1')), 'Renovacao: salario +30%');
select teste.afirmar((select caixa = 30000000 - 400000 from public.clubes where id = (select id from mc where sigla = 'EDU')), 'Renovacao: luvas de 20% do valor (2M) saem na hora');
select teste.afirmar((select count(*) = 1 from public.extrato_financeiro where tipo = 'luvas' and clube_id = (select id from mc where sigla = 'EDU')), 'Luvas no extrato');
select teste.esperar_erro($$select public.mercado_aberto_renovar((select id from mj where nome = 'EDU MEI 1'))$$, 'já foi renovado');
select teste.como('00000000-0000-0000-0000-000000000101');
select teste.esperar_erro($$select public.mercado_aberto_multa((select id from mj where nome = 'EDU MEI 1'))$$, 'protegido');
select public.mercado_aberto_multa((select id from mj where nome = 'EDU MEI 2'));
select teste.afirmar((select caixa = 30000000 - 400000 + 5000000 from public.clubes where id = (select id from mc where sigla = 'EDU')), 'Edu recebe a multa (2,5x de 2M)');
select teste.afirmar((select clube_id = (select id from mc where sigla = 'DAN') from public.jogadores where id = (select id from mj where nome = 'EDU MEI 2')), 'Jogador vai para quem pagou a multa');
-- Edu ficou com 18: uma segunda multa quebraria o elenco dele
select teste.esperar_erro($$select public.mercado_aberto_multa((select id from mj where nome = 'EDU ATA 1'))$$, 'ficaria abaixo');

-- 5. Trocas diretas
select teste.esperar_erro($$select public.troca_propor((select id from mc where sigla = 'RBU'), array[(select id from mj where nome = 'DAN ZAG 1')], '{}', 0)$$, 'entre técnicos');
select teste.esperar_erro($$select public.troca_propor((select id from mc where sigla = 'EDU'), array[(select id from mj where nome = 'EDU ZAG 1')], '{}', 0)$$, 'Troca inválida');
create temporary table tp (id uuid);
grant all on tp to authenticated;
insert into tp select public.troca_propor((select id from mc where sigla = 'EDU'), array[(select id from mj where nome = 'DAN ZAG 1')], array[(select id from mj where nome = 'EDU ZAG 1')], 1000000);
select teste.como('00000000-0000-0000-0000-000000000101');
select teste.esperar_erro($$select public.troca_responder((select id from tp), true)$$, 'não está mais esperando');
select teste.como('00000000-0000-0000-0000-000000000102');
select public.troca_responder((select id from tp), true);
select teste.afirmar((select clube_id = (select id from mc where sigla = 'EDU') from public.jogadores where id = (select id from mj where nome = 'DAN ZAG 1')), 'Troca feita: zagueiro do Dani no Edu');
select teste.afirmar((select caixa = 35000000 - 400000 + 1000000 from public.clubes where id = (select id from mc where sigla = 'EDU')), 'Dinheiro da troca entra para o Edu');
select teste.esperar_erro($$select public.troca_responder((select id from tp), true)$$, 'não está mais esperando');
-- Cancelar: so quem propos
select teste.como('00000000-0000-0000-0000-000000000101');
delete from tp;
insert into tp select public.troca_propor((select id from mc where sigla = 'EDU'), array[(select id from mj where nome = 'DAN VOL 1')], '{}', 0);
select teste.como('00000000-0000-0000-0000-000000000102');
select teste.esperar_erro($$select public.troca_cancelar((select id from tp))$$, 'não está mais esperando');
select teste.como('00000000-0000-0000-0000-000000000101');
select public.troca_cancelar((select id from tp));

-- 6. Peneira da Base: 1 por temporada, 3 cartas, escolhe 1
select teste.esperar_erro($$select public.peneira_escolher(teste.liga('MERC24'), 0)$$, 'Abra a Peneira');
select teste.esperar_erro($$select public.peneira_abrir(teste.liga('MERC24'), 'vip')$$, 'tipo de peneira');
select teste.afirmar((select jsonb_array_length(public.peneira_abrir(teste.liga('MERC24'), 'boa')) = 3), 'Peneira abre 3 cartas');
select teste.afirmar((select bool_and((c ->> 'idade')::int between 17 and 19 and (c ->> 'overall')::int between 50 and 58)
  from public.peneiras_base p, jsonb_array_elements(p.cartas) c where p.clube_id = (select id from mc where sigla = 'DAN')), 'Cartas de jovens na faixa da peneira regional');
select teste.esperar_erro($$select public.peneira_abrir(teste.liga('MERC24'), 'basica')$$, 'já foi feita');
select public.peneira_escolher(teste.liga('MERC24'), 1);
select teste.afirmar((select count(*) = 1 from public.jogadores where clube_id = (select id from mc where sigla = 'DAN') and origem = 'base'), 'Garoto da Peneira sobe ao elenco');
select teste.esperar_erro($$select public.peneira_escolher(teste.liga('MERC24'), 2)$$, 'já subiu');

-- 7. Janela: fecha enquanto a bola rola
reset role;
insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
select l.id, 1, 1, 'C', (select id from mc where sigla = 'DAN'), (select id from mc where sigla = 'RBD'), 5 from public.ligas l where l.codigo = 'MERC24';
insert into public.rodadas_sala (liga_id, temporada, rodada, comeca_em) select id, 1, 1, clock_timestamp() - interval '1 second' from public.ligas where codigo = 'MERC24';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000102');
select teste.esperar_erro($$select public.mercado_aberto_vender((select id from mj where nome = 'EDU LAT 1'))$$, 'bola rola');

-- 8. Sem permissao direta
select teste.esperar_erro($$select public.mercado_aberto_janela(teste.liga('MERC24'))$$, 'permission denied');
select teste.esperar_erro($$update public.propostas_troca set status = 'aceita'$$, 'permission denied');
set role anon;
select teste.esperar_erro($$select public.mercado_aberto_comprar(gen_random_uuid())$$, 'permission denied');
reset role;
select 'teste_mercado_aberto: ok' as resultado;
