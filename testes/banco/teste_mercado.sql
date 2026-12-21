-- =====================================================================
-- Testes do Mercado Inicial e do Leilao ao vivo (Marco 3). Roda depois de teste_regras.sql
-- (usa as funcoes do schema "teste"). Mesmos numeros redondos de src/lib/mercado.test.ts.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000f1'),
  ('00000000-0000-0000-0000-0000000000f2'),
  ('00000000-0000-0000-0000-0000000000f3');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.entrar_com_apelido('Fabi', '1111');
select teste.como('00000000-0000-0000-0000-0000000000f2');
select public.entrar_com_apelido('Gil', '2222');
select teste.como('00000000-0000-0000-0000-0000000000f3');
select public.entrar_com_apelido('Hugo', '3333');

-- Liga com 3 vagas na Serie C e 1 clube da IA na Serie A (montada como o banco, sem o lobby)
reset role;
-- Orcamento de $ 70M fixo: as contas da trava abaixo foram feitas com ele (o padrao de liga nova e $ 63M)
insert into public.ligas (codigo, nome, criador_id, seed, orcamento_inicial) values ('MER234', 'Liga do Mercado', '00000000-0000-0000-0000-0000000000f1', 9, 70000000);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva)
select l.id, d, v, 'Clube ' || s, s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme()
from public.ligas l, (values ('C', 1, 'MCA'), ('C', 2, 'MCB'), ('C', 3, 'MCC'), ('A', 1, 'MIA')) as x(d, v, s)
where l.codigo = 'MER234';
-- 60 livres baratos ($ 900 mil, 10 por posicao), 2 meias de $ 6M livres e o elenco da IA:
-- 17 baratos + 1 craque de $ 45M (exatamente 18)
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select l.id, null, 'Livre ' || g, (array['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'])[1 + g % 6], 50, 50, 25, 900000, 13500, 900000, 'importado'
from public.ligas l, generate_series(1, 60) g where l.codigo = 'MER234';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select l.id, null, n, 'MEI', 70, 70, 25, 6000000, 90000, 6000000, 'importado'
from public.ligas l, (values ('Meia Um'), ('Meia Dois')) as x(n) where l.codigo = 'MER234';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select l.id, c.id, 'IA ' || g, (array['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'])[1 + g % 6], 60, 60, 25, 2500000, 37500, 2500000, 'importado'
from public.ligas l join public.clubes c on c.liga_id = l.id and c.sigla = 'MIA', generate_series(1, 17) g where l.codigo = 'MER234';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select l.id, c.id, 'Craque', 'ATA', 88, 90, 27, 45000000, 675000, 45000000, 'importado'
from public.ligas l join public.clubes c on c.liga_id = l.id and c.sigla = 'MIA' where l.codigo = 'MER234';

set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.assumir_vaga((select id from public.clubes where sigla = 'MCA'), 'Fabi FC', 'FAB', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.como('00000000-0000-0000-0000-0000000000f2');
select public.assumir_vaga((select id from public.clubes where sigla = 'MCB'), 'Gil FC', 'GIL', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme());
select teste.afirmar((select caixa from public.clubes where sigla = 'GIL') = 70000000, 'Clube recebe o orcamento da liga');

-- 1. Abrir o Mercado: so o criador, no lobby, com todos os tecnicos de Forja pronta
select teste.esperar_erro($$select public.abrir_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'Só o criador');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.esperar_erro($$select public.abrir_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'terminar a Forja');
reset role;
update public.clubes set forja_concluida = true where sigla in ('FAB', 'GIL');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.abrir_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select status from public.ligas where codigo = 'MER234') = 'mercado', 'Mercado aberto');
select teste.afirmar(
  (select status = 'espera' and numero = 1 and termina_em is null
   from public.mercado_rodadas where liga_id = (select id from public.ligas where codigo = 'MER234')),
  'Rodada 1 na Sala do Mercado, sem relogio');
select teste.esperar_erro($$select public.abrir_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'já foi aberto');

