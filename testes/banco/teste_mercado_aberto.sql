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
                             (4, 'Robo Dois', 'RBD', null, 50000000::bigint, null),
                             (5, 'Robo A', 'RBA', null, 50000000::bigint, null)) as x(v, n, s, d, cx, arq)
where l.codigo = 'MERC24';
-- O Robo A joga a Serie A (o craque dele olha a divisao de quem compra)
update public.clubes set divisao = 'A', vaga = 1 where sigla = 'RBA' and liga_id = (select id from public.ligas where codigo = 'MERC24');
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
-- Negociacao: craque e veterano a mais no meio do Robo Dois (5 meias: sobra), livre encalhado e no DM
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, momento, reputacao, rodadas_livre, lesao_rodadas)
select l.id, x.clube, x.nome, 'MEI', x.ovr, 80, x.idade, x.preco, 50000, x.preco, x.momento, x.rep, x.livre, x.lesao
from public.ligas l, (values
  ((select c.id from public.clubes c join public.ligas l2 on l2.id = c.liga_id where l2.codigo = 'MERC24' and c.sigla = 'RBD'), 'RBD MEI Craque', 75, 26, 10000000::bigint, 101, 2, 0, 0),
  ((select c.id from public.clubes c join public.ligas l2 on l2.id = c.liga_id where l2.codigo = 'MERC24' and c.sigla = 'RBD'), 'RBD MEI Velho', 55, 33, 1000000::bigint, 90, 1, 0, 0),
  (null::uuid, 'Livre Encalhado', 62, 28, 5000000::bigint, 100, 1, 5, 1)) as x(clube, nome, ovr, idade, preco, momento, rep, livre, lesao)
where l.codigo = 'MERC24';
update public.jogadores j set reputacao = x.rep from (values ('RBA ATA 1', 5), ('RBA ATA 2', 3)) as x(nome, rep) where j.nome = x.nome;
update public.jogadores set momento = 112 where nome = 'EDU MEI 1';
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

-- 2. Da IA pelo pedido da carencia: o ultimo atacante que pode sair (fica no minimo) sai por 223% no momento 100:
-- 2M x 223% = 4,45M, Negociador 95% = 4,25M (arredondados em 50 mil)
select public.mercado_aberto_comprar((select id from mj where nome = 'RBU ATA 1'));
select teste.afirmar((select caixa = 50000000 + 4250000 from public.clubes where id = (select id from mc where sigla = 'RBU')), 'Clube da IA recebe o pedido da carencia (95% para o Negociador)');
select teste.afirmar((select trava_revenda = 5 from public.jogadores where id = (select id from mj where nome = 'RBU ATA 1')), 'Quem chega pelo Mercado Aberto fica 5 rodadas sem poder ir para a IA');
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
select teste.afirmar((select salario = 35000 from public.jogadores where id = (select id from mj where nome = 'EDU MEI 1')), 'Renovacao: no momento 112 o jogador pede +15% (30 mil -> 34,5 mil -> 35 mil)');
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
-- Auditoria E5: o dinheiro vai ate 2,5x o Preco Base dos jogadores envolvidos
select teste.esperar_erro($$select public.troca_propor((select id from mc where sigla = 'EDU'), array[(select id from mj where nome = 'DAN ZAG 1')], '{}',
  (select (preco_base * 5 / 2 + 50000)::bigint from public.jogadores where id = (select id from mj where nome = 'DAN ZAG 1')))$$, '2,5x o valor');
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

