-- =====================================================================
-- Testes da secao 11s: contratos com prazo, renovacao com recusa do craque, propostas da IA,
-- de olho e avisos do sininho. Mesmas regras de src/lib/contratos.ts e src/lib/propostasIA.ts.
-- Usuarios desta bateria: ...0201 e ...0202.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

reset role;
insert into auth.users values
  ('00000000-0000-0000-0000-000000000201'),
  ('00000000-0000-0000-0000-000000000202');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000201');
select public.entrar_com_apelido('Gil Contrato', '1111');
select teste.como('00000000-0000-0000-0000-000000000202');
select public.entrar_com_apelido('Hugo Olheiro', '2222');

-- Liga em temporada: Gil e Hugo (Serie C) e dois clubes da IA (C e A), 19 jogadores cada
reset role;
insert into public.ligas (codigo, nome, criador_id, seed, status, rodada_atual, temporada_atual)
values ('CONT11', 'Liga Contratos', '00000000-0000-0000-0000-000000000201', 4242, 'temporada', 1, 1);
insert into public.clubes (liga_id, divisao, vaga, nome, sigla, estado, cidade, lat, lng, escudo, uniforme_titular, uniforme_reserva, dono_id, eh_ia, caixa)
select l.id, x.div, x.v, x.n, x.s, 'SP', 'Campinas', -22.9, -47.06, teste.escudo(), teste.uniforme(), teste.uniforme(), x.d::uuid, x.d is null, 60000000
from public.ligas l, (values ('C', 1, 'Gil FC', 'GIL', '00000000-0000-0000-0000-000000000201'),
                             ('C', 2, 'Hugo FC', 'HUG', '00000000-0000-0000-0000-000000000202'),
                             ('C', 3, 'Robo C', 'RBC', null),
                             ('A', 1, 'Robo A', 'RBA', null)) as x(div, v, n, s, d)
where l.codigo = 'CONT11';
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, reputacao)
select l.id, c.id, c.sigla || ' ' || p.pos || ' ' || g, p.pos, 60, 65, 25, 2000000, 30000, 2000000, 1
from public.ligas l
join public.clubes c on c.liga_id = l.id
join (values ('GOL', 3), ('ZAG', 4), ('LAT', 3), ('VOL', 3), ('MEI', 3), ('ATA', 3)) as p(pos, n) on true
cross join lateral generate_series(1, p.n) g
where l.codigo = 'CONT11';
-- O Gil tem 5 a mais (pode vender sem cair abaixo de 18 nem dos minimos, seja quem for o sorteado)
insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, reputacao)
select l.id, c.id, 'GIL Extra ' || x.pos || ' ' || x.n, x.pos, 60, 65, 25, 2000000, 30000, 2000000, 1
from public.ligas l join public.clubes c on c.liga_id = l.id and c.sigla = 'GIL', (values ('ZAG', 1), ('ZAG', 2), ('MEI', 1), ('ATA', 1), ('LAT', 1)) as x(pos, n)
where l.codigo = 'CONT11';
create temporary table cj as
select j.id, j.nome, j.clube_id from public.jogadores j join public.ligas l on l.id = j.liga_id where l.codigo = 'CONT11';
create temporary table cc as
select c.id, c.sigla from public.clubes c join public.ligas l on l.id = c.liga_id where l.codigo = 'CONT11';
grant select on cj, cc to authenticated;

-- 1. Contrato na chegada: 1 a 4 temporadas no clube de tecnico; clube da IA sem prazo
select teste.afirmar((select bool_and(contrato_ate between 1 and 4) from public.jogadores where clube_id = (select id from cc where sigla = 'GIL')), 'Clube de tecnico: contrato de 1 a 4 temporadas');
select teste.afirmar((select count(distinct contrato_ate) >= 3 from public.jogadores where clube_id in (select id from cc where sigla in ('GIL', 'HUG'))), 'As duracoes variam pela seed');
select teste.afirmar((select bool_and(contrato_ate is null) from public.jogadores where clube_id = (select id from cc where sigla = 'RBC')), 'Clube da IA: sem prazo');
update public.jogadores set idade = 35, clube_id = null where nome = 'RBC MEI 3';
update public.jogadores set clube_id = (select id from cc where sigla = 'GIL') where nome = 'RBC MEI 3';
select teste.afirmar((select contrato_ate between 1 and 2 from public.jogadores where nome = 'RBC MEI 3'), 'Veterano assina no maximo 2 temporadas');
update public.jogadores set clube_id = (select id from cc where sigla = 'RBC') where nome = 'RBC MEI 3';
select teste.afirmar((select contrato_ate is null from public.jogadores where nome = 'RBC MEI 3'), 'Foi para a IA: sem prazo');