-- 1b. Sala do Mercado: o relogio so comeca com todos prontos (ou o criador comeca sem quem falta)
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Craque'), true)$$, 'ainda não começou');
select teste.esperar_erro($$select public.pausar_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'ainda não começou');
select teste.esperar_erro($$select public.comecar_sem_quem_falta((select id from public.ligas where codigo = 'MER234'))$$, 'Estou pronto');
select teste.como('00000000-0000-0000-0000-0000000000f2');
select teste.esperar_erro($$select public.comecar_sem_quem_falta((select id from public.ligas where codigo = 'MER234'))$$, 'Só o criador');
select public.marcar_pronto((select id from public.ligas where codigo = 'MER234'), true);
select public.marcar_pronto((select id from public.ligas where codigo = 'MER234'), false);
select teste.afirmar((select count(*) from public.mercado_confirmacoes) = 0, 'Gil desfez o pronto');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.marcar_pronto((select id from public.ligas where codigo = 'MER234'), true);
select teste.afirmar((select status from public.mercado_rodadas where numero = 1) = 'espera', 'Falta o Gil ficar pronto');
select teste.esperar_erro($$select public.comecar_sem_quem_falta((select id from public.ligas where codigo = 'MER234'))$$, '1 minuto');
reset role;
update public.mercado_rodadas set aberta_em = now() - interval '61 seconds';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.comecar_sem_quem_falta((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar(
  (select status = 'selecao' and comeca_em > now() and termina_em > now() + interval '900 seconds'
     and termina_em <= now() + interval '904 seconds'
   from public.mercado_rodadas where numero = 1),
  'Rodada 1: contagem de 3 segundos e 15 minutos de selecao');
select teste.afirmar((select count(*) from public.mercado_confirmacoes) = 0, 'Os prontos da Sala nao contam como alvos confirmados');
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Craque'), true)$$, 'ainda não começou');
select teste.esperar_erro($$select public.marcar_pronto((select id from public.ligas where codigo = 'MER234'), true)$$, 'Sala do Mercado já fechou');
reset role;
update public.mercado_rodadas set comeca_em = now() - interval '1 second';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.como('00000000-0000-0000-0000-0000000000f3');
select teste.esperar_erro($$select public.assumir_vaga((select id from public.clubes where sigla = 'MCC'), 'Hugo FC', 'HUG', 'SP', 'Campinas', 0, 0, teste.escudo(), teste.uniforme(), teste.uniforme())$$, 'vagas foram fechadas');

-- 2. Marcar interesse: so pela funcao, so o proprio clube, com a trava anti-falencia
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Craque'), true)$$, 'não comanda um clube');
select teste.esperar_erro($$select public.estado_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'não participa');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.esperar_erro($$insert into public.mercado_interesses (liga_id, rodada_id, clube_id, jogador_id)
  select r.liga_id, r.id, (select id from public.clubes where sigla = 'FAB'), (select id from public.jogadores where nome = 'Meia Um')
  from public.mercado_rodadas r join public.ligas l on l.id = r.liga_id where l.codigo = 'MER234'$$, 'permission denied');
select public.marcar_interesse((select id from public.jogadores where nome = 'Craque'), true);
-- craque de $ 45M + meia de $ 6M + 16 vagas x $ 0,9M = 65,4M: cabe. Mais um de $ 6M: 57M + 15 x 0,9M = 70,5M, nao cabe
select public.marcar_interesse((select id from public.jogadores where nome = 'Meia Um'), true);
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Meia Dois'), true)$$, 'Trava anti-falência');
select public.marcar_interesse((select id from public.jogadores where nome = 'Meia Um'), false);
select teste.como('00000000-0000-0000-0000-0000000000f2');
select public.marcar_interesse((select id from public.jogadores where nome = 'Craque'), true);
select public.marcar_interesse((select id from public.jogadores where nome = 'Meia Um'), true);
-- interesses secretos: cada um ve so os seus
select teste.afirmar((select count(*) from public.mercado_interesses) = 2, 'Gil ve so os 2 interesses dele');
select teste.afirmar(
  jsonb_array_length(public.estado_mercado((select id from public.ligas where codigo = 'MER234')) -> 'meus_interesses') = 2,
  'estado_mercado devolve os interesses do proprio clube');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.afirmar((select count(*) from public.mercado_interesses) = 1, 'Fabi ve so o interesse dela');

-- 2b. Pausa do criador: ninguem marca e o tempo que faltava volta igual
select teste.esperar_erro($$select public.retomar_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'não está pausado');
select public.pausar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.esperar_erro($$select public.pausar_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'já está pausado');
select teste.como('00000000-0000-0000-0000-0000000000f2');
select teste.esperar_erro($$select public.retomar_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'Só o criador');
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Livre 1'), true)$$, 'pausado');
reset role;
update public.mercado_rodadas set pausada_em = pausada_em - interval '60 seconds', comeca_em = comeca_em - interval '60 seconds',
  termina_em = now() - interval '1 second' where numero = 1;
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
-- pausado, o prazo vencido nao fecha a rodada
select public.avancar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select status from public.mercado_rodadas where numero = 1) = 'selecao', 'Pausado, nada avanca');
select public.retomar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar(
  (select pausada_em is null and termina_em > now() + interval '55 seconds' from public.mercado_rodadas where numero = 1),
  'Retomar devolve o tempo que ficou pausado');
