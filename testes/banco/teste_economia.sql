-- =====================================================================
-- Testes da Economia da temporada (Marco 3b). Roda depois de teste_regras.sql (usa as funcoes do
-- schema "teste"). Mesmos numeros de src/lib/financas.test.ts.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000e1'),
  ('00000000-0000-0000-0000-0000000000e2'),
  ('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e1');
select public.entrar_com_apelido('Edu Economia', '1111');
select teste.como('00000000-0000-0000-0000-0000000000e2');
select public.entrar_com_apelido('Eva Economia', '2222');
select teste.como('00000000-0000-0000-0000-0000000000e3');
select public.entrar_com_apelido('Ivo Economia', '3333');

-- Liga com 3 vagas na Serie C (Edu, Eva e Ivo) e 1 clube da IA na Serie C
reset role;
insert into public.ligas (codigo, nome, criador_id, seed) values ('ECO234', 'Liga da Economia', '00000000-0000-0000-0000-0000000000e1', 5);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, 'C', v, 'Clube ' || s, s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme()
from public.ligas l, (values (1, 'ECA'), (2, 'ECB'), (3, 'ECI'), (4, 'ECC')) as x(v, s)
where l.codigo = 'ECO234';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e1');
select public.assumir_vaga((select id from public.clubes where sigla = 'ECA'), 'Edu FC', 'EDU', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-0000000000e2');
select public.assumir_vaga((select id from public.clubes where sigla = 'ECB'), 'Eva FC', 'EVA', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-0000000000e3');
select public.assumir_vaga((select id from public.clubes where sigla = 'ECC'), 'Ivo FC', 'IVO', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());

-- Elencos: Edu com 18 exatos (minimos + 5) e folha de $ 500 mil; Eva com 19 (um atacante extra de $ 20M)
reset role;
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select c.liga_id, c.id, c.sigla || ' ' || g, (array['GOL', 'GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'MEI', 'ATA', 'ATA', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'])[g],
       60, 60, 25, 1000000, case when g <= 10 then 30000 else 25000 end, 1000000, 'importado'
from public.clubes c, generate_series(1, 18) g where c.sigla in ('EDU', 'EVA');
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select c.liga_id, c.id, 'Craque da Eva', 'ATA', 85, 85, 27, 20000000, 300000, 20000000, 'importado'
from public.clubes c where c.sigla = 'EVA';
select teste.afirmar((select sum(salario) from public.jogadores where clube_id = (select id from public.clubes where sigla = 'EDU')) = 500000, 'Folha do Edu: $ 500 mil');

-- 1. Antes do campeonato (lobby e Mercado) nao ha obra nem Banco
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e1');
select teste.esperar_erro($$select public.iniciar_obra((select id from public.clubes where sigla = 'EDU'), 'arquibancada')$$, 'campeonato começar');
select teste.esperar_erro($$select public.pegar_emprestimo((select id from public.clubes where sigla = 'EDU'), 'curto', 1000000)$$, 'temporada em andamento');
reset role;
update public.ligas set status = 'temporada' where codigo = 'ECO234';
update public.clubes set caixa = 2000000 where sigla = 'EDU';
update public.clubes set caixa = 0 where sigla = 'EVA';
set role authenticated;

-- 2. Obras: custo do nivel, uma por vez, caixa suficiente, so o tecnico
select teste.como('00000000-0000-0000-0000-0000000000e2');
select teste.esperar_erro($$select public.iniciar_obra((select id from public.clubes where sigla = 'EDU'), 'gramado')$$, 'Só o técnico');
select teste.como('00000000-0000-0000-0000-0000000000e1');
select teste.esperar_erro($$select public.iniciar_obra((select id from public.clubes where sigla = 'EDU'), 'arquibancada')$$, 'Caixa insuficiente');
select teste.esperar_erro($$select public.iniciar_obra((select id from public.clubes where sigla = 'EDU'), 'telhado')$$, 'Setor do estádio inválido');
select public.iniciar_obra((select id from public.clubes where sigla = 'EDU'), 'gramado');
select teste.afirmar((select caixa = 0 and obra_setor = 'gramado' and obra_rodadas_restantes = 2 from public.clubes where sigla = 'EDU'), 'Obra do gramado: $ 2M pagos e 2 rodadas');
select teste.afirmar((select valor = -2000000 and descricao = 'Obra: Gramado (nível 2)' from public.extrato_financeiro where tipo = 'estadio' and clube_id = (select id from public.clubes where sigla = 'EDU')), 'Obra no extrato');
select teste.esperar_erro($$select public.iniciar_obra((select id from public.clubes where sigla = 'EDU'), 'ct')$$, 'uma obra por vez');

-- 3. Banco: limite de 10 rodadas de cota, valores de $ 0,5M, um por vez
select teste.esperar_erro($$select public.pegar_emprestimo((select id from public.clubes where sigla = 'EDU'), 'curto', 10500000)$$, 'Acima do limite');
select teste.esperar_erro($$select public.pegar_emprestimo((select id from public.clubes where sigla = 'EDU'), 'curto', 1250000)$$, 'Valor inválido');
select teste.esperar_erro($$select public.pegar_emprestimo((select id from public.clubes where sigla = 'EDU'), 'eterno', 1000000)$$, 'Plano de empréstimo inválido');
select public.pegar_emprestimo((select id from public.clubes where sigla = 'EDU'), 'curto', 10000000);
select teste.afirmar(
  (select caixa = 10000000 and emprestimo_total = 10500000 and emprestimo_parcela = 2100000 and emprestimo_parcelas_restantes = 5
   from public.clubes where sigla = 'EDU'), 'Curto: $ 10M viram $ 10,5M em 5 parcelas de $ 2,1M');
select teste.esperar_erro($$select public.pegar_emprestimo((select id from public.clubes where sigla = 'EDU'), 'longo', 1000000)$$, 'um por vez');

-- 4. Fechamento da rodada (so o motor; o navegador nao pode)
select teste.esperar_erro($$select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 1)$$, 'permission denied');
reset role;
insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
select l.id, 1, 1, 'C', (select id from public.clubes where sigla = 'EDU'), (select id from public.clubes where sigla = 'EVA'), 1
from public.ligas l where l.codigo = 'ECO234';
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 1);
-- Edu (em casa): 10M + 1M cota + 72 mil bilheteria - 500 mil salarios - 2,1M parcela
select teste.afirmar((select caixa from public.clubes where sigla = 'EDU') = 8472000, 'Rodada do Edu: cota, bilheteria, salarios e parcela');
select teste.afirmar((select emprestimo_parcelas_restantes = 4 and emprestimo_saldo = 8400000 from public.clubes where sigla = 'EDU'), 'Faltam 4 parcelas');
select teste.afirmar((select obra_rodadas_restantes = 1 and estadio_gramado = 1 from public.clubes where sigla = 'EDU'), 'Obra andou 1 rodada');
select teste.afirmar(
  (select string_agg(tipo, ',' order by valor desc) from public.extrato_financeiro
   where rodada = 1 and clube_id = (select id from public.clubes where sigla = 'EDU')) = 'cota_tv,bilheteria,salarios,parcela',
  'Extrato da rodada do Edu');
