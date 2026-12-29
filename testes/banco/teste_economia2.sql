-- =====================================================================
-- Economia 2 das ligas novas (Grupo 3 do teste dos amigos, 2026-12-29): cota e premiacao maiores, limite
-- do Banco em 20 cotas, emprestimo de socorro no vermelho, preco do ingresso e, na Copa do Brasil, premio
-- por fase e bilheteria dividida 70/30. Mesmos numeros de src/lib/financas.test.ts (economia 2).
-- Roda depois de teste_regras.sql (usa as funcoes do schema "teste").
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- 1. Contas puras (iguais ao TS)
reset role;
select teste.afirmar(public.financas_cota('C', false, 1, 2) = 1300000, 'Cota da Serie C na economia 2');
select teste.afirmar(public.financas_cota('B', false, 1, 2) = 2500000, 'Cota da Serie B na economia 2');
select teste.afirmar(public.financas_cota('A', true, 5, 2) = 5400000, 'Cota noturna da A com iluminacao 5 na economia 2');
select teste.afirmar(public.financas_cota('A', true, 5) = 4800000, 'Economia 1 continua igual');
select teste.afirmar(public.financas_bilheteria('C', 1, false, 'normal', 70) = 72000, 'Ingresso normal: o de sempre');
select teste.afirmar(public.financas_bilheteria('C', 1, false, 'popular', 70) = 63000, 'Ingresso popular: 3000 x $ 21');
select teste.afirmar(public.financas_bilheteria('C', 1, false, 'caro', 70) = 76000, 'Ingresso caro: 1800 x $ 42');
select teste.afirmar(public.financas_bilheteria('C', 1, false, 'caro', 40) = 50000, 'Caro na fase ruim: 1200 x $ 42');
select teste.afirmar(public.financas_bilheteria('A', 5, false, 'popular', 70) = 2800000, 'Popular na A enche o estadio (50 mil x $ 56)');
select teste.afirmar(public.financas_bilheteria('B', 2, true, 'popular', 70) = 207000, 'Popular com obra: 5906 x $ 35');
select teste.afirmar(public.copas_premio_fase('CB', 'oitavas', 2) = 1000000, 'Oitavas da Copa do Brasil: $ 1M');
select teste.afirmar(public.copas_premio_fase('CB', 'dezesseis_avos', 2) = 500000, '2a fase da Copa do Brasil: $ 0,5M');
select teste.afirmar(public.copas_premio_fase('LIB', 'quartas', 2) = 4000000, 'Quartas da Libertadores: $ 4M');
select teste.afirmar(public.copas_premio_fase('CB', 'oitavas', 1) = 0, 'Economia 1 sem premio por fase');
select teste.afirmar(public.copas_premio_fase('MUN', 'quartas', 2) = 0, 'Mundial sem premio por fase');

-- 2. Liga nova com economia 2 (e o config recusa versao desconhecida)
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000d7'),
  ('00000000-0000-0000-0000-0000000000d8');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d7');
select public.entrar_com_apelido('Fabi Economia', '1111');
select teste.como('00000000-0000-0000-0000-0000000000d8');
select public.entrar_com_apelido('Fred Economia', '2222');
reset role;
select teste.esperar_erro(
  $$insert into public.ligas (codigo, nome, criador_id, seed, config) values ('ECX234', 'Errada', '00000000-0000-0000-0000-0000000000d7', 5, '{"modo": "carreira", "economia": 3}')$$,
  'ligas_config_valida');