reset role;
update public.mercado_rodadas set termina_em = now() + interval '300 seconds' where numero = 1;
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');

-- 3. Antes do tempo e sem todos confirmarem, nada avanca
select public.avancar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select status from public.mercado_rodadas where numero = 1) = 'selecao', 'Rodada continua na selecao');
select public.confirmar_alvos((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select status from public.mercado_rodadas where numero = 1) = 'selecao', 'Falta o Gil confirmar');
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Meia Dois'), true)$$, 'já confirmou');

-- 4. Todos confirmaram: apuracao (compra direta) e fila do leilao
select teste.como('00000000-0000-0000-0000-0000000000f2');
select public.confirmar_alvos((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select clube_id from public.jogadores where nome = 'Meia Um') = (select id from public.clubes where sigla = 'GIL'), 'Meia Um comprado direto pelo Gil');
select teste.afirmar((select caixa from public.clubes where sigla = 'GIL') = 64000000, 'Gil pagou o Preco Base ($ 6M)');
select teste.afirmar(
  (select status = 'ativo' and lider_clube_id is null and lance_atual = 45000000 and termina_em > now() + interval '10 seconds'
   from public.leiloes where jogador_id = (select id from public.jogadores where nome = 'Craque')),
  'Leilao do Craque aberto pelo Preco Base com 15 segundos');

-- 5. Lances: so interessados, valor certo, nunca o lider de novo
select teste.como('00000000-0000-0000-0000-0000000000f3');
select teste.esperar_erro($$select public.dar_lance((select id from public.leiloes limit 1), 45000000)$$, 'Só quem marcou');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.esperar_erro($$select public.dar_lance((select id from public.leiloes limit 1), 46000000)$$, 'cobriu antes');
select public.dar_lance((select id from public.leiloes limit 1), 45000000);
select teste.esperar_erro($$select public.dar_lance((select id from public.leiloes limit 1), 45500000)$$, 'já está ganhando');
select teste.como('00000000-0000-0000-0000-0000000000f2');
select public.dar_lance((select id from public.leiloes limit 1), 45500000);
select teste.afirmar((select count(*) from public.leilao_lances) = 2, 'Feed com 2 lances');
select teste.afirmar((select termina_em > now() + interval '7 seconds' from public.leiloes limit 1), 'Relogio volta para pelo menos 8 segundos');

-- 5b. Lance automatico: teto secreto, cobre pelo incremento minimo
select teste.esperar_erro($$select * from public.leilao_lances_automaticos$$, 'permission denied');
select teste.como('00000000-0000-0000-0000-0000000000f3');
select teste.esperar_erro($$select public.definir_lance_automatico((select id from public.leiloes limit 1), 50000000)$$, 'Só quem marcou');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.esperar_erro($$select public.definir_lance_automatico((select id from public.leiloes limit 1), 45500000)$$, 'maior que o lance atual');
select public.definir_lance_automatico((select id from public.leiloes limit 1), 46500000);
select teste.afirmar(
  (select lance_atual = 46000000 and lider_clube_id = (select id from public.clubes where sigla = 'FAB') from public.leiloes limit 1),
  'O banco cobriu sozinho por $ 46M');