-- 2. Renovacao: o craque de 4 estrelas recusa a Serie C; o de 3 pede luvas em dobro; renovar estende 2 temporadas
update public.jogadores set reputacao = 4 where nome = 'GIL ATA 1';
update public.jogadores set reputacao = 3, valor_mercado = 5000000 where nome = 'GIL ATA 2';
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.esperar_erro($$select public.mercado_aberto_renovar((select id from cj where nome = 'GIL ATA 1'))$$, 'não quer renovar');
select public.mercado_aberto_renovar((select id from cj where nome = 'GIL ATA 2'));
select teste.afirmar((select caixa = 60000000 - 2000000 from public.clubes where id = (select id from cc where sigla = 'GIL')), 'Luvas em dobro (40% de 5M) para o craque exigente');
select teste.afirmar((select contrato_ate = 3 from public.jogadores where nome = 'GIL ATA 2'), 'Renovar estende o contrato ate a temporada atual + 2');

-- 3. De olho: Hugo marca um jogador do Gil e o Gil fica sabendo quem; ninguem marca o proprio
select teste.como('00000000-0000-0000-0000-000000000202');
select public.observar_jogador((select id from cj where nome = 'GIL MEI 1'), true);
select public.observar_jogador((select id from cj where nome = 'GIL MEI 1'), true);
select teste.esperar_erro($$select public.observar_jogador((select id from cj where nome = 'HUG MEI 1'), true)$$, 'outros técnicos');
select teste.afirmar((select count(*) = 1 from public.de_olho((select id from public.ligas where codigo = 'CONT11')) where meu), 'Hugo ve a propria estrela');
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.afirmar((select tecnico = 'Hugo Olheiro' and jogador_nome = 'GIL MEI 1' from public.de_olho((select id from public.ligas where codigo = 'CONT11')) where not meu), 'Gil sabe que o Hugo esta de olho');
select teste.esperar_erro($$select * from public.observacoes$$, 'permission denied');

-- 4. Propostas da IA: sorteio pela rodada, so para o dono, aceitar leva o jogador pelo valor
reset role;
do $$
declare
  r integer;
begin
  for r in 1..40 loop
    exit when exists (select 1 from public.propostas_ia p join cc on cc.id = p.clube_id where cc.sigla = 'GIL');
    perform public.propostas_ia_rodada((select id from public.ligas where codigo = 'CONT11'), r);
  end loop;
end;
$$;
select teste.afirmar((select count(*) >= 1 from public.propostas_ia p join cc on cc.id = p.clube_id where cc.sigla = 'GIL' and p.status = 'aberta'), 'Gil recebeu uma proposta da IA em ate 40 rodadas');
select teste.afirmar((select bool_and(p.valor between floor(j.preco_base * 0.9 / 50000) * 50000 and ceil(j.preco_base * 1.3 / 50000) * 50000) from public.propostas_ia p join public.jogadores j on j.id = p.jogador_id where p.liga_id = (select id from public.ligas where codigo = 'CONT11')), 'Valor entre 90% e 130% do Preco Base');
create temporary table cp as select p.id, p.jogador_id, p.comprador_id, p.valor from public.propostas_ia p join cc on cc.id = p.clube_id where cc.sigla = 'GIL' and p.status = 'aberta' limit 1;
grant select on cp to authenticated;
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000202');
select teste.afirmar((select count(*) = 0 from public.propostas_ia where clube_id = (select id from cc where sigla = 'GIL')), 'O outro tecnico nao ve a proposta do Gil');
select teste.esperar_erro($$select public.proposta_ia_responder((select id from cp), true)$$, 'não é para o seu clube');
select teste.como('00000000-0000-0000-0000-000000000201');
select public.proposta_ia_responder((select id from cp), true);
select teste.afirmar((select clube_id = (select comprador_id from cp) from public.jogadores where id = (select jogador_id from cp)), 'Aceitar: o jogador vai para o clube da IA');
select teste.afirmar((select status = 'aceita' from public.propostas_ia where id = (select id from cp)), 'Proposta aceita');
select teste.esperar_erro($$select public.proposta_ia_responder((select id from cp), false)$$, 'já foi respondida');