-- 5b. Vai e vem da liga (item 33): o banco anotou os negocios com tecnico (leitura como superusuario)
reset role;
select teste.afirmar((select count(*) = 1 from public.transferencias_ia where tipo = 'livre' and de_id is null and jogador_nome = 'Livre Bom' and valor = 5700000), 'Vai e vem: contratacao de livre');
select teste.afirmar((select count(*) = 1 from public.transferencias_ia where tipo = 'compra' and jogador_nome = 'RBU ATA 1' and valor = 4250000), 'Vai e vem: compra da IA com o valor');
select teste.afirmar((select count(*) = 1 from public.transferencias_ia where tipo = 'venda' and jogador_nome = 'DAN ATA 1' and para_id = (select id from mc where sigla = 'RBU')), 'Vai e vem: venda para a IA');
select teste.afirmar((select count(*) = 1 from public.transferencias_ia where tipo = 'multa' and jogador_nome = 'EDU MEI 2' and valor = 5000000), 'Vai e vem: multa rescisoria');
select teste.afirmar((select count(*) = 2 from public.transferencias_ia where tipo = 'troca' and jogador_nome in ('DAN ZAG 1', 'EDU ZAG 1')), 'Vai e vem: os 2 jogadores da troca');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000101');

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

-- 6b. Negociacao (src/lib/negociacao.ts): caixa conhecido para as contas
reset role;
update public.clubes set caixa = 40000000 where sigla = 'DAN' and liga_id = teste.liga('MERC24');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000101');
-- Craque do meio (o melhor da posicao): 150% a 200%, momento 101 = 175%; 10M x 175% = 17,5M, Negociador 16,65M.
-- Minimo escondido: margem 4 + 101 % 7 = 7% -> 15,5M. Contraproposta a partir de 80% (13,32M).
create temporary table neg (n integer, r jsonb);
grant all on neg to authenticated;
-- Pechincha: d100 do servidor, 1 vez por jogador e por rodada; o veterano que sobra (5 meias com o craque) pede 80% no momento 90
insert into neg select 8, public.mercado_aberto_pechinchar((select id from mj where nome = 'RBD MEI Velho'));
reset role;
create temporary table piso8 as select public.negociacao_piso((select id from mj where nome = 'RBD MEI Velho'), (select id from mc where sigla = 'DAN')) as v;
set role authenticated;
select teste.esperar_erro($$select public.mercado_aberto_pechinchar((select id from mj where nome = 'RBD MEI Velho'))$$, 'já pechinchou');
select teste.afirmar((select n.pechincha = (select (r ->> 'fator')::int from neg where n = 8) from public.mercado_aberto_minhas_negociacoes(teste.liga('MERC24')) n
  where n.jogador_id = (select id from mj where nome = 'RBD MEI Velho')), 'A tela le a pechincha da rodada');
insert into neg select 1, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD MEI Craque'), 10000000);
insert into neg select 2, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD MEI Craque'), 14000000);
select teste.afirmar((select r ->> 'resultado' = 'recusa' from neg where n = 1), 'Longe do pedido: recusa');
select teste.afirmar((select tentativas = 2 from public.mercado_aberto_minhas_negociacoes(teste.liga('MERC24')) where jogador_id = (select id from mj where nome = 'RBD MEI Craque')), 'A tela le as propostas feitas');
select teste.afirmar((select r ->> 'resultado' = 'contraproposta' and (r ->> 'valor')::bigint = 15500000 and (r ->> 'tentativas')::int = 2 from neg where n = 2), 'Perto do pedido: contraproposta no minimo (15,5M)');
insert into neg select 3, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD MEI Craque'), 15500000);
select teste.afirmar((select r ->> 'resultado' = 'aceita' from neg where n = 3), 'Oferecer a contraproposta fecha');
select teste.afirmar((select caixa = 40000000 - 15500000 from public.clubes where id = (select id from mc where sigla = 'DAN')), 'Paga o valor da proposta');
select teste.afirmar((select clube_id = (select id from mc where sigla = 'DAN') and trava_revenda = 5 from public.jogadores where id = (select id from mj where nome = 'RBD MEI Craque')), 'Craque no Dani, com a trava');
select teste.esperar_erro($$select public.mercado_aberto_vender((select id from mj where nome = 'RBD MEI Craque'))$$, 'depois de 5 rodadas');
-- 3 propostas sem acordo na rodada: a IA para de negociar
insert into neg select 4, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD GOL 1'), 100000);
insert into neg select 5, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD GOL 1'), 100000);
insert into neg select 6, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD GOL 1'), 100000);
insert into neg select 7, public.mercado_aberto_ofertar((select id from mj where nome = 'RBD GOL 1'), 90000000);
select teste.afirmar((select r ->> 'resultado' = 'fechada' from neg where n = 7), 'Depois de 3 recusas na rodada, a IA fecha a porta');
select teste.esperar_erro($$select public.mercado_aberto_ofertar((select id from mj where nome = 'Livre Encalhado'), 1000000)$$, 'clubes da IA');
select teste.esperar_erro($$select public.mercado_aberto_ofertar((select id from mj where nome = 'RBD GOL 2'), 0)$$, 'Proposta inválida');
reset role;
select teste.afirmar((select (r ->> 'dado')::int between 1 and 100
  and (r ->> 'fator')::int = case when (r ->> 'dado')::int <= 15 then 110 when (r ->> 'dado')::int <= 60 then 100 when (r ->> 'dado')::int <= 90 then 95 else 88 end
  -- E1 da auditoria: o dado nunca leva o pedido abaixo do piso escondido da IA
  and (r ->> 'pedido')::bigint = greatest(public.negociacao_negociador(public.negociacao_aplicar(1000000, 80, 100, (r ->> 'fator')::int), 'negociador'),
    (select v from piso8))
  from neg where n = 8), 'Pechincha: o fator do dado entra no pedido do veterano que sobra (ate o piso)');