select teste.afirmar(
  (select automatico from public.leilao_lances order by criado_em desc, valor desc limit 1),
  'Lance marcado como automatico no feed');
select teste.afirmar(
  (public.estado_mercado((select id from public.ligas where codigo = 'MER234')) -> 'meus_automaticos' ->> (select id::text from public.leiloes limit 1))::bigint = 46500000,
  'estado_mercado mostra o teto so para o dono');
select teste.como('00000000-0000-0000-0000-0000000000f2');
select teste.afirmar(
  (public.estado_mercado((select id from public.ligas where codigo = 'MER234')) -> 'meus_automaticos') = '{}'::jsonb,
  'O teto da Fabi e secreto para o Gil');
-- Gil deixa ate $ 46,4M: o proximo lance dele seria $ 46,5M, acima do teto; nada muda
select public.definir_lance_automatico((select id from public.leiloes limit 1), 46400000);
select teste.afirmar((select count(*) from public.leilao_lances) = 3, 'Teto abaixo do proximo lance nao cobre');
-- pausado, ninguem da lance
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.pausar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.como('00000000-0000-0000-0000-0000000000f2');
select teste.esperar_erro($$select public.dar_lance((select id from public.leiloes limit 1), 46500000)$$, 'pausado');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.retomar_mercado((select id from public.ligas where codigo = 'MER234'));
-- leilao rolando: o tempo nao acabou, nada fecha
select public.avancar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select status from public.leiloes limit 1) = 'ativo', 'Leilao continua ativo');
select teste.esperar_erro($$update public.leiloes set termina_em = now()$$, 'permission denied');

-- 6. O tempo acaba: martelo para o lider, o clube da IA recebe e abre a rodada 2
reset role;
update public.leiloes set termina_em = now() - interval '1 second';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.avancar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select clube_id from public.jogadores where nome = 'Craque') = (select id from public.clubes where sigla = 'FAB'), 'Craque arrematado pela Fabi');
select teste.afirmar((select caixa from public.clubes where sigla = 'FAB') = 24000000, 'Fabi pagou o lance ($ 46M)');
select teste.afirmar((select caixa from public.clubes where sigla = 'MIA') = 46000000, 'Clube da IA recebeu a venda');
select teste.afirmar((select caixa from public.clubes where sigla = 'GIL') = 64000000, 'Gil perdeu o leilao e so pagou a compra direta');
select teste.afirmar((select count(*) from public.extrato_financeiro where tipo in ('compra', 'leilao', 'venda')) = 3, 'Extrato com compra, leilao e venda');
select teste.afirmar((select status from public.mercado_rodadas where numero = 2) = 'selecao', 'Rodada 2 aberta');
select teste.afirmar(
  (select termina_em > now() + interval '290 seconds' and termina_em <= now() + interval '301 seconds'
   from public.mercado_rodadas where numero = 2),
  'Rodada 2 em diante: 5 minutos de selecao');
-- a rodada 2 abriu na mesma chamada: a foto do Mercado ainda mostra o leilao vendido da rodada 1 (martelo na tela)
select teste.afirmar(
  (select bool_or(l ->> 'status' = 'encerrado' and l ->> 'vencedor_clube_id' = (select id::text from public.clubes where sigla = 'FAB'))
   from jsonb_array_elements(public.estado_mercado((select id from public.ligas where codigo = 'MER234')) -> 'leiloes') l),
  'estado_mercado traz o leilao vendido da rodada anterior');
select teste.esperar_erro($$select public.encerrar_compras((select id from public.ligas where codigo = 'MER234'))$$, '18 jogadores ou mais');