insert into public.ligas (codigo, nome, criador_id, seed, config)
values ('ECN234', 'Liga da Economia 2', '00000000-0000-0000-0000-0000000000d7', 5, '{"modo": "carreira", "economia": 2}');
select teste.afirmar((select public.liga_economia(l) from public.ligas l where codigo = 'ECN234') = 2, 'Liga nova com economia 2');
select teste.afirmar((select public.liga_economia(l) from public.ligas l where codigo = 'ECO234') = 1, 'Liga antiga com economia 1');
select teste.afirmar((select orcamento_inicial from public.ligas where codigo = 'ECN234') = 54000000, 'Orcamento padrao de $ 54M');
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'C', v, 'Clube ' || s, s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme()
from public.ligas l, (values (1, 'XQA'), (2, 'XQB'), (3, 'XQI')) as x(v, s)
where l.codigo = 'ECN234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d7');
select public.assumir_vaga(teste.clube('XQA'), 'Fabi FC', 'FBQ', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-0000000000d8');
select public.assumir_vaga(teste.clube('XQB'), 'Fred FC', 'FRQ', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select c.liga_id, c.id, c.sigla || ' ' || g, (array['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'])[g],
       60, 60, 25, 1000000, case when g <= 10 then 30000 else 25000 end, 1000000, 'importado'
from public.clubes c, generate_series(1, 18) g where c.sigla in ('FBQ', 'FRQ');
update public.ligas set status = 'temporada' where codigo = 'ECN234';
update public.clubes set caixa = -3000000, moral = 70 where sigla = 'FBQ';
update public.clubes set caixa = 1000000, moral = 70 where sigla = 'FRQ';

-- 3. Banco: socorro so no vermelho (ate o que falta + $ 2M) e limite normal de 20 cotas
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000d7');
select teste.esperar_erro($$select public.pegar_emprestimo(teste.clube('FBQ'), 'curto', 1000000)$$, 'Caixa no vermelho');
select teste.esperar_erro($$select public.pegar_emprestimo(teste.clube('FBQ'), 'socorro', 5500000)$$, 'Acima do socorro');
select public.pegar_emprestimo(teste.clube('FBQ'), 'socorro', 5000000);
select teste.afirmar(
  (select caixa = 2000000 and emprestimo_plano = 'socorro' and emprestimo_total = 6000000 and emprestimo_parcela = 600000 and emprestimo_parcelas_restantes = 10
   from public.clubes where sigla = 'FBQ'), 'Socorro: $ 5M viram $ 6M em 10 parcelas de $ 0,6M');
select teste.afirmar((select descricao = 'Empréstimo do Banco (plano Socorro)' from public.extrato_financeiro where tipo = 'emprestimo' and clube_id = teste.clube('FBQ')), 'Socorro no extrato');
select teste.esperar_erro($$select public.definir_ingresso(teste.clube('FRQ'), 'caro')$$, 'Só o técnico');
select teste.esperar_erro($$select public.definir_ingresso(teste.clube('FBQ'), 'vip')$$, 'Preço de ingresso inválido');
select public.definir_ingresso(teste.clube('FBQ'), 'popular');
select teste.como('00000000-0000-0000-0000-0000000000d8');
select teste.esperar_erro($$select public.pegar_emprestimo(teste.clube('FRQ'), 'socorro', 1000000)$$, 'só para quem está no vermelho');
select teste.esperar_erro($$select public.pegar_emprestimo(teste.clube('FRQ'), 'curto', 26500000)$$, 'Acima do limite');
select public.pegar_emprestimo(teste.clube('FRQ'), 'curto', 26000000);
-- Na liga antiga o socorro nao existe
reset role;
update public.clubes set caixa = caixa - 1000000000 where sigla = 'EVA';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e2');
select teste.esperar_erro($$select public.pegar_emprestimo(teste.clube('EVA'), 'socorro', 1000000)$$, 'só existe nas ligas novas');
reset role;
update public.clubes set caixa = caixa + 1000000000 where sigla = 'EVA';

-- 4. Rodada da liga nova: cota de $ 1,3M, ingresso popular (+2 de moral em casa) e a parcela do socorro
reset role;
insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
select l.id, 1, 1, 'C', teste.clube('FBQ'), teste.clube('FRQ'), 1 from public.ligas l where l.codigo = 'ECN234';
select public.processar_financas_rodada(teste.liga('ECN234'), 1);
-- Fabi (em casa): 2M + 1,3M + 63 mil - 500 mil - 600 mil
select teste.afirmar((select caixa from public.clubes where sigla = 'FBQ') = 2263000, 'Rodada da Fabi: cota nova, ingresso popular e parcela do socorro');
select teste.afirmar((select moral from public.clubes where sigla = 'FBQ') = 72, 'Ingresso popular: +2 de moral em casa');
select teste.afirmar((select valor from public.extrato_financeiro where clube_id = teste.clube('FBQ') and rodada = 1 and tipo = 'parcela') = -600000, 'Parcela 1/10 do socorro');
-- Fred (fora): 27M + 1,3M - 500 mil - 5,46M (parcela do curto de $ 27,3M)
select teste.afirmar((select caixa from public.clubes where sigla = 'FRQ') = 22340000, 'Rodada do Fred');
select teste.afirmar((select moral from public.clubes where sigla = 'FRQ') = 70, 'Fora de casa o ingresso nao mexe na moral');
-- A IA continua guardando 25% da cota antiga (a economia da IA nao mudou)
select teste.afirmar((select caixa from public.clubes where sigla = 'XQI') = 250000, 'IA guarda 25% da cota antiga');

-- 5. Premiacao da economia 2 (+25%)
select teste.afirmar(public.financas_premiar(teste.clube('FBQ'), 1) = 7500000, 'Campeao da Serie C na economia 2: $ 7,5M');
select teste.afirmar(public.financas_premiar(teste.clube('FRQ'), 4) = 2500000, '4o da Serie C na economia 2: $ 2,5M');

-- 6. Copa do Brasil na economia 2: premio por chegar as oitavas e a bilheteria dividida 70/30
update public.clubes set caixa = 0 where sigla in ('FBQ', 'FRQ');
insert into public.partidas (liga_id, temporada, rodada, divisao, fase, grupo, mandante_id, visitante_id, seed)
select l.id, 1, 2, 'CB', 'oitavas', 1, teste.clube('FBQ'), teste.clube('FRQ'), 2 from public.ligas l where l.codigo = 'ECN234';
select public.copas_financas_rodada((select l from public.ligas l where l.codigo = 'ECN234'), 2);
-- Fabi: 1,5M cota + 1M oitavas + 44 mil (70% de 63 mil) - 500 mil salarios
select teste.afirmar((select caixa from public.clubes where sigla = 'FBQ') = 2044000, 'Copa do Brasil: mandante com 70% da bilheteria e o premio das oitavas');
select teste.afirmar((select descricao from public.extrato_financeiro where clube_id = teste.clube('FBQ') and rodada = 2 and tipo = 'premiacao') = 'Premiação: chegou às oitavas da Copa do Brasil', 'Premio por fase no extrato');
-- Fred: 1,5M + 1M + 19 mil (30%) - 500 mil
select teste.afirmar((select caixa from public.clubes where sigla = 'FRQ') = 2019000, 'Copa do Brasil: visitante com 30% da bilheteria do mandante');
select teste.afirmar((select descricao from public.extrato_financeiro where clube_id = teste.clube('FRQ') and rodada = 2 and tipo = 'bilheteria') = 'Bilheteria do mandante (30%)', 'Parte do visitante no extrato');

-- 7. Copa do Brasil na economia 2: a organizacao paga o voo comercial do visitante (so a diferenca do fretado)
update public.clubes set cidade = 'Recife', estado = 'PE', lat = -8.05, lng = -34.9 where sigla = 'FRQ';
insert into public.partida_preparos (partida_id, clube_id, liga_id, temporada, transporte)
select p.id, teste.clube('FRQ'), p.liga_id, 1, 'fretado' from public.partidas p where p.divisao = 'CB' and p.rodada = 2 and p.mandante_id = teste.clube('FBQ');
select teste.afirmar(
  (select c.valor = public.pre_jogo_custo_viagem('fretado', public.pre_jogo_km(teste.clube('FBQ'), teste.clube('FRQ')), 'C')
                  - public.pre_jogo_custo_viagem('comercial', public.pre_jogo_km(teste.clube('FBQ'), teste.clube('FRQ')), 'C')
   from public.partidas p, public.pre_jogo_custos(p.id, teste.clube('FRQ')) c
   where p.divisao = 'CB' and p.rodada = 2 and p.mandante_id = teste.clube('FBQ') and c.tipo = 'viagem'),
  'Fretado na Copa do Brasil: paga so a diferenca para o voo comercial');
update public.partida_preparos set transporte = 'comercial' where clube_id = teste.clube('FRQ');
select teste.afirmar(
  (select count(*) from public.partidas p, public.pre_jogo_custos(p.id, teste.clube('FRQ')) c
   where p.divisao = 'CB' and p.rodada = 2 and p.mandante_id = teste.clube('FBQ') and c.tipo = 'viagem') = 0,
  'Voo comercial na Copa do Brasil: de graca');

-- 8. Ritmo do Mercado (item 29): sem o campo e Normal; Rapido e Calmo mudam os tempos; valor estranho e recusado
select teste.esperar_erro(
  $$insert into public.ligas (codigo, nome, criador_id, seed, config) values ('ECY234', 'Errada', '00000000-0000-0000-0000-0000000000d7', 5, '{"modo": "carreira", "mercado": "turbo"}')$$,
  'ligas_config_valida');
select teste.afirmar((select (t.primeira, t.selecao, t.abertura, t.reset) = (900, 300, 15, 8) from public.ligas l, public.mercado_tempos(l.id) t where l.codigo = 'ECN234'), 'Ritmo do Mercado: Normal sem o campo');
update public.ligas set config = config || '{"mercado": "rapido"}' where codigo = 'ECN234';
select teste.afirmar((select (t.primeira, t.selecao, t.abertura, t.reset) = (480, 180, 10, 6) from public.ligas l, public.mercado_tempos(l.id) t where l.codigo = 'ECN234'), 'Ritmo do Mercado: Rapido');
update public.ligas set config = config || '{"mercado": "calmo"}' where codigo = 'ECN234';
select teste.afirmar((select (t.primeira, t.selecao, t.abertura, t.reset) = (1200, 480, 20, 12) from public.ligas l, public.mercado_tempos(l.id) t where l.codigo = 'ECN234'), 'Ritmo do Mercado: Calmo');
select public.mercado_nova_rodada((select id from public.ligas where codigo = 'ECN234'));
select teste.afirmar(
  (select extract(epoch from (r.termina_em - r.comeca_em))::int = 480 from public.mercado_rodadas r join public.ligas l on l.id = r.liga_id where l.codigo = 'ECN234' order by r.numero desc limit 1),
  'Rodada de selecao no ritmo Calmo dura 8 minutos');
delete from public.mercado_rodadas where liga_id = (select id from public.ligas where codigo = 'ECN234');
update public.ligas set config = config - 'mercado' where codigo = 'ECN234';

-- 9. Series A e B sem mata-mata (item 43): a divisao termina com o ultimo jogo e o podio e a tabela
select teste.esperar_erro(
  $$insert into public.ligas (codigo, nome, criador_id, seed, config) values ('PCY234', 'Errada', '00000000-0000-0000-0000-0000000000d7', 5, '{"modo": "carreira", "mataMata": "nao"}')$$,
  'ligas_config_valida');
insert into public.ligas (codigo, nome, criador_id, seed, status, temporada_atual, config)
values ('PCX234', 'Pontos Corridos', '00000000-0000-0000-0000-0000000000d7', 9, 'temporada', 1, '{"modo": "carreira", "mataMata": false}');
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'A', v, 'Corrido ' || v, 'PC' || chr(64 + v), 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme()
from public.ligas l, generate_series(1, 4) v where l.codigo = 'PCX234';
-- Turno unico: o mandante de vaga menor ganha 1 x 0 (PCA 9 pontos, PCB 6, PCC 3, PCD 0)
insert into public.partidas (liga_id, temporada, rodada, divisao, fase, mandante_id, visitante_id, seed, status, gols_mandante, gols_visitante)
select l.id, 1, row_number() over (), 'A', 'pontos_corridos', m.id, v.id, 1, 'encerrada', 1, 0
from public.ligas l join public.clubes m on m.liga_id = l.id join public.clubes v on v.liga_id = l.id and v.vaga > m.vaga
where l.codigo = 'PCX234';
select teste.afirmar(not public.liga_mata_mata((select id from public.ligas where codigo = 'PCX234')) and public.liga_mata_mata((select id from public.ligas where codigo = 'ECN234')), 'Sem mata-mata so com "mataMata": false');
select teste.afirmar(public.temporada_divisao_concluida((select id from public.ligas where codigo = 'PCX234'), 1, 'A'), 'Pontos corridos: a Serie A acaba com o ultimo jogo');
select teste.afirmar(public.temporada_proxima_fase((select id from public.ligas where codigo = 'PCX234'), 'A') = 0, 'Pontos corridos: sem semifinal');
select teste.afirmar(
  (select public.temporada_resultado(l.id, 1, 'A') -> 'podio' = to_jsonb(array[teste.clube('PCA'), teste.clube('PCB'), teste.clube('PCC'), teste.clube('PCD')]) from public.ligas l where l.codigo = 'PCX234'),
  'Pontos corridos: o podio e a tabela');
update public.partidas set status = 'agendada' where liga_id = (select id from public.ligas where codigo = 'PCX234') and rodada = 6;
select teste.afirmar(not public.temporada_divisao_concluida((select id from public.ligas where codigo = 'PCX234'), 1, 'A'), 'Pontos corridos: com jogo pendente nao acabou');

select 'Economia 2: tudo certo' as ok;