-- 5. Contraproposta: ate 105% sempre cabe no teto (105% a 125%); acima de 125% a IA desiste
-- (os ids sao aleatorios: o vendido no passo 4 pode ser qualquer um, entao os 2 zagueiros saem do que sobrou)
reset role;
create temporary table cz as
select j.id, j.nome, row_number() over (order by j.nome) as n from public.jogadores j
where j.clube_id = (select id from cc where sigla = 'GIL') and j.posicao = 'ZAG' order by j.nome limit 2;
grant select on cz to authenticated;
insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
select l.id, 1, 1, j.id, j.nome, j.posicao, j.overall, j.clube_id, (select id from cc where sigla = 'RBA'), 2000000
from public.ligas l join public.jogadores j on j.liga_id = l.id where l.codigo = 'CONT11' and j.id in (select id from cz);
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.esperar_erro($$select public.proposta_ia_contra((select p.id from public.propostas_ia p where p.jogador_id = (select id from cz where n = 1)), 2000000)$$, 'maior que a proposta');
select teste.afirmar((select public.proposta_ia_contra((select p.id from public.propostas_ia p where p.jogador_id = (select id from cz where n = 1)), 2100000) = 'aceita'), 'Contraproposta de 105% e aceita');
select teste.afirmar((select public.proposta_ia_contra((select p.id from public.propostas_ia p where p.jogador_id = (select id from cz where n = 2)), 2600000) = 'desiste'), 'Acima de 125% a IA desiste');
select teste.afirmar((select clube_id = (select id from cc where sigla = 'GIL') from public.jogadores where id = (select id from cz where n = 2)), 'Desistiu: o jogador fica');

-- Auditoria E1: a contraproposta nunca passa de 110% do Preco Base (aqui o Preco Base e metade da proposta)
reset role;
create temporary table cv as
select j.id, j.nome, row_number() over (order by j.nome) as n from public.jogadores j
where j.clube_id = (select id from cc where sigla = 'GIL') and j.posicao = 'GOL' order by j.nome;
grant select on cv to authenticated;
update public.clubes set caixa = 500000000 where id = (select id from cc where sigla = 'RBA');
-- (34 anos: o veterano pode sair mesmo com o gol no minimo)
update public.jogadores set preco_base = 1000000, idade = 34 where id = (select id from cv where n = 1);
insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
select l.id, 1, 1, j.id, j.nome, j.posicao, j.overall, j.clube_id, (select id from cc where sigla = 'RBA'), 2000000
from public.ligas l join public.jogadores j on j.liga_id = l.id where l.codigo = 'CONT11' and j.id = (select id from cv where n = 1);
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.afirmar((select public.proposta_ia_contra((select p.id from public.propostas_ia p where p.jogador_id = (select id from cv where n = 1) and p.status = 'aberta'), 2100000) = 'desiste'),
  'Acima de 110% do Preco Base a IA desiste, mesmo dentro dos 105%');

-- Auditoria E3: com o elenco no minimo da posicao, so o veterano de 33+ pode sair, e um garoto da base sobe na vaga
reset role;
update public.jogadores set clube_id = (select id from cc where sigla = 'RBC') where id in (select id from cv where n > 2);
update public.jogadores set idade = 34 where id = (select id from cv where n = 1);
update public.jogadores set idade = 25 where id = (select id from cv where n = 2);
insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
select l.id, 1, 1, j.id, j.nome, j.posicao, j.overall, j.clube_id, (select id from cc where sigla = 'RBA'), 900000
from public.ligas l join public.jogadores j on j.liga_id = l.id where l.codigo = 'CONT11' and j.id in (select id from cv where n <= 2);
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.esperar_erro($$select public.proposta_ia_responder((select p.id from public.propostas_ia p where p.jogador_id = (select id from cv where n = 2) and p.status = 'aberta'), true)$$, 'abaixo de 18 ou sem o mínimo');
select public.proposta_ia_responder((select p.id from public.propostas_ia p where p.jogador_id = (select id from cv where n = 1) and p.status = 'aberta'), true);
reset role;
select teste.afirmar((select clube_id = (select id from cc where sigla = 'RBA') from public.jogadores where id = (select id from cv where n = 1)), 'O veterano foi vendido');
select teste.afirmar((select count(*) = 2 and bool_or(origem = 'base' and idade between 17 and 18) from public.jogadores
  where clube_id = (select id from cc where sigla = 'GIL') and posicao = 'GOL'), 'Um garoto da base sobe no gol');