-- 7. Negociador: compra direta por 95% do Preco Base
reset role;
update public.clubes set arquetipo = 'negociador' where sigla = 'FAB';
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.marcar_interesse((select id from public.jogadores where nome = 'Meia Dois'), true);
select public.confirmar_alvos((select id from public.ligas where codigo = 'MER234'));
select teste.como('00000000-0000-0000-0000-0000000000f2');
select public.confirmar_alvos((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select caixa from public.clubes where sigla = 'FAB') = 18300000, 'Negociador pagou $ 5,7M (95%)');
select teste.afirmar((select status from public.mercado_rodadas where numero = 3) = 'selecao', 'Rodada 3 aberta');

-- 8. Completar e encerrar: so o criador, a partir da 3a rodada
select teste.esperar_erro($$select public.completar_e_encerrar_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'Só o criador');
select teste.esperar_erro($$select public.mercado_transferir((select id from public.jogadores where nome = 'Livre 1'), (select id from public.clubes where sigla = 'GIL'), 0, 'compra')$$, 'permission denied');
select teste.esperar_erro($$select public.mercado_fechar((select id from public.ligas where codigo = 'MER234'))$$, 'permission denied');
select teste.como('00000000-0000-0000-0000-0000000000f1');
select public.completar_e_encerrar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.afirmar((select status from public.ligas where codigo = 'MER234') = 'temporada', 'Mercado fechado: pre-temporada');
select teste.afirmar((select count(*) from public.jogadores where clube_id = (select id from public.clubes where sigla = 'FAB')) = 18, 'Fabi completou 18');
select teste.afirmar((select count(*) from public.jogadores where clube_id = (select id from public.clubes where sigla = 'GIL')) = 18, 'Gil completou 18');
select teste.afirmar((select caixa from public.clubes where sigla = 'FAB') = 18300000 - 16 * 900000, 'Fabi pagou os 16 mais baratos');
select teste.afirmar((select count(*) from public.jogadores where clube_id = (select id from public.clubes where sigla = 'MIA')) = 18, 'IA completou o elenco com um livre');
select teste.afirmar(
  (select count(*) from public.jogadores j where j.clube_id = (select id from public.clubes where sigla = 'FAB') and j.posicao = 'GOL') = 2,
  'Completar respeita a composicao (2 goleiros)');
reset role;
select teste.afirmar(public.mercado_completo((select id from public.clubes where sigla = 'FAB'))
  and public.mercado_completo((select id from public.clubes where sigla = 'GIL')), 'Completar cumpre os minimos por posicao');
set role authenticated;
select teste.como('00000000-0000-0000-0000-0000000000f1');
select teste.afirmar(
  (select count(*) from public.mercado_rodadas r join public.ligas l on l.id = r.liga_id where l.codigo = 'MER234' and r.status <> 'concluida') = 0,
  'Nenhuma rodada aberta depois de fechar');
select public.avancar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Livre 60'), true)$$, 'já fechou');
reset role;

-- 9. Minimos por posicao: 18 atacantes nao formam um elenco; a reserva guarda as outras posicoes
-- (o MCC e da IA e foi completado no fechamento: o elenco dele volta a ficar livre antes)
update public.jogadores set clube_id = null where clube_id = (select id from public.clubes where sigla = 'MCC');
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem)
select l.id, c.id, 'Atacante ' || g, 'ATA', 60, 60, 25, 900000, 13500, 900000, 'importado'
from public.ligas l join public.clubes c on c.liga_id = l.id and c.sigla = 'MCC', generate_series(1, 18) g where l.codigo = 'MER234';
select teste.afirmar(not public.mercado_completo((select id from public.clubes where sigla = 'MCC')), '18 atacantes: elenco incompleto');
-- faltam 2 GOL, 3 ZAG, 2 LAT, 2 VOL e 2 MEI, mesmo com 18 no elenco: 10 x $ 0,9M e o 3o zagueiro
-- de $ 2,5M (so sobraram 2 zagueiros baratos; a reserva e por posicao, nao o mais barato de todos)
select teste.afirmar(public.mercado_reserva_clube((select id from public.clubes where sigla = 'MCC'), '{}') = 10 * 900000 + 2500000,
  'Reserva cobre os minimos que faltam mesmo passando de 18');