select teste.afirmar((select count(*) = 0 from public.negociacoes where jogador_id = (select id from mj where nome = 'RBD MEI Craque')), 'Negocio fechado apaga as conversas do jogador');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000101');
-- Craque da Serie A: 5 estrelas recusa a Serie C (1); 3 estrelas pede salario dobrado
select teste.esperar_erro($$select public.mercado_aberto_comprar((select id from mj where nome = 'RBA ATA 1'))$$, 'recusou');
select public.mercado_aberto_comprar((select id from mj where nome = 'RBA ATA 2'));
select teste.afirmar((select salario = 60000 and clube_id = (select id from mc where sigla = 'DAN') from public.jogadores where id = (select id from mj where nome = 'RBA ATA 2')), 'Craque exigente chega com salario dobrado');
select teste.afirmar((select caixa = 24500000 - 4250000 from public.clubes where id = (select id from mc where sigla = 'DAN')), 'Paga o pedido da carencia');
-- Livre encalhado (5 rodadas: -12%) e no DM (1 rodada: -15%): 5M x 85% x 88% = 3,75M; Negociador 3,55M
select public.mercado_aberto_comprar((select id from mj where nome = 'Livre Encalhado'));
select teste.afirmar((select caixa = 20250000 - 3550000 from public.clubes where id = (select id from mc where sigla = 'DAN')), 'Livre encalhado e no DM sai mais barato');
select teste.afirmar((select rodadas_livre = 0 from public.jogadores where id = (select id from mj where nome = 'Livre Encalhado')), 'Quem acha clube zera a contagem do encalhado');
-- Vender para a IA quem esta no DM: 80% menos o desconto (2 rodadas: -20%) = 2M x 80% x 80% = 1,3M
reset role;
update public.jogadores set lesao_rodadas = 2 where nome = 'DAN LAT 1';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000101');
select public.mercado_aberto_vender((select id from mj where nome = 'DAN LAT 1'));
select teste.afirmar((select caixa = 16700000 + 1300000 from public.clubes where id = (select id from mc where sigla = 'DAN')), 'Venda do lesionado para a IA com desconto');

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
select teste.esperar_erro($$select * from public.negociacoes$$, 'permission denied');
select teste.esperar_erro($$select public.negociacao_pedido(gen_random_uuid(), gen_random_uuid())$$, 'permission denied');
set role anon;
select teste.esperar_erro($$select public.mercado_aberto_comprar(gen_random_uuid())$$, 'permission denied');
select teste.esperar_erro($$select public.mercado_aberto_ofertar(gen_random_uuid(), 1)$$, 'permission denied');
select teste.esperar_erro($$select public.mercado_aberto_pechinchar(gen_random_uuid())$$, 'permission denied');
reset role;
select 'teste_mercado_aberto: ok' as resultado;