-- Eva (fora): 0 + 1M - 800 mil (salarios) = 200 mil; sem bilheteria
select teste.afirmar((select caixa from public.clubes where sigla = 'EVA') = 200000, 'Rodada da Eva fora de casa');
-- Rodar de novo a mesma rodada nao cobra duas vezes
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 1);
select teste.afirmar((select caixa from public.clubes where sigla = 'EDU') = 8472000, 'Mesma rodada nao e cobrada duas vezes');

-- 5. A obra acaba na 2a rodada e o setor sobe
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 2);
select teste.afirmar((select obra_setor is null and obra_rodadas_restantes = 0 and estadio_gramado = 2 from public.clubes where sigla = 'EDU'), 'Gramado no nivel 2');

-- 6. Quitar antes paga so o saldo
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e1');
select public.quitar_emprestimo((select id from public.clubes where sigla = 'EDU'));
select teste.afirmar((select emprestimo_plano is null and caixa = 8472000 + 1000000 - 500000 - 2100000 - 6300000 from public.clubes where sigla = 'EDU'), 'Quitado pelo saldo de $ 6,3M');
select teste.esperar_erro($$select public.quitar_emprestimo((select id from public.clubes where sigla = 'EDU'))$$, 'Não há empréstimo');

-- 7. Vermelho: sem obra nem Banco, juros de 3% e venda forcada na 3a rodada seguida
reset role;
update public.clubes set caixa = -1000000 where sigla = 'EVA';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e2');
select teste.esperar_erro($$select public.iniciar_obra((select id from public.clubes where sigla = 'EVA'), 'gramado')$$, 'vermelho');
select teste.esperar_erro($$select public.pegar_emprestimo((select id from public.clubes where sigla = 'EVA'), 'curto', 1000000)$$, 'vermelho');
reset role;
-- Rodada 3: -1M + 1M - 800 mil = -800 mil -> juros 24 mil
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 3);
select teste.afirmar((select caixa = -824000 and rodadas_no_vermelho = 1 from public.clubes where sigla = 'EVA'), 'Eva no vermelho: juros de 3%');
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 4);
select teste.afirmar((select rodadas_no_vermelho = 2 from public.clubes where sigla = 'EVA'), '2 rodadas no vermelho');
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 5);
-- O banco adianta 75% e o craque sai do elenco para o Leilao da Divida (sem clube)
select teste.afirmar((select clube_id is null from public.jogadores where nome = 'Craque da Eva'), 'Venda forcada: o craque saiu do elenco');
select teste.afirmar(
  (select status = 'aberto' and preco_minimo = 15000000 and lance_atual = 0 and lider_clube_id is null and rodada_aberta = 5
          and vendedor_id = (select id from public.clubes where sigla = 'EVA')
   from public.leiloes_divida where jogador_id = (select id from public.jogadores where nome = 'Craque da Eva')),
  'Leilao da Divida aberto com lance minimo de 75% do Preco Base');