update public.jogadores set clube_id = (select id from cc where sigla = 'GIL') where id in (select id from cv where n > 2);
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000201');

-- 6. Expira na rodada seguinte
reset role;
insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
select l.id, 1, 1, j.id, j.nome, j.posicao, j.overall, j.clube_id, (select id from cc where sigla = 'RBA'), 1999999
from public.ligas l join public.jogadores j on j.liga_id = l.id where l.codigo = 'CONT11' and j.nome = 'HUG LAT 1';
select public.propostas_ia_rodada((select id from public.ligas where codigo = 'CONT11'), 50);
select teste.afirmar((select status = 'expirada' from public.propostas_ia where jogador_nome = 'HUG LAT 1' and valor = 1999999), 'A proposta da rodada anterior expira');

-- Jogador que saiu do clube (multa, troca, venda): a proposta aberta por ele e cancelada
insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
select l.id, 1, 50, j.id, j.nome, j.posicao, j.overall, j.clube_id, (select id from cc where sigla = 'RBA'), 1999999
from public.ligas l join public.jogadores j on j.liga_id = l.id where l.codigo = 'CONT11' and j.nome = 'HUG MEI 2';
update public.jogadores set clube_id = (select id from cc where sigla = 'RBC') where nome = 'HUG MEI 2';
select teste.afirmar((select status = 'cancelada' from public.propostas_ia where jogador_nome = 'HUG MEI 2' and valor = 1999999), 'Saiu do clube: a proposta e cancelada');
update public.jogadores set clube_id = (select id from cc where sigla = 'HUG') where nome = 'HUG MEI 2';

-- 7. Virada: contrato acabando sai de graca, menos quem deixaria o elenco incompleto (aviso nos dois casos)
update public.jogadores set contrato_ate = 1 where nome in ('HUG GOL 1', 'HUG GOL 2');
update public.jogadores set contrato_ate = 3 where clube_id = (select id from cc where sigla = 'HUG') and nome not in ('HUG GOL 1', 'HUG GOL 2');
select public.contratos_na_virada((select id from public.ligas where codigo = 'CONT11'));
select teste.afirmar((select count(*) = 1 from public.jogadores where nome in ('HUG GOL 1', 'HUG GOL 2') and clube_id is null), 'Um goleiro sai de graca');
select teste.afirmar((select count(*) = 1 from public.jogadores where nome in ('HUG GOL 1', 'HUG GOL 2') and contrato_ate = 2), 'O outro fica mais 1 temporada (elenco no minimo)');
set role authenticated;
select teste.como('00000000-0000-0000-0000-000000000202');
select teste.afirmar((select count(*) = 2 from public.avisos_clube where tipo in ('contrato_saiu', 'contrato_ficou') and texto like 'HUG GOL%'), 'Hugo recebe os 2 avisos do contrato');
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.afirmar((select count(*) = 0 from public.avisos_clube where texto like 'HUG%'), 'Gil nao ve os avisos do Hugo');

-- 8. Troca respondida avisa quem propos
select public.troca_propor((select id from cc where sigla = 'HUG'), array[(select id from public.jogadores where clube_id = (select id from cc where sigla = 'GIL') and posicao = 'VOL' order by nome limit 1)], array[(select id from cj where nome = 'HUG VOL 1')], 0);
select teste.como('00000000-0000-0000-0000-000000000202');
select public.troca_responder((select id from public.propostas_troca where de_clube_id = (select id from cc where sigla = 'GIL') order by criada_em desc limit 1), false);
select teste.como('00000000-0000-0000-0000-000000000201');
select teste.afirmar((select count(*) = 1 from public.avisos_clube where tipo = 'troca' and texto like 'Hugo FC recusou%'), 'Gil sabe que a troca foi recusada');
reset role;
