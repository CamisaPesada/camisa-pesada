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
insert into public.ligas (codigo, nome, criador_id, seed) values ('MER234', 'Liga do Mercado', '00000000-0000-0000-0000-0000000000f1', 9);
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
select teste.afirmar((select caixa from public.clubes where sigla = 'GIL') = 70000000, 'Orcamento padrao de $ 70M');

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
  (select status = 'selecao' and numero = 1 and termina_em > now() + interval '290 seconds'
   from public.mercado_rodadas where liga_id = (select id from public.ligas where codigo = 'MER234')),
  'Rodada 1 de selecao com 5 minutos');
select teste.esperar_erro($$select public.abrir_mercado((select id from public.ligas where codigo = 'MER234'))$$, 'já foi aberto');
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
select teste.afirmar((select clube_id from public.jogadores where nome = 'Craque') = (select id from public.clubes where sigla = 'GIL'), 'Craque arrematado pelo Gil');
select teste.afirmar((select caixa from public.clubes where sigla = 'GIL') = 18500000, 'Gil pagou o lance ($ 45,5M)');
select teste.afirmar((select caixa from public.clubes where sigla = 'MIA') = 45500000, 'Clube da IA recebeu a venda');
select teste.afirmar((select caixa from public.clubes where sigla = 'FAB') = 70000000, 'Fabi perdeu e nao pagou nada');
select teste.afirmar((select count(*) from public.extrato_financeiro where tipo in ('compra', 'leilao', 'venda')) = 3, 'Extrato com compra, leilao e venda');
select teste.afirmar((select status from public.mercado_rodadas where numero = 2) = 'selecao', 'Rodada 2 aberta');
-- a rodada 2 abriu na mesma chamada: a foto do Mercado ainda mostra o leilao vendido da rodada 1 (martelo na tela)
select teste.afirmar(
  (select bool_or(l ->> 'status' = 'encerrado' and l ->> 'vencedor_clube_id' = (select id::text from public.clubes where sigla = 'GIL'))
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
select teste.afirmar((select caixa from public.clubes where sigla = 'FAB') = 64300000, 'Negociador pagou $ 5,7M (95%)');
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
select teste.afirmar((select caixa from public.clubes where sigla = 'FAB') = 64300000 - 17 * 900000, 'Fabi pagou os 17 mais baratos');
select teste.afirmar((select count(*) from public.jogadores where clube_id = (select id from public.clubes where sigla = 'MIA')) = 18, 'IA completou o elenco com um livre');
select teste.afirmar(
  (select count(*) from public.jogadores j where j.clube_id = (select id from public.clubes where sigla = 'FAB') and j.posicao = 'GOL') = 2,
  'Completar respeita a composicao (2 goleiros)');
select teste.afirmar(
  (select count(*) from public.mercado_rodadas r join public.ligas l on l.id = r.liga_id where l.codigo = 'MER234' and r.status <> 'concluida') = 0,
  'Nenhuma rodada aberta depois de fechar');
select public.avancar_mercado((select id from public.ligas where codigo = 'MER234'));
select teste.esperar_erro($$select public.marcar_interesse((select id from public.jogadores where nome = 'Livre 60'), true)$$, 'já fechou');
reset role;