select teste.afirmar((select caixa >= 0 and rodadas_no_vermelho = 0 and moral = 70 from public.clubes where sigla = 'EVA'), 'O adiantamento tirou a Eva do vermelho');
select teste.afirmar((select valor = 15000000 and descricao = 'Venda forçada pelo banco (vai a leilão): Craque da Eva' from public.extrato_financeiro where tipo = 'venda_forcada'),
  'Banco adianta 75% do Preco Base');

-- 7b. Lances no Leilao da Divida: so amigos, nunca o endividado, minimo, incremento e caixa
update public.clubes set caixa = 30000000 where sigla in ('EDU', 'IVO');
set role authenticated;
select teste.afirmar((select count(*) = 1 from public.leiloes_divida), 'Os amigos veem o Leilao da Divida');
select teste.como('00000000-0000-0000-0000-0000000000e2');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EVA'), 15000000)$$, 'próprio jogador');
select teste.como('00000000-0000-0000-0000-0000000000e1');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'IVO'), 15000000)$$, 'Só o técnico');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EDU'), 14950000)$$, 'abaixo do mínimo');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EDU'), 15010000)$$, 'múltiplos');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EDU'), 31000000)$$, 'Caixa insuficiente');
select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EDU'), 15000000);
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EDU'), 16000000)$$, 'já tem o maior lance');
select teste.como('00000000-0000-0000-0000-0000000000e3');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'IVO'), 15250000)$$, 'abaixo do mínimo');
select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'IVO'), 15500000);
select teste.como('00000000-0000-0000-0000-0000000000e1');
select public.lance_leilao_divida((select id from public.leiloes_divida), (select id from public.clubes where sigla = 'EDU'), 16000000);
select teste.afirmar((select lance_atual = 16000000 and lider_clube_id = (select id from public.clubes where sigla = 'EDU') from public.leiloes_divida), 'Edu lidera com $ 16M');
-- Ninguem escreve direto na tabela: so pela funcao
select teste.esperar_erro($$update public.leiloes_divida set lance_atual = 99000000$$, 'permission denied');
reset role;
-- Mais 2 leiloes que fecham sem venda: um sem lances e um cujo lider ficou sem o dinheiro
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select l.id, null, n, 'MEI', 70, 70, 28, 6000000, 90000, 6000000, 'importado'
from public.ligas l, (values ('Sem Lance'), ('Lance Furado')) as x(n) where l.codigo = 'ECO234';
insert into public.leiloes_divida (liga_id, temporada, rodada_aberta, jogador_id, vendedor_id, preco_minimo, lance_atual, lider_clube_id)
select l.id, 1, 5, j.id, (select id from public.clubes where sigla = 'EVA'), 4500000,
       case when j.nome = 'Lance Furado' then 99000000 else 0 end,
       case when j.nome = 'Lance Furado' then (select id from public.clubes where sigla = 'IVO') end
from public.ligas l join public.jogadores j on j.liga_id = l.id and j.nome in ('Sem Lance', 'Lance Furado')
where l.codigo = 'ECO234';

-- 8. Rodada 6 fecha os leiloes; sem ninguem para vender (18 exatos), a moral cai 5 por rodada no vermelho
update public.clubes set caixa = -5000000 where sigla = 'EVA';
select public.processar_financas_rodada((select id from public.ligas where codigo = 'ECO234'), 6);
select teste.afirmar((select clube_id = (select id from public.clubes where sigla = 'EDU') from public.jogadores where nome = 'Craque da Eva'),
  'Leilao da Divida: o maior lance levou o craque');
-- Edu: 30M - 16M (lance) + 1M cota - 800 mil (folha com o craque)
select teste.afirmar((select caixa = 14200000 from public.clubes where sigla = 'EDU'), 'Edu pagou o lance na rodada seguinte');
select teste.afirmar((select valor = -16000000 and descricao = 'Leilão da dívida: Craque da Eva' from public.extrato_financeiro
                      where tipo = 'compra' and clube_id = (select id from public.clubes where sigla = 'EDU')), 'Compra no extrato do Edu');
select teste.afirmar((select valor = 1000000 from public.extrato_financeiro where descricao = 'Leilão da dívida (acima dos 75%): Craque da Eva'
                      and clube_id = (select id from public.clubes where sigla = 'EVA')), 'O que passou dos 75% foi para a Eva');
-- Eva: -5M + 1M (diferenca) + 1M cota - 500 mil = -3,5M -> juros de 105 mil
select teste.afirmar((select caixa = -3605000 from public.clubes where sigla = 'EVA'), 'Caixa da Eva com a diferenca do leilao');
select teste.afirmar((select moral = 65 and rodadas_no_vermelho = 1 from public.clubes where sigla = 'EVA'), 'Sem venda possivel, a moral cai');
select teste.afirmar((select count(*) = 18 from public.jogadores where clube_id = (select id from public.clubes where sigla = 'EVA')), 'Elenco da Eva continua com 18');
select teste.afirmar((select string_agg(status, ',' order by status) = 'sem_lances,sem_lances,vendido' and bool_and(encerrado_em is not null) from public.leiloes_divida),
  'Leiloes fechados: 1 vendido e 2 sem venda');
select teste.afirmar((select bool_and(clube_id is null) from public.jogadores where nome in ('Sem Lance', 'Lance Furado')),
  'Sem venda, o jogador fica livre no mercado');
select teste.afirmar((select caixa = 30000000 + 1000000 from public.clubes where sigla = 'IVO'), 'Ivo sem o dinheiro nao pagou nada (so recebeu a cota)');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000e3');
select teste.esperar_erro($$select public.lance_leilao_divida((select id from public.leiloes_divida where status = 'vendido'), (select id from public.clubes where sigla = 'IVO'), 20000000)$$, 'já terminou');
reset role;

-- 9. Premiacao do fim da temporada (so o motor)
select teste.afirmar(public.financas_premiar((select id from public.clubes where sigla = 'EDU'), 1) = 6000000, 'Campeao da Serie C: $ 6M');
select teste.afirmar(public.financas_premiar((select id from public.clubes where sigla = 'EDU'), 5) = 0, '5o lugar nao ganha premio');
set role authenticated;
select teste.esperar_erro($$select public.financas_premiar((select id from public.clubes where sigla = 'EDU'), 1)$$, 'permission denied');
-- Ninguem le a tabela de controle das rodadas pelo navegador
select teste.esperar_erro($$select * from public.financas_rodadas$$, 'permission denied');
reset role;

-- 10. Numeros iguais aos da lib (src/lib/financas.test.ts)
select teste.afirmar(public.financas_bilheteria('A', 5, false) = 3200000, 'Bilheteria A nivel 5');
select teste.afirmar(public.financas_bilheteria('A', 5, true) = 2400000, 'Bilheteria com obra na arquibancada');
select teste.afirmar(public.financas_bilheteria('C', 1, false) = 72000, 'Bilheteria C nivel 1');
select teste.afirmar(public.financas_cota('A', true, 5) = 4800000, 'Cota noturna A com iluminacao 5');
select teste.afirmar((select sum(public.financas_custo_obra(s, n)) from unnest(array['arquibancada', 'gramado', 'ct', 'iluminacao']) s, generate_series(2, 5) n) = 175000000,
  'Obras: $ 175M ate o maximo');

select 'Economia: todos os testes passaram' as resultado;
