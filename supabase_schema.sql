-- =====================================================================
-- CAMISA PESADA — SCHEMA COMPLETO DO SUPABASE (PLANO GRATUITO)
-- =====================================================================
-- Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
-- Este arquivo e IDEMPOTENTE: pode ser rodado varias vezes sem erro
-- (sempre que o jogo ganhar novidades, basta colar e rodar de novo).
--
-- Regras do projeto respeitadas aqui:
--  * Sem Storage: escudos (matriz 32x32) e uniformes sao JSON leve.
--  * Sem Edge Functions: operacoes atomicas sao funcoes RPC em SQL.
--  * Dinheiro sempre em bigint (inteiros, sem centavos).
--  * RLS ligado em todas as tabelas. Dados secretos (PIN e interesses
--    ocultos do mercado) so sao lidos por funcoes security definer.
--  * Modelo de confianca: jogo entre amigos. Membros de uma liga podem
--    atualizar dados da propria liga (processamento da IA e das rodadas).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. PERFIS (login por apelido + PIN sobre o Anonymous Sign-In)
-- ---------------------------------------------------------------------
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  apelido text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint perfis_apelido_tamanho check (char_length(apelido) between 2 and 20)
);
create unique index if not exists perfis_apelido_unico on public.perfis (lower(apelido));

-- PIN fica separado e SEM policy: ninguem le pelo navegador.
create table if not exists public.perfis_segredos (
  perfil_id uuid primary key references public.perfis (id) on delete cascade on update cascade,
  pin_hash text not null
);

-- ---------------------------------------------------------------------
-- 2. LIGAS
-- ---------------------------------------------------------------------
create table if not exists public.ligas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null,
  criador_id uuid not null references public.perfis (id) on update cascade,
  formato text not null default 'turno_returno',
  orcamento_inicial bigint not null default 100000000,
  status text not null default 'lobby',
  temporada_atual integer not null default 1,
  rodada_atual integer not null default 0,
  seed bigint not null,
  config jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint ligas_formato_valido check (formato in ('turno_unico', 'turno_returno')),
  constraint ligas_status_valido check (status in ('lobby', 'mercado', 'temporada', 'mata_mata', 'entre_temporadas')),
  constraint ligas_orcamento_valido check (orcamento_inicial between 10000000 and 1000000000)
);
create index if not exists ligas_status_idx on public.ligas (status);
create index if not exists ligas_criador_idx on public.ligas (criador_id);

-- ---------------------------------------------------------------------
-- 3. CLUBES (64 por liga: 20 na Serie A, 20 na B e 24 na C, formato real; IA ou humano.
--    Os tecnicos humanos assumem vagas somente na Serie C)
-- ---------------------------------------------------------------------
create table if not exists public.clubes (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  dono_id uuid references public.perfis (id) on update cascade on delete set null,
  eh_ia boolean not null default true,
  divisao text not null,
  vaga integer not null,
  -- identidade
  nome text not null,
  sigla text not null,
  estado text not null,
  cidade text not null,
  lat double precision not null,
  lng double precision not null,
  fundacao integer not null default 1920,
  lema text not null default '',
  nome_estadio text not null default 'Campo Municipal',
  -- arte em JSON leve (sem Storage)
  escudo jsonb not null,               -- {"versao":2,"pixels":"<1024 chars>"}
  uniforme_titular jsonb not null,     -- {"padrao","cores":[3 hex],"gola","manga","patrocinio"}
  uniforme_reserva jsonb not null,
  arquetipo text,
  forja_concluida boolean not null default false,
  -- estadio evolutivo (4 setores, niveis 1 a 5)
  estadio_arquibancada smallint not null default 1,
  estadio_gramado smallint not null default 1,
  estadio_ct smallint not null default 1,
  estadio_iluminacao smallint not null default 1,
  -- financas e elenco
  caixa bigint not null default 0,
  moral smallint not null default 70,
  entrosamento smallint not null default 30,
  formacao text not null default '4-4-2',
  postura text not null default 'equilibrado',
  encerrou_compras boolean not null default false,
  -- mistica
  vitorias_seguidas_reserva integer not null default 0,
  manto_sagrado boolean not null default false,
  derrotas_seguidas_casa integer not null default 0,
  pressao_arquibancada boolean not null default false,
  rituais_usados jsonb not null default '[]'::jsonb,   -- ex.: ["bicho_dobrado"]
  temporada_rituais integer not null default 1,
  peneira_usada_temporada integer not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint clubes_divisao_valida check (divisao in ('A', 'B', 'C')),
  constraint clubes_vaga_valida check (vaga between 1 and 20 or (divisao = 'C' and vaga between 1 and 24)),
  constraint clubes_sigla_valida check (sigla ~ '^[A-Z]{3}$'),
  constraint clubes_estado_valido check (estado ~ '^[A-Z]{2}$'),
  constraint clubes_arquetipo_valido check (arquetipo is null or arquetipo in ('estrategista', 'negociador', 'paizao', 'olheiro')),
  constraint clubes_niveis_validos check (
    estadio_arquibancada between 1 and 5 and estadio_gramado between 1 and 5
    and estadio_ct between 1 and 5 and estadio_iluminacao between 1 and 5),
  constraint clubes_moral_valida check (moral between 0 and 100),
  constraint clubes_entrosamento_valido check (entrosamento between 0 and 100),
  constraint clubes_formacao_valida check (formacao in ('4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-4-1')),
  constraint clubes_postura_valida check (postura in ('retranca', 'defensivo', 'equilibrado', 'ofensivo', 'tudo_ou_nada'))
);
create index if not exists clubes_liga_idx on public.clubes (liga_id);
create unique index if not exists clubes_vaga_unica on public.clubes (liga_id, divisao, vaga);
create unique index if not exists clubes_um_por_dono on public.clubes (liga_id, dono_id) where dono_id is not null;
create index if not exists clubes_dono_idx on public.clubes (dono_id);

-- ---------------------------------------------------------------------
-- 4. JOGADORES (importados por nome/posicao/OVR + tracos RPG sorteados)
-- ---------------------------------------------------------------------
create table if not exists public.jogadores (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_id uuid references public.clubes (id) on delete set null,
  nome text not null,
  posicao text not null,
  overall smallint not null,
  potencial smallint not null,
  idade smallint not null,
  tracos text[] not null default '{}',
  preco_base bigint not null,
  salario bigint not null,
  valor_mercado bigint not null,
  numero_camisa smallint,
  origem text not null default 'importado',
  -- condicao
  energia smallint not null default 100,
  moral smallint not null default 70,
  forma smallint not null default 0,
  lesao_rodadas smallint not null default 0,
  cartoes_amarelos smallint not null default 0,
  suspenso_rodadas smallint not null default 0,
  titular boolean not null default false,
  -- temporada atual
  jogos_temporada integer not null default 0,
  minutos_temporada integer not null default 0,
  gols_temporada integer not null default 0,
  assistencias_temporada integer not null default 0,
  soma_notas_temporada numeric(8, 2) not null default 0,
  -- legado
  temporadas_no_clube integer not null default 0,
  historico jsonb not null default '[]'::jsonb,  -- [{temporada, clube_id, jogos, gols, nota_media}]
  aposentado boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint jogadores_posicao_valida check (posicao in ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA')),
  constraint jogadores_overall_valido check (overall between 40 and 99),
  constraint jogadores_potencial_valido check (potencial between 40 and 99),
  constraint jogadores_idade_valida check (idade between 15 and 45),
  constraint jogadores_tracos_validos check (tracos <@ array['copero', 'lider', 'irregular', 'canela_vidro']::text[]),
  constraint jogadores_origem_valida check (origem in ('importado', 'ficticio', 'base', 'ia', 'real')),
  constraint jogadores_energia_valida check (energia between 0 and 100),
  constraint jogadores_moral_valida check (moral between 0 and 100)
);
create index if not exists jogadores_liga_idx on public.jogadores (liga_id);
create index if not exists jogadores_clube_idx on public.jogadores (clube_id);
create index if not exists jogadores_livres_idx on public.jogadores (liga_id) where clube_id is null;
-- Lista da liga em paginas de 1.000 pela ordem da tela (OVR e id): o banco nao reordena tudo a cada pagina
create index if not exists jogadores_liga_ovr_idx on public.jogadores (liga_id, overall desc, id);

-- ---------------------------------------------------------------------
-- 5. MERCADO INICIAL POR RODADAS + LEILAO AO VIVO (estado persistente)
-- ---------------------------------------------------------------------
create table if not exists public.mercado_rodadas (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  numero integer not null,
  status text not null default 'selecao',
  aberta_em timestamptz not null default now(),
  concluida_em timestamptz,
  resumo jsonb not null default '{}'::jsonb,  -- contratacoes diretas x fila de disputa
  constraint mercado_rodadas_status_valido check (status in ('espera', 'selecao', 'apuracao', 'leilao', 'concluida')),
  constraint mercado_rodadas_unica unique (liga_id, temporada, numero)
);

-- Interesses SECRETOS: cada clube so enxerga os proprios.
create table if not exists public.mercado_interesses (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  rodada_id uuid not null references public.mercado_rodadas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  jogador_id uuid not null references public.jogadores (id) on delete cascade,
  criado_em timestamptz not null default now(),
  constraint mercado_interesses_unico unique (rodada_id, clube_id, jogador_id)
);
create index if not exists mercado_interesses_rodada_idx on public.mercado_interesses (rodada_id);

create table if not exists public.mercado_confirmacoes (
  rodada_id uuid not null references public.mercado_rodadas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  liga_id uuid not null references public.ligas (id) on delete cascade,
  confirmado_em timestamptz not null default now(),
  primary key (rodada_id, clube_id)
);

create table if not exists public.leiloes (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  rodada_id uuid not null references public.mercado_rodadas (id) on delete cascade,
  jogador_id uuid not null references public.jogadores (id) on delete cascade,
  ordem integer not null,
  status text not null default 'fila',
  interessados uuid[] not null default '{}',
  lance_atual bigint not null,
  lider_clube_id uuid references public.clubes (id) on delete set null,
  termina_em timestamptz,
  vencedor_clube_id uuid references public.clubes (id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint leiloes_status_valido check (status in ('fila', 'ativo', 'encerrado'))
);
create index if not exists leiloes_rodada_idx on public.leiloes (rodada_id, ordem);

create table if not exists public.leilao_lances (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  leilao_id uuid not null references public.leiloes (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  valor bigint not null,
  criado_em timestamptz not null default now()
);
create index if not exists leilao_lances_leilao_idx on public.leilao_lances (leilao_id, criado_em);

-- Lance automatico: teto SECRETO de cada interessado ("cobrir ate $ X"). Sem leitura direta:
-- so as funcoes security definer (definir_lance_automatico, estado_mercado) mexem aqui.
create table if not exists public.leilao_lances_automaticos (
  leilao_id uuid not null references public.leiloes (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  liga_id uuid not null references public.ligas (id) on delete cascade,
  teto bigint not null,
  definido_em timestamptz not null default now(),
  primary key (leilao_id, clube_id),
  constraint leilao_lances_automaticos_teto_valido check (teto > 0)
);

-- Mercado continuo: trocas diretas e peneira da base
create table if not exists public.propostas_troca (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  de_clube_id uuid not null references public.clubes (id) on delete cascade,
  para_clube_id uuid not null references public.clubes (id) on delete cascade,
  jogadores_oferecidos uuid[] not null default '{}',
  jogadores_pedidos uuid[] not null default '{}',
  dinheiro bigint not null default 0,   -- positivo: quem propoe paga; negativo: quem propoe recebe
  status text not null default 'pendente',
  criada_em timestamptz not null default now(),
  respondida_em timestamptz,
  constraint propostas_troca_status_valido check (status in ('pendente', 'aceita', 'recusada', 'cancelada'))
);

create table if not exists public.peneiras_base (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  temporada integer not null,
  investimento bigint not null,
  cartas jsonb not null,          -- 3 jovens sorteados (17-19 anos)
  escolhida smallint,             -- indice 0..2
  criada_em timestamptz not null default now(),
  constraint peneiras_base_uma_por_temporada unique (clube_id, temporada)
);

-- ---------------------------------------------------------------------
-- 6. PARTIDAS (seed deterministica, clima, viagem, stats, prelecao)
-- ---------------------------------------------------------------------
create table if not exists public.partidas (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  fase text not null default 'pontos_corridos',
  divisao text not null,
  mandante_id uuid not null references public.clubes (id) on delete cascade,
  visitante_id uuid not null references public.clubes (id) on delete cascade,
  seed bigint not null,
  clima text not null default 'sol',
  noturno boolean not null default false,
  status text not null default 'agendada',
  gols_mandante smallint not null default 0,
  gols_visitante smallint not null default 0,
  publico integer not null default 0,
  renda bigint not null default 0,
  eh_classico boolean not null default false,
  viagem jsonb,                         -- {modal, custo, energia, moral, evento}
  escalacao_mandante jsonb,             -- {formacao, postura, titulares[], reservas[]}
  escalacao_visitante jsonb,
  ritual_mandante text,
  ritual_visitante text,
  coletiva_mandante text,
  coletiva_visitante text,
  prelecao_mandante text,
  prelecao_visitante text,
  uniforme_mandante text not null default 'titular',
  uniforme_visitante text not null default 'titular',
  eventos jsonb not null default '[]'::jsonb,   -- narracao lance a lance
  stats jsonb not null default '{}'::jsonb,     -- posse, finalizacoes, faltas, escanteios, cartoes
  notas jsonb not null default '{}'::jsonb,     -- {jogador_id: nota}
  mvp_jogador_id uuid references public.jogadores (id) on delete set null,
  mvp_nota numeric(3, 1),
  extrato_mandante jsonb,
  extrato_visitante jsonb,
  jogada_em timestamptz,
  criado_em timestamptz not null default now(),
  constraint partidas_fase_valida check (fase in ('pontos_corridos', 'semifinal', 'final')),
  constraint partidas_divisao_valida check (divisao in ('A', 'B', 'C')),
  constraint partidas_clima_valido check (clima in ('sol', 'nublado', 'chuva', 'noite')),
  constraint partidas_status_valido check (status in ('agendada', 'pre_jogo', 'em_andamento', 'intervalo', 'encerrada')),
  constraint partidas_ritual_valido check (
    (ritual_mandante is null or ritual_mandante in ('bicho_dobrado', 'treino_secreto', 'caldeirao_lotado'))
    and (ritual_visitante is null or ritual_visitante in ('bicho_dobrado', 'treino_secreto', 'caldeirao_lotado'))),
  constraint partidas_coletiva_valida check (
    (coletiva_mandante is null or coletiva_mandante in ('provocador', 'respeitoso', 'mind_games'))
    and (coletiva_visitante is null or coletiva_visitante in ('provocador', 'respeitoso', 'mind_games'))),
  constraint partidas_prelecao_valida check (
    (prelecao_mandante is null or prelecao_mandante in ('cobrar_raca', 'elogiar_calma', 'corrigir_posicionamento'))
    and (prelecao_visitante is null or prelecao_visitante in ('cobrar_raca', 'elogiar_calma', 'corrigir_posicionamento'))),
  constraint partidas_times_diferentes check (mandante_id <> visitante_id)
);
create index if not exists partidas_liga_rodada_idx on public.partidas (liga_id, temporada, rodada);
create index if not exists partidas_mandante_idx on public.partidas (mandante_id);
create index if not exists partidas_visitante_idx on public.partidas (visitante_id);

-- Classificacao consolidada por temporada
create table if not exists public.classificacao (
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  divisao text not null,
  pontos integer not null default 0,
  jogos integer not null default 0,
  vitorias integer not null default 0,
  empates integer not null default 0,
  derrotas integer not null default 0,
  gols_pro integer not null default 0,
  gols_contra integer not null default 0,
  ultimos text not null default '',   -- ex.: 'VVEDV'
  primary key (liga_id, temporada, clube_id),
  constraint classificacao_divisao_valida check (divisao in ('A', 'B', 'C'))
);

-- Extrato financeiro (base do extrato da temporada e do pos-jogo)
create table if not exists public.extrato_financeiro (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  temporada integer not null,
  rodada integer,
  tipo text not null,
  descricao text not null,
  valor bigint not null,   -- positivo = entrada, negativo = saida
  criado_em timestamptz not null default now(),
  constraint extrato_tipo_valido check (tipo in (
    'orcamento_inicial', 'bilheteria', 'cota_tv', 'premiacao', 'salarios', 'viagem',
    'compra', 'venda', 'leilao', 'multa_rescisoria', 'troca', 'estadio', 'ritual', 'peneira', 'outros'))
);
create index if not exists extrato_clube_idx on public.extrato_financeiro (clube_id, temporada);

-- ---------------------------------------------------------------------
-- 7. MISTICA: RIVALIDADES, GAZETA, TROFEUS E LEGADO DE IDOLOS
-- ---------------------------------------------------------------------
create table if not exists public.rivalidades (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_a_id uuid not null references public.clubes (id) on delete cascade,
  clube_b_id uuid not null references public.clubes (id) on delete cascade,
  intensidade smallint not null default 1,
  origem text not null,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  constraint rivalidades_ordem check (clube_a_id < clube_b_id),
  constraint rivalidades_origem_valida check (origem in ('mata_mata', 'leilao', 'disputa_acirrada')),
  constraint rivalidades_intensidade_valida check (intensidade between 1 and 5),
  constraint rivalidades_par_unico unique (liga_id, clube_a_id, clube_b_id)
);

create table if not exists public.gazeta_manchetes (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  tipo text not null,
  titulo text not null,
  subtitulo text not null default '',
  destaque boolean not null default false,
  dados jsonb not null default '{}'::jsonb,
  criada_em timestamptz not null default now(),
  constraint gazeta_tipo_valido check (tipo in (
    'goleada', 'zebra', 'contratacao_cara', 'manto_sagrado', 'pressao', 'classico',
    'lideranca', 'artilharia', 'leilao', 'mata_mata', 'titulo', 'acesso', 'rebaixamento', 'geral'))
);
create index if not exists gazeta_liga_idx on public.gazeta_manchetes (liga_id, temporada, rodada);

create table if not exists public.trofeus (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  temporada integer not null,
  tipo text not null,
  divisao text not null,
  descricao text not null default '',
  criado_em timestamptz not null default now(),
  constraint trofeus_tipo_valido check (tipo in ('campeao', 'vice', 'terceiro', 'quarto', 'acesso', 'artilheiro', 'melhor_campanha'))
);
create index if not exists trofeus_clube_idx on public.trofeus (clube_id);

create table if not exists public.legado_idolos (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  jogador_id uuid references public.jogadores (id) on delete set null,
  nome text not null,
  posicao text not null,
  numero_camisa smallint,
  temporadas integer not null,
  jogos integer not null default 0,
  gols integer not null default 0,
  tipo text not null,
  bonus_overall smallint not null default 0,
  temporada integer not null,
  criado_em timestamptz not null default now(),
  constraint legado_tipo_valido check (tipo in ('camisa_aposentada', 'auxiliar_tecnico')),
  constraint legado_posicao_valida check (posicao in ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'))
);

create table if not exists public.temporadas_historico (
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  campeao_a_id uuid references public.clubes (id) on delete set null,
  campeao_b_id uuid references public.clubes (id) on delete set null,
  artilheiro jsonb,               -- {nome, clube_id, gols}
  resumo jsonb not null default '{}'::jsonb,
  encerrada_em timestamptz not null default now(),
  primary key (liga_id, temporada)
);

-- ---------------------------------------------------------------------
-- 7b. ATUALIZACOES DE BANCOS JA CRIADOS (idempotente)
-- "create table if not exists" nao muda tabelas que ja existem: as regras
-- novas de colunas e constraints entram aqui.
-- ---------------------------------------------------------------------
-- 2026-12-14: Serie C (60 clubes por liga)
alter table public.clubes drop constraint if exists clubes_divisao_valida;
alter table public.clubes add constraint clubes_divisao_valida check (divisao in ('A', 'B', 'C')) not valid;
alter table public.partidas drop constraint if exists partidas_divisao_valida;
alter table public.partidas add constraint partidas_divisao_valida check (divisao in ('A', 'B', 'C')) not valid;
alter table public.classificacao drop constraint if exists classificacao_divisao_valida;
alter table public.classificacao add constraint classificacao_divisao_valida check (divisao in ('A', 'B', 'C'));
-- 2026-12-14: Serie C no formato real de 2027 (24 clubes; A e B continuam com 20)
alter table public.clubes drop constraint if exists clubes_vaga_valida;
alter table public.clubes add constraint clubes_vaga_valida check (vaga between 1 and 20 or (divisao = 'C' and vaga between 1 and 24)) not valid;
-- 2026-12-15: passo 5, clubes e jogadores REAIS (Secao 9 do CLAUDE.md). A liga nasce com os 64
-- clubes brasileiros reais (real_id = id em src/dados/baseReal.json, forca_real = media dos 11
-- melhores OVR) e os seus elencos (jogadores.real_id = ficha de atributos congelada; clube_real =
-- clube de origem na base, usado so para distribuir os elencos).
alter table public.clubes add column if not exists real_id text;
alter table public.clubes add column if not exists forca_real smallint;
alter table public.jogadores add column if not exists real_id text;
alter table public.jogadores add column if not exists clube_real text;
alter table public.jogadores drop constraint if exists jogadores_origem_valida;
alter table public.jogadores add constraint jogadores_origem_valida check (origem in ('importado', 'ficticio', 'base', 'ia', 'real'));
alter table public.jogadores drop constraint if exists jogadores_real_coerente;
alter table public.jogadores add constraint jogadores_real_coerente check ((origem = 'real') = (real_id is not null));
alter table public.clubes drop constraint if exists clubes_forca_real_valida;
alter table public.clubes add constraint clubes_forca_real_valida check (forca_real is null or forca_real between 1 and 99);
create unique index if not exists clubes_real_unico on public.clubes (liga_id, real_id) where real_id is not null;
-- 2026-12-27: Preco v2 dos jogadores (Fase 2 do plano do mundo; regras em src/lib/precoJogador.ts). Preco Base =
-- curva do OVR x reputacao (1 a 5 estrelas; null = pelo OVR) x idade x vitrine (% pela divisao do clube; null =
-- preco antigo, so pelo OVR) x momento da temporada (90 a 112, sorteio pela seed). O preco ja vem calculado; as
-- colunas mostram o porque. A primeira versao (fama, cotacao, noticia; 2026-12-26) nunca chegou a Producao.
alter table public.jogadores drop constraint if exists jogadores_fatores_preco_validos;
alter table public.jogadores drop column if exists fama;
alter table public.jogadores drop column if exists cotacao;
alter table public.jogadores drop column if exists noticia;
alter table public.jogadores add column if not exists reputacao smallint;
alter table public.jogadores add column if not exists vitrine smallint;
alter table public.jogadores add column if not exists momento smallint not null default 100;
-- Cartoes por competicao (item 41 do teste dos amigos, 2026-12-29): cartoes_amarelos e suspenso_rodadas
-- sao os das Series; cada copa da Carreira guarda os seus aqui ({"CB":{"amarelos":2,"suspenso":0},...}).
alter table public.jogadores add column if not exists cartoes_copas jsonb not null default '{}'::jsonb;
-- Vitrine da 1a versao (92, 97) vira preco antigo ate a proxima virada (so existia no banco de TESTE)
update public.jogadores set vitrine = null where vitrine is not null and vitrine not in (90, 95, 100, 110);
alter table public.jogadores add constraint jogadores_fatores_preco_validos check (
  (reputacao is null or reputacao between 1 and 5) and momento between 90 and 112
  and (vitrine is null or vitrine in (90, 95, 100, 110)));
-- 2026-12-15: Marco 2, Forja do Clube. Escudo e identidade livres ate o campeonato comecar; depois,
-- 1 mudanca por temporada (temporada da ultima mudanca; null = nunca mudou com o campeonato rolando).
alter table public.clubes add column if not exists identidade_editada_temporada integer;
-- Receita do escudo (forma, fundo, cores, simbolo e retoques) para reabrir a Forja com as mesmas escolhas
alter table public.clubes add column if not exists escudo_receita jsonb;
-- 2026-12-15: Marco 2b, Estudio de Uniformes. salvar_identidade_clube passou a receber os 2
-- uniformes: a assinatura antiga (12 parametros) sai para nao sobrar uma versao sem validacao.
drop function if exists public.salvar_identidade_clube(uuid, text, text, text, text, double precision, double precision, integer, text, text, jsonb, jsonb);
-- 2026-12-16: Marco 3, Mercado Inicial. Orcamento padrao (era $ 70M; $ 63M desde 2026-12-21, decisao do dono) e prazo da
-- rodada de selecao pelo relogio do banco (5 minutos).
-- Ligas novas: $ 54M desde 2026-12-29 (item 23 do teste dos amigos, economia 2); $ 66M desde 2027-01-01 (banco v2; ORCAMENTO_PADRAO)
alter table public.ligas alter column orcamento_inicial set default 66000000;
alter table public.mercado_rodadas add column if not exists termina_em timestamptz;
alter table public.clubes add column if not exists encerrou_compras boolean not null default false;
-- 2026-12-16: Mercado v2 (pedido do dono). Sala do Mercado (rodada 1 em 'espera' ate todos ficarem
-- prontos; comeca_em = fim da contagem 3, 2, 1), pausa do criador (pausada_em), lance automatico
-- (leilao_lances.automatico) e minimos por posicao. A reserva antiga (so 18 vagas, sem posicao) sai.
alter table public.mercado_rodadas drop constraint if exists mercado_rodadas_status_valido;
alter table public.mercado_rodadas add constraint mercado_rodadas_status_valido
  check (status in ('espera', 'selecao', 'apuracao', 'leilao', 'concluida'));
alter table public.mercado_rodadas add column if not exists comeca_em timestamptz;
alter table public.mercado_rodadas add column if not exists pausada_em timestamptz;
alter table public.leilao_lances add column if not exists automatico boolean not null default false;
drop function if exists public.mercado_reserva(uuid, integer, uuid[]);
-- 2026-12-16: Marco 3b, Economia (decisoes do dono). Obra em andamento (setor + rodadas que faltam),
-- emprestimo do Banco (um por vez: plano, valor, total com juros, parcela, parcelas e saldo), rodadas
-- seguidas no vermelho (venda forcada a cada 3) e os novos lancamentos do extrato. A tabela
-- financas_rodadas garante que cada rodada e cobrada uma vez so.
alter table public.clubes add column if not exists obra_setor text;
alter table public.clubes add column if not exists obra_rodadas_restantes smallint not null default 0;
alter table public.clubes add column if not exists rodadas_no_vermelho smallint not null default 0;
alter table public.clubes add column if not exists emprestimo_plano text;
alter table public.clubes add column if not exists emprestimo_valor bigint not null default 0;
alter table public.clubes add column if not exists emprestimo_total bigint not null default 0;
alter table public.clubes add column if not exists emprestimo_parcela bigint not null default 0;
alter table public.clubes add column if not exists emprestimo_parcelas_restantes smallint not null default 0;
alter table public.clubes add column if not exists emprestimo_saldo bigint not null default 0;
alter table public.clubes drop constraint if exists clubes_obra_valida;
alter table public.clubes add constraint clubes_obra_valida check (
  (obra_setor is null and obra_rodadas_restantes = 0)
  or (obra_setor in ('arquibancada', 'gramado', 'ct', 'iluminacao') and obra_rodadas_restantes between 1 and 2));
alter table public.clubes drop constraint if exists clubes_emprestimo_valido;
-- 'socorro' (2026-12-29, item 27): so na economia 2 e so no vermelho (pegar_emprestimo)
alter table public.clubes add constraint clubes_emprestimo_valido check (
  (emprestimo_plano is null and emprestimo_saldo = 0 and emprestimo_parcelas_restantes = 0)
  or (emprestimo_plano in ('curto', 'medio', 'longo', 'socorro') and emprestimo_saldo > 0 and emprestimo_parcelas_restantes > 0));
-- Preco do ingresso nos jogos em casa (2026-12-29, item 26; INGRESSO em financas.ts): popular, normal ou caro
alter table public.clubes add column if not exists ingresso text not null default 'normal';
alter table public.clubes drop constraint if exists clubes_ingresso_valido;
alter table public.clubes add constraint clubes_ingresso_valido check (ingresso in ('popular', 'normal', 'caro'));
alter table public.clubes drop constraint if exists clubes_vermelho_valido;
alter table public.clubes add constraint clubes_vermelho_valido check (rodadas_no_vermelho >= 0);
alter table public.extrato_financeiro drop constraint if exists extrato_tipo_valido;
alter table public.extrato_financeiro add constraint extrato_tipo_valido check (tipo in (
  'orcamento_inicial', 'bilheteria', 'cota_tv', 'premiacao', 'salarios', 'viagem',
  'compra', 'venda', 'leilao', 'multa_rescisoria', 'troca', 'estadio', 'ritual', 'peneira', 'outros',
  'emprestimo', 'parcela', 'quitacao', 'juros', 'venda_forcada')) not valid;
create table if not exists public.financas_rodadas (
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  processada_em timestamptz not null default now(),
  primary key (liga_id, temporada, rodada)
);
alter table public.financas_rodadas enable row level security;
-- 2026-12-16: Leilao da Divida (decisao do dono). O jogador da venda forcada sai do elenco (fica
-- sem clube) e vai a leilao entre os amigos ate a rodada seguinte; o banco ja adiantou 75% do
-- Preco Base ao clube endividado. Sem lances, o jogador fica livre no mercado.
create table if not exists public.leiloes_divida (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada_aberta integer not null,
  jogador_id uuid not null references public.jogadores (id) on delete cascade,
  vendedor_id uuid not null references public.clubes (id) on delete cascade,
  preco_minimo bigint not null,
  lance_atual bigint not null default 0,
  lider_clube_id uuid references public.clubes (id) on delete set null,
  status text not null default 'aberto',
  criado_em timestamptz not null default now(),
  encerrado_em timestamptz,
  constraint leiloes_divida_status_valido check (status in ('aberto', 'vendido', 'sem_lances')),
  constraint leiloes_divida_lance_valido check (lance_atual = 0 or lance_atual >= preco_minimo)
);
create index if not exists leiloes_divida_liga_idx on public.leiloes_divida (liga_id, status);
alter table public.leiloes_divida enable row level security;

-- 2026-12-19: Marco 5c, Temporada (calendario, jogos valendo pontos e rodadas). O jogo guarda os
-- comandos do tecnico (o jogo pode ser refeito igual pela seed), se foi jogado sem tecnico no
-- comando (IA x IA ou pela Prancheta) e o nome do Craque do Jogo. A Prancheta vai para o banco:
-- o jogo entre dois amigos e o de quem nao jogou usam a Prancheta de cada um.
alter table public.partidas add column if not exists comandos jsonb not null default '[]'::jsonb;
alter table public.partidas add column if not exists automatico boolean not null default false;
alter table public.partidas add column if not exists mvp_nome text;
create unique index if not exists partidas_jogo_unico on public.partidas (liga_id, temporada, fase, rodada, mandante_id);
alter table public.clubes add column if not exists prancheta jsonb;
alter table public.clubes drop constraint if exists clubes_prancheta_valida;
alter table public.clubes add constraint clubes_prancheta_valida
  check (prancheta is null or (jsonb_typeof(prancheta) = 'object' and octet_length(prancheta::text) <= 8000));
-- Estilo da casa (2026-12-20): treino de cada estilo e formacao, 0 a 100 (planoDeJogo.ts). Null = sem
-- historico (todos em 50). So o fechamento da rodada escreve (treino_depois_da_rodada).
alter table public.clubes add column if not exists treino jsonb;
alter table public.clubes drop constraint if exists clubes_treino_valido;
alter table public.clubes add constraint clubes_treino_valido
  check (treino is null or (jsonb_typeof(treino) = 'object' and octet_length(treino::text) <= 1000));

-- 2026-12-19: Marco 5d, Fim de temporada (decisoes do dono em 2026-12-19). 2a fase da Serie C em
-- grupos (fase 'segunda_fase' + grupo), mata-mata em ida e volta com penaltis no jogo de volta,
-- aposentadoria marcada pelo tecnico (vai_aposentar), quem ja esta pronto para a temporada nova
-- (pronto_temporada) e o castigo da Serie D no extrato. Acesso e rebaixamento trocam a divisao e a
-- vaga de 2 clubes: a vaga unica vira constraint adiavel (checada no fim da troca).
alter table public.partidas drop constraint if exists partidas_fase_valida;
alter table public.partidas add constraint partidas_fase_valida check (fase in ('pontos_corridos', 'segunda_fase', 'semifinal', 'final')) not valid;
alter table public.partidas add column if not exists grupo smallint;
alter table public.partidas add column if not exists penaltis_mandante smallint;
alter table public.partidas add column if not exists penaltis_visitante smallint;
-- Marco 6: energia, cartoes e lesoes de quem entrou em campo (concluir_rodada passa para os jogadores)
alter table public.partidas add column if not exists condicao jsonb;
alter table public.partidas drop constraint if exists partidas_grupo_valido;
alter table public.partidas add constraint partidas_grupo_valido check ((fase = 'segunda_fase') = (grupo is not null) and (grupo is null or grupo between 1 and 2)) not valid;

-- 2026-12-21: Copa Relampago (modo de jogo aprovado pelo dono; regras em src/lib/copa.ts). O modo fica
-- em ligas.config ({"modo": "copa", "copa": {tamanho, vagasIA, estadioFinal}}); sem "modo" e Carreira.
-- Os clubes da copa usam a divisao 'A' (vagas 1 a 32). Fase de grupos ('grupos', grupo = numero do
-- grupo) e mata-mata em jogo unico (grupo = posicao na chave); a liga termina 'encerrada'.
alter table public.ligas drop constraint if exists ligas_status_valido;
alter table public.ligas add constraint ligas_status_valido check (status in ('lobby', 'mercado', 'temporada', 'mata_mata', 'entre_temporadas', 'encerrada'));
alter table public.ligas drop constraint if exists ligas_config_valida;
alter table public.ligas add constraint ligas_config_valida check (
  jsonb_typeof(config) = 'object'
  and coalesce(config ->> 'modo', 'carreira') in ('carreira', 'copa')
  and (config ->> 'modo' is distinct from 'copa' or (
    jsonb_typeof(config -> 'copa') = 'object'
    and config -> 'copa' ->> 'tamanho' in ('8', '16', '32')
    and config -> 'copa' ->> 'vagasIA' in ('serie_a', 'mistura', 'sorteio')
    and config -> 'copa' ->> 'estadioFinal' in ('maracana', 'mineirao', 'arenaMrv', 'saoJanuario', 'oba', 'neoQuimica', 'morumbis')))
  -- Duracao real dos jogos oficiais (2026-12-25, lib/duracaoPartida.ts): opcional (ligas antigas usam o padrao)
  and (not (config ? 'duracao') or (
    jsonb_typeof(config -> 'duracao') = 'object'
    and jsonb_typeof(config -> 'duracao' -> 'bot') = 'number'
    and jsonb_typeof(config -> 'duracao' -> 'amigos') = 'number'
    and config -> 'duracao' ->> 'bot' in ('2', '3', '4', '5')
    and config -> 'duracao' ->> 'amigos' in ('4', '5', '6', '7')
    -- Ritmo livre contra a IA (item 19, 2026-12-29): opcional
    and (not (config -> 'duracao' ? 'livreIA') or jsonb_typeof(config -> 'duracao' -> 'livreIA') = 'boolean')))
  -- Series A e B sem mata-mata (item 43, 2026-12-29): opcional, booleano; sem o campo = com o mata-mata do G4
  and (not (config ? 'mataMata') or jsonb_typeof(config -> 'mataMata') = 'boolean')
  -- Ritmo do Mercado (item 29, 2026-12-29, ritmoMercadoDaLiga): opcional; sem o campo = Normal
  and (not (config ? 'mercado') or config ->> 'mercado' in ('rapido', 'normal', 'calmo'))
  -- Copas da Carreira (2026-12-27, ligaTemCopas): as ligas novas da Carreira nascem com "copas": true
  and (not (config ? 'copas') or jsonb_typeof(config -> 'copas') = 'boolean')
  -- Economia 2 (2026-12-29, economiaDaLiga): as ligas novas da Carreira nascem com "economia": 2
  and (not (config ? 'economia') or config -> 'economia' in ('1'::jsonb, '2'::jsonb))
  -- Banco v2 dos jogadores (2027-01-01): versao da base da liga (sem o campo = 1, ligas antigas)
  and (not (config ? 'base') or config -> 'base' in ('1'::jsonb, '2'::jsonb)));
alter table public.partidas drop constraint if exists partidas_fase_valida;
alter table public.partidas add constraint partidas_fase_valida check (fase in ('pontos_corridos', 'segunda_fase', 'semifinal', 'final',
  'grupos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica')) not valid;
alter table public.partidas drop constraint if exists partidas_grupo_valido;
alter table public.partidas add constraint partidas_grupo_valido check (
  (fase in ('segunda_fase', 'grupos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica')) = (grupo is not null)
  and (grupo is null or grupo between 1 and 8)
  and (fase <> 'segunda_fase' or grupo between 1 and 2)) not valid;
alter table public.clubes drop constraint if exists clubes_vaga_valida;
alter table public.clubes add constraint clubes_vaga_valida check (vaga between 1 and 20 or (divisao = 'C' and vaga between 1 and 24) or (divisao = 'A' and vaga between 1 and 32)) not valid;
alter table public.partidas drop constraint if exists partidas_penaltis_validos;
alter table public.partidas add constraint partidas_penaltis_validos check (
  (penaltis_mandante is null and penaltis_visitante is null)
  or (penaltis_mandante between 0 and 40 and penaltis_visitante between 0 and 40 and penaltis_mandante <> penaltis_visitante));
alter table public.jogadores add column if not exists vai_aposentar boolean not null default false;
alter table public.clubes add column if not exists pronto_temporada integer;
-- Entrosamento (revisao de 2026-12-25): jogadores que chegaram ao clube de tecnico desde a ultima rodada
-- fechada (o gatilho jogadores_chegada conta; concluir_rodada desconta do entrosamento e zera).
alter table public.clubes add column if not exists chegadas_janela smallint not null default 0;
alter table public.extrato_financeiro drop constraint if exists extrato_tipo_valido;
alter table public.extrato_financeiro add constraint extrato_tipo_valido check (tipo in (
  'orcamento_inicial', 'bilheteria', 'cota_tv', 'premiacao', 'salarios', 'viagem',
  'compra', 'venda', 'leilao', 'multa_rescisoria', 'troca', 'estadio', 'ritual', 'peneira', 'outros',
  'emprestimo', 'parcela', 'quitacao', 'juros', 'venda_forcada', 'castigo', 'luvas'));
create unique index if not exists trofeus_unico on public.trofeus (liga_id, temporada, divisao, tipo, clube_id);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clubes_vaga_unica' and conrelid = 'public.clubes'::regclass) then
    drop index if exists public.clubes_vaga_unica;
    alter table public.clubes add constraint clubes_vaga_unica unique (liga_id, divisao, vaga) deferrable initially immediate;
  end if;
end;
$$;
-- 2026-12-19: camisas parecidas com as de verdade (pedido do dono) nos clubes reais ainda da IA das
-- ligas ja criadas (as novas ja nascem assim: CAMISAS_REAIS em src/lib/bancoDeDados.ts).
update public.clubes c set uniforme_titular = n.uniforme
from (values
  ('flamengo', '{"padrao": "listras_horizontais", "cores": ["#d81e1e", "#101018", "#f4f4f4"], "gola": "v", "manga": "curta", "patrocinio": "", "calcao": 2, "meiao": 1}'::jsonb),
  ('vasco-da-gama', '{"padrao": "faixa_diagonal", "cores": ["#f4f4f4", "#101018", "#101018"], "gola": "redonda", "manga": "curta", "patrocinio": "", "calcao": 1, "meiao": 0}'::jsonb),
  ('corinthians', '{"padrao": "liso", "cores": ["#f4f4f4", "#101018", "#101018"], "gola": "polo", "manga": "curta", "patrocinio": "", "calcao": 1, "meiao": 0}'::jsonb),
  ('atletico-mg', '{"padrao": "listras_verticais", "cores": ["#101018", "#f4f4f4", "#101018"], "gola": "redonda", "manga": "curta", "patrocinio": "", "calcao": 0, "meiao": 0}'::jsonb),
  ('juventude', '{"padrao": "listras_verticais", "cores": ["#018740", "#f4f4f4", "#018740"], "gola": "redonda", "manga": "curta", "patrocinio": "", "calcao": 1, "meiao": 1}'::jsonb),
  ('atletico-go', '{"padrao": "listras_verticais", "cores": ["#d01818", "#101018", "#101018"], "gola": "v", "manga": "curta", "patrocinio": "", "calcao": 1, "meiao": 0}'::jsonb),
  ('fortaleza', '{"padrao": "listras_tricolores", "cores": ["#d11a2a", "#f4f4f4", "#1a3c8f"], "gola": "redonda", "manga": "curta", "patrocinio": "", "calcao": 2, "meiao": 2}'::jsonb)
) as n(real_id, uniforme)
where c.real_id = n.real_id and c.dono_id is null and c.uniforme_titular is distinct from n.uniforme;

-- ---------------------------------------------------------------------
-- 8. ATUALIZACAO AUTOMATICA DE atualizado_em
-- ---------------------------------------------------------------------
create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists perfis_atualizado on public.perfis;
create trigger perfis_atualizado before update on public.perfis
  for each row execute function public.tocar_atualizado_em();
drop trigger if exists ligas_atualizado on public.ligas;
create trigger ligas_atualizado before update on public.ligas
  for each row execute function public.tocar_atualizado_em();
drop trigger if exists clubes_atualizado on public.clubes;
create trigger clubes_atualizado before update on public.clubes
  for each row execute function public.tocar_atualizado_em();
drop trigger if exists jogadores_atualizado on public.jogadores;
create trigger jogadores_atualizado before update on public.jogadores
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------
-- 9. FUNCOES AUXILIARES DE PERMISSAO
-- ---------------------------------------------------------------------
create or replace function public.eh_criador_liga(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.ligas l where l.id = p_liga and l.criador_id = auth.uid());
$$;

create or replace function public.eh_membro_liga(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.ligas l where l.id = p_liga and l.criador_id = auth.uid())
      or exists (select 1 from public.clubes c where c.liga_id = p_liga and c.dono_id = auth.uid());
$$;

-- Escudo no formato leve (Regra R1.7): versao 2 = 1024 caracteres '.' ou 'a'..'x'
-- (versao 1 = 576, so os escudos antigos). Barra JSON gigante ou fora do formato.
create or replace function public.escudo_valido(p_escudo jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(
    jsonb_typeof(p_escudo) = 'object'
    and (select count(*) from jsonb_object_keys(p_escudo)) = 2
    and (
      (p_escudo->>'versao' = '2' and char_length(p_escudo->>'pixels') = 1024)
      or (p_escudo->>'versao' = '1' and char_length(p_escudo->>'pixels') = 576)
    )
    and p_escudo->>'pixels' ~ '^[a-x.]+$',
    false);
$$;

-- Uniforme em JSON leve (Estudio de Uniformes): so as chaves conhecidas, padrao da lista,
-- 3 cores hex, gola, manga, patrocinio ate 24 letras e calcao/meiao opcionais (0, 1 ou 2 =
-- qual das 3 cores). Mesmas regras de lerUniforme em src/lib/uniforme.ts.
create or replace function public.uniforme_valido(p jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(
    jsonb_typeof(p) = 'object'
    and octet_length(p::text) <= 400
    and not exists (
      select 1 from jsonb_object_keys(p) k
      where k not in ('padrao', 'cores', 'gola', 'manga', 'patrocinio', 'calcao', 'meiao')
    )
    and p->>'padrao' in ('liso', 'listras_verticais', 'listras_finas', 'listras_horizontais', 'faixa_diagonal',
      'listras_diagonais', 'faixa_vertical', 'faixa_peito', 'v_peito', 'cruz_peito', 'dividido', 'metade_diagonal',
      'tricolor', 'quadriculado', 'bolinhas', 'degrade', 'mangas_contrastantes', 'listras_tricolores')
    and jsonb_typeof(p->'cores') = 'array'
    and jsonb_array_length(p->'cores') = 3
    and (select bool_and(jsonb_typeof(c) = 'string' and c #>> '{}' ~* '^#[0-9a-f]{6}$')
         from jsonb_array_elements(p->'cores') c)
    and p->>'gola' in ('redonda', 'v', 'polo')
    and p->>'manga' in ('curta', 'longa')
    and jsonb_typeof(p->'patrocinio') = 'string'
    and char_length(p->>'patrocinio') <= 24
    and (not p ? 'calcao' or p->'calcao' in ('0'::jsonb, '1'::jsonb, '2'::jsonb))
    and (not p ? 'meiao' or p->'meiao' in ('0'::jsonb, '1'::jsonb, '2'::jsonb)),
    false);
$$;

-- true se quem chama e o criador da liga E a liga ainda esta no lobby
-- Copa Relampago (ligas.config, secao 11q)
create or replace function public.liga_eh_copa(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.ligas l where l.id = p_liga and l.config ->> 'modo' = 'copa');
$$;

create or replace function public.liga_em_lobby_do_criador(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.ligas l
    where l.id = p_liga and l.criador_id = auth.uid() and l.status = 'lobby'
  );
$$;

-- ---------------------------------------------------------------------
-- 10. RPC: ENTRAR COM APELIDO + PIN
--  * Apelido novo: cria o perfil para a sessao anonima atual.
--  * Apelido existente + PIN certo em OUTRO aparelho: transfere o perfil
--    (ligas e clubes seguem junto via ON UPDATE CASCADE).
-- ---------------------------------------------------------------------
create or replace function public.entrar_com_apelido(p_apelido text, p_pin text)
returns public.perfis
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_apelido text := btrim(p_apelido);
  v_existente public.perfis;
  v_atual public.perfis;
  v_hash text;
begin
  if v_uid is null then
    raise exception 'Sessão inválida. Recarregue a página e tente de novo.';
  end if;
  if char_length(v_apelido) < 2 or char_length(v_apelido) > 20 then
    raise exception 'O apelido precisa ter entre 2 e 20 caracteres.';
  end if;
  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'O PIN precisa ter exatamente 4 números.';
  end if;

  select * into v_existente from public.perfis where lower(apelido) = lower(v_apelido) for update;
  select * into v_atual from public.perfis where id = v_uid;

  -- Caso 1: apelido livre
  if v_existente.id is null then
    if v_atual.id is not null then
      raise exception 'Esta sessão já pertence ao apelido "%". Clique em Sair antes de trocar.', v_atual.apelido;
    end if;
    insert into public.perfis (id, apelido) values (v_uid, v_apelido) returning * into v_atual;
    insert into public.perfis_segredos (perfil_id, pin_hash)
      values (v_uid, extensions.crypt(p_pin, extensions.gen_salt('bf')));
    return v_atual;
  end if;

  -- Confere o PIN do apelido existente
  select pin_hash into v_hash from public.perfis_segredos where perfil_id = v_existente.id;
  if v_hash is null or extensions.crypt(p_pin, v_hash) <> v_hash then
    raise exception 'PIN incorreto para o apelido "%".', v_existente.apelido;
  end if;

  -- Caso 2: mesmo aparelho/sessao
  if v_existente.id = v_uid then
    return v_existente;
  end if;

  -- Caso 3: outro aparelho. A sessao atual nao pode ter outro perfil.
  if v_atual.id is not null then
    raise exception 'Esta sessão já pertence ao apelido "%". Clique em Sair antes de trocar.', v_atual.apelido;
  end if;
  update public.perfis set id = v_uid where id = v_existente.id returning * into v_atual;
  return v_atual;
end;
$$;

-- ---------------------------------------------------------------------
-- 11. RPC: ASSUMIR UMA VAGA DE CLUBE IA NO LOBBY (atomico, sem corrida)
-- ---------------------------------------------------------------------
create or replace function public.assumir_vaga(
  p_clube uuid,
  p_nome text,
  p_sigla text,
  p_estado text,
  p_cidade text,
  p_lat double precision,
  p_lng double precision,
  p_escudo jsonb,
  p_uniforme_titular jsonb,
  p_uniforme_reserva jsonb
)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
  v_sigla text := upper(btrim(p_sigla));
  v_era_real boolean;
begin
  if v_uid is null or not exists (select 1 from public.perfis where id = v_uid) then
    raise exception 'Entre com seu apelido antes de assumir uma vaga.';
  end if;

  select * into v_clube from public.clubes where id = p_clube for update;
  if v_clube.id is null then
    raise exception 'Vaga não encontrada.';
  end if;
  select * into v_liga from public.ligas where id = v_clube.liga_id;
  if v_liga.status <> 'lobby' then
    raise exception 'A liga já começou: as vagas foram fechadas.';
  end if;
  if v_clube.dono_id is not null then
    raise exception 'Outro técnico acabou de assumir esta vaga. Escolha outra.';
  end if;
  -- Na Copa Relampago todos os clubes sao 'A' e qualquer vaga serve
  if v_clube.divisao <> (case when v_liga.config ->> 'modo' = 'copa' then 'A' else 'C' end) then
    raise exception 'Os técnicos começam na Série C: escolha uma vaga da Série C.';
  end if;
  if exists (select 1 from public.clubes where liga_id = v_clube.liga_id and dono_id = v_uid) then
    raise exception 'Você já comanda um clube nesta liga.';
  end if;
  -- Clube real: o amigo escolhe QUALQUER clube real da Serie C ainda da IA para substituir
  -- (decisao do dono em 2026-12-16); o elenco desse clube vai para o Leilao.
  v_era_real := v_clube.real_id is not null;
  if char_length(btrim(p_nome)) < 3 or char_length(btrim(p_nome)) > 28 then
    raise exception 'O nome do clube precisa ter entre 3 e 28 caracteres.';
  end if;
  if v_sigla !~ '^[A-Z]{3}$' then
    raise exception 'A sigla precisa ter 3 letras (A-Z).';
  end if;
  if exists (select 1 from public.clubes where liga_id = v_clube.liga_id and sigla = v_sigla and id <> v_clube.id) then
    raise exception 'A sigla % já existe nesta liga.', v_sigla;
  end if;
  if not public.escudo_valido(p_escudo) then
    raise exception 'Escudo inválido: refaça o desenho.';
  end if;
  if not public.uniforme_valido(p_uniforme_titular) or not public.uniforme_valido(p_uniforme_reserva) then
    raise exception 'Uniforme inválido: confira as cores e o patrocínio (até 24 letras).';
  end if;

  update public.clubes set
    dono_id = v_uid,
    eh_ia = false,
    nome = btrim(p_nome),
    sigla = v_sigla,
    estado = upper(p_estado),
    cidade = p_cidade,
    lat = p_lat,
    lng = p_lng,
    escudo = p_escudo,
    uniforme_titular = p_uniforme_titular,
    uniforme_reserva = p_uniforme_reserva,
    caixa = v_liga.orcamento_inicial,
    forja_concluida = false,
    arquetipo = null,
    -- o clube real sai da liga: o amigo ganha um clube novo (estadio e fundacao proprios)
    real_id = null,
    forca_real = null,
    fundacao = case when v_era_real then extract(year from now())::integer else fundacao end,
    lema = case when v_era_real then '' else lema end,
    nome_estadio = case when v_era_real then 'Campo Municipal de ' || btrim(p_cidade) else nome_estadio end,
    -- Igualdade inicial: todo tecnico comeca no estadio nivel 1, mesmo no lugar de um clube real
    estadio_arquibancada = 1,
    estadio_gramado = 1,
    estadio_ct = 1,
    estadio_iluminacao = 1
  where id = p_clube
  returning * into v_clube;

  -- O elenco real do clube que saiu vai para o Leilao inicial (jogadores livres)
  if v_era_real then
    update public.jogadores set clube_id = null where clube_id = p_clube;
  end if;

  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
  values (v_liga.id, v_clube.id, v_liga.temporada_atual, null, 'orcamento_inicial',
          'Orçamento inicial da diretoria', v_liga.orcamento_inicial);

  return v_clube;
end;
$$;

-- ---------------------------------------------------------------------
-- 11. (b) RPC: VAGA AUTOMATICA (pedido do dono em 2027-01-02: "a substituicao do time e automatica")
--     O tecnico nao escolhe mais o clube: entra no lugar do clube mais fraco da divisao de entrada
--     ainda da IA (Serie C na Carreira; qualquer vaga na Copa Relampago), desempate pela vaga menor.
--     Mesma ordem de `vagaAutomatica` em src/lib/vagaAutomatica.ts. `skip locked`: dois amigos que
--     clicam juntos pegam clubes diferentes, sem erro. As conferencias (nome, sigla, escudo, uniformes,
--     um clube por tecnico) continuam em assumir_vaga, que segue existindo para o site antigo.
-- ---------------------------------------------------------------------
create or replace function public.assumir_vaga_automatica(
  p_liga uuid,
  p_nome text,
  p_sigla text,
  p_estado text,
  p_cidade text,
  p_lat double precision,
  p_lng double precision,
  p_escudo jsonb,
  p_uniforme_titular jsonb,
  p_uniforme_reserva jsonb
)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_vaga uuid;
begin
  if v_uid is null or not exists (select 1 from public.perfis where id = v_uid) then
    raise exception 'Entre com seu apelido antes de assumir uma vaga.';
  end if;
  select * into v_liga from public.ligas where id = p_liga;
  if v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.status <> 'lobby' then
    raise exception 'A liga já começou: as vagas foram fechadas.';
  end if;
  -- Clique duplo do mesmo tecnico: o segundo espera o primeiro e cai no "ja comanda"
  perform pg_advisory_xact_lock(hashtext('vaga:' || p_liga::text || ':' || v_uid::text));
  if exists (select 1 from public.clubes where liga_id = p_liga and dono_id = v_uid) then
    raise exception 'Você já comanda um clube nesta liga.';
  end if;

  select id into v_vaga
    from public.clubes
   where liga_id = p_liga
     and dono_id is null
     and divisao = (case when v_liga.config ->> 'modo' = 'copa' then 'A' else 'C' end)
   order by coalesce(forca_real, 0), vaga
   limit 1
   for update skip locked;
  if v_vaga is null then
    raise exception 'Não sobrou vaga nesta liga: todos os clubes de entrada já têm técnico.';
  end if;

  return public.assumir_vaga(v_vaga, p_nome, p_sigla, p_estado, p_cidade, p_lat, p_lng,
                             p_escudo, p_uniforme_titular, p_uniforme_reserva);
end;
$$;

-- ---------------------------------------------------------------------
-- 11a. RPC: SALVAR A IDENTIDADE DO CLUBE (Forja do Clube, Marco 2)
--      Nome, sigla, cidade, fundacao, lema, nome do estadio, escudo e os 2 uniformes (Estudio de
--      Uniformes). Livre ate o campeonato
--      comecar (lobby e mercado inicial); depois, 1 mudanca por temporada e a cidade fica fixa.
--      Mesmas regras e mensagens de src/lib/identidadeClube.ts (modo local).
-- ---------------------------------------------------------------------
create or replace function public.salvar_identidade_clube(
  p_clube uuid,
  p_nome text,
  p_sigla text,
  p_estado text,
  p_cidade text,
  p_lat double precision,
  p_lng double precision,
  p_fundacao integer,
  p_lema text,
  p_nome_estadio text,
  p_escudo jsonb,
  p_escudo_receita jsonb,
  p_uniforme_titular jsonb,
  p_uniforme_reserva jsonb
)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
  v_sigla text := upper(btrim(coalesce(p_sigla, '')));
  v_estado text := upper(btrim(coalesce(p_estado, '')));
  v_cidade text := btrim(coalesce(p_cidade, ''));
  v_lema text := btrim(coalesce(p_lema, ''));
  v_estadio text := btrim(coalesce(p_nome_estadio, ''));
  v_ano integer := extract(year from now())::integer;
  v_livre boolean;
begin
  if v_uid is null then
    raise exception 'Entre com seu apelido antes de mudar o clube.';
  end if;
  select * into v_clube from public.clubes where id = p_clube for update;
  if v_clube.id is null then
    raise exception 'Clube não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube pode mudar a identidade dele.';
  end if;
  select * into v_liga from public.ligas where id = v_clube.liga_id;

  if char_length(btrim(coalesce(p_nome, ''))) < 3 or char_length(btrim(p_nome)) > 28 then
    raise exception 'O nome do clube precisa ter entre 3 e 28 caracteres.';
  end if;
  if v_sigla !~ '^[A-Z]{3}$' then
    raise exception 'A sigla precisa ter 3 letras (A-Z).';
  end if;
  if exists (select 1 from public.clubes where liga_id = v_clube.liga_id and sigla = v_sigla and id <> v_clube.id) then
    raise exception 'A sigla % já existe nesta liga.', v_sigla;
  end if;
  if v_estado !~ '^[A-Z]{2}$' or char_length(v_cidade) < 2 or char_length(v_cidade) > 40
     or p_lat is null or p_lng is null or p_lat not between -34 and 6 or p_lng not between -74 and -34 then
    raise exception 'Escolha um estado e uma cidade da lista.';
  end if;
  if p_fundacao is null or p_fundacao < 1850 or p_fundacao > v_ano then
    raise exception 'O ano de fundação precisa ser entre 1850 e %.', v_ano;
  end if;
  if char_length(v_lema) > 40 then
    raise exception 'O lema pode ter no máximo 40 caracteres.';
  end if;
  if char_length(v_estadio) < 3 or char_length(v_estadio) > 32 then
    raise exception 'O nome do estádio precisa ter entre 3 e 32 caracteres.';
  end if;
  if not public.escudo_valido(p_escudo) then
    raise exception 'Escudo inválido: refaça o desenho.';
  end if;
  if p_escudo_receita is not null
     and (jsonb_typeof(p_escudo_receita) <> 'object' or octet_length(p_escudo_receita::text) > 2000) then
    raise exception 'Receita do escudo inválida.';
  end if;
  if not public.uniforme_valido(p_uniforme_titular) or not public.uniforme_valido(p_uniforme_reserva) then
    raise exception 'Uniforme inválido: confira as cores e o patrocínio (até 24 letras).';
  end if;

  -- livre ate a 1a rodada: lobby, Mercado Inicial e pre-temporada (mesma regra de edicaoLivre)
  v_livre := v_liga.status in ('lobby', 'mercado') or (v_liga.status = 'temporada' and v_liga.rodada_atual = 0);
  if not v_livre then
    if v_estado <> v_clube.estado or v_cidade <> v_clube.cidade then
      raise exception 'A cidade do clube não muda depois que o campeonato começa.';
    end if;
    if v_clube.identidade_editada_temporada = v_liga.temporada_atual then
      raise exception 'Você já mudou a identidade nesta temporada. A próxima mudança libera na temporada que vem.';
    end if;
  end if;

  update public.clubes set
    nome = btrim(p_nome),
    sigla = v_sigla,
    estado = v_estado,
    cidade = v_cidade,
    lat = p_lat,
    lng = p_lng,
    fundacao = p_fundacao,
    lema = v_lema,
    nome_estadio = v_estadio,
    escudo = p_escudo,
    escudo_receita = p_escudo_receita,
    uniforme_titular = jsonb_set(p_uniforme_titular, '{patrocinio}', to_jsonb(btrim(p_uniforme_titular->>'patrocinio'))),
    uniforme_reserva = jsonb_set(p_uniforme_reserva, '{patrocinio}', to_jsonb(btrim(p_uniforme_reserva->>'patrocinio'))),
    forja_concluida = true,
    identidade_editada_temporada = case when v_livre then identidade_editada_temporada else v_liga.temporada_atual end
  where id = p_clube
  returning * into v_clube;
  return v_clube;
end;
$$;

-- ---------------------------------------------------------------------
-- 11b. RPC: ENTREGAR OS ELENCOS REAIS AOS SEUS CLUBES (criacao da liga)
--  O navegador so grava jogadores LIVRES (policy jogadores_criacao). Esta funcao liga cada
--  jogador real ao clube real de origem (clube_real = real_id), so para o criador, no lobby e
--  antes de qualquer amigo assumir uma vaga. Devolve quantos jogadores foram entregues.
-- ---------------------------------------------------------------------
create or replace function public.distribuir_elencos_reais(p_liga uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
begin
  if not public.liga_em_lobby_do_criador(p_liga) then
    raise exception 'Só o criador da liga, ainda no lobby, monta os elencos reais.';
  end if;
  if exists (select 1 from public.clubes where liga_id = p_liga and dono_id is not null) then
    raise exception 'Os elencos reais são montados antes de qualquer amigo assumir uma vaga.';
  end if;
  update public.jogadores j set clube_id = c.id
  from public.clubes c
  where j.liga_id = p_liga and c.liga_id = p_liga
    and j.clube_id is null and j.origem = 'real' and j.clube_real is not null
    and c.real_id = j.clube_real and c.dono_id is null;
  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------
-- 11c. RPC: SAIR DA LIGA E APAGAR A LIGA (decisao de 2026-12-15)
--  Sair: o amigo (nao o criador) larga o clube enquanto a liga esta no lobby; a vaga volta para a
--  IA e fica livre para outro amigo. Apagar: so o criador, digitando o codigo; no lobby sempre,
--  depois so se ele for o unico tecnico humano (nunca apaga o jogo dos amigos).
--  Mesmas regras e mensagens de src/lib/saidaLiga.ts (modo local).
-- ---------------------------------------------------------------------
create or replace function public.sair_da_liga(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_clube public.clubes;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id = v_uid then
    raise exception 'Você criou esta liga: para sair, apague a liga.';
  end if;
  select * into v_clube from public.clubes where liga_id = p_liga and dono_id = v_uid for update;
  if v_clube.id is null then
    raise exception 'Você não comanda nenhum clube nesta liga.';
  end if;
  if v_liga.status <> 'lobby' then
    raise exception 'A liga já começou: não dá mais para sair dela.';
  end if;
  -- a vaga volta para a IA sem dinheiro (quem assumir depois recebe o orcamento de novo)
  delete from public.extrato_financeiro where clube_id = v_clube.id;
  update public.clubes set
    dono_id = null,
    eh_ia = true,
    caixa = 0,
    forja_concluida = false,
    arquetipo = null,
    identidade_editada_temporada = null,
    escudo_receita = null
  where id = v_clube.id;
end;
$$;

create or replace function public.apagar_liga(p_liga uuid, p_codigo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só quem criou a liga pode apagá-la.';
  end if;
  if upper(btrim(coalesce(p_codigo, ''))) <> v_liga.codigo then
    raise exception 'Digite o código da liga para confirmar.';
  end if;
  if v_liga.status not in ('lobby', 'encerrada')
     and exists (select 1 from public.clubes where liga_id = p_liga and dono_id is not null and dono_id <> v_uid) then
    raise exception 'Outros técnicos já estão jogando nesta liga: ela não pode mais ser apagada.';
  end if;
  -- clubes, jogadores, mercado, partidas e historico saem junto (on delete cascade)
  delete from public.ligas where id = p_liga;
end;
$$;

-- ---------------------------------------------------------------------
-- 11d. RPC: ARQUETIPO DO TECNICO (Secao 3 item 3; decisao de 2026-12-15)
--  O tecnico assina o contrato de um dos 4 arquetipos no passo 8 da Forja. A escolha e
--  definitiva: assinar de novo o MESMO arquetipo nao muda nada, trocar e proibido.
--  Funcao nova e separada (Regra R3.17): nao mexe nas funcoes que o site no ar ja usa.
--  Mesmas regras e mensagens de problemaNoArquetipo (src/lib/arquetipos.ts, modo local).
-- ---------------------------------------------------------------------
create or replace function public.definir_arquetipo(p_clube uuid, p_arquetipo text)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
begin
  select * into v_clube from public.clubes where id = p_clube for update;
  if v_uid is null or v_clube.id is null then
    raise exception 'Clube não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube assina o contrato do arquétipo.';
  end if;
  if p_arquetipo is null or p_arquetipo not in ('estrategista', 'negociador', 'paizao', 'olheiro') then
    raise exception 'Arquétipo inválido: escolha um dos 4 contratos.';
  end if;
  if v_clube.arquetipo is not null and v_clube.arquetipo <> p_arquetipo then
    raise exception 'O arquétipo é definitivo: este clube já assinou outro contrato.';
  end if;
  update public.clubes set arquetipo = p_arquetipo where id = p_clube returning * into v_clube;
  return v_clube;
end;
$$;

-- ---------------------------------------------------------------------
-- 11e. RPC: MERCADO INICIAL POR RODADAS + LEILAO AO VIVO (Marco 3; decisoes de 2026-12-16)
--  Mesmas regras e mensagens de src/lib/mercado.ts (modo local). Resumo:
--   * Disponivel = jogador livre ou de clube da IA (os usuarios tem prioridade; a IA nao disputa).
--   * Sala do Mercado: a rodada 1 nasce em 'espera'; o relogio so comeca com todos prontos (3, 2, 1)
--     ou quando o criador comeca sem quem falta (depois de 1 minuto). O criador pausa e retoma.
--   * Elenco completo = 18 ou mais com os minimos 2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI, 2 ATA.
--   * Selecao oculta de 5 minutos (ou ate todos confirmarem); trava anti-falencia ja na marcacao.
--   * Apuracao: 1 interessado = compra direta (Negociador paga 95%); 2+ = fila do leilao.
--   * Leilao: abre pelo Preco Base, 15s; cada lance devolve o relogio para pelo menos 8s;
--     +$ 0,5M (Negociador +$ 0,25M). Sem lance em 15s: o jogador volta na rodada seguinte.
--   * O relogio e o do BANCO (clock_timestamp): qualquer tela chama avancar_mercado quando o
--     tempo acaba e o banco so avanca o que realmente venceu (idempotente).
--   * Lance automatico: "cobrir ate $ X" (teto secreto); o banco cobre pelo incremento minimo.
--   * Fecha com todos completos e (todos encerraram ou rodada sem interesse); a IA completa os
--     elencos com os livres que sobraram e a liga vai para a pre-temporada (status 'temporada').
-- ---------------------------------------------------------------------

-- Minimo por posicao (MINIMO_POSICAO): 2 GOL, 3 ZAG, 2 LAT, 2 VOL, 2 MEI, 2 ATA; o resto ate 18 e livre.
-- Elenco completo (elencoCompleto) = 18 ou mais e todos os minimos cumpridos.
create or replace function public.mercado_completo(p_clube uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select count(*) from public.jogadores where clube_id = p_clube) >= 18
    and not exists (
      select 1
      from (values ('GOL', 2), ('ZAG', 3), ('LAT', 2), ('VOL', 2), ('MEI', 2), ('ATA', 2)) as m(pos, minimo)
      where (select count(*) from public.jogadores j where j.clube_id = p_clube and j.posicao = m.pos) < m.minimo
    );
$$;

-- Reserva obrigatoria do clube (reservaDoElenco): os mais baratos de cada posicao que falta para os
-- minimos e, depois, os mais baratos que sobrarem ate 18. p_novos = quem ele esta pagando agora (conta
-- no elenco e sai da lista). Faltando jogadores, cada vaga vale o menor preco da escala ($ 900 mil = OVR 50).
create or replace function public.mercado_reserva_clube(p_clube uuid, p_novos uuid[])
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_liga uuid;
  v_novos uuid[] := coalesce(p_novos, '{}');
  v_usados uuid[] := '{}';
  v_ids uuid[];
  v_pos record;
  v_soma bigint;
  v_achados integer;
  v_total bigint := 0;
  v_obrigatorias integer := 0;
  v_elenco integer;
  v_livres integer;
begin
  select liga_id into v_liga from public.clubes where id = p_clube;
  select count(*) into v_elenco from public.jogadores where clube_id = p_clube or id = any (v_novos);
  for v_pos in
    select m.pos, greatest(0, m.minimo - (
      select count(*) from public.jogadores j
      where (j.clube_id = p_clube or j.id = any (v_novos)) and j.posicao = m.pos)) as falta
    from (values ('GOL', 2, 1), ('ZAG', 3, 2), ('LAT', 2, 3), ('VOL', 2, 4), ('MEI', 2, 5), ('ATA', 2, 6)) as m(pos, minimo, ordem)
    order by m.ordem
  loop
    continue when v_pos.falta = 0;
    v_obrigatorias := v_obrigatorias + v_pos.falta;
    select coalesce(sum(x.preco_base), 0), count(*), coalesce(array_agg(x.id), '{}')
    into v_soma, v_achados, v_ids
    from (
      select j.id, j.preco_base
      from public.jogadores j
      left join public.clubes d on d.id = j.clube_id
      where j.liga_id = v_liga and j.posicao = v_pos.pos
        and (j.clube_id is null or d.dono_id is null)
        and not (j.id = any (v_novos))
      order by j.preco_base, j.id
      limit v_pos.falta
    ) x;
    v_total := v_total + v_soma + (v_pos.falta - v_achados) * 900000;
    v_usados := v_usados || v_ids;
  end loop;
  v_livres := greatest(0, 18 - v_elenco - v_obrigatorias);
  select coalesce(sum(x.preco_base), 0), count(*)
  into v_soma, v_achados
  from (
    select j.preco_base
    from public.jogadores j
    left join public.clubes d on d.id = j.clube_id
    where j.liga_id = v_liga
      and (j.clube_id is null or d.dono_id is null)
      and not (j.id = any (v_novos || v_usados))
    order by j.preco_base, j.id
    limit v_livres
  ) x;
  return v_total + v_soma + (v_livres - v_achados) * 900000;
end;
$$;

-- Trava anti-falencia (cabeNoCaixa): paga p_custo por p_novos e ainda cabe a reserva do resto do elenco.
create or replace function public.mercado_cabe(p_clube uuid, p_custo bigint, p_novos uuid[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select c.caixa - p_custo >= public.mercado_reserva_clube(p_clube, p_novos)
  from public.clubes c where c.id = p_clube;
$$;

-- Jogador disponivel de uma posicao: 'melhor' = maior OVR, 'barato' = menor preco; empate pelo id.
create or replace function public.mercado_escolher_na_posicao(p_liga uuid, p_clube uuid, p_pos text, p_criterio text, p_so_livres boolean)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select j.id
  from public.jogadores j
  left join public.clubes d on d.id = j.clube_id
  where j.liga_id = p_liga and (p_pos is null or j.posicao = p_pos)
    and (j.clube_id is null or (not p_so_livres and d.dono_id is null and d.id <> p_clube))
  order by case when p_criterio = 'melhor' then -j.overall::bigint else j.preco_base end, j.id
  limit 1;
$$;

-- Proximo jogador para completar um elenco (escolherParaCompletar). 'barato' (Completar do criador):
-- primeiro a posicao mais abaixo do minimo 2-3-2-2-2-2 (com 18 ou mais, so essas; sem ninguem: null).
-- Depois (e sempre na IA, 'melhor'), a posicao que mais falta na composicao 2-4-3-3-3-3; sem ninguem
-- nas que faltam, qualquer posicao.
create or replace function public.mercado_escolher(p_liga uuid, p_clube uuid, p_criterio text, p_so_livres boolean)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_pos text;
  v_id uuid;
begin
  if p_criterio = 'barato' then
    for v_pos in
      select c.pos
      from (values ('GOL', 2, 1), ('ZAG', 3, 2), ('LAT', 2, 3), ('VOL', 2, 4), ('MEI', 2, 5), ('ATA', 2, 6)) as c(pos, alvo, ordem)
      cross join lateral (select count(*) as tem from public.jogadores j where j.clube_id = p_clube and j.posicao = c.pos) e
      where c.alvo - e.tem > 0
      order by c.alvo - e.tem desc, c.ordem
    loop
      v_id := public.mercado_escolher_na_posicao(p_liga, p_clube, v_pos, p_criterio, p_so_livres);
      if v_id is not null then
        return v_id;
      end if;
    end loop;
    if (select count(*) from public.jogadores where clube_id = p_clube) >= 18 then
      return null;
    end if;
  end if;
  for v_pos in
    select c.pos
    from (values ('GOL', 2, 1), ('ZAG', 4, 2), ('LAT', 3, 3), ('VOL', 3, 4), ('MEI', 3, 5), ('ATA', 3, 6)) as c(pos, alvo, ordem)
    cross join lateral (select count(*) as tem from public.jogadores j where j.clube_id = p_clube and j.posicao = c.pos) e
    where c.alvo - e.tem > 0
    order by c.alvo - e.tem desc, c.ordem
  loop
    v_id := public.mercado_escolher_na_posicao(p_liga, p_clube, v_pos, p_criterio, p_so_livres);
    if v_id is not null then
      return v_id;
    end if;
  end loop;
  return public.mercado_escolher_na_posicao(p_liga, p_clube, null, p_criterio, p_so_livres);
end;
$$;

-- Transfere um jogador para p_comprador pagando p_preco (o clube da IA que vende recebe).
create or replace function public.mercado_transferir(p_jogador uuid, p_comprador uuid, p_preco bigint, p_tipo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_vendedor uuid;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  select * into v_liga from public.ligas where id = v_jog.liga_id;
  v_vendedor := v_jog.clube_id;
  update public.jogadores set clube_id = p_comprador where id = p_jogador;
  -- Vai e vem da liga (item 33): no Mercado Inicial (status 'mercado') negocio_registrar nao anota
  perform public.negocio_registrar(p_jogador, v_vendedor, p_comprador, p_preco,
    case when (select dono_id from public.clubes where id = p_comprador) is null then 'venda'
         when v_vendedor is null then 'livre' else 'compra' end);
  if p_preco > 0 then
    update public.clubes set caixa = caixa - p_preco where id = p_comprador;
    insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
    values (v_liga.id, p_comprador, v_liga.temporada_atual, null, p_tipo,
            case when p_tipo = 'leilao' then 'Leilão: ' else 'Contratação: ' end || v_jog.nome, -p_preco);
    if v_vendedor is not null then
      update public.clubes set caixa = caixa + p_preco where id = v_vendedor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (v_liga.id, v_vendedor, v_liga.temporada_atual, null, 'venda', 'Venda: ' || v_jog.nome, p_preco);
    end if;
  end if;
end;
$$;

-- Fecha o Mercado: a IA completa ate 18 com os livres (Serie A -> C, pela vaga) e a liga vai
-- para a pre-temporada. So chamada por dentro (avancar e completar), com a liga travada.
create or replace function public.mercado_fechar(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clube record;
  v_jog uuid;
begin
  for v_clube in
    select c.id from public.clubes c
    where c.liga_id = p_liga and c.dono_id is null and c.divisao <> 'X'
    order by case c.divisao when 'A' then 0 when 'B' then 1 else 2 end, c.vaga
  loop
    while (select count(*) from public.jogadores where clube_id = v_clube.id) < 18 loop
      v_jog := public.mercado_escolher(p_liga, v_clube.id, 'melhor', true);
      exit when v_jog is null;
      update public.jogadores set clube_id = v_clube.id where id = v_jog;
    end loop;
  end loop;
  update public.mercado_rodadas set status = 'concluida', concluida_em = coalesce(concluida_em, now()), pausada_em = null
  where liga_id = p_liga and status <> 'concluida';
  -- Time recem-montado no leilao: o entrosamento do clube de tecnico comeca em 40 (ENTROSAMENTO.inicioTecnico)
  update public.clubes set entrosamento = 40, chegadas_janela = 0 where liga_id = p_liga and dono_id is not null;
  update public.ligas set status = 'temporada' where id = p_liga;
  -- Marco 5c: com o Mercado fechado, o calendario da temporada nasce e a rodada 1 comeca
  perform public.temporada_gerar_calendario(p_liga);
end;
$$;

-- Abre a rodada de selecao seguinte (5 minutos, comecando agora; a 1a rodada nasce na Sala do Mercado).
-- Ritmo do Mercado da liga (item 29, 2026-12-29; RITMOS_MERCADO em lib/mercado.ts): segundos da 1a rodada
-- de selecao, das seguintes, do relogio inicial do leilao e do minimo depois de cada lance.
create or replace function public.mercado_tempos(p_liga uuid, out primeira integer, out selecao integer, out abertura integer, out reset integer)
language sql
stable
security definer
set search_path = public
as $$
  select case r when 'rapido' then 480 when 'calmo' then 1200 else 900 end,
         case r when 'rapido' then 180 when 'calmo' then 480 else 300 end,
         case r when 'rapido' then 10 when 'calmo' then 20 else 15 end,
         case r when 'rapido' then 6 when 'calmo' then 12 else 8 end
  from (select coalesce((select config ->> 'mercado' from public.ligas where id = p_liga), 'normal') as r) x;
$$;
revoke all on function public.mercado_tempos(uuid) from public, anon;

create or replace function public.mercado_nova_rodada(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_numero integer;
begin
  select * into v_liga from public.ligas where id = p_liga;
  select coalesce(max(numero), 0) + 1 into v_numero
  from public.mercado_rodadas where liga_id = p_liga and temporada = v_liga.temporada_atual;
  insert into public.mercado_rodadas (liga_id, temporada, numero, status, comeca_em, termina_em)
  values (p_liga, v_liga.temporada_atual, v_numero, 'selecao', clock_timestamp(),
    clock_timestamp() + make_interval(secs => (select selecao from public.mercado_tempos(p_liga))));
end;
$$;

-- Sala do Mercado -> 1a rodada: contagem de 3 segundos igual para todos e 15 minutos de selecao
-- (a 1a rodada e a de montar o time com calma; as seguintes tem 5 minutos).
-- As confirmacoes da Sala (os "prontos") saem, para a rodada comecar sem ninguem confirmado.
create or replace function public.mercado_iniciar_sala(p_rodada uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.mercado_confirmacoes where rodada_id = p_rodada;
  update public.mercado_rodadas set status = 'selecao',
    comeca_em = clock_timestamp() + interval '3 seconds',
    termina_em = clock_timestamp() + make_interval(secs => 3 + (select t.primeira from public.mercado_rodadas r, public.mercado_tempos(r.liga_id) t where r.id = p_rodada))
  where id = p_rodada;
end;
$$;

-- Abre o Mercado: a liga entra na Sala do Mercado (rodada 1 em 'espera', sem relogio).
create or replace function public.abrir_mercado(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só o criador da liga abre o Mercado.';
  end if;
  if v_liga.status <> 'lobby' then
    raise exception 'O Mercado já foi aberto.';
  end if;
  if not exists (select 1 from public.clubes where liga_id = p_liga and dono_id is not null) then
    raise exception 'Ninguém assumiu uma vaga ainda: chame os amigos antes de abrir o Mercado.';
  end if;
  if exists (select 1 from public.clubes where liga_id = p_liga and dono_id is not null and not forja_concluida) then
    raise exception 'Todos os técnicos precisam terminar a Forja do Clube antes de abrir o Mercado.';
  end if;
  update public.ligas set status = 'mercado' where id = p_liga;
  update public.clubes set encerrou_compras = false where liga_id = p_liga;
  insert into public.mercado_rodadas (liga_id, temporada, numero, status)
  values (p_liga, v_liga.temporada_atual, 1, 'espera');
end;
$$;

-- Sala do Mercado: "Estou pronto" (ou desfaz). Quando todos os tecnicos estao prontos, a 1a rodada comeca.
create or replace function public.marcar_pronto(p_liga uuid, p_pronto boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_rodada public.mercado_rodadas;
begin
  select * into v_clube from public.clubes where liga_id = p_liga and dono_id = v_uid;
  if v_uid is null or v_clube.id is null then
    raise exception 'Você não comanda um clube nesta liga.';
  end if;
  perform 1 from public.ligas where id = p_liga for update;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  if v_rodada.id is null or v_rodada.status <> 'espera' then
    raise exception 'A Sala do Mercado já fechou: a 1ª rodada começou.';
  end if;
  if coalesce(p_pronto, false) then
    insert into public.mercado_confirmacoes (rodada_id, clube_id, liga_id)
    values (v_rodada.id, v_clube.id, p_liga)
    on conflict (rodada_id, clube_id) do nothing;
  else
    delete from public.mercado_confirmacoes where rodada_id = v_rodada.id and clube_id = v_clube.id;
  end if;
  if not exists (
    select 1 from public.clubes c
    where c.liga_id = p_liga and c.dono_id is not null
      and not exists (select 1 from public.mercado_confirmacoes m where m.rodada_id = v_rodada.id and m.clube_id = c.id)
  ) then
    perform public.mercado_iniciar_sala(v_rodada.id);
  end if;
end;
$$;

-- Sala do Mercado: alguem sumiu. Depois de 1 minuto, o criador (pronto) comeca sem quem falta.
create or replace function public.comecar_sem_quem_falta(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_rodada public.mercado_rodadas;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só o criador da liga abre o Mercado.';
  end if;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  if v_liga.status <> 'mercado' or v_rodada.id is null or v_rodada.status <> 'espera' then
    raise exception 'A Sala do Mercado já fechou: a 1ª rodada começou.';
  end if;
  if not exists (
    select 1 from public.mercado_confirmacoes m
    join public.clubes c on c.id = m.clube_id
    where m.rodada_id = v_rodada.id and c.dono_id = v_uid
  ) then
    raise exception 'Clique em "Estou pronto" antes de começar sem quem falta.';
  end if;
  if clock_timestamp() < v_rodada.aberta_em + interval '60 seconds' then
    raise exception 'Espere pelo menos 1 minuto na Sala antes de começar sem quem falta.';
  end if;
  perform public.mercado_iniciar_sala(v_rodada.id);
end;
$$;

-- Pausa (criador): o relogio da rodada e do leilao param; ninguem marca nem da lance.
create or replace function public.pausar_mercado(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_rodada public.mercado_rodadas;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só o criador da liga pausa e retoma o Mercado.';
  end if;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  if v_liga.status <> 'mercado' or v_rodada.id is null or v_rodada.status not in ('selecao', 'leilao') then
    raise exception 'A rodada ainda não começou: espere todos ficarem prontos.';
  end if;
  if v_rodada.pausada_em is not null then
    raise exception 'O Mercado já está pausado.';
  end if;
  update public.mercado_rodadas set pausada_em = clock_timestamp() where id = v_rodada.id;
end;
$$;

-- Retoma (criador): os prazos andam o tempo que ficou pausado; o tempo que faltava volta igual para todos.
create or replace function public.retomar_mercado(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_rodada public.mercado_rodadas;
  v_pausa interval;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só o criador da liga pausa e retoma o Mercado.';
  end if;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  if v_rodada.id is null or v_rodada.pausada_em is null then
    raise exception 'O Mercado não está pausado.';
  end if;
  v_pausa := clock_timestamp() - v_rodada.pausada_em;
  update public.mercado_rodadas set pausada_em = null,
    -- a contagem 3, 2, 1 so anda se a pausa caiu durante ela
    comeca_em = case when comeca_em > pausada_em then comeca_em + v_pausa else comeca_em end,
    termina_em = termina_em + v_pausa
  where id = v_rodada.id;
  update public.leiloes set termina_em = termina_em + v_pausa
  where rodada_id = v_rodada.id and status = 'ativo';
end;
$$;

-- A rodada aceita marcacoes e confirmacoes agora? (mesma ordem de mensagens do modo local)
create or replace function public.mercado_checar_selecao(p_rodada public.mercado_rodadas)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_rodada.id is null then
    raise exception 'Esta rodada de seleção já fechou.';
  end if;
  if p_rodada.status = 'espera' then
    raise exception 'A rodada ainda não começou: espere todos ficarem prontos.';
  end if;
  if p_rodada.status <> 'selecao' then
    raise exception 'Esta rodada de seleção já fechou.';
  end if;
  if p_rodada.pausada_em is not null then
    raise exception 'O Mercado está pausado pelo criador da liga.';
  end if;
  if clock_timestamp() < p_rodada.comeca_em then
    raise exception 'A rodada ainda não começou: espere todos ficarem prontos.';
  end if;
  if clock_timestamp() >= p_rodada.termina_em then
    raise exception 'Esta rodada de seleção já fechou.';
  end if;
end;
$$;

create or replace function public.marcar_interesse(p_jogador uuid, p_marcar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_jog public.jogadores;
  v_clube public.clubes;
  v_rodada public.mercado_rodadas;
  v_marcados uuid[];
  v_custo bigint;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  if v_uid is null or v_jog.id is null then
    raise exception 'Este jogador não está mais disponível.';
  end if;
  -- espera uma apuracao em andamento terminar (avancar_mercado trava a liga)
  perform 1 from public.ligas where id = v_jog.liga_id for share;
  select * into v_clube from public.clubes where liga_id = v_jog.liga_id and dono_id = v_uid for update;
  if v_clube.id is null then
    raise exception 'Você não comanda um clube nesta liga.';
  end if;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = v_jog.liga_id order by temporada desc, numero desc limit 1;
  perform public.mercado_checar_selecao(v_rodada);
  if exists (select 1 from public.mercado_confirmacoes where rodada_id = v_rodada.id and clube_id = v_clube.id) then
    raise exception 'Você já confirmou os alvos desta rodada.';
  end if;
  if not coalesce(p_marcar, false) then
    delete from public.mercado_interesses where rodada_id = v_rodada.id and clube_id = v_clube.id and jogador_id = p_jogador;
    return;
  end if;
  if v_jog.clube_id is not null
     and exists (select 1 from public.clubes d where d.id = v_jog.clube_id and d.dono_id is not null) then
    raise exception 'Este jogador não está mais disponível.';
  end if;
  select coalesce(array_agg(i.jogador_id), '{}'), coalesce(sum(j.preco_base), 0)
  into v_marcados, v_custo
  from public.mercado_interesses i
  join public.jogadores j on j.id = i.jogador_id
  where i.rodada_id = v_rodada.id and i.clube_id = v_clube.id and i.jogador_id <> p_jogador;
  if not public.mercado_cabe(v_clube.id, v_custo + v_jog.preco_base, v_marcados || p_jogador) then
    raise exception 'Trava anti-falência: sem caixa para este jogador e para completar os 18 com os mínimos por posição.';
  end if;
  insert into public.mercado_interesses (liga_id, rodada_id, clube_id, jogador_id)
  values (v_jog.liga_id, v_rodada.id, v_clube.id, p_jogador)
  on conflict (rodada_id, clube_id, jogador_id) do nothing;
end;
$$;

-- Lance automatico (resolverLancesAutomaticos): enquanto algum teto secreto cobre o lider pelo
-- incremento minimo e a trava deixa, o banco da o lance. Maior teto primeiro; empate: quem definiu antes.
create or replace function public.mercado_resolver_automaticos(p_leilao uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_leilao public.leiloes;
  v_base bigint;
  v_auto record;
  v_achou boolean;
  v_passos integer := 0;
begin
  select j.preco_base into v_base
  from public.leiloes l join public.jogadores j on j.id = l.jogador_id where l.id = p_leilao;
  loop
    v_passos := v_passos + 1;
    exit when v_passos > 1000;
    select * into v_leilao from public.leiloes where id = p_leilao;
    exit when v_leilao.id is null or v_leilao.status <> 'ativo' or clock_timestamp() >= v_leilao.termina_em;
    v_achou := false;
    for v_auto in
      select a.clube_id, a.teto,
        case when v_leilao.lider_clube_id is null then v_base
             else v_leilao.lance_atual + case when c.arquetipo = 'negociador' then 250000 else 500000 end end as valor
      from public.leilao_lances_automaticos a
      join public.clubes c on c.id = a.clube_id
      where a.leilao_id = p_leilao and a.clube_id is distinct from v_leilao.lider_clube_id
      order by a.teto desc, a.definido_em, a.clube_id
    loop
      continue when v_auto.valor > v_auto.teto;
      continue when not public.mercado_cabe(v_auto.clube_id, v_auto.valor, array[v_leilao.jogador_id]);
      update public.leiloes set
        lance_atual = v_auto.valor,
        lider_clube_id = v_auto.clube_id,
        termina_em = greatest(termina_em, clock_timestamp() + make_interval(secs => (select reset from public.mercado_tempos(v_leilao.liga_id))))
      where id = p_leilao;
      insert into public.leilao_lances (liga_id, leilao_id, clube_id, valor, automatico, criado_em)
      values (v_leilao.liga_id, p_leilao, v_auto.clube_id, v_auto.valor, true, clock_timestamp());
      v_achou := true;
      exit;
    end loop;
    exit when not v_achou;
  end loop;
end;
$$;

-- Maquina de estados do Mercado. Idempotente: so faz o que o relogio do banco ja venceu.
-- Parada na Sala do Mercado (espera) e com o Mercado pausado.
create or replace function public.avancar_mercado(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_rodada public.mercado_rodadas;
  v_leilao public.leiloes;
  v_int record;
  v_disp record;
  v_ordem integer;
  v_preco bigint;
  v_total integer;
  v_diretas integer;
  v_passos integer := 0;
begin
  if auth.uid() is null or not public.eh_membro_liga(p_liga) then
    raise exception 'Você não participa desta liga.';
  end if;
  select * into v_liga from public.ligas where id = p_liga for update;
  loop
    v_passos := v_passos + 1;
    exit when v_passos > 500;
    select * into v_liga from public.ligas where id = p_liga;
    exit when v_liga.status <> 'mercado';
    select * into v_rodada from public.mercado_rodadas
    where liga_id = p_liga order by temporada desc, numero desc limit 1;
    exit when v_rodada.id is null or v_rodada.status = 'espera' or v_rodada.pausada_em is not null;

    if v_rodada.status = 'selecao' then
      -- fecha no fim do tempo ou quando todos que ainda compram confirmaram
      if clock_timestamp() < v_rodada.termina_em and exists (
        select 1 from public.clubes c
        where c.liga_id = p_liga and c.dono_id is not null and not c.encerrou_compras
          and not exists (select 1 from public.mercado_confirmacoes m where m.rodada_id = v_rodada.id and m.clube_id = c.id)
      ) then
        exit;
      end if;
      -- APURACAO: compras diretas (ordem do id do jogador)
      select count(*) into v_total from public.mercado_interesses where rodada_id = v_rodada.id;
      v_diretas := 0;
      for v_int in
        select i.jogador_id, min(i.clube_id::text)::uuid as clube_id
        from public.mercado_interesses i
        where i.rodada_id = v_rodada.id
        group by i.jogador_id
        having count(*) = 1
        order by i.jogador_id
      loop
        select j.id, j.preco_base, j.clube_id, c.arquetipo, d.dono_id as dono_atual
        into v_disp
        from public.jogadores j
        join public.clubes c on c.id = v_int.clube_id
        left join public.clubes d on d.id = j.clube_id
        where j.id = v_int.jogador_id;
        continue when v_disp.clube_id is not null and v_disp.dono_atual is not null;
        v_preco := case when v_disp.arquetipo = 'negociador'
                        then (round(v_disp.preco_base * 0.95 / 50000.0) * 50000)::bigint
                        else v_disp.preco_base end;
        continue when not public.mercado_cabe(v_int.clube_id, v_preco, array[v_int.jogador_id]);
        perform public.mercado_transferir(v_int.jogador_id, v_int.clube_id, v_preco, 'compra');
        v_diretas := v_diretas + 1;
      end loop;
      -- fila do leilao: o mais caro primeiro (empate: id do jogador)
      v_ordem := 0;
      for v_int in
        select i.jogador_id, array_agg(i.clube_id order by i.clube_id) as interessados, max(j.preco_base) as preco
        from public.mercado_interesses i
        join public.jogadores j on j.id = i.jogador_id
        where i.rodada_id = v_rodada.id
        group by i.jogador_id
        having count(*) > 1
        order by max(j.preco_base) desc, i.jogador_id
      loop
        v_ordem := v_ordem + 1;
        insert into public.leiloes (liga_id, rodada_id, jogador_id, ordem, status, interessados, lance_atual)
        values (p_liga, v_rodada.id, v_int.jogador_id, v_ordem, 'fila', v_int.interessados, v_int.preco);
      end loop;
      update public.mercado_rodadas set status = 'leilao',
        resumo = jsonb_build_object('interesses', v_total, 'diretas', v_diretas, 'disputas', v_ordem)
      where id = v_rodada.id;
      continue;
    end if;

    if v_rodada.status = 'leilao' then
      select * into v_leilao from public.leiloes
      where rodada_id = v_rodada.id and status = 'ativo' order by ordem limit 1 for update;
      if v_leilao.id is not null then
        exit when clock_timestamp() < v_leilao.termina_em;
        -- martelo: vende ao lider se a trava ainda deixar (senao o jogador fica disponivel)
        if v_leilao.lider_clube_id is not null
           and public.mercado_cabe(v_leilao.lider_clube_id, v_leilao.lance_atual, array[v_leilao.jogador_id]) then
          perform public.mercado_transferir(v_leilao.jogador_id, v_leilao.lider_clube_id, v_leilao.lance_atual, 'leilao');
          update public.leiloes set status = 'encerrado', vencedor_clube_id = v_leilao.lider_clube_id where id = v_leilao.id;
        else
          update public.leiloes set status = 'encerrado' where id = v_leilao.id;
        end if;
        continue;
      end if;
      select * into v_leilao from public.leiloes
      where rodada_id = v_rodada.id and status = 'fila' order by ordem limit 1 for update;
      if v_leilao.id is not null then
        update public.leiloes set status = 'ativo', lider_clube_id = null,
          lance_atual = (select preco_base from public.jogadores where id = v_leilao.jogador_id),
          termina_em = clock_timestamp() + make_interval(secs => (select abertura from public.mercado_tempos(v_leilao.liga_id)))
        where id = v_leilao.id;
        -- quem deixou lance automatico ja cobre (abre pelo Preco Base)
        perform public.mercado_resolver_automaticos(v_leilao.id);
        exit;
      end if;
      -- rodada concluida: fecha o Mercado ou abre a proxima
      update public.mercado_rodadas set status = 'concluida', concluida_em = now() where id = v_rodada.id;
      if not exists (
        select 1 from public.clubes c
        where c.liga_id = p_liga and c.dono_id is not null and not public.mercado_completo(c.id)
      ) and (
        coalesce((v_rodada.resumo ->> 'interesses')::integer, 0) = 0
        or not exists (select 1 from public.clubes c where c.liga_id = p_liga and c.dono_id is not null and not c.encerrou_compras)
      ) then
        perform public.mercado_fechar(p_liga);
      else
        perform public.mercado_nova_rodada(p_liga);
      end if;
      exit;
    end if;
    exit;
  end loop;
end;
$$;

create or replace function public.confirmar_alvos(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_rodada public.mercado_rodadas;
begin
  select * into v_clube from public.clubes where liga_id = p_liga and dono_id = v_uid;
  if v_uid is null or v_clube.id is null then
    raise exception 'Você não comanda um clube nesta liga.';
  end if;
  -- Trava de escrita ja aqui (teste de carga de 2026-12-28): avancar_mercado trava a liga "for update";
  -- com "for share" dois tecnicos confirmando juntos seguravam a leitura e esperavam um ao outro (deadlock)
  perform 1 from public.ligas where id = p_liga for update;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  perform public.mercado_checar_selecao(v_rodada);
  insert into public.mercado_confirmacoes (rodada_id, clube_id, liga_id)
  values (v_rodada.id, v_clube.id, p_liga)
  on conflict (rodada_id, clube_id) do nothing;
  perform public.avancar_mercado(p_liga);
end;
$$;

create or replace function public.dar_lance(p_leilao uuid, p_valor bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_leilao public.leiloes;
  v_clube public.clubes;
  v_base bigint;
  v_minimo bigint;
begin
  select * into v_leilao from public.leiloes where id = p_leilao for update;
  if v_uid is null or v_leilao.id is null then
    raise exception 'Este leilão já terminou.';
  end if;
  select * into v_clube from public.clubes where liga_id = v_leilao.liga_id and dono_id = v_uid;
  if v_clube.id is null or not (v_clube.id = any (v_leilao.interessados)) then
    raise exception 'Só quem marcou interesse neste jogador dá lances.';
  end if;
  if exists (select 1 from public.mercado_rodadas r where r.id = v_leilao.rodada_id and r.pausada_em is not null) then
    raise exception 'O Mercado está pausado pelo criador da liga.';
  end if;
  if v_leilao.status <> 'ativo' or clock_timestamp() >= v_leilao.termina_em then
    raise exception 'Este leilão já terminou.';
  end if;
  if v_leilao.lider_clube_id = v_clube.id then
    raise exception 'Você já está ganhando este leilão.';
  end if;
  select preco_base into v_base from public.jogadores where id = v_leilao.jogador_id;
  v_minimo := case when v_leilao.lider_clube_id is null then v_base
                   else v_leilao.lance_atual + case when v_clube.arquetipo = 'negociador' then 250000 else 500000 end end;
  if p_valor is distinct from v_minimo then
    raise exception 'Outro técnico cobriu antes de você. Confira o novo valor.';
  end if;
  if not public.mercado_cabe(v_clube.id, p_valor, array[v_leilao.jogador_id]) then
    raise exception 'Trava anti-falência: sem caixa para este jogador e para completar os 18 com os mínimos por posição.';
  end if;
  update public.leiloes set
    lance_atual = p_valor,
    lider_clube_id = v_clube.id,
    termina_em = greatest(termina_em, clock_timestamp() + make_interval(secs => (select reset from public.mercado_tempos(v_leilao.liga_id))))
  where id = p_leilao;
  insert into public.leilao_lances (liga_id, leilao_id, clube_id, valor, criado_em)
  values (v_leilao.liga_id, p_leilao, v_clube.id, p_valor, clock_timestamp());
  perform public.mercado_resolver_automaticos(p_leilao);
end;
$$;

-- Lance automatico: "cobrir ate $ X" (teto secreto, so o proprio clube ve). 0 ou null cancela.
-- Vale para o leilao ativo ou para um da fila desta rodada; arredonda para baixo em $ 50 mil.
create or replace function public.definir_lance_automatico(p_leilao uuid, p_teto bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_leilao public.leiloes;
  v_clube public.clubes;
  v_base bigint;
  v_teto bigint := (greatest(coalesce(p_teto, 0), 0) / 50000) * 50000;
begin
  select * into v_leilao from public.leiloes where id = p_leilao for update;
  if v_uid is null or v_leilao.id is null then
    raise exception 'Este leilão já terminou.';
  end if;
  select * into v_clube from public.clubes where liga_id = v_leilao.liga_id and dono_id = v_uid;
  if v_clube.id is null or not (v_clube.id = any (v_leilao.interessados)) then
    raise exception 'Só quem marcou interesse neste jogador dá lances.';
  end if;
  if v_leilao.status = 'encerrado' or (v_leilao.status = 'ativo' and clock_timestamp() >= v_leilao.termina_em) then
    raise exception 'Este leilão já terminou.';
  end if;
  if exists (select 1 from public.mercado_rodadas r where r.id = v_leilao.rodada_id and r.pausada_em is not null) then
    raise exception 'O Mercado está pausado pelo criador da liga.';
  end if;
  if v_teto = 0 then
    delete from public.leilao_lances_automaticos where leilao_id = p_leilao and clube_id = v_clube.id;
    return;
  end if;
  select preco_base into v_base from public.jogadores where id = v_leilao.jogador_id;
  if (v_leilao.status = 'fila' or v_leilao.lider_clube_id is null) and v_teto < v_base
     or (v_leilao.status = 'ativo' and v_leilao.lider_clube_id is not null and v_teto <= v_leilao.lance_atual) then
    raise exception 'O teto do lance automático precisa ser maior que o lance atual.';
  end if;
  insert into public.leilao_lances_automaticos (leilao_id, clube_id, liga_id, teto, definido_em)
  values (p_leilao, v_clube.id, v_leilao.liga_id, v_teto, clock_timestamp())
  on conflict (leilao_id, clube_id) do update set teto = excluded.teto, definido_em = excluded.definido_em;
  if v_leilao.status = 'ativo' then
    perform public.mercado_resolver_automaticos(p_leilao);
  end if;
end;
$$;

create or replace function public.encerrar_compras(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
begin
  -- A liga primeiro e depois o clube, na mesma ordem de avancar_mercado (que trava a liga e mexe nos
  -- clubes): sem isso dois tecnicos encerrando juntos podiam travar um ao outro (teste de carga de 2026-12-28)
  select * into v_liga from public.ligas where id = p_liga for update;
  select * into v_clube from public.clubes where liga_id = p_liga and dono_id = v_uid for update;
  if v_uid is null or v_clube.id is null then
    raise exception 'Você não comanda um clube nesta liga.';
  end if;
  if v_liga.status <> 'mercado' then
    raise exception 'Esta rodada de seleção já fechou.';
  end if;
  if not public.mercado_completo(v_clube.id) then
    raise exception 'Você só pode encerrar as compras com 18 jogadores ou mais e os mínimos por posição cumpridos.';
  end if;
  update public.clubes set encerrou_compras = true where id = v_clube.id;
  perform public.avancar_mercado(p_liga);
end;
$$;

create or replace function public.completar_e_encerrar_mercado(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_rodada public.mercado_rodadas;
  v_clube record;
  v_jog uuid;
  v_preco bigint;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só o criador da liga pode completar e encerrar o Mercado.';
  end if;
  if v_liga.status <> 'mercado' then
    raise exception 'Esta rodada de seleção já fechou.';
  end if;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  if v_rodada.numero < 3 then
    raise exception 'O criador só pode completar e encerrar a partir da 3ª rodada.';
  end if;
  -- leiloes ainda abertos terminam sem venda (os jogadores voltam a ficar disponiveis)
  update public.leiloes set status = 'encerrado' where liga_id = p_liga and status in ('fila', 'ativo');
  for v_clube in
    select c.id from public.clubes c where c.liga_id = p_liga and c.dono_id is not null order by c.divisao, c.vaga
  loop
    while not public.mercado_completo(v_clube.id) loop
      v_jog := public.mercado_escolher(p_liga, v_clube.id, 'barato', false);
      exit when v_jog is null;
      select preco_base into v_preco from public.jogadores where id = v_jog;
      exit when not public.mercado_cabe(v_clube.id, v_preco, array[v_jog]);
      perform public.mercado_transferir(v_jog, v_clube.id, v_preco, 'compra');
    end loop;
  end loop;
  perform public.mercado_fechar(p_liga);
end;
$$;

-- Estado do Mercado para a tela (com a hora do banco e SO os interesses e tetos do proprio clube).
create or replace function public.estado_mercado(p_liga uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_rodada public.mercado_rodadas;
  v_meu uuid;
begin
  if v_uid is null or not public.eh_membro_liga(p_liga) then
    raise exception 'Você não participa desta liga.';
  end if;
  select id into v_meu from public.clubes where liga_id = p_liga and dono_id = v_uid;
  select * into v_rodada from public.mercado_rodadas
  where liga_id = p_liga order by temporada desc, numero desc limit 1;
  return jsonb_build_object(
    'agora', clock_timestamp(),
    'rodada', case when v_rodada.id is null then null else to_jsonb(v_rodada) end,
    -- leiloes da rodada atual E da anterior: quando o ultimo leilao fecha, o servidor ja abre a
    -- rodada seguinte, e a tela ainda precisa ver o resultado (martelo e aviso de "Vendido!")
    'leiloes', coalesce((
      select jsonb_agg(to_jsonb(l) order by r.numero, l.ordem)
      from public.leiloes l
      join public.mercado_rodadas r on r.id = l.rodada_id
      where r.liga_id = p_liga and r.temporada = v_rodada.temporada and r.numero >= v_rodada.numero - 1), '[]'::jsonb),
    'lances', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.criado_em desc, x.valor desc)
      from (
        select b.* from public.leilao_lances b
        join public.leiloes l on l.id = b.leilao_id
        join public.mercado_rodadas r on r.id = l.rodada_id
        where r.liga_id = p_liga and r.temporada = v_rodada.temporada and r.numero >= v_rodada.numero - 1
        order by b.criado_em desc, b.valor desc limit 30
      ) x), '[]'::jsonb),
    'confirmados', coalesce((select jsonb_agg(m.clube_id) from public.mercado_confirmacoes m where m.rodada_id = v_rodada.id), '[]'::jsonb),
    'meus_interesses', coalesce((
      select jsonb_agg(i.jogador_id) from public.mercado_interesses i
      where i.rodada_id = v_rodada.id and i.clube_id = v_meu), '[]'::jsonb),
    'meus_automaticos', coalesce((
      select jsonb_object_agg(a.leilao_id, a.teto)
      from public.leilao_lances_automaticos a
      join public.leiloes l on l.id = a.leilao_id
      where a.clube_id = v_meu and l.rodada_id = v_rodada.id), '{}'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 11f. ECONOMIA DA TEMPORADA (Marco 3b; decisoes do dono em 2026-12-16)
--  Tudo POR RODADA. Mesmos numeros e mensagens de src/lib/financas.ts (o teste de banco confere).
--  * Cota de TV por rodada: C $ 1M, B $ 2M, A $ 4M (jogo noturno: +5% por nivel de iluminacao acima do 1).
--  * Bilheteria so em casa: capacidade (x0,75 na obra da arquibancada) x ocupacao (C 60%, B 70%,
--    A 80%) x ingresso (C $ 30, B $ 50, A $ 80).
--  * Salarios: soma do elenco (o Negociador paga 10% menos).
--  * Obras: custo para chegar ao nivel 2/3/4/5 (arquibancada 3/8/18/35M; os outros 2/5/10/20M),
--    pagas na hora, 2 rodadas, uma por vez, so com a temporada em andamento e fora do vermelho.
--  * Banco: ate 10 rodadas de cota, um emprestimo por vez, 3 planos (curto 5 rodadas +5%, medio
--    10 rodadas +12%, longo 20 rodadas +30%); quitar antes paga so o saldo.
--  * Vermelho: sem compras, obras, emprestimo ou lances; juros de atraso de 3% por rodada; a cada 3
--    rodadas seguidas o banco tira o jogador mais caro que nao quebra os minimos nem os 18, adianta
--    75% do Preco Base e leva o jogador ao Leilao da Divida entre os amigos (lance minimo = os 75%,
--    aberto ate a rodada seguinte; o que passar dos 75% tambem vai para o endividado). Sem lances,
--    o jogador fica livre no mercado. Sem ninguem para vender, a moral cai 5 por rodada.
-- ---------------------------------------------------------------------
-- Economia da liga (economiaDaLiga em financas.ts): 2 nas ligas novas da Carreira (config.economia), 1 nas antigas
create or replace function public.liga_economia(p_liga public.ligas)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when p_liga.config -> 'economia' = '2'::jsonb then 2 else 1 end;
$$;

-- Cota de TV (cotaTv): economia 2 = C 1,3M, B 2,5M, A 4,5M (item 23 do teste dos amigos, 2026-12-29)
drop function if exists public.financas_cota(text, boolean, integer);
create or replace function public.financas_cota(p_divisao text, p_noturno boolean, p_iluminacao integer, p_economia integer default 1)
returns bigint
language sql
immutable
as $$
  with b as (
    select (case when p_economia = 2 then (case p_divisao when 'A' then 4500000 when 'B' then 2500000 else 1300000 end)
                 else (case p_divisao when 'A' then 4000000 when 'B' then 2000000 else 1000000 end) end)::bigint as v
  )
  select case when p_noturno
    then round(v * (1 + greatest(0, least(5, p_iluminacao) - 1) * 0.05) / 1000.0)::bigint * 1000
    else v end
  from b
$$;

-- Bilheteria (bilheteria em financas.ts): publico = capacidade x ocupacao da divisao x fator do ingresso
-- (popular 125%, normal 100%, caro 75%, caro na fase ruim, moral abaixo de 50, 50%; nunca acima do estadio
-- cheio), preco = ingresso da divisao x 70% / 100% / 140%. Contas em milesimos e % inteiros, como no TS.
drop function if exists public.financas_bilheteria(text, integer, boolean);
create or replace function public.financas_bilheteria(p_divisao text, p_arquibancada integer, p_obra_arquibancada boolean,
                                                      p_ingresso text default 'normal', p_moral integer default 70)
returns bigint
language sql
immutable
as $$
  with cap as (
    select (array[4000, 9000, 18000, 32000, 50000])[greatest(1, least(5, p_arquibancada))]::numeric as c
  ), pub as (
    select case when p_obra_arquibancada then round(c * 0.75) else c end as p from cap
  ), oc as (
    select least(1000, (case p_divisao when 'A' then 800 when 'B' then 700 else 600 end)
                 * (case coalesce(p_ingresso, 'normal')
                      when 'popular' then 125
                      when 'caro' then case when coalesce(p_moral, 70) < 50 then 50 else 75 end
                      else 100 end) / 100.0) as m
  ), preco as (
    select round((case p_divisao when 'A' then 80 when 'B' then 50 else 30 end)
                 * (case coalesce(p_ingresso, 'normal') when 'popular' then 70 when 'caro' then 140 else 100 end) / 100.0) as v
  )
  select round(round(p * m / 1000.0) * v / 1000.0)::bigint * 1000
  from pub, oc, preco
$$;

create or replace function public.financas_custo_obra(p_setor text, p_nivel_destino integer)
returns bigint
language sql
immutable
as $$
  select case
    when p_nivel_destino not between 2 and 5 then null
    when p_setor = 'arquibancada' then (array[0, 3000000, 8000000, 18000000, 35000000])[p_nivel_destino]
    else (array[0, 2000000, 5000000, 10000000, 20000000])[p_nivel_destino]
  end::bigint
$$;

create or replace function public.financas_nivel(p_clube public.clubes, p_setor text)
returns integer
language sql
immutable
as $$
  select case p_setor
    when 'arquibancada' then p_clube.estadio_arquibancada
    when 'gramado' then p_clube.estadio_gramado
    when 'ct' then p_clube.estadio_ct
    when 'iluminacao' then p_clube.estadio_iluminacao
  end
$$;

-- Comeca uma obra: paga na hora e leva 2 rodadas (problemaParaComecarObra no modo local).
create or replace function public.iniciar_obra(p_clube uuid, p_setor text)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
  v_nivel integer;
  v_custo bigint;
  v_nome text;
begin
  select * into v_clube from public.clubes where id = p_clube for update;
  if v_uid is null or v_clube.id is null then
    raise exception 'Clube não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube decide as obras.';
  end if;
  if p_setor is null or p_setor not in ('arquibancada', 'gramado', 'ct', 'iluminacao') then
    raise exception 'Setor do estádio inválido.';
  end if;
  select * into v_liga from public.ligas where id = v_clube.liga_id;
  if v_liga.config ->> 'modo' = 'copa' then
    raise exception 'Na Copa Relâmpago não tem obra nem Banco: o dinheiro é só do leilão.';
  end if;
  if v_liga.status not in ('temporada', 'mata_mata') then
    raise exception 'Obras liberadas quando o campeonato começar: o caixa de agora é do Leilão.';
  end if;
  if v_clube.obra_setor is not null then
    raise exception 'Já existe uma obra em andamento: é uma obra por vez.';
  end if;
  v_nivel := public.financas_nivel(v_clube, p_setor);
  if v_nivel >= 5 then
    raise exception 'Este setor já está no nível máximo.';
  end if;
  if v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: sem compras, obras ou empréstimo até sair do vermelho.';
  end if;
  v_custo := public.financas_custo_obra(p_setor, v_nivel + 1);
  if v_clube.caixa < v_custo then
    raise exception 'Caixa insuficiente para esta obra.';
  end if;
  v_nome := case p_setor when 'arquibancada' then 'Arquibancadas' when 'gramado' then 'Gramado'
                         when 'ct' then 'CT & DM' else 'Iluminação' end;
  update public.clubes set caixa = caixa - v_custo, obra_setor = p_setor, obra_rodadas_restantes = 2
  where id = p_clube returning * into v_clube;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
  values (v_liga.id, p_clube, v_liga.temporada_atual, v_liga.rodada_atual, 'estadio',
          'Obra: ' || v_nome || ' (nível ' || (v_nivel + 1) || ')', -v_custo);
  return v_clube;
end;
$$;

-- Pega um emprestimo no Banco (problemaNoEmprestimo e simularEmprestimo no modo local).
create or replace function public.pegar_emprestimo(p_clube uuid, p_plano text, p_valor bigint)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
  v_parcelas integer;
  v_juros numeric;
  v_total bigint;
  v_parcela bigint;
  v_limite bigint;
begin
  select * into v_clube from public.clubes where id = p_clube for update;
  if v_uid is null or v_clube.id is null then
    raise exception 'Clube não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube vai ao Banco.';
  end if;
  select * into v_liga from public.ligas where id = v_clube.liga_id;
  if v_liga.config ->> 'modo' = 'copa' then
    raise exception 'Na Copa Relâmpago não tem obra nem Banco: o dinheiro é só do leilão.';
  end if;
  if v_liga.status not in ('temporada', 'mata_mata') then
    raise exception 'O Banco só abre com a temporada em andamento (nunca antes nem durante o Mercado Inicial).';
  end if;
  if p_plano is null or p_plano not in ('curto', 'medio', 'longo', 'socorro') then
    raise exception 'Plano de empréstimo inválido.';
  end if;
  -- Socorro (item 27, economia 2): so no vermelho, ate o que falta para sair dele + $ 2M (limiteSocorro)
  if p_plano = 'socorro' and public.liga_economia(v_liga) <> 2 then
    raise exception 'O empréstimo de socorro só existe nas ligas novas.';
  end if;
  if p_plano = 'socorro' and v_clube.caixa >= 0 then
    raise exception 'O empréstimo de socorro é só para quem está no vermelho.';
  end if;
  if p_plano <> 'socorro' and v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: sem compras, obras ou empréstimo até sair do vermelho.';
  end if;
  if v_clube.emprestimo_plano is not null then
    raise exception 'Já existe um empréstimo em aberto: é um por vez.';
  end if;
  if p_valor is null or p_valor < 1000000 or p_valor % 500000 <> 0 then
    raise exception 'Valor inválido para o empréstimo.';
  end if;
  if p_plano = 'socorro' then
    if p_valor > ceil((-v_clube.caixa + 2000000) / 500000.0)::bigint * 500000 then
      raise exception 'Acima do socorro: ele cobre o que falta para sair do vermelho + $ 2M.';
    end if;
  else
    -- Limite: 10 cotas de TV (20 na economia 2)
    v_limite := public.financas_cota(v_clube.divisao, false, 1, public.liga_economia(v_liga))
                * case when public.liga_economia(v_liga) = 2 then 20 else 10 end;
    if p_valor > v_limite then
      raise exception 'Acima do limite do Banco para a sua divisão.';
    end if;
  end if;
  v_parcelas := case p_plano when 'curto' then 5 when 'medio' then 10 when 'socorro' then 10 else 20 end;
  v_juros := case p_plano when 'curto' then 0.05 when 'medio' then 0.12 when 'socorro' then 0.20 else 0.30 end;
  v_total := round(p_valor * (1 + v_juros) / 50000.0)::bigint * 50000;
  v_parcela := ceil(v_total::numeric / v_parcelas / 1000.0)::bigint * 1000;
  update public.clubes set
    caixa = caixa + p_valor,
    emprestimo_plano = p_plano, emprestimo_valor = p_valor, emprestimo_total = v_total,
    emprestimo_parcela = v_parcela, emprestimo_parcelas_restantes = v_parcelas, emprestimo_saldo = v_total
  where id = p_clube returning * into v_clube;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
  values (v_liga.id, p_clube, v_liga.temporada_atual, v_liga.rodada_atual, 'emprestimo',
          'Empréstimo do Banco (plano ' || case p_plano when 'curto' then 'Curto' when 'medio' then 'Médio' when 'socorro' then 'Socorro' else 'Longo' end || ')', p_valor);
  return v_clube;
end;
$$;

-- Preco do ingresso nos jogos em casa (item 26 do teste dos amigos; definirIngresso no modo local). Vale nas
-- contas da proxima rodada fechada (processar_financas_rodada). Nao existe na Copa Relampago (sem financas).
create or replace function public.definir_ingresso(p_clube uuid, p_ingresso text)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
begin
  select * into v_clube from public.clubes where id = p_clube for update;
  if v_uid is null or v_clube.id is null then
    raise exception 'Clube não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube escolhe o preço do ingresso.';
  end if;
  select * into v_liga from public.ligas where id = v_clube.liga_id;
  if coalesce(v_liga.config ->> 'modo', 'carreira') = 'copa' then
    raise exception 'Na Copa Relâmpago não tem obra nem Banco: o dinheiro é só do leilão.';
  end if;
  if p_ingresso is null or p_ingresso not in ('popular', 'normal', 'caro') then
    raise exception 'Preço de ingresso inválido.';
  end if;
  update public.clubes set ingresso = p_ingresso where id = p_clube returning * into v_clube;
  return v_clube;
end;
$$;
revoke all on function public.definir_ingresso(uuid, text) from public, anon;
grant execute on function public.definir_ingresso(uuid, text) to authenticated;

-- Quita o emprestimo antes do prazo: paga so o saldo que falta.
create or replace function public.quitar_emprestimo(p_clube uuid)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clube public.clubes;
  v_liga public.ligas;
  v_saldo bigint;
begin
  select * into v_clube from public.clubes where id = p_clube for update;
  if v_uid is null or v_clube.id is null then
    raise exception 'Clube não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube vai ao Banco.';
  end if;
  if v_clube.emprestimo_plano is null then
    raise exception 'Não há empréstimo em aberto.';
  end if;
  v_saldo := v_clube.emprestimo_saldo;
  if v_clube.caixa < v_saldo then
    raise exception 'Caixa insuficiente para quitar o empréstimo agora.';
  end if;
  select * into v_liga from public.ligas where id = v_clube.liga_id;
  update public.clubes set
    caixa = caixa - v_saldo,
    emprestimo_plano = null, emprestimo_valor = 0, emprestimo_total = 0,
    emprestimo_parcela = 0, emprestimo_parcelas_restantes = 0, emprestimo_saldo = 0
  where id = p_clube returning * into v_clube;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
  values (v_liga.id, p_clube, v_liga.temporada_atual, v_liga.rodada_atual, 'quitacao', 'Empréstimo quitado', -v_saldo);
  return v_clube;
end;
$$;

-- Fecha as contas da rodada de TODOS os clubes dos tecnicos da liga (processarRodadaFinanceira).
-- Quem esta em casa e se o jogo e noturno vem das partidas da rodada. Uma vez so por rodada.
-- So o motor de rodadas (Marco 5) chama, por dentro: o navegador nao tem permissao.
create or replace function public.processar_financas_rodada(p_liga uuid, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube public.clubes;
  v_partida public.partidas;
  v_caixa bigint;
  v_valor bigint;
  v_total_parcelas integer;
  v_numero integer;
  v_vermelho integer;
  v_moral integer;
  v_vendido public.jogadores;
  v_obra_setor text;
  v_obra_restantes integer;
  v_novo_nivel integer;
  v_custo record;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  insert into public.financas_rodadas (liga_id, temporada, rodada) values (p_liga, v_liga.temporada_atual, p_rodada)
  on conflict do nothing;
  if not found then
    return;
  end if;
  -- Fecha os Leiloes da Divida abertos nas rodadas anteriores (leiloes_divida_fechar, secao 11m)
  perform public.leiloes_divida_fechar(p_liga, p_rodada);
  -- Rodada de copa: so quem joga recebe e paga (copas_financas_rodada, secao 11r)
  if public.copas_eh_rodada_de_copa(v_liga, p_rodada) then
    perform public.copas_financas_rodada(v_liga, p_rodada);
    return;
  end if;
  -- Clubes da IA: 25% da cota de TV fica no caixa (sobraDaIA no TS), ate 30 cotas da divisao (caixaDaIAComSobra;
  -- auditoria E4), para poderem comprar no Mercado Aberto sem virar banco
  update public.clubes set caixa = least(caixa + case divisao when 'A' then 1000000 when 'B' then 500000 else 250000 end,
                                         case divisao when 'A' then 120000000 when 'B' then 60000000 else 30000000 end)
  where liga_id = p_liga and dono_id is null and divisao in ('A', 'B', 'C')
    and caixa < case divisao when 'A' then 120000000 when 'B' then 60000000 else 30000000 end;
  for v_clube in
    select * from public.clubes where liga_id = p_liga and dono_id is not null order by divisao, vaga for update
  loop
    v_caixa := v_clube.caixa;
    select * into v_partida from public.partidas
    where liga_id = p_liga and temporada = v_liga.temporada_atual and rodada = p_rodada
      and (mandante_id = v_clube.id or visitante_id = v_clube.id)
    limit 1;
    -- + cota de TV
    v_valor := public.financas_cota(v_clube.divisao, coalesce(v_partida.noturno, false), v_clube.estadio_iluminacao, public.liga_economia(v_liga));
    v_caixa := v_caixa + v_valor;
    insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
    values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, 'cota_tv',
            case when coalesce(v_partida.noturno, false) then 'Cota de TV (jogo noturno)' else 'Cota de TV' end, v_valor);
    -- + bilheteria (so em casa)
    if v_partida.mandante_id = v_clube.id then
      v_valor := public.financas_bilheteria(v_clube.divisao, v_clube.estadio_arquibancada, v_clube.obra_setor = 'arquibancada',
                                            v_clube.ingresso, v_clube.moral);
      -- Marco 6: classico (rivalidade) dobra a bilheteria
      if public.sao_rivais(p_liga, v_partida.mandante_id, v_partida.visitante_id) then
        v_valor := v_valor * 2;
      end if;
      v_caixa := v_caixa + v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, 'bilheteria',
              case when public.sao_rivais(p_liga, v_partida.mandante_id, v_partida.visitante_id) then 'Bilheteria (clássico)' else 'Bilheteria' end, v_valor);
    end if;
    -- - salarios (o Negociador paga 10% menos)
    select coalesce(sum(salario), 0) into v_valor from public.jogadores where clube_id = v_clube.id;
    if v_clube.arquetipo = 'negociador' then
      v_valor := round(v_valor * 0.9);
    end if;
    if v_valor > 0 then
      v_caixa := v_caixa - v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, 'salarios', 'Salários da rodada', -v_valor);
    end if;
    -- Marco 6: - viagem (visitante a 100 km ou mais) e - Bicho Dobrado (custosDoPreJogo em preJogo.ts)
    if v_partida.id is not null then
      for v_custo in select * from public.pre_jogo_custos(v_partida.id, v_clube.id) loop
        v_caixa := v_caixa - v_custo.valor;
        insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
        values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, v_custo.tipo, v_custo.descricao, -v_custo.valor);
      end loop;
    end if;
    -- - parcela do emprestimo (a ultima e o saldo)
    if v_clube.emprestimo_plano is not null then
      v_total_parcelas := case v_clube.emprestimo_plano when 'curto' then 5 when 'medio' then 10 when 'socorro' then 10 else 20 end;
      v_numero := v_total_parcelas - v_clube.emprestimo_parcelas_restantes + 1;
      v_valor := case when v_clube.emprestimo_parcelas_restantes <= 1 then v_clube.emprestimo_saldo
                      else least(v_clube.emprestimo_parcela, v_clube.emprestimo_saldo) end;
      v_caixa := v_caixa - v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, 'parcela',
              'Parcela ' || v_numero || '/' || v_total_parcelas || ' do empréstimo', -v_valor);
      if v_clube.emprestimo_saldo - v_valor <= 0 or v_clube.emprestimo_parcelas_restantes <= 1 then
        update public.clubes set emprestimo_plano = null, emprestimo_valor = 0, emprestimo_total = 0,
          emprestimo_parcela = 0, emprestimo_parcelas_restantes = 0, emprestimo_saldo = 0
        where id = v_clube.id;
      else
        update public.clubes set emprestimo_saldo = emprestimo_saldo - v_valor,
          emprestimo_parcelas_restantes = emprestimo_parcelas_restantes - 1
        where id = v_clube.id;
      end if;
    end if;
    -- Vermelho: juros de atraso e venda forcada a cada 3 rodadas seguidas
    v_vermelho := 0;
    v_moral := v_clube.moral;
    -- Ingresso popular: estadio cheio anima o elenco (+2 de moral a cada jogo em casa; INGRESSO.popular)
    if v_partida.mandante_id = v_clube.id and v_clube.ingresso = 'popular' then
      v_moral := least(100, v_moral + 2);
    end if;
    if v_caixa < 0 then
      v_valor := ceil(-v_caixa * 0.03 / 1000.0)::bigint * 1000;
      v_caixa := v_caixa - v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, 'juros', 'Juros de atraso (3%)', -v_valor);
      v_vermelho := v_clube.rodadas_no_vermelho + 1;
      -- O mais caro que nao quebra os minimos por posicao nem deixa o elenco abaixo de 18
      select j.* into v_vendido from public.jogadores j
      where j.clube_id = v_clube.id
        and (select count(*) from public.jogadores t where t.clube_id = v_clube.id) > 18
        and (select count(*) from public.jogadores t where t.clube_id = v_clube.id and t.posicao = j.posicao)
            > case j.posicao when 'ZAG' then 3 else 2 end
      order by j.preco_base desc, j.id
      limit 1;
      if v_vendido.id is null then
        v_moral := greatest(0, v_moral - 5);
      elsif v_vermelho % 3 = 0 then
        -- O banco adianta 75% e o jogador sai do elenco para o Leilao da Divida
        v_valor := round(v_vendido.preco_base * 0.75 / 50000.0)::bigint * 50000;
        update public.jogadores set clube_id = null, titular = false where id = v_vendido.id;
        insert into public.leiloes_divida (liga_id, temporada, rodada_aberta, jogador_id, vendedor_id, preco_minimo)
        values (p_liga, v_liga.temporada_atual, p_rodada, v_vendido.id, v_clube.id, v_valor);
        v_caixa := v_caixa + v_valor;
        insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
        values (p_liga, v_clube.id, v_liga.temporada_atual, p_rodada, 'venda_forcada',
                'Venda forçada pelo banco (vai a leilão): ' || v_vendido.nome, v_valor);
        if v_caixa >= 0 then
          v_vermelho := 0;
        end if;
      end if;
    end if;
    -- A obra anda uma rodada; acabando, o setor sobe 1 nivel
    v_obra_setor := v_clube.obra_setor;
    v_obra_restantes := greatest(0, v_clube.obra_rodadas_restantes - 1);
    if v_obra_setor is not null and v_obra_restantes = 0 then
      v_novo_nivel := least(5, public.financas_nivel(v_clube, v_obra_setor) + 1);
      update public.clubes set
        estadio_arquibancada = case when v_obra_setor = 'arquibancada' then v_novo_nivel else estadio_arquibancada end,
        estadio_gramado = case when v_obra_setor = 'gramado' then v_novo_nivel else estadio_gramado end,
        estadio_ct = case when v_obra_setor = 'ct' then v_novo_nivel else estadio_ct end,
        estadio_iluminacao = case when v_obra_setor = 'iluminacao' then v_novo_nivel else estadio_iluminacao end
      where id = v_clube.id;
      v_obra_setor := null;
    end if;
    update public.clubes set caixa = v_caixa, moral = v_moral, rodadas_no_vermelho = v_vermelho,
      obra_setor = v_obra_setor, obra_rodadas_restantes = case when v_obra_setor is null then 0 else v_obra_restantes end
    where id = v_clube.id;
  end loop;
end;
$$;

-- Lance no Leilao da Divida (problemaNoLanceDivida): so amigos da liga, nunca o endividado, fora
-- do vermelho, com o caixa cobrindo o lance; o 1o lance e o minimo (75% do Preco Base) e os
-- seguintes cobrem com +$ 0,5M (o Negociador, +$ 0,25M). Fecha na rodada seguinte.
create or replace function public.lance_leilao_divida(p_leilao uuid, p_clube uuid, p_valor bigint)
returns public.leiloes_divida
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_leilao public.leiloes_divida;
  v_clube public.clubes;
  v_liga public.ligas;
  v_minimo bigint;
begin
  select * into v_leilao from public.leiloes_divida where id = p_leilao for update;
  select * into v_clube from public.clubes where id = p_clube;
  if v_uid is null or v_leilao.id is null or v_clube.id is null or v_clube.liga_id <> v_leilao.liga_id then
    raise exception 'Leilão não encontrado.';
  end if;
  if v_clube.dono_id is distinct from v_uid then
    raise exception 'Só o técnico do clube dá lance.';
  end if;
  if v_leilao.status <> 'aberto' then
    raise exception 'Este leilão da dívida já terminou.';
  end if;
  select * into v_liga from public.ligas where id = v_leilao.liga_id;
  if v_liga.status not in ('temporada', 'mata_mata', 'entre_temporadas') then
    raise exception 'O leilão da dívida só corre com a temporada em andamento (ou entre as temporadas).';
  end if;
  if v_clube.id = v_leilao.vendedor_id then
    raise exception 'O clube endividado não pode dar lance no próprio jogador.';
  end if;
  if v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: sem lances até sair do vermelho.';
  end if;
  if v_leilao.lider_clube_id = v_clube.id then
    raise exception 'Você já tem o maior lance.';
  end if;
  if p_valor is null or p_valor % 50000 <> 0 then
    raise exception 'O lance precisa ser em múltiplos de $ 50 mil.';
  end if;
  v_minimo := case when v_leilao.lider_clube_id is null then v_leilao.preco_minimo
                   else v_leilao.lance_atual + case when v_clube.arquetipo = 'negociador' then 250000 else 500000 end end;
  if p_valor < v_minimo then
    raise exception 'Lance abaixo do mínimo.';
  end if;
  if p_valor > v_clube.caixa then
    raise exception 'Caixa insuficiente para este lance.';
  end if;
  update public.leiloes_divida set lance_atual = p_valor, lider_clube_id = v_clube.id
  where id = p_leilao
  returning * into v_leilao;
  return v_leilao;
end;
$$;

-- Premiacao do fim da temporada (1o ao 4o da divisao). So o motor de temporadas chama.
create or replace function public.financas_premiar(p_clube uuid, p_colocacao integer)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clube public.clubes;
  v_liga public.ligas;
  v_premio bigint;
begin
  select * into v_clube from public.clubes where id = p_clube for update;
  select * into v_liga from public.ligas where id = v_clube.liga_id;
  if v_clube.id is null or p_colocacao not between 1 and 4 then
    return 0;
  end if;
  -- Economia 2 (PREMIACAO_V2, ligas novas): +25%
  v_premio := case when public.liga_economia(v_liga) = 2 then (case v_clube.divisao
    when 'A' then array[50000000, 30000000, 20000000, 12000000]
    when 'B' then array[15000000, 10000000, 6000000, 4000000]
    else array[7500000, 5000000, 2500000, 2500000] end)[p_colocacao]
  else (case v_clube.divisao
    when 'A' then array[40000000, 25000000, 15000000, 10000000]
    when 'B' then array[12000000, 8000000, 5000000, 3000000]
    else array[6000000, 4000000, 2000000, 2000000] end)[p_colocacao] end;
  update public.clubes set caixa = caixa + v_premio where id = p_clube;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
  values (v_liga.id, p_clube, v_liga.temporada_atual, null, 'premiacao', 'Premiação: ' || p_colocacao || 'º lugar', v_premio);
  return v_premio;
end;
$$;

-- ---------------------------------------------------------------------
-- 11g. TEMPORADA: CALENDARIO, JOGOS VALENDO PONTOS E RODADAS (Marco 5c, construido por Claude em
--      2026-12-19 a pedido do dono; regras puras em src/lib/temporada/)
--  * Calendario: todos contra todos pelo metodo do circulo (calendario.ts faz a MESMA conta).
--  * O jogo do tecnico roda no navegador (motor deterministico pela seed) e o resultado chega por
--    registrar_partida. Jogo entre dois amigos e o de quem nao jogou: pela Prancheta (automatico).
--  * IA x IA: a formula rapida roda no navegador de quem fecha a rodada (concluir_rodada), que
--    tambem muda a moral pelo resultado, fecha as contas da rodada e abre a seguinte.
-- ---------------------------------------------------------------------
-- Posicao do clube no sorteio da tabela (chaveDoSorteio em calendario.ts)
create or replace function public.temporada_chave_sorteio(p_vaga integer, p_seed bigint)
returns bigint
language sql
immutable
set search_path = public
as $$
  select (p_vaga::bigint * (1 + ((abs(p_seed) % 100002) * 48271) % 100002) + 7919) % 100003;
$$;

-- Moral depois do jogo (moralDepoisDoJogo em rodada.ts): vitoria +4, empate 0, derrota -6
-- (o Paizao perde so a metade), sempre entre 0 e 100.
create or replace function public.temporada_moral_depois(p_moral integer, p_pro integer, p_contra integer, p_arquetipo text)
returns integer
language sql
immutable
set search_path = public
as $$
  -- Revisao de 2026-12-25 (moralDepoisDoJogo em rodada.ts): volta 15% do caminho para 70 (divisao
  -- inteira, trunca para o lado do 70) e depois vitoria +4, empate 0, derrota -4 (Paizao -2).
  select greatest(0, least(100, p_moral + ((70 - p_moral) * 15) / 100 + case
    when p_pro > p_contra then 4
    when p_pro = p_contra then 0
    when p_arquetipo = 'paizao' then -2
    else -4 end));
$$;

-- Entrosamento (revisao de 2026-12-25): conta cada jogador que chega a um clube de tecnico com a temporada
-- andando (compra, multa, troca, Leilao da Divida); o Mercado Inicial nao conta (o time ainda esta nascendo).
create or replace function public.jogadores_contar_chegada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.clube_id is not null and new.clube_id is distinct from old.clube_id and exists (
    select 1 from public.clubes c join public.ligas l on l.id = c.liga_id
    where c.id = new.clube_id and c.dono_id is not null and l.status in ('temporada', 'mata_mata', 'entre_temporadas')
  ) then
    update public.clubes set chegadas_janela = least(chegadas_janela + 1, 100) where id = new.clube_id;
  end if;
  return new;
end;
$$;
drop trigger if exists jogadores_chegada on public.jogadores;
create trigger jogadores_chegada after update of clube_id on public.jogadores
  for each row execute function public.jogadores_contar_chegada();

-- Estilo da casa: uma rodada de treino com o Plano A (treinarNaRodada em planoDeJogo.ts). O estilo e a
-- formacao do Plano A sobem 8 (Estrategista 16, teto 95); os outros caem 3 (piso 25). Sem historico = 50.
create or replace function public.treino_depois_da_rodada(p_treino jsonb, p_estilo text, p_formacao text, p_arquetipo text)
returns jsonb
language sql
immutable
set search_path = public
as $$
  with v as (
    select k, grupo, alvo,
      coalesce(case when jsonb_typeof(p_treino -> grupo -> k) = 'number' then least(100, greatest(0, round((p_treino -> grupo ->> k)::numeric)))::integer end, 50) as atual
    from (
      select unnest(array['posse', 'contra_ataque', 'jogo_direto', 'pelas_pontas']) as k, 'estilos' as grupo, p_estilo as alvo
      union all
      select unnest(array['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-4-1']), 'formacoes', p_formacao
    ) b
  ), n as (
    select grupo, k, case when k = alvo then least(95, atual + case when p_arquetipo = 'estrategista' then 16 else 8 end)
                          else greatest(25, atual - 3) end as novo
    from v
  )
  select jsonb_build_object(
    'estilos', (select jsonb_object_agg(k, novo) from n where grupo = 'estilos'),
    'formacoes', (select jsonb_object_agg(k, novo) from n where grupo = 'formacoes'));
$$;

-- Gera os jogos de pontos corridos da temporada atual (uma vez so) e abre a rodada 1.
create or replace function public.temporada_gerar_calendario(p_liga uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_div text;
  v_ids uuid[];
  v_roda uuid[];
  v_n integer;
  v_turno integer;
  v_returno boolean;
  v_r integer;
  v_i integer;
  v_m uuid;
  v_v uuid;
  v_criados integer := 0;
  v_mapa integer[];
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual) then
    return 0;
  end if;
  if v_liga.config ->> 'modo' = 'copa' then
    v_criados := public.copa_gerar_calendario(v_liga);
    update public.ligas set rodada_atual = greatest(rodada_atual, 1) where id = p_liga;
    return v_criados;
  end if;
  -- Com as copas, a k-esima rodada das Series cai na rodada copas_rodada_da_liga do calendario: a conta sai uma
  -- vez so por rodada (antes saia em cada jogo; teste de carga de 2026-12-28)
  v_mapa := array(select case when public.copas_ativas(v_liga) then public.copas_rodada_da_liga(k, v_liga.formato) else k end
                  from generate_series(1, 80) k order by k);
  foreach v_div in array array['A', 'B', 'C'] loop
    select array_agg(c.id order by public.temporada_chave_sorteio(c.vaga, v_liga.seed), c.vaga) into v_ids
    from public.clubes c where c.liga_id = p_liga and c.divisao = v_div;
    v_n := coalesce(array_length(v_ids, 1), 0);
    -- Liga de verdade tem 20, 20 e 24; divisao incompleta (liga de teste) fica sem jogos, sem travar o Mercado
    continue when v_n < 2 or v_n % 2 <> 0;
    v_turno := v_n - 1;
    -- Serie C: 1a fase em turno unico; A e B pelo formato da liga
    v_returno := v_div <> 'C' and v_liga.formato = 'turno_returno';
    v_roda := v_ids;
    for v_r in 0 .. v_turno - 1 loop
      for v_i in 0 .. v_n / 2 - 1 loop
        if (v_i = 0 and v_r % 2 = 0) or (v_i > 0 and v_i % 2 = 0) then
          v_m := v_roda[v_i + 1];
          v_v := v_roda[v_n - v_i];
        else
          v_m := v_roda[v_n - v_i];
          v_v := v_roda[v_i + 1];
        end if;
        -- Com as copas, a k-esima rodada das Series cai na rodada copas_rodada_da_liga do calendario
        insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
        values (p_liga, v_liga.temporada_atual,
                v_mapa[v_r + 1], v_div, v_m, v_v,
                abs(hashtext(v_liga.seed::text || ':' || v_liga.temporada_atual || ':' || v_div || ':' || (v_r + 1) || ':' || v_m::text)::bigint));
        v_criados := v_criados + 1;
        if v_returno then
          insert into public.partidas (liga_id, temporada, rodada, divisao, mandante_id, visitante_id, seed)
          values (p_liga, v_liga.temporada_atual,
                  v_mapa[v_r + 1 + v_turno], v_div, v_v, v_m,
                  abs(hashtext(v_liga.seed::text || ':' || v_liga.temporada_atual || ':' || v_div || ':' || (v_r + 1 + v_turno) || ':' || v_v::text)::bigint));
          v_criados := v_criados + 1;
        end if;
      end loop;
      v_roda := array[v_roda[1], v_roda[v_n]] || v_roda[2:v_n - 1];
    end loop;
  end loop;
  -- Copas da Carreira: Recopa, Copa do Brasil e os grupos da Libertadores e da Sul-Americana (secao 11r)
  v_criados := v_criados + public.copas_iniciar_temporada(v_liga);
  update public.ligas set rodada_atual = greatest(rodada_atual,
    coalesce((select min(rodada) from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual), 1)) where id = p_liga;
  return v_criados;
end;
$$;

-- Prancheta do tecnico (lerPrancheta em lib/motor/amistoso.ts le e corrige no navegador)
create or replace function public.salvar_prancheta(p_clube uuid, p_prancheta jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de mexer na prancheta.';
  end if;
  if p_prancheta is null or jsonb_typeof(p_prancheta) <> 'object' or octet_length(p_prancheta::text) > 8000 then
    raise exception 'Prancheta inválida.';
  end if;
  update public.clubes set prancheta = p_prancheta where id = p_clube and dono_id = auth.uid();
  if not found then
    raise exception 'Só o técnico do clube mexe na prancheta.';
  end if;
end;
$$;

-- Confere o placar e a lista de gols de um resultado (usado pelos dois RPCs abaixo).
-- Marco 6: forma do que cada jogador levou do jogo (condicaoValida em src/lib/temporada/condicao.ts)
create or replace function public.condicao_valida(p jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p is null or jsonb_typeof(p) = 'null' or (
    jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 40
    and not exists (
      select 1 from jsonb_array_elements(p) c
      where jsonb_typeof(c) <> 'object'
         or jsonb_typeof(c -> 'id') <> 'string' or length(c ->> 'id') > 60
         or jsonb_typeof(c -> 'energia') <> 'number' or (c ->> 'energia')::numeric not between 0 and 100 or (c ->> 'energia')::numeric <> trunc((c ->> 'energia')::numeric)
         or jsonb_typeof(c -> 'amarelos') <> 'number' or (c ->> 'amarelos')::numeric not between 0 and 2 or (c ->> 'amarelos')::numeric <> trunc((c ->> 'amarelos')::numeric)
         or jsonb_typeof(c -> 'vermelho') <> 'boolean'
         or jsonb_typeof(c -> 'lesao') <> 'number' or (c ->> 'lesao')::numeric not between 0 and 10 or (c ->> 'lesao')::numeric <> trunc((c ->> 'lesao')::numeric)
    )
  );
$$;

create or replace function public.temporada_resultado_valido(p jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select jsonb_typeof(p) = 'object'
    and octet_length(p::text) <= 40000
    and jsonb_typeof(p -> 'golsMandante') = 'number' and jsonb_typeof(p -> 'golsVisitante') = 'number'
    and (p ->> 'golsMandante')::numeric between 0 and 30 and (p ->> 'golsVisitante')::numeric = trunc((p ->> 'golsVisitante')::numeric)
    and (p ->> 'golsVisitante')::numeric between 0 and 30 and (p ->> 'golsMandante')::numeric = trunc((p ->> 'golsMandante')::numeric)
    and jsonb_typeof(coalesce(p -> 'gols', '[]'::jsonb)) = 'array'
    and jsonb_array_length(coalesce(p -> 'gols', '[]'::jsonb)) = (p ->> 'golsMandante')::integer + (p ->> 'golsVisitante')::integer
    and jsonb_typeof(coalesce(p -> 'comandos', '[]'::jsonb)) = 'array'
    and jsonb_array_length(coalesce(p -> 'comandos', '[]'::jsonb)) <= 300
    and public.condicao_valida(p -> 'condicao')
    and (p -> 'mvpNota' is null or jsonb_typeof(p -> 'mvpNota') = 'null'
         or (jsonb_typeof(p -> 'mvpNota') = 'number' and (p ->> 'mvpNota')::numeric between 0 and 10))
    and (p -> 'penaltis' is null or jsonb_typeof(p -> 'penaltis') = 'null'
         or (jsonb_typeof(p -> 'penaltis') = 'array' and jsonb_array_length(p -> 'penaltis') = 2
             and jsonb_typeof(p -> 'penaltis' -> 0) = 'number' and jsonb_typeof(p -> 'penaltis' -> 1) = 'number'
             and (p -> 'penaltis' ->> 0)::numeric between 0 and 40 and (p -> 'penaltis' ->> 0)::numeric = trunc((p -> 'penaltis' ->> 0)::numeric)
             and (p -> 'penaltis' ->> 1)::numeric between 0 and 40 and (p -> 'penaltis' ->> 1)::numeric = trunc((p -> 'penaltis' ->> 1)::numeric)
             and (p -> 'penaltis' ->> 0)::numeric <> (p -> 'penaltis' ->> 1)::numeric));
$$;

-- Penaltis que valem no registro (penaltisDoRegistro em fases.ts): so na volta do mata-mata com o
-- placar somado empatado, e ai sao obrigatorios; fora disso ficam nulos.
create or replace function public.temporada_penaltis(p_volta public.partidas, p_resultado jsonb)
returns smallint[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ida public.partidas;
begin
  -- Copa Relampago: jogo unico, empate vai direto para os penaltis
  if p_volta.fase in ('trinta_e_dois_avos', 'dezesseis_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica') then
    if (p_resultado ->> 'golsMandante')::integer <> (p_resultado ->> 'golsVisitante')::integer then
      return null;
    end if;
    if jsonb_typeof(p_resultado -> 'penaltis') is distinct from 'array'
       or (p_resultado -> 'penaltis' ->> 0)::integer = (p_resultado -> 'penaltis' ->> 1)::integer then
      raise exception 'Empate no mata-mata da copa: o jogo precisa dos pênaltis.';
    end if;
    return array[(p_resultado -> 'penaltis' ->> 0)::smallint, (p_resultado -> 'penaltis' ->> 1)::smallint];
  end if;
  if p_volta.fase not in ('semifinal', 'final') then
    return null;
  end if;
  select * into v_ida from public.partidas
  where liga_id = p_volta.liga_id and temporada = p_volta.temporada and divisao = p_volta.divisao and fase = p_volta.fase
    and rodada < p_volta.rodada and mandante_id = p_volta.visitante_id and visitante_id = p_volta.mandante_id;
  if v_ida.id is null or v_ida.status <> 'encerrada' then
    return null;
  end if;
  if (p_resultado ->> 'golsMandante')::integer + v_ida.gols_visitante <> (p_resultado ->> 'golsVisitante')::integer + v_ida.gols_mandante then
    return null;
  end if;
  if jsonb_typeof(p_resultado -> 'penaltis') is distinct from 'array' then
    raise exception 'Empate no placar somado: o jogo de volta precisa dos pênaltis.';
  end if;
  return array[(p_resultado -> 'penaltis' ->> 0)::smallint, (p_resultado -> 'penaltis' ->> 1)::smallint];
end;
$$;

-- Fim do jogo de um tecnico. Quem pode gravar: um dos dois tecnicos do jogo; o criador da liga
-- pode gravar pelo amigo que nao jogou (pela Prancheta). Jogo entre dois amigos vale ao vivo (com a
-- linha em partidas_ao_vivo: os dois entraram em campo) ou pela Prancheta (automatico).
create or replace function public.registrar_partida(p_partida uuid, p_resultado jsonb)
returns public.partidas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_liga public.ligas;
  v_dono_m uuid;
  v_dono_v uuid;
  v_ilum integer;
  v_auto boolean;
  v_pen smallint[];
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida for update;
  if v_p.id is null then
    raise exception 'Jogo não encontrado.';
  end if;
  select * into v_liga from public.ligas where id = v_p.liga_id;
  select dono_id, estadio_iluminacao into v_dono_m, v_ilum from public.clubes where id = v_p.mandante_id;
  select dono_id into v_dono_v from public.clubes where id = v_p.visitante_id;
  if v_dono_m is null and v_dono_v is null then
    raise exception 'Jogo da IA: o placar sai quando a rodada fecha.';
  end if;
  v_auto := coalesce((p_resultado ->> 'automatico')::boolean, false);
  if auth.uid() is distinct from v_dono_m and auth.uid() is distinct from v_dono_v then
    if not (public.eh_criador_liga(v_p.liga_id) and v_auto) then
      raise exception 'Só os técnicos do jogo registram o resultado.';
    end if;
  end if;
  if v_dono_m is not null and v_dono_v is not null and not v_auto
     and not exists (select 1 from public.partidas_ao_vivo where partida_id = p_partida) then
    raise exception 'Jogo entre amigos é ao vivo (os dois entram em campo) ou pela Prancheta.';
  end if;
  -- "So ver o resultado" nao atropela o classico que esta rolando ao vivo (sinal nos ultimos 45 s)
  if v_dono_m is not null and v_dono_v is not null and v_auto
     and exists (select 1 from public.partidas_ao_vivo a where a.partida_id = p_partida
                 and greatest(coalesce(a.sinal_mandante, '-infinity'), coalesce(a.sinal_visitante, '-infinity')) > clock_timestamp() - interval '45 seconds') then
    raise exception 'O clássico está rolando ao vivo agora: espere os técnicos terminarem.';
  end if;
  if v_p.status = 'encerrada' then
    raise exception 'Este jogo já terminou.';
  end if;
  if v_liga.status <> 'temporada' or v_p.temporada <> v_liga.temporada_atual or v_p.rodada <> v_liga.rodada_atual then
    raise exception 'Este jogo não é da rodada atual.';
  end if;
  if not public.rodada_comecou(v_p.liga_id, v_p.temporada, v_p.rodada) then
    raise exception 'A rodada ainda não começou: todos clicam em "Estou pronto" na Sala da Rodada.';
  end if;
  if not public.temporada_resultado_valido(p_resultado) then
    raise exception 'Resultado inválido.';
  end if;
  v_pen := public.temporada_penaltis(v_p, p_resultado);
  update public.partidas set
    status = 'encerrada',
    gols_mandante = (p_resultado ->> 'golsMandante')::smallint,
    gols_visitante = (p_resultado ->> 'golsVisitante')::smallint,
    penaltis_mandante = v_pen[1],
    penaltis_visitante = v_pen[2],
    eventos = coalesce(p_resultado -> 'gols', '[]'::jsonb),
    comandos = coalesce(p_resultado -> 'comandos', '[]'::jsonb),
    condicao = case when jsonb_typeof(p_resultado -> 'condicao') = 'array' then p_resultado -> 'condicao' end,
    automatico = v_auto,
    noturno = coalesce((p_resultado ->> 'noturno')::boolean, false) and v_ilum >= 2,
    mvp_nome = left(p_resultado ->> 'mvpNome', 60),
    mvp_nota = (p_resultado ->> 'mvpNota')::numeric(3, 1),
    jogada_em = now()
  where id = p_partida
  returning * into v_p;
  return v_p;
end;
$$;

-- Marco 6: a condicao dos jogadores depois da rodada (condicaoDepoisDaRodada em
-- src/lib/temporada/condicao.ts faz a MESMA conta). Energia: a do fim do jogo (ou a de antes, para
-- quem nao jogou) + a recuperacao do CT & DM (30, 35, 40, 45, 50). Lesao nova: rodadas do motor menos
-- o CT & DM (nivel 3 e 4: -1; nivel 5: -2; minimo 1) e o Paizao tira mais 1 das leves (ate 2).
-- Lesao antiga: -1 por rodada. Suspensao: -1 quando o clube joga; vermelho = +1; 3 amarelos = +1.
create or replace function public.condicao_depois_da_rodada(p_liga uuid, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_temporada integer;
begin
  select temporada_atual into v_temporada from public.ligas where id = p_liga;
  with jogos as (
    select p.* from public.partidas p where p.liga_id = p_liga and p.temporada = v_temporada and p.rodada = p_rodada
  ),
  no_jogo as (
    select distinct on (j.id) j.id as jogador_id, c.energia, c.amarelos, c.vermelho, c.lesao
    from jogos p
    cross join lateral jsonb_to_recordset(case when jsonb_typeof(p.condicao) = 'array' then p.condicao else '[]'::jsonb end)
      as c(id text, energia integer, amarelos integer, vermelho boolean, lesao integer)
    join public.jogadores j on j.id::text = c.id and j.liga_id = p_liga and j.clube_id in (p.mandante_id, p.visitante_id)
  ),
  -- Competicao em que cada clube jogou na rodada (um jogo por clube): Serie ou a copa (item 41)
  jogaram as (
    select distinct on (clube_id) clube_id, divisao from (
      select mandante_id as clube_id, divisao from jogos union all select visitante_id, divisao from jogos
    ) x order by clube_id, divisao
  ),
  conta as (
    select j.id,
      least(100, greatest(0, coalesce(n.energia, j.energia)) + (array[35, 38, 42, 46, 50])[least(5, greatest(1, cl.estadio_ct))]) as energia,
      case
        when coalesce(n.lesao, 0) > 0 then
          greatest(0, greatest(1, n.lesao - (array[0, 0, 1, 1, 2])[least(5, greatest(1, cl.estadio_ct))])
            - case when cl.arquetipo = 'paizao' and greatest(1, n.lesao - (array[0, 0, 1, 1, 2])[least(5, greatest(1, cl.estadio_ct))]) <= 2 then 1 else 0 end)
        else greatest(0, j.lesao_rodadas - 1)
      end as lesao,
      -- Series: os contadores de sempre (jogo de copa nao mexe neles)
      case when k.de_copa then j.suspenso_rodadas else
        (case when n.jogador_id is null and g.clube_id is not null
              then greatest(0, j.suspenso_rodadas - 1) else j.suspenso_rodadas end)
          + case when coalesce(n.vermelho, false) then 1
                 when coalesce(n.amarelos, 0) > 0 and j.cartoes_amarelos + n.amarelos >= 3 then 1 else 0 end
      end as suspenso,
      case when k.de_copa then j.cartoes_amarelos
           when coalesce(n.vermelho, false) or coalesce(n.amarelos, 0) = 0 then j.cartoes_amarelos
           when j.cartoes_amarelos + n.amarelos >= 3 then j.cartoes_amarelos + n.amarelos - 3
           else j.cartoes_amarelos + n.amarelos end as amarelos,
      -- Copa: a mesma conta, so na chave daquela copa
      case when not k.de_copa then j.cartoes_copas else
        jsonb_set(coalesce(j.cartoes_copas, '{}'::jsonb), array[g.divisao], jsonb_build_object(
          'amarelos', case when coalesce(n.vermelho, false) or coalesce(n.amarelos, 0) = 0 then k.ca
                           when k.ca + n.amarelos >= 3 then k.ca + n.amarelos - 3
                           else k.ca + n.amarelos end,
          'suspenso', (case when n.jogador_id is null then greatest(0, k.cs - 1) else k.cs end)
            + case when coalesce(n.vermelho, false) then 1
                   when coalesce(n.amarelos, 0) > 0 and k.ca + n.amarelos >= 3 then 1 else 0 end))
      end as copas,
      n.jogador_id is not null as entrou
    from public.jogadores j
    join public.clubes cl on cl.id = j.clube_id
    left join no_jogo n on n.jogador_id = j.id
    left join jogaram g on g.clube_id = j.clube_id
    cross join lateral (select
      coalesce(g.divisao in ('CB', 'LIB', 'SUL', 'REC', 'MUN'), false) as de_copa,
      coalesce((j.cartoes_copas -> g.divisao ->> 'amarelos')::integer, 0) as ca,
      coalesce((j.cartoes_copas -> g.divisao ->> 'suspenso')::integer, 0) as cs) k
    where j.liga_id = p_liga
  )
  update public.jogadores j set energia = c.energia, lesao_rodadas = c.lesao, suspenso_rodadas = c.suspenso, cartoes_amarelos = c.amarelos,
    cartoes_copas = c.copas,
    jogos_no_clube = j.jogos_no_clube + case when c.entrou then 1 else 0 end,
    jogos_temporada = j.jogos_temporada + case when c.entrou then 1 else 0 end
  from conta c where c.id = j.id
    -- So regrava quem muda (teste de carga de 2026-12-28, PR da rodada rapida): antes os ~3.400 jogadores
    -- da liga eram regravados toda rodada e o fechamento passava de 8 s no banco gratuito. O resultado e o mesmo.
    and (c.entrou or (j.energia, j.lesao_rodadas, j.suspenso_rodadas, j.cartoes_amarelos, j.cartoes_copas)
                     is distinct from (c.energia, c.lesao, c.suspenso, c.amarelos, c.copas));
end;
$$;

-- Fecha a rodada: grava os IA x IA que o navegador calculou, muda a moral de todos pelo resultado,
-- fecha as contas da rodada (processar_financas_rodada) e abre a seguinte. Qualquer amigo da liga
-- pode fechar quando os jogos dos tecnicos terminaram; chamar de novo nao faz nada (idempotente).
create or replace function public.concluir_rodada(p_liga uuid, p_rodada integer, p_resultados jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_item jsonb;
  v_p public.partidas;
  v_m public.clubes;
  v_v public.clubes;
  v_pen smallint[];
  v_conta jsonb;
begin
  if auth.uid() is null or not public.eh_membro_liga(p_liga) then
    raise exception 'Só quem joga nesta liga fecha a rodada.';
  end if;
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_liga.status <> 'temporada' then
    raise exception 'A temporada não está em andamento.';
  end if;
  if p_rodada < v_liga.rodada_atual then
    return v_liga.rodada_atual;
  end if;
  if p_rodada > v_liga.rodada_atual then
    raise exception 'Esta rodada ainda não começou.';
  end if;
  if jsonb_typeof(coalesce(p_resultados, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_resultados, '[]'::jsonb)) > 40 then
    raise exception 'Resultados inválidos.';
  end if;
  -- Navegadores concordam (auditoria OT-02, decisao do dono em 2026-12-28): com 2 ou mais tecnicos na liga,
  -- a rodada com jogo de tecnico (todos ja terminados) so fecha quando o navegador de OUTRO tecnico mandou
  -- os mesmos IA x IA (a formula rapida e deterministica: os dois calculam igual). Ate la a conta de quem
  -- chamou fica guardada e a rodada continua aberta (devolve a rodada atual).
  if (select count(distinct c.dono_id) from public.clubes c where c.liga_id = p_liga and c.dono_id is not null) >= 2
     and exists (select 1 from public.partidas p join public.clubes c on c.id in (p.mandante_id, p.visitante_id)
                 where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual and p.rodada = p_rodada and c.dono_id is not null)
     and not exists (select 1 from public.partidas p join public.clubes c on c.id in (p.mandante_id, p.visitante_id)
                     where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual and p.rodada = p_rodada
                       and c.dono_id is not null and p.status <> 'encerrada') then
    if not exists (select 1 from public.clubes where liga_id = p_liga and dono_id = auth.uid()) then
      raise exception 'Só quem dirige um clube nesta liga confere a rodada.';
    end if;
    v_conta := (select coalesce(jsonb_agg(e order by e ->> 'partidaId'), '[]'::jsonb) from jsonb_array_elements(coalesce(p_resultados, '[]'::jsonb)) e);
    insert into public.rodada_conferencias (liga_id, temporada, rodada, perfil_id, resultados)
    values (p_liga, v_liga.temporada_atual, p_rodada, auth.uid(), v_conta)
    on conflict (liga_id, temporada, rodada, perfil_id) do update set resultados = excluded.resultados, em = now();
    if not exists (select 1 from public.rodada_conferencias r
                   where r.liga_id = p_liga and r.temporada = v_liga.temporada_atual and r.rodada = p_rodada
                     and r.perfil_id <> auth.uid() and r.resultados = v_conta) then
      return v_liga.rodada_atual;
    end if;
    delete from public.rodada_conferencias where liga_id = p_liga;
  end if;
  for v_item in select * from jsonb_array_elements(coalesce(p_resultados, '[]'::jsonb)) loop
    select * into v_p from public.partidas where id = (v_item ->> 'partidaId')::uuid for update;
    if v_p.id is null or v_p.liga_id <> p_liga or v_p.temporada <> v_liga.temporada_atual or v_p.rodada <> p_rodada then
      raise exception 'Resultado de um jogo que não é desta rodada.';
    end if;
    if exists (select 1 from public.clubes c where c.id in (v_p.mandante_id, v_p.visitante_id) and c.dono_id is not null) then
      raise exception 'Jogo de técnico não entra no fechamento da rodada.';
    end if;
    if not public.temporada_resultado_valido(v_item -> 'resultado') then
      raise exception 'Resultado inválido.';
    end if;
    continue when v_p.status = 'encerrada';
    v_pen := public.temporada_penaltis(v_p, v_item -> 'resultado');
    update public.partidas set
      status = 'encerrada',
      gols_mandante = (v_item -> 'resultado' ->> 'golsMandante')::smallint,
      gols_visitante = (v_item -> 'resultado' ->> 'golsVisitante')::smallint,
      penaltis_mandante = v_pen[1],
      penaltis_visitante = v_pen[2],
      eventos = coalesce(v_item -> 'resultado' -> 'gols', '[]'::jsonb),
      -- Revisao de 2026-12-25: o IA x IA tambem cansa (energia, cartoes e lesoes da formula rapida)
      condicao = case when jsonb_typeof(v_item -> 'resultado' -> 'condicao') = 'array' then v_item -> 'resultado' -> 'condicao' end,
      automatico = true,
      noturno = coalesce((v_item -> 'resultado' ->> 'noturno')::boolean, false)
        and (select estadio_iluminacao from public.clubes where id = v_p.mandante_id) >= 2,
      jogada_em = now()
    where id = v_p.id;
  end loop;
  if exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual
             and rodada = p_rodada and status <> 'encerrada') then
    raise exception 'Ainda faltam jogos nesta rodada.';
  end if;
  -- Moral pelo resultado (todos os clubes que jogaram)
  for v_p in select * from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and rodada = p_rodada loop
    select * into v_m from public.clubes where id = v_p.mandante_id for update;
    select * into v_v from public.clubes where id = v_p.visitante_id for update;
    update public.clubes set moral = public.temporada_moral_depois(v_m.moral, v_p.gols_mandante, v_p.gols_visitante, v_m.arquetipo) where id = v_m.id;
    update public.clubes set moral = public.temporada_moral_depois(v_v.moral, v_p.gols_visitante, v_p.gols_mandante, v_v.arquetipo) where id = v_v.id;
  end loop;
  -- Entrosamento do clube de tecnico (entrosamentoDepoisDaRodada em entrosamento.ts): +4 se jogou na rodada,
  -- -3 por jogador que chegou desde a ultima rodada (no maximo 4 contam), entre 20 e 90; zera a contagem
  update public.clubes c set entrosamento = greatest(20, least(90, c.entrosamento
      + case when exists (select 1 from public.partidas p where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual
                          and p.rodada = p_rodada and c.id in (p.mandante_id, p.visitante_id)) then 4 else 0 end
      - 3 * least(c.chegadas_janela, 4))),
    chegadas_janela = 0
  where c.liga_id = p_liga and c.dono_id is not null;
  -- Estilo da casa: cada clube de tecnico treina o Plano A da Prancheta (na rodada de copa, so quem jogou)
  update public.clubes c set treino = public.treino_depois_da_rodada(c.treino,
      coalesce(c.prancheta -> 'planos' -> 0 ->> 'estilo', 'posse'), coalesce(c.prancheta -> 'planos' -> 0 ->> 'formacao', '4-4-2'), c.arquetipo)
    where c.liga_id = p_liga and c.dono_id is not null
      and (not public.copas_eh_rodada_de_copa(v_liga, p_rodada)
           or exists (select 1 from public.partidas p where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual
                      and p.rodada = p_rodada and c.id in (p.mandante_id, p.visitante_id)));
  -- Marco 6: energia, lesoes e suspensoes passam para a proxima rodada
  perform public.condicao_depois_da_rodada(p_liga, p_rodada);
  -- Negociacao: o livre encalha mais uma rodada e a trava contra revenda anda
  update public.jogadores set rodadas_livre = least(rodadas_livre + 1, 999) where liga_id = p_liga and clube_id is null;
  update public.jogadores set trava_revenda = trava_revenda - 1 where liga_id = p_liga and trava_revenda > 0;
  -- Copa Relampago: sem financas por rodada nem vai e vem da IA (torneio curto)
  if v_liga.config ->> 'modo' is distinct from 'copa' then
    perform public.processar_financas_rodada(p_liga, p_rodada);
    -- Marco 6: vai e vem da IA (negocios entre os clubes da IA, secao 11m); na rodada de copa, nao
    if not public.copas_eh_rodada_de_copa(v_liga, p_rodada) then
      perform public.mercado_ia_rodada(p_liga, p_rodada);
      -- 11s: propostas da IA pelos jogadores dos tecnicos (1 chance em 3 por clube)
      perform public.propostas_ia_rodada(p_liga, p_rodada);
    end if;
  end if;
  update public.ligas set rodada_atual = p_rodada + 1 where id = p_liga;
  -- Marco 5d: fases finais, trofeus, premiacao e o fim da temporada
  perform public.temporada_avancar_fases(p_liga);
  -- Marco 6: confrontos de mata-mata e disputas de leilao viram classicos
  perform public.rivalidades_atualizar(p_liga);
  -- Copas: rodada sem jogo nenhum (o clube que cai cedo na copa, o calendario do Mundial) e pulada
  update public.ligas l set rodada_atual = x.proxima
  from (select min(rodada) as proxima from public.partidas
        where liga_id = p_liga and temporada = v_liga.temporada_atual and rodada > p_rodada) x
  where l.id = p_liga and l.status = 'temporada' and x.proxima is not null and x.proxima > p_rodada + 1;
  return (select rodada_atual from public.ligas where id = p_liga);
end;
$$;

-- Ligas que fecharam o Mercado antes do Marco 5c ganham o calendario agora (uma vez so)
do $$
declare
  v_liga uuid;
begin
  for v_liga in
    select l.id from public.ligas l
    where l.status = 'temporada' and not exists (select 1 from public.partidas p where p.liga_id = l.id and p.temporada = l.temporada_atual)
  loop
    perform public.temporada_gerar_calendario(v_liga);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 11h. FIM DE TEMPORADA: FASES FINAIS, TROFEUS, PREMIACAO E VIRADA (Marco 5d, construido por Claude
--      em 2026-12-19; decisoes do dono em 2026-12-19; regras puras em src/lib/temporada/fases.ts e
--      virada.ts, que fazem a MESMA conta)
--  * Serie C: os 8 melhores da 1a fase em 2 grupos de 4 (1o, 4o, 5o e 8o x 2o, 3o, 6o e 7o), ida e
--    volta; os 2 primeiros de cada grupo sobem e os lideres fazem a final (ida e volta).
--  * Series A e B: Mata-Mata do G4 (1o x 4o e 2o x 3o, depois a final), ida e volta. A melhor
--    campanha decide em casa; empate no placar somado vai para os penaltis no jogo de volta.
--  * Cada divisao que termina a final ganha os trofeus e a premiacao (financas_premiar); quando todas
--    terminam, a liga fica 'entre_temporadas' ate o criador comecar a temporada nova (virar_temporada).
-- ---------------------------------------------------------------------
-- Tabela de uma fase (classificar em classificacao.ts): pontos, vitorias, saldo, gols pro, confronto
-- direto (so entre 2 empatados em tudo) e por fim o nome; na 2a fase, a campanha da 1a fase antes do nome.
create or replace function public.temporada_tabela(p_liga uuid, p_temporada integer, p_divisao text, p_fase text, p_grupo integer)
returns table (clube_id uuid, posicao integer, pontos integer, vitorias integer, saldo integer, gols_pro integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_campanha uuid[] := '{}';
begin
  if p_fase = 'segunda_fase' then
    select coalesce(array_agg(t.clube_id order by t.posicao), '{}') into v_campanha
    from public.temporada_tabela(p_liga, p_temporada, p_divisao, 'pontos_corridos', null) t;
  end if;
  return query
  with ids as (
    select c.id, c.nome from public.clubes c
    where c.liga_id = p_liga
      -- Pontos corridos: quem tem jogo da divisao naquela temporada (a tabela de uma temporada passada
      -- continua com quem jogou, mesmo depois do acesso e do rebaixamento); sem calendario, a divisao atual
      and ((p_fase = 'pontos_corridos' and (c.id in (
          select x.mandante_id from public.partidas x
          where x.liga_id = p_liga and x.temporada = p_temporada and x.divisao = p_divisao and x.fase = 'pontos_corridos'
          union
          select x.visitante_id from public.partidas x
          where x.liga_id = p_liga and x.temporada = p_temporada and x.divisao = p_divisao and x.fase = 'pontos_corridos')
          or (c.divisao = p_divisao and not exists (select 1 from public.partidas x
            where x.liga_id = p_liga and x.temporada = p_temporada and x.divisao = p_divisao and x.fase = 'pontos_corridos'))))
        or (p_fase <> 'pontos_corridos' and c.id in (
          select x.mandante_id from public.partidas x
          where x.liga_id = p_liga and x.temporada = p_temporada and x.divisao = p_divisao and x.fase = p_fase and x.grupo is not distinct from p_grupo
          union
          select x.visitante_id from public.partidas x
          where x.liga_id = p_liga and x.temporada = p_temporada and x.divisao = p_divisao and x.fase = p_fase and x.grupo is not distinct from p_grupo)))
  ),
  jogos as (
    select x.mandante_id, x.visitante_id, x.gols_mandante, x.gols_visitante from public.partidas x
    where x.liga_id = p_liga and x.temporada = p_temporada and x.divisao = p_divisao and x.fase = p_fase
      and (p_grupo is null or x.grupo = p_grupo) and x.status = 'encerrada'
      and x.mandante_id in (select i.id from ids i) and x.visitante_id in (select i.id from ids i)
  ),
  lados as (
    select j.mandante_id as clube, j.visitante_id as rival, j.gols_mandante::integer as pro, j.gols_visitante::integer as contra from jogos j
    union all
    select j.visitante_id, j.mandante_id, j.gols_visitante::integer, j.gols_mandante::integer from jogos j
  ),
  linhas as (
    select i.id, i.nome,
      coalesce(sum(case when l.pro > l.contra then 3 when l.pro = l.contra then 1 else 0 end), 0)::integer as pts,
      (count(*) filter (where l.pro > l.contra))::integer as vit,
      coalesce(sum(l.pro - l.contra), 0)::integer as sg,
      coalesce(sum(l.pro), 0)::integer as gp
    from ids i left join lados l on l.clube = i.id
    group by i.id, i.nome
  ),
  empate as (
    select k.*, count(*) over (partition by k.pts, k.vit, k.sg, k.gp) as n from linhas k
  ),
  final as (
    select e.*,
      case when e.n = 2 then coalesce((
        select sum(case when l.pro > l.contra then 3 when l.pro = l.contra then 1 else 0 end)
        from lados l join linhas o on o.id = l.rival
        where l.clube = e.id and o.id <> e.id and o.pts = e.pts and o.vit = e.vit and o.sg = e.sg and o.gp = e.gp), 0)
      else 0 end as h2h,
      coalesce(array_position(v_campanha, e.id), 99) as campanha
    from empate e
  )
  select f.id, (row_number() over (order by f.pts desc, f.vit desc, f.sg desc, f.gp desc, f.h2h desc, f.campanha, f.nome, f.id))::integer,
    f.pts, f.vit, f.sg, f.gp
  from final f
  order by 2;
end;
$$;

-- Quem passa no confronto de ida e volta (vencedorDoConfronto): placar somado, depois os penaltis da
-- volta; sem penaltis gravados num empate, a melhor campanha (o mandante da volta).
create or replace function public.temporada_vencedor(p_ida public.partidas, p_volta public.partidas)
returns uuid
language sql
immutable
set search_path = public
as $$
  select case
    when p_volta.gols_mandante + p_ida.gols_visitante > p_volta.gols_visitante + p_ida.gols_mandante then p_volta.mandante_id
    when p_volta.gols_mandante + p_ida.gols_visitante < p_volta.gols_visitante + p_ida.gols_mandante then p_volta.visitante_id
    when p_volta.penaltis_mandante is not null and p_volta.penaltis_mandante < p_volta.penaltis_visitante then p_volta.visitante_id
    else p_volta.mandante_id end;
$$;

-- Vencedores (ou perdedores) dos confrontos de uma fase de mata-mata, na ordem da campanha.
create or replace function public.temporada_confrontos(p_liga uuid, p_temporada integer, p_divisao text, p_fase text, p_vencedores boolean)
returns uuid[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_primeira integer;
  v_ida public.partidas;
  v_volta public.partidas;
  v_passou uuid;
  v_lista uuid[] := '{}';
begin
  select min(rodada) into v_primeira from public.partidas
  where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao and fase = p_fase;
  for v_ida in
    select * from public.partidas
    where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao and fase = p_fase and rodada = v_primeira
    order by mandante_id
  loop
    select * into v_volta from public.partidas
    where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao and fase = p_fase
      and rodada > v_ida.rodada and mandante_id = v_ida.visitante_id and visitante_id = v_ida.mandante_id;
    continue when v_volta.id is null;
    v_passou := public.temporada_vencedor(v_ida, v_volta);
    v_lista := v_lista || case when p_vencedores then v_passou
      when v_passou = v_volta.mandante_id then v_volta.visitante_id else v_volta.mandante_id end;
  end loop;
  return v_lista;
end;
$$;

-- Um jogo de fase final (a seed sai da liga, como no calendario)
create or replace function public.temporada_novo_jogo(p_liga public.ligas, p_rodada integer, p_divisao text, p_fase text, p_grupo integer, p_mandante uuid, p_visitante uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.partidas (liga_id, temporada, rodada, divisao, fase, grupo, mandante_id, visitante_id, seed)
  values (p_liga.id, p_liga.temporada_atual, p_rodada, p_divisao, p_fase, p_grupo, p_mandante, p_visitante,
          abs(hashtext(p_liga.seed::text || ':' || p_liga.temporada_atual || ':' || p_divisao || ':' || p_fase || ':' || p_rodada || ':' || p_mandante::text)::bigint));
$$;

-- Ida e volta: a ida na casa da pior campanha, a volta na casa da melhor (na rodada seguinte das Series:
-- com as copas, pode haver uma rodada de copa no meio).
create or replace function public.temporada_ida_e_volta(p_liga public.ligas, p_rodada integer, p_divisao text, p_fase text, p_melhor uuid, p_pior uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.temporada_novo_jogo(p_liga, p_rodada, p_divisao, p_fase, null, p_pior, p_melhor);
  perform public.temporada_novo_jogo(p_liga, public.copas_proxima_rodada(p_liga, p_rodada), p_divisao, p_fase, null, p_melhor, p_pior);
end;
$$;

-- A divisao terminou a final (ou nao tem jogos)? (divisaoConcluida)
-- Series A e B com o mata-mata do G4? (item 43, 2026-12-29, mataMataDaLiga): so "mataMata": false tira.
create or replace function public.liga_mata_mata(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select config -> 'mataMata' is distinct from 'false'::jsonb from public.ligas where id = p_liga), true);
$$;
revoke all on function public.liga_mata_mata(uuid) from public, anon;

create or replace function public.temporada_divisao_concluida(p_liga uuid, p_temporada integer, p_divisao text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.partidas where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao)
    -- Pontos corridos puros (item 43): A e B terminam com o ultimo jogo da divisao
    or (p_divisao in ('A', 'B') and not public.liga_mata_mata(p_liga)
        and not exists (select 1 from public.partidas where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao and status <> 'encerrada'))
    or ((select count(*) from public.partidas where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao and fase = 'final') = 2
        and not exists (select 1 from public.partidas where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao and fase = 'final' and status <> 'encerrada'));
$$;

-- Jogos da proxima fase de uma divisao quando a fase atual terminou (jogosDaProximaFase).
-- Devolve quantos jogos criou (0: a divisao ainda joga, ja fez a final ou esta incompleta).
create or replace function public.temporada_proxima_fase(p_liga uuid, p_divisao text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_rodada integer;
  v_tab uuid[];
  v_lideres uuid[];
  v_venc uuid[];
  v_g integer;
  v_roda uuid[];
  v_rodadas integer[];
  v_r integer;
  v_i integer;
  v_m uuid;
  v_v uuid;
begin
  select * into v_liga from public.ligas where id = p_liga;
  if not exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = p_divisao)
     or exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = p_divisao and status <> 'encerrada')
     or exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = p_divisao and fase = 'final')
     or (p_divisao in ('A', 'B') and not public.liga_mata_mata(p_liga)) then
    return 0;
  end if;
  select public.copas_proxima_rodada(v_liga, max(rodada)) into v_rodada from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = p_divisao;
  select coalesce(array_agg(t.clube_id order by t.posicao), '{}') into v_tab
  from public.temporada_tabela(p_liga, v_liga.temporada_atual, p_divisao, 'pontos_corridos', null) t;

  if p_divisao = 'C' then
    if exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = 'C' and fase = 'segunda_fase') then
      select array_agg(t.clube_id order by g) into v_lideres
      from generate_series(1, 2) g
      cross join lateral public.temporada_tabela(p_liga, v_liga.temporada_atual, 'C', 'segunda_fase', g) t
      where t.posicao = 1;
      if coalesce(array_length(v_lideres, 1), 0) < 2 then
        return 0;
      end if;
      if coalesce(array_position(v_tab, v_lideres[1]), 99) <= coalesce(array_position(v_tab, v_lideres[2]), 99) then
        perform public.temporada_ida_e_volta(v_liga, v_rodada, 'C', 'final', v_lideres[1], v_lideres[2]);
      else
        perform public.temporada_ida_e_volta(v_liga, v_rodada, 'C', 'final', v_lideres[2], v_lideres[1]);
      end if;
      return 2;
    end if;
    if coalesce(array_length(v_tab, 1), 0) < 8 then
      return 0;
    end if;
    -- Grupos: ida pelo metodo do circulo na ordem da campanha e a volta com o mando trocado (6 rodadas
    -- das Series seguidas: com as copas, as rodadas de copa ficam no meio)
    v_rodadas := array[v_rodada];
    for v_r in 2 .. 6 loop
      v_rodadas := v_rodadas || public.copas_proxima_rodada(v_liga, v_rodadas[v_r - 1]);
    end loop;
    for v_g in 1 .. 2 loop
      v_roda := case v_g when 1 then array[v_tab[1], v_tab[4], v_tab[5], v_tab[8]] else array[v_tab[2], v_tab[3], v_tab[6], v_tab[7]] end;
      for v_r in 0 .. 2 loop
        for v_i in 0 .. 1 loop
          if (v_i = 0 and v_r % 2 = 0) or (v_i > 0 and v_i % 2 = 0) then
            v_m := v_roda[v_i + 1];
            v_v := v_roda[4 - v_i];
          else
            v_m := v_roda[4 - v_i];
            v_v := v_roda[v_i + 1];
          end if;
          perform public.temporada_novo_jogo(v_liga, v_rodadas[v_r + 1], 'C', 'segunda_fase', v_g, v_m, v_v);
          perform public.temporada_novo_jogo(v_liga, v_rodadas[v_r + 4], 'C', 'segunda_fase', v_g, v_v, v_m);
        end loop;
        v_roda := array[v_roda[1], v_roda[4]] || v_roda[2:3];
      end loop;
    end loop;
    return 24;
  end if;

  if exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = p_divisao and fase = 'semifinal') then
    v_venc := public.temporada_confrontos(p_liga, v_liga.temporada_atual, p_divisao, 'semifinal', true);
    if coalesce(array_length(v_venc, 1), 0) < 2 then
      return 0;
    end if;
    if coalesce(array_position(v_tab, v_venc[1]), 99) <= coalesce(array_position(v_tab, v_venc[2]), 99) then
      perform public.temporada_ida_e_volta(v_liga, v_rodada, p_divisao, 'final', v_venc[1], v_venc[2]);
    else
      perform public.temporada_ida_e_volta(v_liga, v_rodada, p_divisao, 'final', v_venc[2], v_venc[1]);
    end if;
    return 2;
  end if;
  if coalesce(array_length(v_tab, 1), 0) < 4 then
    return 0;
  end if;
  perform public.temporada_ida_e_volta(v_liga, v_rodada, p_divisao, 'semifinal', v_tab[1], v_tab[4]);
  perform public.temporada_ida_e_volta(v_liga, v_rodada, p_divisao, 'semifinal', v_tab[2], v_tab[3]);
  return 4;
end;
$$;

-- Podio, acesso e rebaixamento de uma divisao que terminou a final (resultadoDaDivisao).
-- {"podio": [...], "sobem": [...], "caem": [...], "serieD": [...]} (listas vazias se nao terminou).
create or replace function public.temporada_resultado(p_liga uuid, p_temporada integer, p_divisao text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_vazio jsonb := jsonb_build_object('podio', '[]'::jsonb, 'sobem', '[]'::jsonb, 'caem', '[]'::jsonb, 'serieD', '[]'::jsonb);
  v_tab uuid[];
  v_n integer;
  v_campeao uuid;
  v_final uuid[];
  v_vice uuid;
  v_g1 uuid[];
  v_g2 uuid[];
  v_vices uuid[];
  v_perd uuid[];
begin
  if not exists (select 1 from public.partidas where liga_id = p_liga and temporada = p_temporada and divisao = p_divisao)
     or not public.temporada_divisao_concluida(p_liga, p_temporada, p_divisao) then
    return v_vazio;
  end if;
  select coalesce(array_agg(t.clube_id order by t.posicao), '{}') into v_tab
  from public.temporada_tabela(p_liga, p_temporada, p_divisao, 'pontos_corridos', null) t;
  v_n := coalesce(array_length(v_tab, 1), 0);
  -- Pontos corridos puros (item 43): o podio e a tabela
  if p_divisao in ('A', 'B') and not public.liga_mata_mata(p_liga) then
    return jsonb_build_object(
      'podio', to_jsonb(v_tab[1:4]),
      'sobem', case when p_divisao = 'B' then to_jsonb(v_tab[1:4]) else '[]'::jsonb end,
      'caem', to_jsonb(case when v_n >= 4 then v_tab[v_n - 3:v_n] else v_tab end),
      'serieD', '[]'::jsonb);
  end if;
  v_final := public.temporada_confrontos(p_liga, p_temporada, p_divisao, 'final', true);
  if coalesce(array_length(v_final, 1), 0) = 0 then
    return v_vazio;
  end if;
  v_campeao := v_final[1];
  v_vice := (public.temporada_confrontos(p_liga, p_temporada, p_divisao, 'final', false))[1];

  if p_divisao = 'C' then
    select coalesce(array_agg(t.clube_id order by t.posicao), '{}') into v_g1 from public.temporada_tabela(p_liga, p_temporada, 'C', 'segunda_fase', 1) t;
    select coalesce(array_agg(t.clube_id order by t.posicao), '{}') into v_g2 from public.temporada_tabela(p_liga, p_temporada, 'C', 'segunda_fase', 2) t;
    -- 3o e 4o: os vices dos grupos, pela campanha no grupo e depois na 1a fase
    select coalesce(array_agg(t.clube_id order by t.pontos desc, t.vitorias desc, t.saldo desc, t.gols_pro desc, coalesce(array_position(v_tab, t.clube_id), 99)), '{}')
    into v_vices
    from generate_series(1, 2) g
    cross join lateral public.temporada_tabela(p_liga, p_temporada, 'C', 'segunda_fase', g) t
    where t.posicao = 2;
    return jsonb_build_object(
      'podio', to_jsonb(array[v_campeao, v_vice] || v_vices),
      'sobem', to_jsonb(v_g1[1:2] || v_g2[1:2]),
      'caem', '[]'::jsonb,
      'serieD', to_jsonb(case when v_n >= 2 then v_tab[v_n - 1:v_n] else v_tab end));
  end if;

  select coalesce(array_agg(x order by coalesce(array_position(v_tab, x), 99)), '{}') into v_perd
  from unnest(public.temporada_confrontos(p_liga, p_temporada, p_divisao, 'semifinal', false)) x;
  return jsonb_build_object(
    'podio', to_jsonb(array[v_campeao, v_vice] || v_perd),
    'sobem', case when p_divisao = 'B' then to_jsonb(v_tab[1:4]) else '[]'::jsonb end,
    'caem', to_jsonb(case when v_n >= 4 then v_tab[v_n - 3:v_n] else v_tab end),
    'serieD', '[]'::jsonb);
end;
$$;

-- Depois de fechar a rodada (concluir_rodada): fases novas, trofeus e premiacao de quem terminou a
-- final e, com todas as divisoes encerradas, o fim da temporada.
create or replace function public.temporada_avancar_fases(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_div text;
  v_r jsonb;
  v_i integer;
  v_clube uuid;
  v_tipos text[] := array['campeao', 'vice', 'terceiro', 'quarto'];
  v_nomes text[] := array['Campeão', 'Vice-campeão', '3º lugar', '4º lugar'];
  v_final public.partidas;
begin
  select * into v_liga from public.ligas where id = p_liga;
  -- Copa Relampago: proxima fase; terminada a final, trofeus e a copa encerrada (sem premiacao)
  if v_liga.config ->> 'modo' = 'copa' then
    perform public.copa_proxima_fase(p_liga);
    select * into v_final from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and fase = 'final_unica';
    if v_final.id is not null and v_final.status = 'encerrada'
       and not exists (select 1 from public.trofeus where liga_id = p_liga and temporada = v_liga.temporada_atual) then
      v_clube := public.copa_vencedor(v_final);
      insert into public.trofeus (liga_id, clube_id, temporada, tipo, divisao, descricao)
      values (p_liga, v_clube, v_liga.temporada_atual, 'campeao', 'A', 'Campeão da ' || v_liga.nome),
             (p_liga, case when v_clube = v_final.mandante_id then v_final.visitante_id else v_final.mandante_id end,
              v_liga.temporada_atual, 'vice', 'A', 'Vice-campeão da ' || v_liga.nome);
      update public.ligas set status = 'encerrada' where id = p_liga;
    end if;
    return;
  end if;
  foreach v_div in array array['A', 'B', 'C'] loop
    perform public.temporada_proxima_fase(p_liga, v_div);
    continue when exists (select 1 from public.trofeus where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = v_div);
    continue when not exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = v_div);
    continue when not public.temporada_divisao_concluida(p_liga, v_liga.temporada_atual, v_div);
    v_r := public.temporada_resultado(p_liga, v_liga.temporada_atual, v_div);
    for v_i in 1 .. jsonb_array_length(v_r -> 'podio') loop
      v_clube := (v_r -> 'podio' ->> (v_i - 1))::uuid;
      insert into public.trofeus (liga_id, clube_id, temporada, tipo, divisao, descricao)
      values (p_liga, v_clube, v_liga.temporada_atual, v_tipos[v_i], v_div, v_nomes[v_i] || ' da Série ' || v_div);
      if exists (select 1 from public.clubes where id = v_clube and dono_id is not null) then
        perform public.financas_premiar(v_clube, v_i);
      end if;
    end loop;
    for v_clube in select (jsonb_array_elements_text(v_r -> 'sobem'))::uuid loop
      insert into public.trofeus (liga_id, clube_id, temporada, tipo, divisao, descricao)
      values (p_liga, v_clube, v_liga.temporada_atual, 'acesso', v_div, 'Acesso da Série ' || v_div);
    end loop;
  end loop;
  -- Copas da Carreira: etapas novas, o Mundial, trofeus e premios (secao 11r); a temporada so acaba
  -- sem nenhum jogo pendente (o Mundial nasce quando a final da Libertadores termina)
  perform public.copas_avancar(p_liga);
  if public.temporada_divisao_concluida(p_liga, v_liga.temporada_atual, 'A')
     and public.temporada_divisao_concluida(p_liga, v_liga.temporada_atual, 'B')
     and public.temporada_divisao_concluida(p_liga, v_liga.temporada_atual, 'C')
     and not exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and status <> 'encerrada') then
    update public.ligas set status = 'entre_temporadas' where id = p_liga;
  end if;
end;
$$;

-- Variacao do OVR na virada (evolucaoDoOvr em virada.ts): jovens crescem ate o Potencial, de 25 a 34
-- fica estavel ou sobe 1, a partir dos 35 cai (idade - 34) e mais 0 ou 1. OVR entre 40 e 99.
create or replace function public.temporada_evolucao(p_idade integer, p_overall integer, p_potencial integer, p_sorteio double precision)
returns integer
language plpgsql
immutable
set search_path = public
as $$
declare
  v_s double precision := least(greatest(p_sorteio, 0), 0.999999);
  v_min integer;
  v_max integer;
  v_delta integer;
begin
  if p_idade >= 35 then
    v_delta := -(p_idade - 34) - floor(v_s * 2)::integer;
  else
    v_min := case when p_idade <= 21 then 2 when p_idade <= 24 then 1 else 0 end;
    v_max := case when p_idade <= 21 then 4 when p_idade <= 24 then 3 else 1 end;
    v_delta := v_min + floor(v_s * (v_max - v_min + 1))::integer;
    v_delta := greatest(0, least(v_delta, p_potencial - p_overall));
  end if;
  return greatest(40, least(99, p_overall + v_delta)) - p_overall;
end;
$$;

-- Minutos dos jovens (bonusDeMinutos e evolucaoDoOvr em virada.ts): ate 24 anos no clube de tecnico,
-- 10 jogos ou mais na temporada crescem +1 a mais e menos de 3 crescem 1 a menos (nunca negativo, nunca
-- acima do Potencial); p_jogos null = clube da IA (so a idade).
create or replace function public.temporada_evolucao_com_jogos(p_idade integer, p_overall integer, p_potencial integer, p_sorteio double precision, p_jogos integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when p_jogos is null or p_idade > 24 then public.temporada_evolucao(p_idade, p_overall, p_potencial, p_sorteio)
    else greatest(0, least(
      (case when p_idade <= 21 then 2 else 1 end) + floor(least(greatest(p_sorteio, 0), 0.999999) * 3)::integer
        + case when p_jogos >= 10 then 1 when p_jogos < 3 then -1 else 0 end,
      p_potencial - p_overall, 99 - p_overall))
  end;
$$;

-- Preco Base pelo OVR (precoBasePorOvr em economia.ts): curva log-linear entre as ancoras,
-- arredondada para multiplos de $ 50.000.
create or replace function public.temporada_preco_base(p_ovr integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  -- Curva exponencial por trechos (OVR 50 = 0,9M; 55 = 1,5M; 70 = 6M; 80 = 18M; 88 = 40M; 92 = 55M; 95 = 70M),
  -- arredondada a $ 50 mil, ja calculada para cada OVR de 50 a 95 (teste de carga de 2026-12-28: a conta com
  -- exp/ln rodava milhares de vezes ao fechar o Mercado; a tabela da o MESMO valor, conferido em teste_mercado.sql)
  select (array[900000, 1000000, 1100000, 1200000, 1350000, 1500000, 1650000, 1800000, 2000000, 2150000, 2400000, 2600000,
    2850000, 3150000, 3450000, 3800000, 4150000, 4550000, 5000000, 5450000, 6000000, 6700000, 7450000, 8350000, 9300000,
    10400000, 11600000, 12950000, 14450000, 16150000, 18000000, 19900000, 22000000, 24300000, 26850000, 29650000, 32750000,
    36200000, 40000000, 43300000, 46900000, 50800000, 55000000, 59600000, 64600000, 70000000]::bigint[])[least(95, greatest(50, p_ovr)) - 49];
$$;

-- Preco v2 dos jogadores (2026-12-27; precoJogador.ts faz a MESMA conta, toda em inteiros):
-- Preco Base = curva do OVR x reputacao x idade x vitrine x momento x 115% (calibragem), com os fatores juntos
-- entre 70% e 260%, em multiplos de $ 50 mil (minimo $ 50 mil). A 1a versao (fama, cotacao e noticia) sai.
drop function if exists public.preco_do_jogador(integer, integer, integer, integer, integer, integer);
drop function if exists public.salario_do_jogador(integer, integer);
drop function if exists public.noticia_sortear(uuid, bigint, integer);
drop function if exists public.noticia_fator(jsonb, text, integer, integer, text);

create or replace function public.preco_fator_idade(p_idade integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when p_idade <= 21 then 115 when p_idade <= 23 then 107 when p_idade <= 28 then 100
    when p_idade <= 30 then 96 when p_idade <= 32 then 90 when p_idade <= 34 then 84 else 78 end;
$$;

-- Vitrine pela divisao do clube (A 110, B 100, C 95; sem clube 90).
create or replace function public.preco_fator_vitrine(p_divisao text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case p_divisao when 'A' then 110 when 'B' then 100 when 'C' then 95 else 90 end;
$$;

-- Reputacao pelo OVR (quem nao esta na lista de craques e o alvo da virada): 88+ 5, 85+ 4, 80+ 3, 72+ 2, o resto 1.
create or replace function public.reputacao_pelo_ovr(p_ovr integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when p_ovr >= 88 then 5 when p_ovr >= 85 then 4 when p_ovr >= 80 then 3 when p_ovr >= 72 then 2 else 1 end;
$$;

-- Reputacao na virada (reputacaoNaVirada): 1 estrela por temporada na direcao do OVR novo; sobe so quem jogou
-- 10 jogos; a fama acima do OVR cai com 31+ anos ou com menos de 10 jogos.
create or replace function public.reputacao_na_virada(p_reputacao integer, p_ovr integer, p_idade integer, p_jogos integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when public.reputacao_pelo_ovr(p_ovr) > r and p_jogos >= 10 then r + 1
    when public.reputacao_pelo_ovr(p_ovr) < r and (p_idade >= 31 or p_jogos < 10) then r - 1
    else r end
  from (select least(5, greatest(1, coalesce(p_reputacao, public.reputacao_pelo_ovr(p_ovr)))) as r) x;
$$;

create or replace function public.preco_do_jogador(p_ovr integer, p_idade integer, p_reputacao integer, p_vitrine integer, p_momento integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  select greatest(50000, (round(public.temporada_preco_base(p_ovr)::numeric
    * least(260, greatest(70, round((array[100, 115, 140, 180, 220])[least(5, greatest(1, coalesce(p_reputacao, public.reputacao_pelo_ovr(p_ovr))))]::numeric
      * public.preco_fator_idade(p_idade) * p_vitrine * p_momento * 115 / 100000000)))
    / 100 / 50000) * 50000)::bigint);
$$;

-- Salario por rodada: 1,5% da curva do OVR pela idade (ate 23: 70%; 24-28: 100%; 29-30: 110%; 31-32: 120%;
-- 33+: 135%) e pela reputacao (1: 100%, 2: 105%, 3: 125%, 4: 160%, 5: 200%), em multiplos de $ 1 mil (minimo $ 10 mil).
create or replace function public.salario_do_jogador(p_ovr integer, p_idade integer, p_reputacao integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  select greatest(10000, (round(public.temporada_preco_base(p_ovr)::numeric * 15
    * (case when p_idade <= 23 then 70 when p_idade <= 28 then 100 when p_idade <= 30 then 110 when p_idade <= 32 then 120 else 135 end)
    * (array[100, 105, 125, 160, 200])[least(5, greatest(1, coalesce(p_reputacao, public.reputacao_pelo_ovr(p_ovr))))]
    / 10000000000) * 1000)::bigint);
$$;

-- O tecnico marca (ou desmarca) um veterano do proprio elenco para se aposentar na virada.
create or replace function public.marcar_aposentadoria(p_jogador uuid, p_aposentar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_j public.jogadores;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select j.* into v_j from public.jogadores j join public.clubes c on c.id = j.clube_id
  where j.id = p_jogador and c.dono_id = auth.uid() for update of j;
  if v_j.id is null then
    raise exception 'Só o técnico do clube decide quem se aposenta.';
  end if;
  select status into v_status from public.ligas where id = v_j.liga_id;
  if v_status is distinct from 'entre_temporadas' then
    raise exception 'A aposentadoria é decidida no fim da temporada.';
  end if;
  if v_j.idade < 34 then
    raise exception 'Só jogadores de 34 anos ou mais podem se aposentar.';
  end if;
  update public.jogadores set vai_aposentar = coalesce(p_aposentar, false),
    legado_escolha = case when coalesce(p_aposentar, false) then legado_escolha end
  where id = p_jogador;
end;
$$;

-- O tecnico avisa que esta pronto para a temporada nova.
create or replace function public.confirmar_virada(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
begin
  select * into v_liga from public.ligas where id = p_liga;
  if auth.uid() is null or v_liga.id is null
     or not exists (select 1 from public.clubes where liga_id = p_liga and dono_id = auth.uid()) then
    raise exception 'Só quem joga nesta liga fecha a rodada.';
  end if;
  if v_liga.status <> 'entre_temporadas' then
    raise exception 'A temporada ainda não terminou.';
  end if;
  update public.clubes set pronto_temporada = v_liga.temporada_atual + 1 where liga_id = p_liga and dono_id = auth.uid();
end;
$$;

-- Base da IA: um garoto da base sobe para o clube da IA (chamada so por virar_temporada).
create or replace function public.base_ia_subir(p_liga uuid, p_clube uuid, p_divisao text, p_seed bigint, p_temporada integer, p_i integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_h bigint := abs(hashtext(p_seed::text || ':base_ia:' || p_temporada || ':' || p_clube::text || ':' || p_i)::bigint);
  v_min integer := case p_divisao when 'A' then 56 when 'B' then 52 else 48 end;
  v_o integer;
  v_pos text;
  v_preco bigint;
  v_id uuid;
  v_nomes text[] := array['Kauã', 'Davi', 'Enzo', 'Ryan', 'Arthur', 'Pietro', 'Wesley', 'Luan', 'Thiago', 'Gabriel', 'Matheus', 'Juan', 'Kaio', 'Yuri', 'Samuel', 'Vitinho', 'Pedrinho', 'Breno'];
  v_sobrenomes text[] := array['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Rocha', 'Almeida', 'Nunes', 'Moraes', 'Barbosa', 'Ribeiro', 'Teixeira'];
begin
  -- Posicao mais longe do elenco ideal (3 GOL, 5 ZAG, 4 nas outras; empate: GOL, ZAG, LAT, VOL, MEI, ATA)
  select p.pos into v_pos
  from unnest(array['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'], array[3, 5, 4, 4, 4, 4]) with ordinality as p(pos, ideal, ordem)
  order by (select count(*) from public.jogadores j where j.clube_id = p_clube and j.posicao = p.pos)::numeric / p.ideal, p.ordem
  limit 1;
  v_o := v_min + (v_h % 9);
  -- Preco do garoto (contratoDaBase em mercadoAberto.ts): 1 estrela, vitrine da divisao, momento neutro; o preco
  -- da temporada nova (fim de virar_temporada) refaz a conta com o momento sorteado
  v_preco := public.preco_do_jogador(v_o, 17 + ((v_h / 11) % 2)::integer, 1, public.preco_fator_vitrine(p_divisao), 100);
  insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem, reputacao, vitrine)
  values (p_liga, p_clube, v_nomes[1 + (v_h / 7) % array_length(v_nomes, 1)] || ' ' || v_sobrenomes[1 + (v_h / 131) % array_length(v_sobrenomes, 1)],
          v_pos, v_o, least(92, v_o + 12 + (v_h / 17) % 11), 17 + (v_h / 11) % 2, v_preco,
          public.salario_do_jogador(v_o, 17 + ((v_h / 11) % 2)::integer, 1), v_preco, 'base', 1, public.preco_fator_vitrine(p_divisao))
  returning id into v_id;
  return v_id;
end;
$$;

-- Virada (virarTemporada em temporadaLocal.ts): historico, aposentadorias, +1 ano e evolucao,
-- acesso e rebaixamento (troca de divisao e vaga), castigo da Serie D, a IA completa os elencos com
-- os livres e a temporada nova comeca com o calendario sorteado. So o criador da liga.
create or replace function public.virar_temporada(p_liga uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_res jsonb := '{}'::jsonb;
  v_div text;
  v_cima text;
  v_baixo text;
  v_i integer;
  v_desce public.clubes;
  v_sobe public.clubes;
  v_clube public.clubes;
  v_multa bigint;
  v_ia record;
  v_jog uuid;
  v_art jsonb;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if auth.uid() is null or v_liga.id is null or v_liga.criador_id is distinct from auth.uid() then
    raise exception 'Só o criador da liga começa a temporada nova.';
  end if;
  if v_liga.status <> 'entre_temporadas' then
    raise exception 'A temporada ainda não terminou.';
  end if;
  -- Os Leiloes da Divida ainda abertos fecham antes da virada (a IA nao pega quem esta em leilao)
  perform public.leiloes_divida_fechar(p_liga, null);
  foreach v_div in array array['A', 'B', 'C'] loop
    v_res := v_res || jsonb_build_object(v_div, public.temporada_resultado(p_liga, v_liga.temporada_atual, v_div));
  end loop;

  -- Historico de campeoes (com o artilheiro da temporada)
  select jsonb_build_object('nome', a.nome, 'clube_id', a.clube, 'gols', a.gols) into v_art
  from (
    select g ->> 'jogadorId' as jogador, max(g ->> 'nome') as nome,
      (array_agg(case when (g ->> 'time') = '0' then p.mandante_id else p.visitante_id end order by p.rodada desc))[1] as clube,
      count(*) as gols
    from public.partidas p
    cross join lateral jsonb_array_elements(case when jsonb_typeof(p.eventos) = 'array' then p.eventos else '[]'::jsonb end) g
    where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual and p.status = 'encerrada'
    group by g ->> 'jogadorId'
    order by count(*) desc, max(g ->> 'nome')
    limit 1) a;
  insert into public.temporadas_historico (liga_id, temporada, campeao_a_id, campeao_b_id, artilheiro, resumo)
  values (p_liga, v_liga.temporada_atual, (v_res -> 'A' -> 'podio' ->> 0)::uuid, (v_res -> 'B' -> 'podio' ->> 0)::uuid, v_art, v_res)
  on conflict (liga_id, temporada) do nothing;

  -- Marco 6: Legado de Idolos (4 temporadas ou mais no clube, contando a que terminou)
  insert into public.legado_idolos (liga_id, clube_id, jogador_id, nome, posicao, numero_camisa, temporadas, jogos, gols, tipo, bonus_overall, temporada)
  select p_liga, j.clube_id, null, j.nome, j.posicao, j.numero_camisa, j.temporadas_no_clube + 1, j.jogos_no_clube, j.gols_temporada,
    j.legado_escolha, case when j.legado_escolha = 'auxiliar_tecnico' then 2 else 0 end, v_liga.temporada_atual
  from public.jogadores j join public.clubes c on c.id = j.clube_id and c.dono_id is not null
  where j.liga_id = p_liga and j.vai_aposentar and j.idade >= 34 and j.legado_escolha is not null and j.temporadas_no_clube + 1 >= 4;

  -- Aposentadorias: as marcadas pelos tecnicos e as da IA (37+ ou 34+ com OVR abaixo de 60)
  delete from public.jogadores j
  where j.liga_id = p_liga
    and case when exists (select 1 from public.clubes c where c.id = j.clube_id and c.dono_id is not null)
      then j.vai_aposentar and j.idade >= 34
      else j.idade >= 37 or (j.idade >= 34 and j.overall < 60) end;

  -- 11s: contratos que acabam saem de graca (menos quem deixaria o elenco incompleto)
  perform public.contratos_na_virada(p_liga);

  -- +1 ano e evolucao (sorteio pela seed da liga, temporada e jogador; Regra R2)
  with novo as (
    select j.id, j.overall + public.temporada_evolucao_com_jogos(j.idade, j.overall, j.potencial,
      (abs(hashtext(v_liga.seed::text || ':evolucao:' || v_liga.temporada_atual || ':' || j.id::text)::bigint) % 1000000)::double precision / 1000000,
      case when c.dono_id is not null then j.jogos_temporada end) as ovr
    from public.jogadores j left join public.clubes c on c.id = j.clube_id where j.liga_id = p_liga
  )
  update public.jogadores j set
    idade = least(45, j.idade + 1),
    overall = n.ovr,
    potencial = greatest(j.potencial, n.ovr),
    -- (Preco Base, valor e salario saem no fim, com a vitrine do clube novo e o momento da temporada nova)
    -- Reputacao anda com o desempenho (reputacaoNaVirada; jogos da temporada que terminou, antes de zerar)
    reputacao = public.reputacao_na_virada(coalesce(j.reputacao, public.reputacao_pelo_ovr(j.overall)), n.ovr, least(45, j.idade + 1), j.jogos_temporada),
    vai_aposentar = false,
    legado_escolha = null,
    temporadas_no_clube = j.temporadas_no_clube + case when j.clube_id is not null then 1 else 0 end,
    jogos_temporada = 0,
    -- Temporada nova: energia cheia, lesoes curadas, cartoes e suspensoes zerados
    energia = 100,
    lesao_rodadas = 0,
    suspenso_rodadas = 0,
    cartoes_amarelos = 0,
    cartoes_copas = '{}'::jsonb
  from novo n where n.id = j.id;

  -- Acesso e rebaixamento: quem cai troca de divisao e de vaga com quem sobe
  set constraints public.clubes_vaga_unica deferred;
  foreach v_cima in array array['A', 'B'] loop
    v_baixo := case v_cima when 'A' then 'B' else 'C' end;
    for v_i in 0 .. least(jsonb_array_length(v_res -> v_cima -> 'caem'), jsonb_array_length(v_res -> v_baixo -> 'sobem')) - 1 loop
      select * into v_desce from public.clubes where id = (v_res -> v_cima -> 'caem' ->> v_i)::uuid for update;
      select * into v_sobe from public.clubes where id = (v_res -> v_baixo -> 'sobem' ->> v_i)::uuid for update;
      update public.clubes set divisao = v_sobe.divisao, vaga = v_sobe.vaga where id = v_desce.id;
      update public.clubes set divisao = v_desce.divisao, vaga = v_desce.vaga where id = v_sobe.id;
    end loop;
  end loop;
  set constraints public.clubes_vaga_unica immediate;

  -- Temporada nova: a moral de todos volta ao normal (70; revisao de 2026-12-25); o castigo da Serie D vem depois
  update public.clubes set moral = 70 where liga_id = p_liga;

  -- Serie D: ficam na C; o clube de tecnico perde 30% do caixa positivo e a moral cai para 30
  for v_clube in
    select c.* from public.clubes c
    where c.id in (select (jsonb_array_elements_text(v_res -> 'C' -> 'serieD'))::uuid) and c.dono_id is not null
    for update
  loop
    v_multa := case when v_clube.caixa > 0 then (round(v_clube.caixa * 0.3 / 50000) * 50000)::bigint else 0 end;
    update public.clubes set caixa = caixa - v_multa, moral = 30 where id = v_clube.id;
    if v_multa > 0 then
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_clube.id, v_liga.temporada_atual, null, 'castigo', 'Castigo da Série D (30% do caixa)', -v_multa);
    end if;
  end loop;

  -- Base da IA (jovensDaBaseIA em virada.ts): cada clube da IA sobe 2 garotos de 17-18 anos na posicao
  -- mais longe do elenco ideal, OVR pela divisao nova (C 48-56, B 52-60, A 56-64) e Potencial +12 a +22 (max 92);
  -- clube com 28 ou mais nao sobe ninguem.
  for v_ia in
    select c.id, c.divisao from public.clubes c where c.liga_id = p_liga and c.dono_id is null and c.divisao <> 'X' order by c.divisao, c.vaga
  loop
    for v_i in 0..1 loop
      exit when (select count(*) from public.jogadores where clube_id = v_ia.id) >= 28;
      perform public.base_ia_subir(p_liga, v_ia.id, v_ia.divisao, v_liga.seed, v_liga.temporada_atual, v_i);
    end loop;
  end loop;

  -- A IA completa os elencos com os livres (como no fim do Mercado: A, depois B, depois C)
  for v_ia in
    select c.id from public.clubes c
    where c.liga_id = p_liga and c.dono_id is null and c.divisao <> 'X'
    order by case c.divisao when 'A' then 0 when 'B' then 1 else 2 end, c.vaga
  loop
    while (select count(*) from public.jogadores where clube_id = v_ia.id) < 18 loop
      v_jog := public.mercado_escolher(p_liga, v_ia.id, 'melhor', true);
      exit when v_jog is null;
      update public.jogadores set clube_id = v_ia.id where id = v_jog;
    end loop;
  end loop;

  -- Preco da temporada nova (precificarNaTemporada em precoJogador.ts): momento novo (90 a 112), reputacao ja
  -- andada e vitrine do clube em que cada um esta agora; OVR e idade ja sao os novos.
  update public.jogadores j set
    momento = 90 + (abs(hashtext(v_liga.seed::text || ':momento:' || (v_liga.temporada_atual + 1) || ':' || j.id::text)::bigint) % 23)::integer,
    vitrine = public.preco_fator_vitrine(c.divisao)
  from public.jogadores j2 left join public.clubes c on c.id = j2.clube_id
  where j2.id = j.id and j.liga_id = p_liga;
  update public.jogadores set
    preco_base = public.preco_do_jogador(overall, idade, reputacao, vitrine, momento),
    valor_mercado = public.preco_do_jogador(overall, idade, reputacao, vitrine, momento),
    salario = public.salario_do_jogador(overall, idade, reputacao)
  where liga_id = p_liga;

  update public.clubes set pronto_temporada = null where liga_id = p_liga;
  update public.ligas set temporada_atual = temporada_atual + 1, rodada_atual = 0, status = 'temporada',
    config = config - 'noticia' where id = p_liga;
  perform public.temporada_gerar_calendario(p_liga);
  return v_liga.temporada_atual + 1;
end;
$$;

-- ---------------------------------------------------------------------
-- 11i. SALA DA RODADA: "HORA MARCADA PARA TODOS" (decisao do dono em 2026-12-19)
-- ---------------------------------------------------------------------
-- A rodada so comeca quando todos os tecnicos com jogo nela clicam em "Estou pronto" (como a Sala
-- do Mercado): os jogos correm ao mesmo tempo, com contagem 3, 2, 1 igual para todos. Se alguem
-- sumir, o criador comeca sem quem falta depois de 1 minuto de sala aberta. Tabelas novas (e nao
-- colunas em ligas) porque a view ligas_resumo usa l.* e quebraria no create or replace.
create table if not exists public.rodadas_sala (
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  aberta_em timestamptz not null default now(),
  comeca_em timestamptz,
  primary key (liga_id, temporada, rodada)
);
create table if not exists public.rodada_prontos (
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  pronto_em timestamptz not null default now(),
  primary key (liga_id, temporada, rodada, clube_id)
);
alter table public.rodadas_sala enable row level security;
alter table public.rodada_prontos enable row level security;

-- A sala abre sozinha quando a liga muda de rodada (calendario novo, rodada fechada ou virada).
create or replace function public.rodada_sala_abrir()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'temporada' and new.rodada_atual > 0 then
    insert into public.rodadas_sala (liga_id, temporada, rodada)
    values (new.id, new.temporada_atual, new.rodada_atual)
    on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists ligas_abre_sala_da_rodada on public.ligas;
create trigger ligas_abre_sala_da_rodada
  after update of rodada_atual, temporada_atual, status on public.ligas
  for each row execute function public.rodada_sala_abrir();

-- Clubes de tecnico que ainda tem jogo para jogar na rodada atual (quem a sala espera).
create or replace function public.rodada_tecnicos_pendentes(p_liga uuid)
returns table (clube_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select distinct c.id
  from public.ligas l
  join public.partidas p on p.liga_id = l.id and p.temporada = l.temporada_atual
    and p.rodada = l.rodada_atual and p.status <> 'encerrada'
  join public.clubes c on c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null
  where l.id = p_liga and l.status = 'temporada';
$$;

-- A rodada ja comecou? Sala sem linha (rodada aberta antes desta regra existir) conta como comecada.
create or replace function public.rodada_comecou(p_liga uuid, p_temporada integer, p_rodada integer)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select s.comeca_em is not null and s.comeca_em <= clock_timestamp()
    from public.rodadas_sala s
    where s.liga_id = p_liga and s.temporada = p_temporada and s.rodada = p_rodada
  ), true);
$$;

-- Marca a hora de comecar: contagem de 4 s quando ha mais de um tecnico; sozinho, na hora.
create or replace function public.rodada_marcar_inicio(p_liga public.ligas)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_espera interval := case when (select count(*) from public.rodada_tecnicos_pendentes(p_liga.id)) > 1
    then interval '4 seconds' else interval '0 seconds' end;
begin
  update public.rodadas_sala set comeca_em = clock_timestamp() + v_espera
  where liga_id = p_liga.id and temporada = p_liga.temporada_atual and rodada = p_liga.rodada_atual
    and comeca_em is null;
end;
$$;

-- "Estou pronto" (ou desfaz) na Sala da Rodada. Com todos prontos, a rodada comeca.
create or replace function public.marcar_pronto_rodada(p_liga uuid, p_pronto boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_clube uuid;
  v_sala public.rodadas_sala;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  select id into v_clube from public.clubes where liga_id = p_liga and dono_id = v_uid;
  if v_uid is null or v_liga.id is null or v_clube is null then
    raise exception 'Você não comanda um clube nesta liga.';
  end if;
  if v_liga.status <> 'temporada' or v_liga.rodada_atual < 1 then
    raise exception 'Não há rodada aberta agora.';
  end if;
  if not exists (select 1 from public.rodada_tecnicos_pendentes(p_liga) t where t.clube_id = v_clube) then
    raise exception 'Seu clube não tem jogo para jogar nesta rodada.';
  end if;
  insert into public.rodadas_sala (liga_id, temporada, rodada)
  values (p_liga, v_liga.temporada_atual, v_liga.rodada_atual)
  on conflict do nothing;
  select * into v_sala from public.rodadas_sala
  where liga_id = p_liga and temporada = v_liga.temporada_atual and rodada = v_liga.rodada_atual;
  if v_sala.comeca_em is not null then
    if coalesce(p_pronto, false) then
      return;
    end if;
    raise exception 'A rodada já começou.';
  end if;
  if coalesce(p_pronto, false) then
    insert into public.rodada_prontos (liga_id, temporada, rodada, clube_id)
    values (p_liga, v_liga.temporada_atual, v_liga.rodada_atual, v_clube)
    on conflict do nothing;
  else
    delete from public.rodada_prontos
    where liga_id = p_liga and temporada = v_liga.temporada_atual and rodada = v_liga.rodada_atual
      and clube_id = v_clube;
  end if;
  if not exists (
    select 1 from public.rodada_tecnicos_pendentes(p_liga) t
    where not exists (
      select 1 from public.rodada_prontos r
      where r.liga_id = p_liga and r.temporada = v_liga.temporada_atual and r.rodada = v_liga.rodada_atual
        and r.clube_id = t.clube_id
    )
  ) then
    perform public.rodada_marcar_inicio(v_liga);
  end if;
end;
$$;

-- Criador: alguem sumiu. Depois de 1 minuto de sala aberta, comeca a rodada sem quem falta.
create or replace function public.comecar_rodada_sem_quem_falta(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_liga public.ligas;
  v_sala public.rodadas_sala;
  v_meu uuid;
begin
  select * into v_liga from public.ligas where id = p_liga for update;
  if v_uid is null or v_liga.id is null then
    raise exception 'Liga não encontrada.';
  end if;
  if v_liga.criador_id <> v_uid then
    raise exception 'Só o criador da liga começa a rodada sem quem falta.';
  end if;
  if v_liga.status <> 'temporada' or v_liga.rodada_atual < 1 then
    raise exception 'Não há rodada aberta agora.';
  end if;
  select * into v_sala from public.rodadas_sala
  where liga_id = p_liga and temporada = v_liga.temporada_atual and rodada = v_liga.rodada_atual;
  if v_sala.liga_id is null or v_sala.comeca_em is not null then
    raise exception 'A rodada já começou.';
  end if;
  select t.clube_id into v_meu from public.rodada_tecnicos_pendentes(p_liga) t
  join public.clubes c on c.id = t.clube_id where c.dono_id = v_uid;
  if v_meu is not null and not exists (
    select 1 from public.rodada_prontos r
    where r.liga_id = p_liga and r.temporada = v_liga.temporada_atual and r.rodada = v_liga.rodada_atual
      and r.clube_id = v_meu
  ) then
    raise exception 'Clique em "Estou pronto" antes de começar sem quem falta.';
  end if;
  if clock_timestamp() < v_sala.aberta_em + interval '60 seconds' then
    raise exception 'Espere pelo menos 1 minuto de Sala aberta antes de começar sem quem falta.';
  end if;
  perform public.rodada_marcar_inicio(v_liga);
end;
$$;

-- Foto da Sala da Rodada para a tela: hora do banco, quem a sala espera e quem ja esta pronto.
create or replace function public.sala_da_rodada(p_liga uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'temporada', l.temporada_atual,
    'rodada', l.rodada_atual,
    'agora', clock_timestamp(),
    'abertaEm', s.aberta_em,
    'comecaEm', s.comeca_em,
    'comecou', public.rodada_comecou(l.id, l.temporada_atual, l.rodada_atual),
    'pendentes', coalesce((select jsonb_agg(t.clube_id) from public.rodada_tecnicos_pendentes(l.id) t), '[]'::jsonb),
    'prontos', coalesce((select jsonb_agg(r.clube_id order by r.pronto_em) from public.rodada_prontos r
      where r.liga_id = l.id and r.temporada = l.temporada_atual and r.rodada = l.rodada_atual), '[]'::jsonb)
  ) end
  from public.ligas l
  left join public.rodadas_sala s on s.liga_id = l.id and s.temporada = l.temporada_atual and s.rodada = l.rodada_atual
  where l.id = p_liga;
$$;

-- ---------------------------------------------------------------------
-- 11j. PARTIDA AO VIVO ENTRE AMIGOS (pedido do dono em 2026-12-19; regras puras em
--      src/lib/motor/sincronia.ts, que fazem a MESMA conta)
-- ---------------------------------------------------------------------
-- Os dois navegadores rodam o mesmo motor (deterministico): o banco so guarda as ordens de cada
-- tecnico com o passo em que valem e a "fronteira" de cada lado (ate que passo ele ja mandou tudo).
-- Ordem nova vale no passo seguinte a fronteira de quem manda; ninguem joga o passo k antes das
-- duas fronteiras chegarem em k. Quem some vira "ausente" (o Auxiliar assume) e pode voltar.
-- As escolhas do duelo de penalti so aparecem para o outro depois que os dois fecharam o passo.
-- Tabelas sem policy de leitura: tudo passa pelas funcoes abaixo.
create table if not exists public.partidas_ao_vivo (
  partida_id uuid primary key references public.partidas (id) on delete cascade,
  liga_id uuid not null references public.ligas (id) on delete cascade,
  fronteira_mandante integer not null default -1,
  fronteira_visitante integer not null default -1,
  ausente_mandante boolean not null default false,
  ausente_visitante boolean not null default false,
  versao_mandante text,
  versao_visitante text,
  sinal_mandante timestamptz,
  sinal_visitante timestamptz,
  fechou_mandante timestamptz,
  fechou_visitante timestamptz,
  criado_em timestamptz not null default now(),
  constraint partidas_ao_vivo_fronteiras check (fronteira_mandante between -1 and 2000 and fronteira_visitante between -1 and 2000)
);
create table if not exists public.partida_comandos (
  id bigint generated always as identity primary key,
  partida_id uuid not null references public.partidas (id) on delete cascade,
  lado smallint not null,
  passo integer not null,
  comando jsonb not null,
  criado_em timestamptz not null default now(),
  constraint partida_comandos_lado_valido check (lado in (0, 1)),
  constraint partida_comandos_passo_valido check (passo between 0 and 2000),
  constraint partida_comandos_forma check (jsonb_typeof(comando) = 'object' and octet_length(comando::text) <= 2000)
);
create index if not exists partida_comandos_passo_idx on public.partida_comandos (partida_id, passo);
alter table public.partidas_ao_vivo enable row level security;
alter table public.partida_comandos enable row level security;

-- Lado de quem pede no jogo (0 = mandante, 1 = visitante; null = nao e tecnico do jogo).
create or replace function public.ao_vivo_lado(p_partida public.partidas)
returns smallint
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then null
    when (select dono_id from public.clubes where id = p_partida.mandante_id) = auth.uid() then 0::smallint
    when (select dono_id from public.clubes where id = p_partida.visitante_id) = auth.uid() then 1::smallint
  end;
$$;

-- Foto do jogo para quem pergunta: fronteiras, ausentes, versoes, tempo sem sinal e as ordens a
-- partir de um passo (as secretas do outro so quando o passo ja foi fechado pelos dois).
create or replace function public.ao_vivo_foto(v public.partidas_ao_vivo, p_lado smallint, p_desde integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'fronteiras', jsonb_build_array(v.fronteira_mandante, v.fronteira_visitante),
    'ausentes', jsonb_build_array(v.ausente_mandante, v.ausente_visitante),
    'versoes', jsonb_build_array(v.versao_mandante, v.versao_visitante),
    'semSinal', jsonb_build_array(extract(epoch from clock_timestamp() - v.sinal_mandante), extract(epoch from clock_timestamp() - v.sinal_visitante)),
    'parado', jsonb_build_array(extract(epoch from clock_timestamp() - v.fechou_mandante), extract(epoch from clock_timestamp() - v.fechou_visitante)),
    'comandos', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'lado', c.lado, 'passo', c.passo, 'comando', c.comando) order by c.id)
      from public.partida_comandos c
      where c.partida_id = v.partida_id and c.passo >= greatest(coalesce(p_desde, 0), 0)
        and (c.lado = p_lado
          or (c.comando ->> 'tipo') not in ('penalti_batedor', 'penalti_goleiro')
          or c.passo <= least(
            case when v.ausente_mandante then 2147483647 else v.fronteira_mandante end,
            case when v.ausente_visitante then 2147483647 else v.fronteira_visitante end))
    ), '[]'::jsonb)
  );
$$;

-- Entrar (ou voltar) no jogo ao vivo. Quem estava ausente retoma o comando a partir do passo em
-- que o outro esta (o que passou foi do Auxiliar).
create or replace function public.ao_vivo_entrar(p_partida uuid, p_versao text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_liga public.ligas;
  v_lado smallint;
  v public.partidas_ao_vivo;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida for update;
  if v_p.id is null then
    raise exception 'Jogo não encontrado.';
  end if;
  v_lado := public.ao_vivo_lado(v_p);
  if v_lado is null then
    raise exception 'Só os técnicos do jogo entram em campo.';
  end if;
  if exists (select 1 from public.clubes where id in (v_p.mandante_id, v_p.visitante_id) and dono_id is null) then
    raise exception 'O jogo ao vivo sincronizado é só entre dois técnicos.';
  end if;
  if v_p.status = 'encerrada' then
    raise exception 'Este jogo já terminou.';
  end if;
  select * into v_liga from public.ligas where id = v_p.liga_id;
  if v_liga.status <> 'temporada' or v_p.temporada <> v_liga.temporada_atual or v_p.rodada <> v_liga.rodada_atual then
    raise exception 'Este jogo não é da rodada atual.';
  end if;
  if not public.rodada_comecou(v_p.liga_id, v_p.temporada, v_p.rodada) then
    raise exception 'A rodada ainda não começou: todos clicam em "Estou pronto" na Sala da Rodada.';
  end if;
  insert into public.partidas_ao_vivo (partida_id, liga_id) values (p_partida, v_p.liga_id) on conflict do nothing;
  select * into v from public.partidas_ao_vivo where partida_id = p_partida for update;
  if v_lado = 0 then
    update public.partidas_ao_vivo set
      versao_mandante = left(coalesce(p_versao, ''), 60),
      sinal_mandante = clock_timestamp(),
      fronteira_mandante = case when ausente_mandante then greatest(fronteira_mandante, fronteira_visitante) else fronteira_mandante end,
      ausente_mandante = false
    where partida_id = p_partida returning * into v;
  else
    update public.partidas_ao_vivo set
      versao_visitante = left(coalesce(p_versao, ''), 60),
      sinal_visitante = clock_timestamp(),
      fronteira_visitante = case when ausente_visitante then greatest(fronteira_visitante, fronteira_mandante) else fronteira_visitante end,
      ausente_visitante = false
    where partida_id = p_partida returning * into v;
  end if;
  return public.ao_vivo_foto(v, v_lado, 0) || jsonb_build_object('lado', v_lado);
end;
$$;

-- Conversa do navegador com o banco: manda as ordens novas (valem no passo seguinte a fronteira),
-- fecha a fronteira (p_selar, um passo por vez) e devolve a foto a partir de p_desde. Sem ordens e
-- sem fechar, e so o sinal de vida.
create or replace function public.ao_vivo_sincronizar(p_partida uuid, p_comandos jsonb, p_selar integer, p_desde integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_lado smallint;
  v public.partidas_ao_vivo;
  v_fronteira integer;
  v_item jsonb;
  v_qtd integer;
  v_passo integer := null;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida;
  v_lado := case when v_p.id is null then null else public.ao_vivo_lado(v_p) end;
  if v_lado is null then
    raise exception 'Só os técnicos do jogo entram em campo.';
  end if;
  select * into v from public.partidas_ao_vivo where partida_id = p_partida for update;
  if v.partida_id is null then
    raise exception 'Entre em campo antes de mandar ordens.';
  end if;
  if (v_lado = 0 and v.ausente_mandante) or (v_lado = 1 and v.ausente_visitante) then
    raise exception 'O Auxiliar assumiu o seu time: entre de novo no jogo para voltar ao comando.';
  end if;
  v_fronteira := case when v_lado = 0 then v.fronteira_mandante else v.fronteira_visitante end;
  if jsonb_typeof(coalesce(p_comandos, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_comandos, '[]'::jsonb)) > 10 then
    raise exception 'Ordens inválidas.';
  end if;
  if jsonb_array_length(coalesce(p_comandos, '[]'::jsonb)) > 0 then
    if v_p.status = 'encerrada' then
      raise exception 'Este jogo já terminou.';
    end if;
    v_passo := v_fronteira + 1;
    select count(*) into v_qtd from public.partida_comandos where partida_id = p_partida and lado = v_lado and passo = v_passo;
    if v_qtd + jsonb_array_length(p_comandos) > 20 then
      raise exception 'Ordens demais no mesmo lance.';
    end if;
    for v_item in select * from jsonb_array_elements(p_comandos) loop
      if jsonb_typeof(v_item) <> 'object' or octet_length(v_item::text) > 2000
         or coalesce(v_item ->> 'tipo', '') not in ('substituir', 'tatica', 'plano', 'carta', 'prelecao', 'penalti_batedor', 'penalti_goleiro',
           'ordem_penaltis', 'mind_game', 'trocar_posicao', 'batedores', 'marcacao_individual', 'apagao')
         or jsonb_typeof(v_item -> 'time') is distinct from 'number' or (v_item ->> 'time')::numeric <> v_lado then
        raise exception 'Ordem inválida.';
      end if;
      insert into public.partida_comandos (partida_id, lado, passo, comando) values (p_partida, v_lado, v_passo, v_item);
    end loop;
  end if;
  if p_selar is not null then
    if p_selar > v_fronteira + 1 then
      raise exception 'Lance fora de ordem.';
    end if;
    if p_selar > v_fronteira then
      if v_lado = 0 then
        update public.partidas_ao_vivo set fronteira_mandante = p_selar, fechou_mandante = clock_timestamp() where partida_id = p_partida;
      else
        update public.partidas_ao_vivo set fronteira_visitante = p_selar, fechou_visitante = clock_timestamp() where partida_id = p_partida;
      end if;
    end if;
  end if;
  if v_lado = 0 then
    update public.partidas_ao_vivo set sinal_mandante = clock_timestamp() where partida_id = p_partida returning * into v;
  else
    update public.partidas_ao_vivo set sinal_visitante = clock_timestamp() where partida_id = p_partida returning * into v;
  end if;
  return public.ao_vivo_foto(v, v_lado, p_desde) || jsonb_build_object('lado', v_lado, 'passoDosComandos', v_passo);
end;
$$;

-- O outro sumiu (45 s sem sinal) ou esta parado ha 90 s no mesmo lance enquanto voce espera: o
-- Auxiliar assume o time dele e o jogo segue. Ele volta ao comando com ao_vivo_entrar.
create or replace function public.ao_vivo_assumir_ausente(p_partida uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_lado smallint;
  v public.partidas_ao_vivo;
  v_sinal timestamptz;
  v_dele integer;
  v_minha integer;
  v_fechei timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida;
  v_lado := case when v_p.id is null then null else public.ao_vivo_lado(v_p) end;
  if v_lado is null then
    raise exception 'Só os técnicos do jogo entram em campo.';
  end if;
  select * into v from public.partidas_ao_vivo where partida_id = p_partida for update;
  if v.partida_id is null then
    raise exception 'Entre em campo antes de mandar ordens.';
  end if;
  if (v_lado = 0 and v.ausente_visitante) or (v_lado = 1 and v.ausente_mandante) then
    return public.ao_vivo_foto(v, v_lado, 2147483647) || jsonb_build_object('lado', v_lado);
  end if;
  if v_lado = 0 then
    v_sinal := v.sinal_visitante; v_dele := v.fronteira_visitante; v_minha := v.fronteira_mandante; v_fechei := v.fechou_mandante;
  else
    v_sinal := v.sinal_mandante; v_dele := v.fronteira_mandante; v_minha := v.fronteira_visitante; v_fechei := v.fechou_visitante;
  end if;
  if not (
    coalesce(v_sinal, v.criado_em) < clock_timestamp() - interval '45 seconds'
    or (v_minha > v_dele and v_fechei < clock_timestamp() - interval '90 seconds')
  ) then
    raise exception 'O outro técnico ainda está no jogo.';
  end if;
  -- Ordens dele que ainda nao valiam (passo nao fechado) caem: o Auxiliar comanda dali em diante
  delete from public.partida_comandos where partida_id = p_partida and lado = 1 - v_lado and passo > v_dele;
  if v_lado = 0 then
    update public.partidas_ao_vivo set ausente_visitante = true where partida_id = p_partida returning * into v;
  else
    update public.partidas_ao_vivo set ausente_mandante = true where partida_id = p_partida returning * into v;
  end if;
  return public.ao_vivo_foto(v, v_lado, 2147483647) || jsonb_build_object('lado', v_lado);
end;
$$;

-- ---------------------------------------------------------------------
-- 11k. MERCADO DURANTE E ENTRE TEMPORADAS (Marco 6, proposta de Claude para o dono conferir; regras
--      puras em src/lib/mercadoAberto.ts, que fazem a MESMA conta)
--  * Janela: temporada em andamento ou entre temporadas; fecha enquanto a bola rola.
--  * Livres pelo Preco Base; clube da IA vende por 125% (se continuar completo); vender para a IA
--    rende 80% (compra o clube da IA da divisao com menos gente na posicao, que tenha caixa).
--  * Multa rescisoria 2,5x o valor de mercado; renovar (salario +30%) protege ate o fim da temporada.
--  * Trocas diretas entre amigos (ate 5 de cada lado + dinheiro).
--  * Peneira da Base: 1 por temporada, 3 cartas de jovens de 17 a 19 anos, escolhe 1.
-- ---------------------------------------------------------------------
alter table public.jogadores add column if not exists protegido_temporada integer;
alter table public.peneiras_base add column if not exists nivel text not null default 'basica';

-- Clube do tecnico na liga (erro se nao tiver)
create or replace function public.mercado_aberto_meu_clube(p_liga uuid)
returns public.clubes
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.clubes;
begin
  select * into v from public.clubes where liga_id = p_liga and dono_id = auth.uid() and auth.uid() is not null for update;
  if v.id is null then
    raise exception 'Só técnicos com clube compram e vendem.';
  end if;
  return v;
end;
$$;

-- A janela do Mercado: temporada (fora da hora do jogo) ou entre temporadas
create or replace function public.mercado_aberto_janela(p_liga uuid)
returns public.ligas
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.ligas;
begin
  select * into v from public.ligas where id = p_liga;
  if v.status not in ('temporada', 'mata_mata', 'entre_temporadas') then
    raise exception 'O Mercado durante a temporada abre depois do Mercado Inicial.';
  end if;
  if v.status <> 'entre_temporadas' and public.rodada_comecou(v.id, v.temporada_atual, v.rodada_atual)
     and exists (select 1 from public.partidas p
                 where p.liga_id = v.id and p.temporada = v.temporada_atual and p.rodada = v.rodada_atual and p.status <> 'encerrada'
                   and exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null)) then
    raise exception 'O Mercado fecha enquanto a bola rola: volte quando a rodada terminar.';
  end if;
  return v;
end;
$$;

-- O elenco continua com 18 e os minimos depois de sair p_saem e entrar p_entram (elencoContinuaCompleto)
create or replace function public.mercado_aberto_continua_completo(p_clube uuid, p_saem uuid[], p_entram uuid[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with depois as (
    select j.posicao from public.jogadores j where j.clube_id = p_clube and not (j.id = any (coalesce(p_saem, '{}')))
    union all
    select j.posicao from public.jogadores j where j.id = any (coalesce(p_entram, '{}'))
  )
  select (select count(*) from depois) >= 18
    and not exists (
      select 1 from (values ('GOL', 2), ('ZAG', 3), ('LAT', 2), ('VOL', 2), ('MEI', 2), ('ATA', 2)) as m(pos, minimo)
      where (select count(*) from depois d where d.posicao = m.pos) < m.minimo
    );
$$;

-- Negociacao no Mercado Aberto (Fase 2, 2026-12-27; src/lib/negociacao.ts faz as MESMAS contas, todas em
-- inteiros): pedido da IA pela carencia do elenco, proposta e contraproposta, pechincha no d100, craque que
-- recusa clube pequeno ou pede salario dobrado, lesionado e livre encalhado mais baratos, trava contra revenda.
alter table public.jogadores add column if not exists rodadas_livre smallint not null default 0;
alter table public.jogadores add column if not exists trava_revenda smallint not null default 0;
alter table public.jogadores drop constraint if exists jogadores_negociacao_valida;
alter table public.jogadores add constraint jogadores_negociacao_valida check (rodadas_livre >= 0 and trava_revenda >= 0);

-- Propostas e pechincha de cada tecnico por jogador e por rodada (so as funcoes leem e gravam)
create table if not exists public.negociacoes (
  clube_id uuid not null references public.clubes (id) on delete cascade,
  jogador_id uuid not null references public.jogadores (id) on delete cascade,
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  tentativas smallint not null default 0,
  pechincha smallint,
  dado smallint,
  primary key (clube_id, jogador_id, temporada, rodada),
  constraint negociacoes_valida check (tentativas between 0 and 10 and (pechincha is null or pechincha in (88, 95, 100, 110))
    and (dado is null or dado between 1 and 100))
);
alter table public.negociacoes enable row level security;
revoke all on public.negociacoes from anon, authenticated;

-- Quem troca de clube (ou fica livre) recomeca a contagem do encalhado
create or replace function public.jogadores_zerar_livre()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.clube_id is distinct from old.clube_id then
    new.rodadas_livre := 0;
  end if;
  return new;
end;
$$;
drop trigger if exists jogadores_zerar_livre on public.jogadores;
create trigger jogadores_zerar_livre before update of clube_id on public.jogadores
  for each row execute function public.jogadores_zerar_livre();

-- Preco x 3 porcentagens, em multiplos de $ 50 mil (minimo $ 50 mil)
create or replace function public.negociacao_aplicar(p_preco bigint, p1 integer, p2 integer, p3 integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  select greatest(50000, (round(p_preco::numeric * p1 * p2 * p3 / 50000000000) * 50000)::bigint);
$$;

-- O Negociador paga 95% (precoCompraDireta)
create or replace function public.negociacao_negociador(p_preco bigint, p_arquetipo text)
returns bigint
language sql
immutable
set search_path = public
as $$
  select case when p_arquetipo = 'negociador' then (round(p_preco * 0.95 / 50000.0) * 50000)::bigint else p_preco end;
$$;

create or replace function public.negociacao_desconto_lesao(p_rodadas integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when coalesce(p_rodadas, 0) > 0 then least(40, 10 + 5 * p_rodadas) else 0 end;
$$;

create or replace function public.negociacao_desconto_encalhado(p_rodadas integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when coalesce(p_rodadas, 0) >= 3 then least(30, 4 * (p_rodadas - 2)) else 0 end;
$$;

-- Onde o jogador esta no elenco do clube da IA (situacaoNaIA)
create or replace function public.negociacao_situacao(p_jogador uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  with eu as (select * from public.jogadores where id = p_jogador),
  mesma as (
    select j.id, (row_number() over (order by j.overall desc, j.id::text collate "C") - 1)::integer as lugar, count(*) over ()::integer as n
    from public.jogadores j, eu
    where j.clube_id = eu.clube_id and j.posicao = eu.posicao
  )
  select case
    when m.n - 1 <= (case eu.posicao when 'ZAG' then 3 else 2 end) then 'carenciaForte'
    when m.lugar = 0 then 'carencia'
    when m.n > (case eu.posicao when 'GOL' then 3 when 'ZAG' then 5 else 4 end)
      and (eu.idade >= 31 or m.lugar >= (case eu.posicao when 'ZAG' then 3 else 2 end)) then 'sobra'
    else 'normal' end
  from eu join mesma m on m.id = eu.id;
$$;

-- % do Preco Base que a IA pede (fatorDoPedido): a faixa da situacao e o momento decide onde nela
create or replace function public.negociacao_fator_pedido(p_situacao text, p_momento integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select f.de + round((f.ate - f.de) * (least(112, greatest(90, coalesce(p_momento, 100))) - 90) / 22.0)::integer
  from (select case p_situacao when 'carenciaForte' then 200 when 'carencia' then 150 when 'sobra' then 80 else 120 end as de,
               case p_situacao when 'carenciaForte' then 250 when 'carencia' then 200 when 'sobra' then 98 else 150 end as ate) f;
$$;

-- Quanto o tecnico paga agora pelo jogador: livre (DM e encalhado) ou do clube da IA (pedido, DM, pechincha)
create or replace function public.negociacao_pedido(p_jogador uuid, p_comprador uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_arquetipo text;
  v_pechincha integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  select * into v_liga from public.ligas where id = v_jog.liga_id;
  select arquetipo into v_arquetipo from public.clubes where id = p_comprador;
  if v_jog.clube_id is null then
    return public.negociacao_negociador(public.negociacao_aplicar(v_jog.preco_base, 100 - public.negociacao_desconto_lesao(v_jog.lesao_rodadas),
      100 - public.negociacao_desconto_encalhado(v_jog.rodadas_livre), 100), v_arquetipo);
  end if;
  select n.pechincha into v_pechincha from public.negociacoes n
  where n.clube_id = p_comprador and n.jogador_id = p_jogador and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual;
  return public.negociacao_negociador(public.negociacao_aplicar(v_jog.preco_base,
    public.negociacao_fator_pedido(public.negociacao_situacao(p_jogador), v_jog.momento),
    100 - public.negociacao_desconto_lesao(v_jog.lesao_rodadas), coalesce(v_pechincha, 100)), v_arquetipo);
end;
$$;

-- A menor proposta que a IA aceita (minimoAceito): 4% a 10% abaixo do pedido, pelo momento
create or replace function public.negociacao_minimo(p_pedido bigint, p_momento integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  select public.negociacao_aplicar(p_pedido, 100 - (4 + least(112, greatest(90, coalesce(p_momento, 100))) % 7), 100, 100);
$$;

-- Craque de clube da Serie A da IA olha a divisao de quem compra (exigenciaDaEstrela)
create or replace function public.negociacao_estrela(p_reputacao integer, p_div_vendedor text, p_div_comprador text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_div_vendedor is distinct from 'A' then 'normal'
    when p_reputacao - (case p_div_comprador when 'A' then 3 when 'B' then 2 else 1 end) >= 3 then 'recusa'
    when p_reputacao - (case p_div_comprador when 'A' then 3 when 'B' then 2 else 1 end) >= 2 then 'salarioDobrado'
    else 'normal' end;
$$;

-- Conferencias de toda compra no Mercado Aberto (livre ou da IA): devolve a exigencia do craque
create or replace function public.negociacao_conferir(p_jogador uuid, p_clube uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_clube public.clubes;
  v_dono public.clubes;
  v_exige text;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  select * into v_clube from public.clubes where id = p_clube;
  if v_jog.clube_id is not null then
    select * into v_dono from public.clubes where id = v_jog.clube_id for update;
    if v_dono.dono_id is not null then
      raise exception 'Este jogador não está à venda aqui.';
    end if;
  end if;
  if exists (select 1 from public.leiloes_divida where jogador_id = p_jogador and status = 'aberto') then
    raise exception 'Este jogador está no Leilão da Dívida: só sai por lá.';
  end if;
  if v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: o banco não deixa comprar.';
  end if;
  if v_dono.id is not null and not public.mercado_aberto_continua_completo(v_dono.id, array[p_jogador], '{}') then
    raise exception 'O clube da IA não vende: ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  v_exige := public.negociacao_estrela(coalesce(v_jog.reputacao, public.reputacao_pelo_ovr(v_jog.overall)), v_dono.divisao, v_clube.divisao);
  if v_exige = 'recusa' then
    raise exception 'O craque não quer jogar nesta divisão: recusou a proposta.';
  end if;
  return v_exige;
end;
$$;

-- Fecha a compra: transfere, trava a revenda por 5 rodadas e dobra o salario do craque exigente
create or replace function public.negociacao_fechar(p_jogador uuid, p_clube uuid, p_preco bigint, p_exige text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_preco > (select caixa from public.clubes where id = p_clube) then
    raise exception 'Caixa insuficiente.';
  end if;
  perform public.mercado_transferir(p_jogador, p_clube, p_preco, 'compra');
  update public.jogadores set trava_revenda = 5,
    salario = case when p_exige = 'salarioDobrado' then salario * 2 else salario end
  where id = p_jogador;
  delete from public.negociacoes where jogador_id = p_jogador;
end;
$$;

-- Comprar um livre ou do clube da IA pelo preco de agora (negociacao_pedido)
create or replace function public.mercado_aberto_comprar(p_jogador uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_clube public.clubes;
  v_exige text;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null then
    raise exception 'Este jogador não está à venda aqui.';
  end if;
  perform public.mercado_aberto_janela(v_jog.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  v_exige := public.negociacao_conferir(p_jogador, v_clube.id);
  perform public.negociacao_fechar(p_jogador, v_clube.id, public.negociacao_pedido(p_jogador, v_clube.id), v_exige);
end;
$$;

-- Proposta por um jogador de clube da IA: aceita, contraproposta, recusa ou fechada (responderOferta)
create or replace function public.mercado_aberto_ofertar(p_jogador uuid, p_oferta bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_clube public.clubes;
  v_exige text;
  v_pedido bigint;
  v_minimo bigint;
  v_tentativas integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null then
    raise exception 'Este jogador não está à venda aqui.';
  end if;
  v_liga := public.mercado_aberto_janela(v_jog.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  if v_jog.clube_id is null then
    raise exception 'Proposta e pechincha valem para jogadores de clubes da IA.';
  end if;
  if p_oferta is null or p_oferta < 50000 or p_oferta > 5000000000 then
    raise exception 'Proposta inválida.';
  end if;
  v_exige := public.negociacao_conferir(p_jogador, v_clube.id);
  select coalesce(max(n.tentativas), 0) into v_tentativas from public.negociacoes n
  where n.clube_id = v_clube.id and n.jogador_id = p_jogador and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual;
  if v_tentativas >= 3 then
    return jsonb_build_object('resultado', 'fechada', 'tentativas', v_tentativas);
  end if;
  v_pedido := public.negociacao_pedido(p_jogador, v_clube.id);
  v_minimo := public.negociacao_minimo(v_pedido, v_jog.momento);
  if p_oferta >= v_minimo then
    perform public.negociacao_fechar(p_jogador, v_clube.id, p_oferta, v_exige);
    return jsonb_build_object('resultado', 'aceita', 'valor', p_oferta, 'tentativas', v_tentativas);
  end if;
  insert into public.negociacoes (clube_id, jogador_id, liga_id, temporada, rodada, tentativas)
  values (v_clube.id, p_jogador, v_liga.id, v_liga.temporada_atual, v_liga.rodada_atual, 1)
  on conflict (clube_id, jogador_id, temporada, rodada) do update set tentativas = public.negociacoes.tentativas + 1;
  if p_oferta * 100 >= v_pedido * 80 and v_clube.caixa >= v_minimo then
    return jsonb_build_object('resultado', 'contraproposta', 'tentativas', v_tentativas + 1,
      'valor', greatest(v_minimo, (round((p_oferta + v_pedido) / 2 / 50000.0) * 50000)::bigint));
  end if;
  return jsonb_build_object('resultado', 'recusa', 'tentativas', v_tentativas + 1);
end;
$$;

-- As conversas do meu clube nesta rodada (a tela mostra o pedido com a pechincha e as propostas que faltam)
create or replace function public.mercado_aberto_minhas_negociacoes(p_liga uuid)
returns table (jogador_id uuid, tentativas integer, pechincha integer, dado integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube uuid;
begin
  select * into v_liga from public.ligas where id = p_liga;
  select c.id into v_clube from public.clubes c where c.liga_id = p_liga and c.dono_id = auth.uid();
  return query select n.jogador_id, n.tentativas::integer, n.pechincha::integer, n.dado::integer from public.negociacoes n
    where n.clube_id = v_clube and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual;
end;
$$;

-- Pechinchar no d100 (1 vez por jogador e por rodada): 1-15 +10%, 16-60 nada, 61-90 -5%, 91-100 -12%
create or replace function public.mercado_aberto_pechinchar(p_jogador uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_clube public.clubes;
  v_dado integer;
  v_fator integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null then
    raise exception 'Este jogador não está à venda aqui.';
  end if;
  v_liga := public.mercado_aberto_janela(v_jog.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  if v_jog.clube_id is null then
    raise exception 'Proposta e pechincha valem para jogadores de clubes da IA.';
  end if;
  perform public.negociacao_conferir(p_jogador, v_clube.id);
  if exists (select 1 from public.negociacoes n where n.clube_id = v_clube.id and n.jogador_id = p_jogador
             and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual and n.pechincha is not null) then
    raise exception 'Você já pechinchou este jogador nesta rodada.';
  end if;
  v_dado := 1 + (abs(hashtext(v_liga.seed::text || ':pechincha:' || v_liga.temporada_atual || ':' || v_liga.rodada_atual || ':'
    || v_clube.id::text || ':' || p_jogador::text)::bigint) % 100)::integer;
  v_fator := case when v_dado <= 15 then 110 when v_dado <= 60 then 100 when v_dado <= 90 then 95 else 88 end;
  insert into public.negociacoes (clube_id, jogador_id, liga_id, temporada, rodada, pechincha, dado)
  values (v_clube.id, p_jogador, v_liga.id, v_liga.temporada_atual, v_liga.rodada_atual, v_fator, v_dado)
  on conflict (clube_id, jogador_id, temporada, rodada) do update set pechincha = excluded.pechincha, dado = excluded.dado;
  return jsonb_build_object('dado', v_dado, 'fator', v_fator, 'pedido', public.negociacao_pedido(p_jogador, v_clube.id));
end;
$$;

-- Vender para a IA (80% do Preco Base, menos o DM; trava de 5 rodadas para quem chegou pelo Mercado Aberto)
create or replace function public.mercado_aberto_vender(p_jogador uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_clube public.clubes;
  v_comprador uuid;
  v_preco bigint;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null then
    raise exception 'Este jogador não é do seu clube.';
  end if;
  perform public.mercado_aberto_janela(v_jog.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  if v_jog.clube_id is distinct from v_clube.id then
    raise exception 'Este jogador não é do seu clube.';
  end if;
  if v_jog.trava_revenda > 0 then
    raise exception 'Chegou há pouco pelo Mercado Aberto: só pode ser vendido para a IA depois de 5 rodadas.';
  end if;
  if not public.mercado_aberto_continua_completo(v_clube.id, array[p_jogador], '{}') then
    raise exception 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  -- 80% do Preco Base, menos o desconto do DM (vendaParaIA)
  v_preco := public.negociacao_aplicar(v_jog.preco_base, 80, 100 - public.negociacao_desconto_lesao(v_jog.lesao_rodadas), 100);
  select c.id into v_comprador
  from public.clubes c
  where c.liga_id = v_jog.liga_id and c.dono_id is null and c.divisao = v_clube.divisao and c.caixa >= v_preco
  order by (select count(*) from public.jogadores j where j.clube_id = c.id and j.posicao = v_jog.posicao),
           (select count(*) from public.jogadores j where j.clube_id = c.id),
           c.id::text
  limit 1;
  if v_comprador is null then
    raise exception 'Nenhum clube da IA da sua divisão tem caixa para essa compra agora.';
  end if;
  perform public.mercado_transferir(p_jogador, v_comprador, v_preco, 'venda');
  return v_comprador;
end;
$$;

-- Multa rescisoria: 2,5x o valor de mercado, a vista, para o dono do jogador
create or replace function public.mercado_aberto_multa(p_jogador uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_clube public.clubes;
  v_dono public.clubes;
  v_multa bigint;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null or v_jog.clube_id is null then
    raise exception 'A multa rescisória vale para jogadores de outros técnicos.';
  end if;
  v_liga := public.mercado_aberto_janela(v_jog.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  select * into v_dono from public.clubes where id = v_jog.clube_id for update;
  if v_dono.dono_id is null or v_dono.id = v_clube.id then
    raise exception 'A multa rescisória vale para jogadores de outros técnicos.';
  end if;
  if v_jog.protegido_temporada = v_liga.temporada_atual then
    raise exception 'Contrato renovado: este jogador está protegido da multa até o fim da temporada.';
  end if;
  if v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: o banco não deixa comprar.';
  end if;
  if not public.mercado_aberto_continua_completo(v_dono.id, array[p_jogador], '{}') then
    raise exception 'O elenco dele ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  v_multa := round(v_jog.valor_mercado * 2.5 / 50000.0) * 50000;
  if v_multa > v_clube.caixa then
    raise exception 'Caixa insuficiente.';
  end if;
  update public.jogadores set clube_id = v_clube.id, protegido_temporada = v_liga.temporada_atual where id = p_jogador;
  perform public.negocio_registrar(p_jogador, v_dono.id, v_clube.id, v_multa, 'multa');
  update public.clubes set caixa = caixa - v_multa where id = v_clube.id;
  update public.clubes set caixa = caixa + v_multa where id = v_dono.id;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor) values
    (v_liga.id, v_clube.id, v_liga.temporada_atual, v_liga.rodada_atual, 'multa_rescisoria', 'Multa rescisória paga: ' || v_jog.nome, -v_multa),
    (v_liga.id, v_dono.id, v_liga.temporada_atual, v_liga.rodada_atual, 'multa_rescisoria', 'Multa rescisória recebida: ' || v_jog.nome, v_multa);
  -- 11s: o sininho de quem perdeu o jogador
  perform public.aviso_do_clube(v_dono.id, 'multa', v_clube.nome || ' pagou a multa rescisória e levou ' || v_jog.nome || '.');
end;
$$;

-- Renovar o contrato: salario +30% e protegido da multa ate o fim da temporada
create or replace function public.mercado_aberto_renovar(p_jogador uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_clube public.clubes;
  v_luvas bigint;
  v_dif integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null then
    raise exception 'Este jogador não é do seu clube.';
  end if;
  select * into v_liga from public.ligas where id = v_jog.liga_id;
  if v_liga.status not in ('temporada', 'mata_mata', 'entre_temporadas') then
    raise exception 'O Mercado durante a temporada abre depois do Mercado Inicial.';
  end if;
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  if v_jog.clube_id is distinct from v_clube.id then
    raise exception 'Este jogador não é do seu clube.';
  end if;
  if public.liga_eh_copa(v_liga.id) then
    raise exception 'Na Copa Relâmpago não há renovação de contrato nem Peneira da Base.';
  end if;
  if v_jog.protegido_temporada = v_liga.temporada_atual then
    raise exception 'Este contrato já foi renovado nesta temporada.';
  end if;
  -- 11s (respostaDaRenovacao em contratos.ts): o craque olha o tamanho do clube; 3+ estrelas acima da
  -- divisao recusa, 2 pede luvas em dobro
  v_dif := coalesce(v_jog.reputacao, public.reputacao_pelo_ovr(v_jog.overall)) - (case v_clube.divisao when 'A' then 3 when 'B' then 2 else 1 end);
  if v_dif >= 3 then
    raise exception '% não quer renovar: acha o clube pequeno demais para ele.', v_jog.nome;
  end if;
  -- Luvas pagas na hora: 20% do valor de mercado (40% com o craque exigente), arredondadas a $ 50 mil
  select * into v_clube from public.clubes where id = v_clube.id for update;
  if v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: o banco não deixa comprar.';
  end if;
  v_luvas := round(v_jog.valor_mercado * (case when v_dif >= 2 then 0.4 else 0.2 end) / 50000.0) * 50000;
  if v_luvas > v_clube.caixa then
    raise exception 'Caixa insuficiente.';
  end if;
  update public.clubes set caixa = caixa - v_luvas where id = v_clube.id;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor) values
    (v_liga.id, v_clube.id, v_liga.temporada_atual, v_liga.rodada_atual, 'luvas', 'Luvas da renovação: ' || v_jog.nome, -v_luvas);
  -- O jogador pede de -12% a +15% no salario, pelo momento (salarioDaRenovacao)
  update public.jogadores set salario = greatest(10000, (round(salario * (100 - 12 + round(27 * (least(112, greatest(90, momento)) - 90) / 22.0)) / 100.0 / 1000) * 1000)::bigint),
    protegido_temporada = v_liga.temporada_atual,
    -- 11s: renovar estende o contrato 2 temporadas (contratoDepoisDaRenovacao)
    contrato_ate = v_liga.temporada_atual + 2 where id = p_jogador;
end;
$$;

-- Trocas diretas entre amigos
create or replace function public.troca_propor(p_para uuid, p_oferecidos uuid[], p_pedidos uuid[], p_dinheiro bigint)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_para public.clubes;
  v_clube public.clubes;
  v_id uuid;
begin
  select * into v_para from public.clubes where id = p_para;
  if v_para.id is null or v_para.dono_id is null then
    raise exception 'Trocas diretas são entre técnicos.';
  end if;
  perform public.mercado_aberto_janela(v_para.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_para.liga_id);
  p_oferecidos := coalesce(p_oferecidos, '{}');
  p_pedidos := coalesce(p_pedidos, '{}');
  if v_clube.id = v_para.id or p_dinheiro is null or abs(p_dinheiro) > 200000000
     or cardinality(p_oferecidos) > 5 or cardinality(p_pedidos) > 5 or cardinality(p_oferecidos) + cardinality(p_pedidos) = 0
     or (select count(distinct x) from unnest(p_oferecidos || p_pedidos) x) <> cardinality(p_oferecidos) + cardinality(p_pedidos)
     or (select count(*) from public.jogadores where id = any (p_oferecidos) and clube_id = v_clube.id) <> cardinality(p_oferecidos)
     or (select count(*) from public.jogadores where id = any (p_pedidos) and clube_id = v_para.id) <> cardinality(p_pedidos) then
    raise exception 'Troca inválida: confira os jogadores e o dinheiro.';
  end if;
  if (select count(*) from public.propostas_troca where de_clube_id = v_clube.id and status = 'pendente') >= 3 then
    raise exception 'Você já tem 3 propostas esperando resposta.';
  end if;
  insert into public.propostas_troca (liga_id, de_clube_id, para_clube_id, jogadores_oferecidos, jogadores_pedidos, dinheiro)
  values (v_clube.liga_id, v_clube.id, v_para.id, p_oferecidos, p_pedidos, p_dinheiro)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.troca_responder(p_proposta uuid, p_aceitar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.propostas_troca;
  v_liga public.ligas;
  v_de public.clubes;
  v_para public.clubes;
begin
  select * into v_p from public.propostas_troca where id = p_proposta for update;
  if v_p.id is null or v_p.status <> 'pendente' then
    raise exception 'Esta proposta não está mais esperando resposta.';
  end if;
  select * into v_para from public.clubes where id = v_p.para_clube_id for update;
  if v_para.dono_id is distinct from auth.uid() or auth.uid() is null then
    raise exception 'Esta proposta não está mais esperando resposta.';
  end if;
  if not coalesce(p_aceitar, false) then
    update public.propostas_troca set status = 'recusada', respondida_em = now() where id = v_p.id;
    return;
  end if;
  v_liga := public.mercado_aberto_janela(v_p.liga_id);
  select * into v_de from public.clubes where id = v_p.de_clube_id for update;
  if (select count(*) from public.jogadores where id = any (v_p.jogadores_oferecidos) and clube_id = v_de.id) <> cardinality(v_p.jogadores_oferecidos)
     or (select count(*) from public.jogadores where id = any (v_p.jogadores_pedidos) and clube_id = v_para.id) <> cardinality(v_p.jogadores_pedidos) then
    raise exception 'Algum jogador da proposta mudou de clube: a troca não vale mais.';
  end if;
  if not public.mercado_aberto_continua_completo(v_de.id, v_p.jogadores_oferecidos, v_p.jogadores_pedidos) then
    raise exception 'O elenco dele ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  if not public.mercado_aberto_continua_completo(v_para.id, v_p.jogadores_pedidos, v_p.jogadores_oferecidos) then
    raise exception 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  if (v_p.dinheiro > 0 and (v_de.caixa < 0 or v_de.caixa < v_p.dinheiro)) or (v_p.dinheiro < 0 and (v_para.caixa < 0 or v_para.caixa < -v_p.dinheiro)) then
    raise exception 'Quem paga a troca não tem caixa para ela.';
  end if;
  update public.jogadores set clube_id = v_para.id where id = any (v_p.jogadores_oferecidos);
  update public.jogadores set clube_id = v_de.id where id = any (v_p.jogadores_pedidos);
  perform public.negocio_registrar(x, v_de.id, v_para.id, 0, 'troca') from unnest(v_p.jogadores_oferecidos) x;
  perform public.negocio_registrar(x, v_para.id, v_de.id, 0, 'troca') from unnest(v_p.jogadores_pedidos) x;
  if v_p.dinheiro <> 0 then
    update public.clubes set caixa = caixa - v_p.dinheiro where id = v_de.id;
    update public.clubes set caixa = caixa + v_p.dinheiro where id = v_para.id;
    insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor) values
      (v_liga.id, v_de.id, v_liga.temporada_atual, v_liga.rodada_atual, 'troca', 'Troca com ' || v_para.nome, -v_p.dinheiro),
      (v_liga.id, v_para.id, v_liga.temporada_atual, v_liga.rodada_atual, 'troca', 'Troca com ' || v_de.nome, v_p.dinheiro);
  end if;
  update public.propostas_troca set status = 'aceita', respondida_em = now() where id = v_p.id;
  -- Outras propostas com os mesmos jogadores perdem o sentido
  update public.propostas_troca set status = 'cancelada', respondida_em = now()
  where liga_id = v_p.liga_id and status = 'pendente' and id <> v_p.id
    and (jogadores_oferecidos && (v_p.jogadores_oferecidos || v_p.jogadores_pedidos) or jogadores_pedidos && (v_p.jogadores_oferecidos || v_p.jogadores_pedidos));
end;
$$;

create or replace function public.troca_cancelar(p_proposta uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.propostas_troca;
begin
  select * into v_p from public.propostas_troca where id = p_proposta for update;
  if v_p.id is null or v_p.status <> 'pendente'
     or not exists (select 1 from public.clubes where id = v_p.de_clube_id and dono_id = auth.uid() and auth.uid() is not null) then
    raise exception 'Esta proposta não está mais esperando resposta.';
  end if;
  update public.propostas_troca set status = 'cancelada', respondida_em = now() where id = v_p.id;
end;
$$;

-- Peneira da Base: abre 3 cartas (cartasDaPeneira em mercadoAberto.ts usa as mesmas faixas)
create or replace function public.peneira_abrir(p_liga uuid, p_nivel text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube public.clubes;
  v_custo bigint;
  v_ovr int[];
  v_cresce int[];
  v_cartas jsonb := '[]'::jsonb;
  v_h bigint;
  v_o integer;
  v_nomes text[] := array['Kauã', 'Davi', 'Enzo', 'Ryan', 'Arthur', 'Pietro', 'Wesley', 'Luan', 'Thiago', 'Gabriel', 'Matheus', 'Juan', 'Kaio', 'Yuri', 'Samuel', 'Vitinho', 'Pedrinho', 'Breno'];
  v_sobrenomes text[] := array['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Rocha', 'Almeida', 'Nunes', 'Moraes', 'Barbosa', 'Ribeiro', 'Teixeira'];
  v_posicoes text[] := array['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'];
begin
  v_liga := public.mercado_aberto_janela(p_liga);
  if public.liga_eh_copa(p_liga) then
    raise exception 'Na Copa Relâmpago não há renovação de contrato nem Peneira da Base.';
  end if;
  v_clube := public.mercado_aberto_meu_clube(p_liga);
  if p_nivel = 'basica' then v_custo := 500000; v_ovr := array[46, 54]; v_cresce := array[10, 18];
  elsif p_nivel = 'boa' then v_custo := 1500000; v_ovr := array[50, 58]; v_cresce := array[12, 22];
  elsif p_nivel = 'elite' then v_custo := 4000000; v_ovr := array[54, 62]; v_cresce := array[14, 26];
  else raise exception 'Escolha um tipo de peneira.';
  end if;
  if exists (select 1 from public.peneiras_base where clube_id = v_clube.id and temporada = v_liga.temporada_atual) then
    raise exception 'A Peneira da Base já foi feita nesta temporada.';
  end if;
  if v_clube.caixa < 0 then
    raise exception 'Caixa no vermelho: o banco não deixa comprar.';
  end if;
  if v_custo > v_clube.caixa then
    raise exception 'Caixa insuficiente.';
  end if;
  for i in 0..2 loop
    v_h := abs(hashtext(v_liga.seed::text || ':peneira:' || v_liga.temporada_atual || ':' || v_clube.id::text || ':' || i)::bigint);
    v_o := v_ovr[1] + (v_h % (v_ovr[2] - v_ovr[1] + 1));
    v_cartas := v_cartas || jsonb_build_object(
      'nome', v_nomes[1 + (v_h / 7) % array_length(v_nomes, 1)] || ' ' || v_sobrenomes[1 + (v_h / 131) % array_length(v_sobrenomes, 1)],
      'posicao', v_posicoes[1 + (v_h / 3) % 6],
      'idade', 17 + (v_h / 11) % 3,
      'overall', v_o,
      'potencial', least(92, v_o + v_cresce[1] + (v_h / 17) % (v_cresce[2] - v_cresce[1] + 1)),
      'tracos', '[]'::jsonb);
  end loop;
  insert into public.peneiras_base (liga_id, clube_id, temporada, investimento, cartas, nivel)
  values (p_liga, v_clube.id, v_liga.temporada_atual, v_custo, v_cartas, p_nivel);
  update public.clubes set caixa = caixa - v_custo where id = v_clube.id;
  insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
  values (p_liga, v_clube.id, v_liga.temporada_atual, v_liga.rodada_atual, 'peneira', 'Peneira da Base', -v_custo);
  return v_cartas;
end;
$$;

create or replace function public.peneira_escolher(p_liga uuid, p_indice integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube public.clubes;
  v_pen public.peneiras_base;
  v_c jsonb;
  v_id uuid;
  v_preco bigint;
begin
  select * into v_liga from public.ligas where id = p_liga;
  v_clube := public.mercado_aberto_meu_clube(p_liga);
  select * into v_pen from public.peneiras_base where clube_id = v_clube.id and temporada = v_liga.temporada_atual for update;
  if v_pen.id is null then
    raise exception 'Abra a Peneira da Base antes de escolher.';
  end if;
  if v_pen.escolhida is not null then
    raise exception 'O garoto da Peneira desta temporada já subiu.';
  end if;
  if p_indice is null or p_indice not between 0 and 2 then
    raise exception 'Escolha uma das 3 cartas.';
  end if;
  v_c := v_pen.cartas -> p_indice;
  -- Preco do garoto (contratoDaBase em mercadoAberto.ts): idade e vitrine do clube, 1 estrela, momento neutro
  v_preco := public.preco_do_jogador((v_c ->> 'overall')::integer, (v_c ->> 'idade')::integer, 1, public.preco_fator_vitrine(v_clube.divisao), 100);
  insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, preco_base, salario, valor_mercado, origem, vitrine, reputacao)
  values (p_liga, v_clube.id, left(v_c ->> 'nome', 60), v_c ->> 'posicao', (v_c ->> 'overall')::smallint, (v_c ->> 'potencial')::smallint,
          (v_c ->> 'idade')::smallint, v_preco, public.salario_do_jogador((v_c ->> 'overall')::integer, (v_c ->> 'idade')::integer, 1), v_preco, 'base',
          public.preco_fator_vitrine(v_clube.divisao), 1)
  returning id into v_id;
  update public.peneiras_base set escolhida = p_indice where id = v_pen.id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 11l. PRE-JOGO RPG, CLASSICOS E LEGADO DE IDOLOS (Marco 6, proposta de Claude para o dono conferir;
--      regras puras em src/lib/temporada/preJogo.ts, que faz a MESMA conta)
--  * partida_preparos: viagem, ritual e coletiva de cada clube, secretos ate a bola rolar (RLS sem
--    politica: so as funcoes leem). Cada ritual vale 1 vez por temporada.
--  * Custos cobrados em processar_financas_rodada (pre_jogo_custos): viagem do visitante a 100 km ou
--    mais (quem nao escolheu vai de voo comercial) e o Bicho Dobrado.
--  * Rivalidades nascem sozinhas: confronto de mata-mata e disputa de leilao (os dois deram 3 lances
--    ou mais no mesmo jogador). Classico dobra a bilheteria e aumenta os cartoes.
--  * Legado: quem jogou 4 temporadas ou mais no clube e se aposenta pode ter a camisa aposentada ou
--    virar Auxiliar Tecnico (+2 nos jogadores da posicao dele).
-- ---------------------------------------------------------------------
create table if not exists public.partida_preparos (
  partida_id uuid not null references public.partidas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  transporte text,
  ritual text,
  coletiva text,
  atualizado_em timestamptz not null default now(),
  primary key (partida_id, clube_id),
  constraint preparos_transporte_valido check (transporte is null or transporte in ('onibus', 'comercial', 'fretado')),
  constraint preparos_ritual_valido check (ritual is null or ritual in ('bicho_dobrado', 'treino_secreto', 'caldeirao')),
  constraint preparos_coletiva_valida check (coletiva is null or coletiva in ('provocador', 'respeitoso', 'mind_games'))
);
create unique index if not exists partida_preparos_ritual_unico on public.partida_preparos (clube_id, temporada, ritual) where ritual is not null;
alter table public.partida_preparos enable row level security;
-- Eventos Aleatorios de Partida (2026-12-20): resposta do tecnico ao evento do pre-jogo (Festa da
-- Torcida ou Churrasco na Concentracao). O sorteio e deterministico pela seed da partida e roda no
-- navegador (src/lib/motor/eventosEspeciais.ts); aqui fica so a resposta (e a festa e cobrada).
alter table public.partida_preparos add column if not exists evento text;
alter table public.partida_preparos add column if not exists evento_aceito boolean;
alter table public.partida_preparos drop constraint if exists preparos_evento_valido;
alter table public.partida_preparos add constraint preparos_evento_valido
  check (evento is null or evento in ('festa_torcida', 'churrasco'));

alter table public.jogadores add column if not exists legado_escolha text;
alter table public.jogadores drop constraint if exists jogadores_legado_valido;
alter table public.jogadores add constraint jogadores_legado_valido
  check (legado_escolha is null or legado_escolha in ('camisa_aposentada', 'auxiliar_tecnico'));

-- Jogos oficiais pelo clube atual (entrou em campo): com 3, o tecnico descobre os Tracos RPG do jogador
-- (o Olheiro ve na hora). Somado em condicao_depois_da_rodada; zerado pelo gatilho abaixo na troca de clube.
alter table public.jogadores add column if not exists jogos_no_clube integer not null default 0;

-- Trocou de clube: a contagem de temporadas (e de jogos) no clube recomeca.
create or replace function public.jogadores_zerar_temporadas_no_clube()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.clube_id is distinct from old.clube_id then
    new.temporadas_no_clube := 0;
    new.jogos_no_clube := 0;
    new.legado_escolha := null;
  end if;
  return new;
end;
$$;
drop trigger if exists jogadores_temporadas_no_clube on public.jogadores;
create trigger jogadores_temporadas_no_clube before update of clube_id on public.jogadores
for each row execute function public.jogadores_zerar_temporadas_no_clube();

-- Distancia entre as sedes em km (distanciaKm: haversine arredondado).
create or replace function public.pre_jogo_km(p_a uuid, p_b uuid)
returns integer
language sql
stable
set search_path = public
as $$
  select round(2 * 6371 * asin(least(1, sqrt(
    power(sin(radians(b.lat - a.lat) / 2), 2) + cos(radians(a.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lng - a.lng) / 2), 2)))))::integer
  from public.clubes a, public.clubes b where a.id = p_a and b.id = p_b;
$$;

-- custoViagem: (fixo + por km) x fator da divisao (C 40%, B 70%, A 100%; decisao do dono em 2026-12-21),
-- em multiplos de $ 10 mil; abaixo de 100 km nao ha viagem.
drop function if exists public.pre_jogo_custo_viagem(text, integer);
create or replace function public.pre_jogo_custo_viagem(p_transporte text, p_km integer, p_divisao text)
returns bigint
language sql
immutable
as $$
  select case when p_km < 100 then 0::bigint else
    (round((case p_transporte when 'onibus' then 20000 + 30 * p_km::numeric when 'fretado' then 600000 + 400 * p_km::numeric
                              else 150000 + 150 * p_km::numeric end)
           * (case p_divisao when 'A' then 1.0 when 'B' then 0.7 else 0.4 end) / 10000) * 10000)::bigint end;
$$;
revoke all on function public.pre_jogo_custo_viagem(text, integer, text) from public, anon;
grant execute on function public.pre_jogo_custo_viagem(text, integer, text) to authenticated;

create or replace function public.pre_jogo_custo_bicho(p_divisao text)
returns bigint
language sql
immutable
as $$
  select case p_divisao when 'A' then 1200000 when 'B' then 600000 else 300000 end::bigint;
$$;

-- custoFesta: Festa da Torcida pela divisao.
create or replace function public.pre_jogo_custo_festa(p_divisao text)
returns bigint
language sql
immutable
as $$
  select case p_divisao when 'A' then 400000 when 'B' then 200000 else 100000 end::bigint;
$$;

create or replace function public.sao_rivais(p_liga uuid, p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_a is not null and p_b is not null and exists (
    select 1 from public.rivalidades r
    where r.liga_id = p_liga and r.clube_a_id = least(p_a, p_b) and r.clube_b_id = greatest(p_a, p_b));
$$;

-- O que o clube paga pela partida (custosDoPreJogo).
create or replace function public.pre_jogo_custos(p_partida uuid, p_clube uuid)
returns table (tipo text, descricao text, valor bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_prep public.partida_preparos;
  v_km integer;
  v_t text;
  v_copa text;
  v_paga boolean;
begin
  select * into v_p from public.partidas where id = p_partida;
  if v_p.id is null then
    return;
  end if;
  v_copa := v_p.divisao;
  -- Copa do Brasil na economia 2 (item 24): a organizacao paga o voo comercial do visitante (custoViagemComAjuda)
  v_paga := v_copa = 'CB' and public.liga_economia((select l from public.ligas l where l.id = v_p.liga_id)) = 2;
  select * into v_prep from public.partida_preparos where partida_id = p_partida and clube_id = p_clube;
  -- Na copa vale a divisao do proprio clube (divisaoDasContas; o estrangeiro conta como Serie A)
  if v_p.divisao not in ('A', 'B', 'C') then
    v_p.divisao := (select case when divisao in ('A', 'B', 'C') then divisao else 'A' end from public.clubes where id = p_clube);
  end if;
  -- Campo neutro (finais e Mundial): a organizacao leva os dois, ninguem paga viagem
  if v_p.visitante_id = p_clube and v_p.fase <> 'final_unica' and v_p.divisao is not null
     and not exists (select 1 from public.partidas x where x.id = p_partida and x.divisao = 'MUN') then
    v_km := public.pre_jogo_km(v_p.mandante_id, v_p.visitante_id);
    if v_km >= 100 then
      v_t := coalesce(v_prep.transporte, 'comercial');
      tipo := 'viagem';
      descricao := 'Viagem: ' || case v_t when 'onibus' then 'Ônibus interestadual' when 'fretado' then 'Voo fretado' else 'Voo comercial' end
        || ' (' || v_km || ' km' || case when v_paga then '; a organização paga o voo comercial' else '' end || ')';
      valor := public.pre_jogo_custo_viagem(v_t, v_km, v_p.divisao);
      if v_paga then
        valor := greatest(0, valor - public.pre_jogo_custo_viagem('comercial', v_km, v_p.divisao));
      end if;
      if valor > 0 then
        return next;
      end if;
    end if;
  end if;
  if v_prep.ritual = 'bicho_dobrado' then
    tipo := 'ritual';
    descricao := 'Ritual: Bicho Dobrado';
    valor := public.pre_jogo_custo_bicho(v_p.divisao);
    return next;
  end if;
  -- Festa da Torcida patrocinada pela diretoria (so o mandante; custoFesta)
  if v_prep.evento = 'festa_torcida' and v_prep.evento_aceito and v_p.mandante_id = p_clube then
    tipo := 'ritual';
    descricao := 'Festa da Torcida';
    valor := public.pre_jogo_custo_festa(v_p.divisao);
    return next;
  end if;
end;
$$;

-- O tecnico escolhe viagem, ritual e coletiva da partida da rodada (antes da bola rolar).
create or replace function public.preparo_salvar(p_partida uuid, p_transporte text, p_ritual text, p_coletiva text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_liga public.ligas;
  v_meu public.clubes;
  v_rival public.clubes;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida;
  if v_p.id is null then
    raise exception 'Partida não encontrada.';
  end if;
  select * into v_meu from public.clubes where id in (v_p.mandante_id, v_p.visitante_id) and dono_id = auth.uid() for update;
  if v_meu.id is null then
    raise exception 'Só os técnicos da partida preparam o jogo.';
  end if;
  select * into v_rival from public.clubes where id in (v_p.mandante_id, v_p.visitante_id) and id <> v_meu.id;
  select * into v_liga from public.ligas where id = v_p.liga_id;
  if v_liga.status <> 'temporada' or v_p.temporada <> v_liga.temporada_atual or v_p.rodada <> v_liga.rodada_atual
     or v_p.status = 'encerrada' or public.rodada_comecou(v_p.liga_id, v_p.temporada, v_p.rodada) then
    raise exception 'O pré-jogo fecha quando a bola rola.';
  end if;
  if p_transporte is not null and (p_transporte not in ('onibus', 'comercial', 'fretado')
     or v_p.visitante_id <> v_meu.id or public.pre_jogo_km(v_p.mandante_id, v_p.visitante_id) < 100) then
    raise exception 'Só o visitante que viaja escolhe o transporte.';
  end if;
  if p_ritual is not null and p_ritual not in ('bicho_dobrado', 'treino_secreto', 'caldeirao') then
    raise exception 'Ritual inválido.';
  end if;
  if p_ritual = 'caldeirao' and v_p.mandante_id <> v_meu.id then
    raise exception 'O Caldeirão Lotado só vale em casa.';
  end if;
  if p_ritual is not null and exists (
    select 1 from public.partida_preparos x
    where x.clube_id = v_meu.id and x.temporada = v_p.temporada and x.ritual = p_ritual and x.partida_id <> p_partida) then
    raise exception 'Cada ritual vale 1 vez por temporada e este já foi usado.';
  end if;
  if p_ritual = 'bicho_dobrado' and v_meu.caixa < public.pre_jogo_custo_bicho(v_p.divisao) then
    raise exception 'Sem caixa para pagar o Bicho Dobrado.';
  end if;
  if p_coletiva is not null and (p_coletiva not in ('provocador', 'respeitoso', 'mind_games') or v_rival.dono_id is null) then
    raise exception 'A coletiva só existe contra outro técnico.';
  end if;
  insert into public.partida_preparos (partida_id, clube_id, liga_id, temporada, transporte, ritual, coletiva)
  values (p_partida, v_meu.id, v_p.liga_id, v_p.temporada, p_transporte, p_ritual, p_coletiva)
  on conflict (partida_id, clube_id) do update set
    transporte = excluded.transporte, ritual = excluded.ritual, coletiva = excluded.coletiva, atualizado_em = now();
end;
$$;

-- Resposta do tecnico ao evento do pre-jogo (Festa da Torcida so para o mandante; Churrasco para o
-- tecnico sorteado). A festa custa caixa: so aceita com dinheiro para pagar.
create or replace function public.preparo_evento(p_partida uuid, p_evento text, p_aceito boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_liga public.ligas;
  v_meu public.clubes;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida;
  if v_p.id is null then
    raise exception 'Partida não encontrada.';
  end if;
  select * into v_meu from public.clubes where id in (v_p.mandante_id, v_p.visitante_id) and dono_id = auth.uid() for update;
  if v_meu.id is null then
    raise exception 'Só os técnicos da partida preparam o jogo.';
  end if;
  select * into v_liga from public.ligas where id = v_p.liga_id;
  if v_liga.status <> 'temporada' or v_p.temporada <> v_liga.temporada_atual or v_p.rodada <> v_liga.rodada_atual
     or v_p.status = 'encerrada' or public.rodada_comecou(v_p.liga_id, v_p.temporada, v_p.rodada) then
    raise exception 'O pré-jogo fecha quando a bola rola.';
  end if;
  if p_evento is null or p_evento not in ('festa_torcida', 'churrasco') or p_aceito is null then
    raise exception 'Evento inválido.';
  end if;
  if p_evento = 'festa_torcida' and v_p.mandante_id <> v_meu.id then
    raise exception 'A festa da torcida é do mandante.';
  end if;
  if p_evento = 'festa_torcida' and p_aceito and v_meu.caixa < public.pre_jogo_custo_festa(v_p.divisao) then
    raise exception 'Sem caixa para patrocinar a festa.';
  end if;
  insert into public.partida_preparos (partida_id, clube_id, liga_id, temporada, evento, evento_aceito)
  values (p_partida, v_meu.id, v_p.liga_id, v_p.temporada, p_evento, p_aceito)
  on conflict (partida_id, clube_id) do update set
    evento = excluded.evento, evento_aceito = excluded.evento_aceito, atualizado_em = now();
end;
$$;

-- Preparos da partida: o meu sempre; o do rival so depois que a bola rola (ou o jogo acabou).
-- rival_formacao: o olheiro ve a formacao do rival, menos com Treino Secreto (null).
create or replace function public.preparos_do_jogo(p_partida uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_meu uuid;
  v_rival public.clubes;
  v_aberto boolean;
  v_m jsonb;
  v_v jsonb;
  v_secreto boolean;
begin
  select * into v_p from public.partidas where id = p_partida;
  if auth.uid() is null or v_p.id is null or not public.eh_membro_liga(v_p.liga_id) then
    raise exception 'Partida não encontrada.';
  end if;
  select id into v_meu from public.clubes where id in (v_p.mandante_id, v_p.visitante_id) and dono_id = auth.uid();
  v_aberto := v_p.status = 'encerrada' or public.rodada_comecou(v_p.liga_id, v_p.temporada, v_p.rodada);
  select jsonb_build_object('transporte', x.transporte, 'ritual', x.ritual, 'coletiva', x.coletiva, 'evento', x.evento, 'evento_aceito', x.evento_aceito) into v_m
  from public.partida_preparos x where x.partida_id = p_partida and x.clube_id = v_p.mandante_id
    and (v_aberto or x.clube_id = v_meu);
  select jsonb_build_object('transporte', x.transporte, 'ritual', x.ritual, 'coletiva', x.coletiva, 'evento', x.evento, 'evento_aceito', x.evento_aceito) into v_v
  from public.partida_preparos x where x.partida_id = p_partida and x.clube_id = v_p.visitante_id
    and (v_aberto or x.clube_id = v_meu);
  select * into v_rival from public.clubes where id in (v_p.mandante_id, v_p.visitante_id) and id is distinct from v_meu
  order by (id = v_p.visitante_id) desc limit 1;
  select exists (select 1 from public.partida_preparos x where x.partida_id = p_partida and x.clube_id = v_rival.id and x.ritual = 'treino_secreto')
  into v_secreto;
  return jsonb_build_object(
    'mandante', v_m,
    'visitante', v_v,
    'aberto', v_aberto,
    -- Prancheta e treino: o proprio sempre; o do rival so com a bola rolando (os dois navegadores
    -- montam o jogo igual)
    'pranchetas', (select jsonb_object_agg(case when c.id = v_p.mandante_id then 'mandante' else 'visitante' end,
                                           jsonb_build_object('prancheta', c.prancheta, 'treino', c.treino))
                   from public.clubes c
                   where c.id in (v_p.mandante_id, v_p.visitante_id) and (v_aberto or c.id = v_meu)),
    'rival_formacao', case when v_secreto and not v_aberto then null
                           else coalesce(v_rival.prancheta ->> 'formacao', v_rival.formacao) end,
    'rituais_usados', coalesce((select jsonb_agg(x.ritual) from public.partida_preparos x
                                where x.clube_id = v_meu and x.temporada = v_p.temporada and x.ritual is not null
                                  and x.partida_id <> p_partida), '[]'::jsonb));
end;
$$;

-- Rivalidades organicas: confronto de mata-mata e disputa de leilao (3 lances ou mais dos dois).
create or replace function public.rivalidades_atualizar(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.rivalidades (liga_id, clube_a_id, clube_b_id, origem)
  select distinct p_liga, least(p.mandante_id, p.visitante_id), greatest(p.mandante_id, p.visitante_id), 'mata_mata'
  from public.partidas p
  where p.liga_id = p_liga and p.fase in ('semifinal', 'final', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica')
    and exists (select 1 from public.clubes c where c.id in (p.mandante_id, p.visitante_id) and c.dono_id is not null)
  on conflict on constraint rivalidades_par_unico do nothing;
  insert into public.rivalidades (liga_id, clube_a_id, clube_b_id, origem)
  select distinct p_liga, a.clube_id, b.clube_id, 'leilao'
  from (select l.leilao_id, l.clube_id from public.leilao_lances l join public.clubes c on c.id = l.clube_id and c.dono_id is not null
        where l.liga_id = p_liga group by l.leilao_id, l.clube_id having count(*) >= 3) a
  join (select l.leilao_id, l.clube_id from public.leilao_lances l join public.clubes c on c.id = l.clube_id and c.dono_id is not null
        where l.liga_id = p_liga group by l.leilao_id, l.clube_id having count(*) >= 3) b
    on b.leilao_id = a.leilao_id and a.clube_id < b.clube_id
  on conflict on constraint rivalidades_par_unico do nothing;
end;
$$;

-- O tecnico escolhe o Legado de um idolo que vai se aposentar (null desfaz).
create or replace function public.escolher_legado(p_jogador uuid, p_escolha text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_j public.jogadores;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select j.* into v_j from public.jogadores j join public.clubes c on c.id = j.clube_id
  where j.id = p_jogador and c.dono_id = auth.uid() for update of j;
  if v_j.id is null then
    raise exception 'Só o técnico do clube decide o legado.';
  end if;
  select status into v_status from public.ligas where id = v_j.liga_id;
  if v_status is distinct from 'entre_temporadas' then
    raise exception 'O legado é decidido no fim da temporada.';
  end if;
  if p_escolha is not null and p_escolha not in ('camisa_aposentada', 'auxiliar_tecnico') then
    raise exception 'Escolha de legado inválida.';
  end if;
  if p_escolha is not null and (not v_j.vai_aposentar or v_j.temporadas_no_clube + 1 < 4) then
    raise exception 'Só ídolos com 4 temporadas ou mais no clube, marcados para se aposentar, ganham legado.';
  end if;
  if p_escolha = 'auxiliar_tecnico' and exists (
    select 1 from public.legado_idolos l where l.clube_id = v_j.clube_id and l.tipo = 'auxiliar_tecnico' and l.posicao = v_j.posicao
    union all
    select 1 from public.jogadores o where o.clube_id = v_j.clube_id and o.id <> v_j.id and o.legado_escolha = 'auxiliar_tecnico' and o.posicao = v_j.posicao) then
    raise exception 'O clube já tem um Auxiliar Técnico ídolo nesta posição.';
  end if;
  update public.jogadores set legado_escolha = p_escolha where id = p_jogador;
end;
$$;

-- ---------------------------------------------------------------------
-- 11m. LEILAO DA DIVIDA (FECHAMENTO) E VAI E VEM DA IA (Marco 6, pedido do dono em 2026-12-19;
--      numeros propostos por Claude para o dono conferir; regras puras em src/lib/financas.ts e
--      src/lib/mercadoIA.ts, que fazem a MESMA conta; modo local em src/dados/leilaoDividaLocal.ts e
--      temporadaLocal.ts)
-- ---------------------------------------------------------------------
-- Fecha os Leiloes da Divida abertos antes desta rodada (p_rodada null = todos, na virada da
-- temporada): o lider paga o lance e o endividado recebe o que passou do minimo (resolverLeilaoDivida);
-- sem lider (ou sem o dinheiro), o jogador fica livre no mercado.
create or replace function public.leiloes_divida_fechar(p_liga uuid, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_leilao public.leiloes_divida;
  v_lider_caixa bigint;
  v_nome text;
begin
  select * into v_liga from public.ligas where id = p_liga;
  for v_leilao in
    select * from public.leiloes_divida
    where liga_id = p_liga and status = 'aberto'
      and (p_rodada is null or temporada < v_liga.temporada_atual or rodada_aberta < p_rodada)
    order by criado_em, id for update
  loop
    v_lider_caixa := null;
    select caixa into v_lider_caixa from public.clubes where id = v_leilao.lider_clube_id for update;
    if v_leilao.lider_clube_id is not null and v_leilao.lance_atual > 0 and v_lider_caixa >= v_leilao.lance_atual then
      select nome into v_nome from public.jogadores where id = v_leilao.jogador_id;
      update public.jogadores set clube_id = v_leilao.lider_clube_id where id = v_leilao.jogador_id;
      perform public.negocio_registrar(v_leilao.jogador_id, v_leilao.vendedor_id, v_leilao.lider_clube_id, v_leilao.lance_atual, 'divida');
      update public.clubes set caixa = caixa - v_leilao.lance_atual where id = v_leilao.lider_clube_id;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_leilao.lider_clube_id, v_liga.temporada_atual, p_rodada, 'compra',
              'Leilão da dívida: ' || v_nome, -v_leilao.lance_atual);
      if v_leilao.lance_atual > v_leilao.preco_minimo then
        update public.clubes set caixa = caixa + (v_leilao.lance_atual - v_leilao.preco_minimo) where id = v_leilao.vendedor_id;
        insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
        values (p_liga, v_leilao.vendedor_id, v_liga.temporada_atual, p_rodada, 'venda_forcada',
                'Leilão da dívida (acima dos 75%): ' || v_nome, v_leilao.lance_atual - v_leilao.preco_minimo);
      end if;
      update public.leiloes_divida set status = 'vendido', encerrado_em = now() where id = v_leilao.id;
    else
      update public.leiloes_divida set status = 'sem_lances', encerrado_em = now() where id = v_leilao.id;
    end if;
  end loop;
end;
$$;

-- Vai e vem da IA: o historico dos negocios entre os clubes da IA (leitura para todos os logados)
create table if not exists public.transferencias_ia (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  jogador_id uuid references public.jogadores (id) on delete set null,
  jogador_nome text not null,
  posicao text not null,
  overall integer not null,
  de_id uuid not null references public.clubes (id) on delete cascade,
  para_id uuid not null references public.clubes (id) on delete cascade,
  valor bigint not null,
  criado_em timestamptz not null default now()
);
create index if not exists transferencias_ia_liga_idx on public.transferencias_ia (liga_id, criado_em desc);
alter table public.transferencias_ia enable row level security;

-- Vai e vem da liga (item 33 do teste dos amigos, 2026-12-29): a mesma tabela guarda tambem os negocios
-- que envolvem um tecnico depois do Mercado Inicial. tipo: 'ia' (IA x IA, o de antes), 'livre' (tecnico
-- contrata livre; de_id vazio), 'compra' (tecnico compra da IA), 'venda' (a IA compra do tecnico, pela
-- venda ou pela proposta da IA), 'multa', 'troca' (valor 0) e 'divida' (Leilao da Divida).
alter table public.transferencias_ia add column if not exists tipo text not null default 'ia';
alter table public.transferencias_ia alter column de_id drop not null;
alter table public.transferencias_ia drop constraint if exists transferencias_ia_tipo_valido;
alter table public.transferencias_ia add constraint transferencias_ia_tipo_valido
  check (tipo in ('ia', 'livre', 'compra', 'venda', 'multa', 'troca', 'divida'));

-- Anota um negocio com tecnico (chamada por dentro, depois de mover o jogador). Fora do lobby e do Mercado Inicial.
create or replace function public.negocio_registrar(p_jogador uuid, p_de uuid, p_para uuid, p_valor bigint, p_tipo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  select * into v_liga from public.ligas where id = v_jog.liga_id;
  if v_liga.id is null or v_liga.status in ('lobby', 'mercado') then
    return;
  end if;
  insert into public.transferencias_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, de_id, para_id, valor, tipo)
  values (v_liga.id, v_liga.temporada_atual, coalesce(v_liga.rodada_atual, 0), v_jog.id, v_jog.nome, v_jog.posicao, v_jog.overall,
          p_de, p_para, greatest(p_valor, 0), p_tipo);
end;
$$;
revoke all on function public.negocio_registrar(uuid, uuid, uuid, bigint, text) from public, anon, authenticated;

-- negociosDaIA (src/lib/mercadoIA.ts): ate 3 negocios por rodada; cada clube em no maximo 1; os
-- compradores sao sorteados pela seed (temporada, rodada e clube); o comprador tem caixa e menos de 30
-- jogadores e reforca a posicao do pior titular com o melhor jogador (ate 33 anos, 3 de OVR acima do
-- titular, cabendo no caixa pelo Preco Base) de outro clube da IA da mesma divisao ou de baixo, que
-- continua com 18 e os minimos. Empate: o mais barato, depois o id. So chamada por concluir_rodada.
create or replace function public.mercado_ia_rodada(p_liga uuid, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_comprador public.clubes;
  v_ocupados uuid[] := '{}';
  v_negocios integer := 0;
  v_pos text;
  v_titular integer;
  v_alvo record;
begin
  select * into v_liga from public.ligas where id = p_liga;
  for v_comprador in
    select c.* from public.clubes c
    where c.liga_id = p_liga and c.dono_id is null and c.divisao <> 'X'
    order by hashtext(v_liga.seed::text || ':mercado_ia:' || v_liga.temporada_atual || ':' || p_rodada || ':' || c.id::text), c.id
  loop
    exit when v_negocios >= 3;
    continue when v_comprador.id = any(v_ocupados);
    select caixa into v_comprador.caixa from public.clubes where id = v_comprador.id;
    continue when v_comprador.caixa <= 0;
    continue when (select count(*) from public.jogadores where clube_id = v_comprador.id) >= 30;
    -- Posicao mais fraca: a do pior titular (empate pela ordem GOL, ZAG, LAT, VOL, MEI, ATA)
    select p.pos, coalesce(max(j.overall), 0) into v_pos, v_titular
    from unnest(array['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']) with ordinality as p(pos, ordem)
    left join public.jogadores j on j.clube_id = v_comprador.id and j.posicao = p.pos
    group by p.pos, p.ordem
    order by coalesce(max(j.overall), 0), p.ordem
    limit 1;
    select j.id, j.nome, j.overall, s.id as vendedor, (round(j.preco_base / 50000.0) * 50000)::bigint as preco
    into v_alvo
    from public.jogadores j
    join public.clubes s on s.id = j.clube_id
    where s.liga_id = p_liga and s.dono_id is null and s.divisao <> 'X' and s.id <> v_comprador.id and not (s.id = any(v_ocupados))
      and (case s.divisao when 'A' then 0 when 'B' then 1 else 2 end) >= (case v_comprador.divisao when 'A' then 0 when 'B' then 1 else 2 end)
      and j.posicao = v_pos and j.idade <= 33 and j.overall >= v_titular + 3
      and (round(j.preco_base / 50000.0) * 50000)::bigint <= v_comprador.caixa
      and (select count(*) from public.jogadores t where t.clube_id = s.id) > 18
      and (select count(*) from public.jogadores t where t.clube_id = s.id and t.posicao = v_pos)
          > case v_pos when 'ZAG' then 3 else 2 end
    order by j.overall desc, (round(j.preco_base / 50000.0) * 50000)::bigint, j.id::text
    limit 1;
    continue when v_alvo.id is null;
    update public.jogadores set clube_id = v_comprador.id, titular = false where id = v_alvo.id;
    update public.clubes set caixa = caixa - v_alvo.preco where id = v_comprador.id;
    update public.clubes set caixa = caixa + v_alvo.preco where id = v_alvo.vendedor;
    insert into public.transferencias_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, de_id, para_id, valor)
    values (p_liga, v_liga.temporada_atual, p_rodada, v_alvo.id, v_alvo.nome, v_pos, v_alvo.overall, v_alvo.vendedor, v_comprador.id, v_alvo.preco);
    v_ocupados := v_ocupados || v_comprador.id || v_alvo.vendedor;
    v_negocios := v_negocios + 1;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 12. VIEW DE RESUMO DAS LIGAS (lobby e lista de ligas abertas)
-- ---------------------------------------------------------------------
-- ---------------------------------------------------------------------
-- 11q. COPA RELAMPAGO (modo de jogo aprovado pelo dono em 2026-12-21)
-- ---------------------------------------------------------------------
-- Mesmas contas de src/lib/copa.ts: sortearGrupos + jogosDosGrupos, jogosDaProximaFaseCopa e
-- vencedorJogoUnico.

-- Quem passa no jogo unico: o placar; empatado, os penaltis; sem penaltis, o mandante.
create or replace function public.copa_vencedor(p public.partidas)
returns uuid
language sql
immutable
set search_path = public
as $$
  select case
    when p.gols_mandante > p.gols_visitante then p.mandante_id
    when p.gols_mandante < p.gols_visitante then p.visitante_id
    when coalesce(p.penaltis_visitante, -1) > coalesce(p.penaltis_mandante, -1) then p.visitante_id
    else p.mandante_id
  end;
$$;

-- Grupos em potes (tecnicos primeiro, por vaga; depois a IA da mais forte para a mais fraca; cada
-- pote sorteado pela seed) e o turno unico de cada grupo pelo metodo do circulo (3 rodadas).
create or replace function public.copa_gerar_calendario(p_liga public.ligas)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ids uuid[];
  v_n integer;
  v_g integer;
  v_grupo integer;
  v_roda uuid[];
  v_r integer;
  v_i integer;
  v_criados integer := 0;
begin
  select count(*) into v_n from public.clubes where liga_id = p_liga.id;
  if v_n < 8 or v_n % 4 <> 0 then
    return 0;
  end if;
  v_g := v_n / 4;
  with ordem as (
    select c.id, c.vaga,
      (row_number() over (order by (c.dono_id is not null) desc, case when c.dono_id is not null then c.vaga end,
                                   coalesce(c.forca_real, 0) desc, c.vaga) - 1) / v_g as pote
    from public.clubes c where c.liga_id = p_liga.id
  ),
  sorteio as (
    select o.id, o.pote,
      row_number() over (partition by o.pote order by public.temporada_chave_sorteio(o.vaga, p_liga.seed), o.vaga) as grupo
    from ordem o
  )
  select array_agg(s.id order by s.grupo, s.pote) into v_ids from sorteio s;
  for v_grupo in 1 .. v_g loop
    v_roda := v_ids[(v_grupo - 1) * 4 + 1 : v_grupo * 4];
    for v_r in 0 .. 2 loop
      for v_i in 0 .. 1 loop
        if (v_i = 0 and v_r % 2 = 0) or (v_i > 0 and v_i % 2 = 0) then
          perform public.temporada_novo_jogo(p_liga, v_r + 1, 'A', 'grupos', v_grupo, v_roda[v_i + 1], v_roda[4 - v_i]);
        else
          perform public.temporada_novo_jogo(p_liga, v_r + 1, 'A', 'grupos', v_grupo, v_roda[4 - v_i], v_roda[v_i + 1]);
        end if;
        v_criados := v_criados + 1;
      end loop;
      v_roda := array[v_roda[1], v_roda[4]] || v_roda[2:3];
    end loop;
  end loop;
  return v_criados;
end;
$$;

-- Proxima fase quando todos os jogos terminaram: dos grupos para o mata-mata (1A x 2B, 1C x 2D...,
-- depois 1B x 2A, 1D x 2C...) e de cada fase para a seguinte (vencedores em pares, a melhor
-- campanha dos grupos em casa). Devolve quantos jogos criou.
create or replace function public.copa_proxima_fase(p_liga uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_rodada integer;
  v_g integer;
  v_camp uuid[];
  v_lid uuid[];
  v_vic uuid[];
  v_venc uuid[];
  v_fase text;
  v_seg text;
  v_i integer;
  v_k integer := 0;
  v_a uuid;
  v_b uuid;
begin
  select * into v_liga from public.ligas where id = p_liga;
  if not exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual)
     or exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and status <> 'encerrada')
     or exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and fase = 'final_unica') then
    return 0;
  end if;
  select max(rodada) + 1, coalesce(max(grupo) filter (where fase = 'grupos'), 0) into v_rodada, v_g
  from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual;
  select coalesce(array_agg(t.clube_id order by t.posicao, t.pontos desc, t.saldo desc, t.gols_pro desc, g), '{}') into v_camp
  from generate_series(1, v_g) g
  cross join lateral public.temporada_tabela(p_liga, v_liga.temporada_atual, 'A', 'grupos', g) t;
  select f.nome into v_fase
  from unnest(array['semifinal_unica', 'quartas', 'oitavas']) with ordinality as f(nome, ordem)
  where exists (select 1 from public.partidas where liga_id = p_liga and temporada = v_liga.temporada_atual and fase = f.nome)
  order by f.ordem limit 1;

  if v_fase is null then
    if v_g < 2 then
      return 0;
    end if;
    v_seg := case when v_g >= 8 then 'oitavas' when v_g >= 4 then 'quartas' else 'semifinal_unica' end;
    select array_agg(t.clube_id order by g) filter (where t.posicao = 1), array_agg(t.clube_id order by g) filter (where t.posicao = 2)
    into v_lid, v_vic
    from generate_series(1, v_g) g
    cross join lateral public.temporada_tabela(p_liga, v_liga.temporada_atual, 'A', 'grupos', g) t;
    if coalesce(array_length(v_lid, 1), 0) < v_g or coalesce(array_length(v_vic, 1), 0) < v_g then
      return 0;
    end if;
    v_i := 1;
    while v_i < v_g loop
      v_k := v_k + 1;
      perform public.temporada_novo_jogo(v_liga, v_rodada, 'A', v_seg, v_k, v_lid[v_i], v_vic[v_i + 1]);
      v_i := v_i + 2;
    end loop;
    v_i := 1;
    while v_i < v_g loop
      v_k := v_k + 1;
      perform public.temporada_novo_jogo(v_liga, v_rodada, 'A', v_seg, v_k, v_lid[v_i + 1], v_vic[v_i]);
      v_i := v_i + 2;
    end loop;
    return v_k;
  end if;

  v_seg := case v_fase when 'oitavas' then 'quartas' when 'quartas' then 'semifinal_unica' else 'final_unica' end;
  select array_agg(public.copa_vencedor(p) order by p.grupo) into v_venc
  from public.partidas p where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual and p.fase = v_fase;
  v_i := 1;
  while v_i < coalesce(array_length(v_venc, 1), 0) loop
    v_a := v_venc[v_i];
    v_b := v_venc[v_i + 1];
    v_k := v_k + 1;
    if coalesce(array_position(v_camp, v_a), 99) <= coalesce(array_position(v_camp, v_b), 99) then
      perform public.temporada_novo_jogo(v_liga, v_rodada, 'A', v_seg, v_k, v_a, v_b);
    else
      perform public.temporada_novo_jogo(v_liga, v_rodada, 'A', v_seg, v_k, v_b, v_a);
    end if;
    v_i := v_i + 2;
  end loop;
  return v_k;
end;
$$;

-- ---------------------------------------------------------------------
-- 11r. COPAS DA CARREIRA (Fases 3-5 do plano do mundo, aprovadas pelo dono em 2026-12-27: "Aprovo como
--      recomendou", "Rodadas de copa", "2 + 3 + 3" e "Tabela mundial"). Regras puras em
--      src/lib/competicoes.ts, que faz a MESMA conta (Regra R2).
--  * Liga nova da Carreira nasce com ligas.config.copas = true (as antigas e a Copa Relampago nao tem).
--  * Jogo de copa fica em partidas com divisao = codigo da copa ('CB', 'LIB', 'SUL', 'REC', 'MUN'):
--    todo filtro por Serie A, B ou C ja deixa as copas de fora.
--  * Clube estrangeiro entra na liga (divisao 'X', vaga = numero na tabela mundial) so quando joga uma
--    copa ou quando alguem quer comprar um jogador dele; os dados vem de mundo_clubes e mundo_jogadores
--    (supabase_mundo.sql). As ligas de fora sao resolvidas "por tras" (ranking pela forca e um sorteio).
--  * Calendario: 17 rodadas de copa espalhadas pela 1a fase da Serie A e as 3 do Mundial no fim; quem
--    nao tem jogo de copa descansa; rodada sem jogo nenhum e pulada.
-- ---------------------------------------------------------------------
alter table public.clubes drop constraint if exists clubes_divisao_valida;
alter table public.clubes add constraint clubes_divisao_valida check (divisao in ('A', 'B', 'C', 'X'));
alter table public.clubes drop constraint if exists clubes_vaga_valida;
alter table public.clubes add constraint clubes_vaga_valida check (vaga between 1 and 20 or (divisao = 'C' and vaga between 1 and 24)
  or (divisao = 'A' and vaga between 1 and 32) or (divisao = 'X' and vaga between 1 and 9999));
alter table public.clubes drop constraint if exists clubes_estado_valido;
alter table public.clubes add constraint clubes_estado_valido check (estado ~ '^[A-Z]{2}$' or (divisao = 'X' and estado ~ '^[A-Z]{3}$'));
alter table public.partidas drop constraint if exists partidas_divisao_valida;
alter table public.partidas add constraint partidas_divisao_valida check (divisao in ('A', 'B', 'C', 'CB', 'LIB', 'SUL', 'REC', 'MUN'));
alter table public.partidas drop constraint if exists partidas_fase_valida;
alter table public.partidas add constraint partidas_fase_valida check (fase in ('pontos_corridos', 'segunda_fase', 'semifinal', 'final',
  'grupos', 'trinta_e_dois_avos', 'dezesseis_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'));
alter table public.partidas drop constraint if exists partidas_grupo_valido;
alter table public.partidas add constraint partidas_grupo_valido check (
  (fase in ('segunda_fase', 'grupos', 'trinta_e_dois_avos', 'dezesseis_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica')) = (grupo is not null)
  and (grupo is null or grupo between 1 and 32)
  and (fase <> 'segunda_fase' or grupo between 1 and 2)
  and (fase not in ('grupos', 'oitavas') or grupo between 1 and 8));

-- Tabela mundial (os dados entram pelo supabase_mundo.sql; ninguem le direto, so as funcoes abaixo)
create table if not exists public.mundo_clubes (
  real_id text primary key,
  ordem integer not null unique,
  pais text not null,
  nome text not null,
  sigla text not null,
  estado text not null,
  cidade text not null,
  lat double precision not null,
  lng double precision not null,
  nome_estadio text not null,
  estadio_arquibancada smallint not null,
  estadio_gramado smallint not null,
  estadio_ct smallint not null,
  estadio_iluminacao smallint not null,
  escudo jsonb not null,
  uniforme_titular jsonb not null,
  uniforme_reserva jsonb not null,
  forca_real integer not null,
  forca integer not null
);
create table if not exists public.mundo_jogadores (
  real_id text primary key,
  clube_real text not null references public.mundo_clubes (real_id) on delete cascade,
  nome text not null,
  posicao text not null,
  overall smallint not null,
  potencial smallint not null,
  idade smallint not null,
  tracos text[] not null default '{}',
  reputacao smallint not null default 1
);
create index if not exists mundo_jogadores_clube_idx on public.mundo_jogadores (clube_real);
-- Vagas da 1a temporada (a temporada real): brasileiros e estrangeiros com a copa e a Recopa (ordem 1 = em casa)
create table if not exists public.mundo_vagas_iniciais (
  real_id text not null,
  copa text not null,
  ordem smallint not null default 1,
  primary key (real_id, copa)
);
alter table public.mundo_clubes enable row level security;
alter table public.mundo_jogadores enable row level security;
alter table public.mundo_vagas_iniciais enable row level security;

-- O estrangeiro das copas conta como Serie A no preco (vitrine) e nas exigencias das estrelas
create or replace function public.preco_fator_vitrine(p_divisao text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case p_divisao when 'A' then 110 when 'X' then 110 when 'B' then 100 when 'C' then 95 else 90 end;
$$;

-- Liga com as copas ligadas (ligaTemCopas)
create or replace function public.copas_ativas(p_liga public.ligas)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(p_liga.config ->> 'modo', 'carreira') <> 'copa' and coalesce(p_liga.config ->> 'copas', 'false') = 'true';
$$;

-- As rodadas de copa do ano em ordem (slotsDeCopa): j = posicao (1..20), depois = rodada das Series
-- depois da qual a copa joga. P = 1a fase da Serie A (38 ou 19); o Mundial vem depois de tudo.
create or replace function public.copas_slots(p_formato text)
returns table (j integer, faixa text, etapa integer, depois integer)
language sql
immutable
set search_path = public
as $$
  with p as (select case when p_formato = 'turno_unico' then 19 else 38 end as n),
  seq (i, f, e) as (values (1, 'REC', 1), (2, 'CONT', 1), (3, 'CB', 1), (4, 'CONT', 2), (5, 'CONT', 3), (6, 'CB', 2),
    (7, 'CONT', 4), (8, 'CONT', 5), (9, 'CB', 3), (10, 'CONT', 6), (11, 'CONT', 7), (12, 'CB', 4), (13, 'CONT', 8),
    (14, 'CB', 5), (15, 'CONT', 9), (16, 'CB', 6), (17, 'CONT', 10))
  select seq.i, seq.f, seq.e, (seq.i * p.n) / 18 from seq, p
  union all
  select 17 + e, 'MUN', e, greatest((select n from p) + 4, 31) from generate_series(1, 3) e
  order by 1;
$$;

-- Rodada do calendario da k-esima rodada das Series (rodadaDaLiga)
create or replace function public.copas_rodada_da_liga(p_k integer, p_formato text)
returns integer
language sql
immutable
set search_path = public
as $$
  select p_k + (select count(*)::integer from public.copas_slots(p_formato) s where s.depois < p_k);
$$;

-- Rodada do calendario de uma etapa de copa (rodadaDaCopa)
create or replace function public.copas_rodada_da_copa(p_faixa text, p_etapa integer, p_formato text)
returns integer
language sql
immutable
set search_path = public
as $$
  select s.depois + s.j from public.copas_slots(p_formato) s where s.faixa = p_faixa and s.etapa = p_etapa;
$$;

-- E rodada de copa? (copaDaRodada)
create or replace function public.copas_eh_rodada_de_copa(p_liga public.ligas, p_rodada integer)
returns boolean
language sql
immutable
set search_path = public
as $$
  select public.copas_ativas(p_liga) and exists (select 1 from public.copas_slots(p_liga.formato) s where s.depois + s.j = p_rodada);
$$;

-- Primeira rodada das Series depois desta (proximaRodadaDaLiga); sem copas, a seguinte
create or replace function public.copas_proxima_rodada(p_liga public.ligas, p_rodada integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when not public.copas_ativas(p_liga) then p_rodada + 1
    else public.copas_rodada_da_liga(p_rodada - (select count(*)::integer from public.copas_slots(p_liga.formato) s where s.depois + s.j <= p_rodada) + 1, p_liga.formato) end;
$$;

-- Seed do sorteio de uma copa na temporada (seedDaCopa)
create or replace function public.copas_seed(p_seed bigint, p_temporada integer, p_copa text)
returns bigint
language sql
immutable
set search_path = public
as $$
  select abs(p_seed) + p_temporada::bigint * 7919 + array_position(array['CB', 'LIB', 'SUL', 'REC', 'MUN'], p_copa)::bigint * 104729;
$$;

-- Forca do clube em decimos: a media dos 11 melhores OVR x 10 (forcaEmDecimos)
create or replace function public.copas_forca(p_clube uuid)
returns integer
language sql
stable
set search_path = public
as $$
  select coalesce(round(sum(o)::numeric * 10 / 11)::integer, 0)
  from (select overall as o from public.jogadores where clube_id = p_clube order by overall desc limit 11) x;
$$;

-- Ranking da liga de fora "por tras" (rankingPorTras): a forca e um sorteio de -3,0 a +3,0 por temporada
create or replace function public.copas_ranking(p_forca integer, p_ordem integer, p_seed bigint, p_temporada integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select p_forca + (public.temporada_chave_sorteio(p_ordem, abs(p_seed) + p_temporada::bigint * 7919) % 61)::integer - 30;
$$;

-- Jogadores de um clube da tabela mundial que ainda nao estao na liga (na idade da temporada; quem
-- passaria dos 36 fica de fora, aposentado la fora)
create or replace function public.copas_trazer_elenco(p_liga public.ligas, p_clube uuid, p_real_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
begin
  insert into public.jogadores (liga_id, clube_id, nome, posicao, overall, potencial, idade, tracos, preco_base, salario,
    valor_mercado, origem, reputacao, vitrine, momento, real_id, clube_real)
  select p_liga.id, p_clube, m.nome, m.posicao, m.overall, greatest(m.potencial, m.overall), m.idade + p_liga.temporada_atual - 1, m.tracos,
    public.preco_do_jogador(m.overall, m.idade + p_liga.temporada_atual - 1, m.reputacao, 110, x.momento),
    public.salario_do_jogador(m.overall, m.idade + p_liga.temporada_atual - 1, m.reputacao),
    public.preco_do_jogador(m.overall, m.idade + p_liga.temporada_atual - 1, m.reputacao, 110, x.momento),
    'real', m.reputacao, 110, x.momento, m.real_id, p_real_id
  from public.mundo_jogadores m
  cross join lateral (select 90 + (abs(hashtext(p_liga.seed::text || ':momento:' || p_liga.temporada_atual || ':' || m.real_id)::bigint) % 23)::integer as momento) x
  where m.clube_real = p_real_id and m.idade + p_liga.temporada_atual - 1 <= 36
    and not exists (select 1 from public.jogadores j where j.liga_id = p_liga.id and j.real_id = m.real_id);
  get diagnostics v_total = row_count;
  return v_total;
end;
$$;
revoke all on function public.copas_trazer_elenco(public.ligas, uuid, text) from public, anon, authenticated;

-- Clube da tabela mundial na liga (cria uma vez so; o elenco vem junto). Devolve o id ou null.
create or replace function public.copas_materializar(p_liga public.ligas, p_real_id text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_m public.mundo_clubes;
begin
  select id into v_id from public.clubes where liga_id = p_liga.id and real_id = p_real_id;
  if v_id is not null then
    -- Elenco que minguou (aposentadorias, vendas): volta a ter pelo menos 18 com quem ainda esta la fora
    if (select count(*) from public.jogadores where clube_id = v_id) < 18
       and (select divisao from public.clubes where id = v_id) = 'X' then
      perform public.copas_trazer_elenco(p_liga, v_id, p_real_id);
    end if;
    return v_id;
  end if;
  select * into v_m from public.mundo_clubes where real_id = p_real_id;
  if v_m.real_id is null then
    return null;
  end if;
  insert into public.clubes (liga_id, divisao, vaga, real_id, forca_real, nome, sigla, estado, cidade, lat, lng, fundacao, lema,
    nome_estadio, escudo, uniforme_titular, uniforme_reserva, estadio_arquibancada, estadio_gramado, estadio_ct, estadio_iluminacao, entrosamento)
  values (p_liga.id, 'X', v_m.ordem, v_m.real_id, greatest(1, least(99, v_m.forca_real)), v_m.nome, v_m.sigla, v_m.estado, v_m.cidade, v_m.lat, v_m.lng,
    0, '', v_m.nome_estadio, v_m.escudo, v_m.uniforme_titular, v_m.uniforme_reserva,
    v_m.estadio_arquibancada, v_m.estadio_gramado, v_m.estadio_ct, v_m.estadio_iluminacao, 60)
  returning id into v_id;
  perform public.copas_trazer_elenco(p_liga, v_id, p_real_id);
  return v_id;
end;
$$;
revoke all on function public.copas_materializar(public.ligas, text) from public, anon, authenticated;

-- Cotas por pais ajustadas ao total (cotasAjustadas), na ordem ARG, URU, PAR, ECU, COL, CHI, PER, BOL, VEN
create or replace function public.copas_cotas(p_copa text, p_total integer)
returns integer[]
language plpgsql
immutable
set search_path = public
as $$
declare
  v_r integer[] := case p_copa when 'LIB' then array[5, 3, 3, 3, 3, 2, 2, 2, 2] else array[5, 3, 3, 3, 2, 2, 3, 3, 2] end;
  v_soma integer;
  v_i integer := 0;
  v_p integer;
begin
  select sum(x) into v_soma from unnest(v_r) x;
  while v_soma > p_total and v_i < 1000 loop
    v_p := 9 - (v_i % 9);
    if v_r[v_p] > 0 then
      v_r[v_p] := v_r[v_p] - 1;
      v_soma := v_soma - 1;
    end if;
    v_i := v_i + 1;
  end loop;
  v_i := 0;
  while v_soma < p_total and v_i < 1000 loop
    v_r[(v_i % 9) + 1] := v_r[(v_i % 9) + 1] + 1;
    v_soma := v_soma + 1;
    v_i := v_i + 1;
  end loop;
  return v_r;
end;
$$;

-- Vencedor do jogo de copa de uma temporada (a final; null se nao terminou)
create or replace function public.copas_campeao(p_liga uuid, p_temporada integer, p_copa text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select public.copa_vencedor(p) from public.partidas p
  where p.liga_id = p_liga and p.temporada = p_temporada and p.divisao = p_copa and p.fase = 'final_unica' and p.status = 'encerrada'
  limit 1;
$$;

-- Os 32 da Libertadores e da Sul-Americana e o jogo da Recopa da temporada (brasileirosNasCopas e
-- estrangeirosDasCopas). Na 1a temporada valem as vagas da temporada real; depois, a Serie A e a Copa
-- do Brasil do ano anterior. Devolve {"LIB": [ids], "SUL": [ids], "REC": [mandante, visitante]}.
create or replace function public.copas_classificados(p_liga public.ligas)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t integer := p_liga.temporada_atual;
  v_tab uuid[];
  v_cb uuid;
  v_lib uuid[] := '{}';
  v_sul uuid[] := '{}';
  v_rec uuid[] := '{}';
  v_usados text[] := '{}';
  v_copa text;
  v_cotas integer[];
  v_paises text[] := array['ARG', 'URU', 'PAR', 'ECU', 'COL', 'CHI', 'PER', 'BOL', 'VEN'];
  v_k integer;
  v_real text;
  v_id uuid;
  v_inicial boolean;
begin
  v_inicial := v_t = 1 or not exists (select 1 from public.partidas where liga_id = p_liga.id and temporada = v_t - 1 and divisao = 'A');
  if v_inicial then
    select coalesce(array_agg(c.id order by c.divisao, c.vaga), '{}') into v_lib from public.clubes c
    join public.mundo_vagas_iniciais v on v.real_id = c.real_id and v.copa = 'LIB'
    where c.liga_id = p_liga.id and c.divisao in ('A', 'B', 'C');
    select coalesce(array_agg(c.id order by c.divisao, c.vaga), '{}') into v_sul from public.clubes c
    join public.mundo_vagas_iniciais v on v.real_id = c.real_id and v.copa = 'SUL'
    where c.liga_id = p_liga.id and c.divisao in ('A', 'B', 'C') and c.id <> all(v_lib);
  else
    select coalesce(array_agg(t.clube_id order by t.posicao), '{}') into v_tab
    from public.temporada_tabela(p_liga.id, v_t - 1, 'A', 'pontos_corridos', null) t;
    v_cb := public.copas_campeao(p_liga.id, v_t - 1, 'CB');
    v_lib := coalesce(v_tab[1:6], '{}');
    if v_cb is not null and not v_cb = any(v_lib) then
      v_lib := v_lib || v_cb;
    end if;
    v_k := 1;
    while coalesce(array_length(v_lib, 1), 0) < 7 and v_k <= coalesce(array_length(v_tab, 1), 0) loop
      if not v_tab[v_k] = any(v_lib) then
        v_lib := v_lib || v_tab[v_k];
      end if;
      v_k := v_k + 1;
    end loop;
    select coalesce(array_agg(x order by o), '{}') into v_sul
    from (select x, o from unnest(v_tab) with ordinality u(x, o) where not x = any(v_lib) order by o limit 6) s;
  end if;
  -- Estrangeiros: as cotas por pais, cada pais pelo ranking por tras (na 1a temporada os da copa real antes)
  foreach v_copa in array array['LIB', 'SUL'] loop
    v_cotas := public.copas_cotas(v_copa, 32 - coalesce(array_length(case v_copa when 'LIB' then v_lib else v_sul end, 1), 0));
    for v_k in 1 .. 9 loop
      for v_real in
        select m.real_id from public.mundo_clubes m
        where m.pais = v_paises[v_k] and not m.real_id = any(v_usados)
        order by case when v_t = 1 and exists (select 1 from public.mundo_vagas_iniciais v where v.real_id = m.real_id and v.copa = v_copa) then 0 else 1 end,
          public.copas_ranking(m.forca, m.ordem, p_liga.seed, v_t) desc, m.ordem
        limit v_cotas[v_k]
      loop
        v_usados := v_usados || v_real;
        v_id := public.copas_materializar(p_liga, v_real);
        continue when v_id is null;
        if v_copa = 'LIB' then v_lib := v_lib || v_id; else v_sul := v_sul || v_id; end if;
      end loop;
    end loop;
  end loop;
  -- Recopa: o campeao da Libertadores (em casa) contra o da Sul-Americana do ano anterior
  if v_inicial then
    for v_real in select v.real_id from public.mundo_vagas_iniciais v where v.copa = 'REC' order by v.ordem loop
      select id into v_id from public.clubes where liga_id = p_liga.id and real_id = v_real;
      if v_id is null then
        v_id := public.copas_materializar(p_liga, v_real);
      end if;
      if v_id is not null then
        v_rec := v_rec || v_id;
      end if;
    end loop;
  else
    v_rec := array_remove(array[public.copas_campeao(p_liga.id, v_t - 1, 'LIB'), public.copas_campeao(p_liga.id, v_t - 1, 'SUL')], null);
  end if;
  return jsonb_build_object('LIB', to_jsonb(v_lib), 'SUL', to_jsonb(v_sul), 'REC', to_jsonb(v_rec));
end;
$$;
revoke all on function public.copas_classificados(public.ligas) from public, anon, authenticated;

-- Pais do clube para o sorteio dos grupos (brasileiros = BRA)
create or replace function public.copas_pais(p_clube uuid)
returns text
language sql
stable
set search_path = public
as $$
  select case when c.divisao = 'X' then coalesce(m.pais, c.estado) else 'BRA' end
  from public.clubes c left join public.mundo_clubes m on m.real_id = c.real_id
  where c.id = p_clube;
$$;

-- Grupos da Libertadores ou da Sul-Americana (sortearGruposContinentais) e os jogos em ida e volta
-- (jogosDosGruposContinentais): 4 potes pela forca; cada clube vai para o 1o grupo livre sem clube do
-- mesmo pais; turno pelo metodo do circulo e returno com o mando trocado.
create or replace function public.copas_grupos_continentais(p_liga public.ligas, p_copa text, p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seed bigint := public.copas_seed(p_liga.seed, p_liga.temporada_atual, p_copa);
  v_ordem uuid[];
  v_paises text[];
  v_grupo uuid[];
  v_grupos uuid[][] := array_fill(null::uuid, array[8, 4]);
  v_gpais text[][] := array_fill(null::text, array[8, 4]);
  v_pote integer;
  v_g integer;
  v_escolhido integer;
  v_c record;
  v_roda uuid[];
  v_r integer;
  v_i integer;
  v_m uuid;
  v_v uuid;
  v_criados integer := 0;
begin
  if coalesce(array_length(p_ids, 1), 0) <> 32 then
    return 0;
  end if;
  select array_agg(x.id order by x.forca desc, x.id::text collate "C"), array_agg(x.pais order by x.forca desc, x.id::text collate "C")
  into v_ordem, v_paises
  from (select id, public.copas_forca(id) as forca, public.copas_pais(id) as pais from unnest(p_ids) id) x;
  for v_pote in 0 .. 3 loop
    for v_c in
      select n from generate_series(v_pote * 8 + 1, v_pote * 8 + 8) n
      order by public.temporada_chave_sorteio(n, v_seed), n
    loop
      v_escolhido := null;
      for v_g in 1 .. 8 loop
        continue when v_grupos[v_g][v_pote + 1] is not null;
        if v_escolhido is null then
          -- O 1o grupo livre sem clube do mesmo pais; se nao houver, o 1o livre
          if not coalesce(v_paises[v_c.n] = any(v_gpais[v_g:v_g][1:4]), false) then
            v_escolhido := v_g;
          end if;
        end if;
      end loop;
      if v_escolhido is null then
        select min(g) into v_escolhido from generate_series(1, 8) g where v_grupos[g][v_pote + 1] is null;
      end if;
      v_grupos[v_escolhido][v_pote + 1] := v_ordem[v_c.n];
      v_gpais[v_escolhido][v_pote + 1] := v_paises[v_c.n];
    end loop;
  end loop;
  for v_g in 1 .. 8 loop
    v_roda := array[v_grupos[v_g][1], v_grupos[v_g][2], v_grupos[v_g][3], v_grupos[v_g][4]];
    for v_r in 0 .. 2 loop
      for v_i in 0 .. 1 loop
        if (v_i = 0 and v_r % 2 = 0) or (v_i > 0 and v_i % 2 = 0) then
          v_m := v_roda[v_i + 1];
          v_v := v_roda[4 - v_i];
        else
          v_m := v_roda[4 - v_i];
          v_v := v_roda[v_i + 1];
        end if;
        perform public.temporada_novo_jogo(p_liga, public.copas_rodada_da_copa('CONT', v_r + 1, p_liga.formato), p_copa, 'grupos', v_g, v_m, v_v);
        perform public.temporada_novo_jogo(p_liga, public.copas_rodada_da_copa('CONT', v_r + 4, p_liga.formato), p_copa, 'grupos', v_g, v_v, v_m);
        v_criados := v_criados + 2;
      end loop;
      v_roda := array[v_roda[1], v_roda[4]] || v_roda[2:3];
    end loop;
  end loop;
  return v_criados;
end;
$$;
revoke all on function public.copas_grupos_continentais(public.ligas, text, uuid[]) from public, anon, authenticated;

-- Copa do Brasil: quem joga em casa (o da divisao de baixo; na mesma divisao, a vaga maior)
create or replace function public.copas_mando_cb(p_a uuid, p_b uuid)
returns uuid[]
language sql
stable
set search_path = public
as $$
  select case when a.divisao <> b.divisao then case when a.divisao > b.divisao then array[a.id, b.id] else array[b.id, a.id] end
    when a.vaga > b.vaga then array[a.id, b.id] else array[b.id, a.id] end
  from public.clubes a, public.clubes b where a.id = p_a and b.id = p_b;
$$;

-- Copas no comeco da temporada (depois do calendario das Series): Recopa, 1a fase da Copa do Brasil
-- (jogosDaPrimeiraFaseCB) e os grupos da Libertadores e da Sul-Americana. Devolve quantos jogos criou.
create or replace function public.copas_iniciar_temporada(p_liga public.ligas)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seed bigint := public.copas_seed(p_liga.seed, p_liga.temporada_atual, 'CB');
  v_class jsonb;
  v_ids uuid[];
  v_p1 uuid[];
  v_p2 uuid[];
  v_par uuid[];
  v_i integer;
  v_criados integer := 0;
begin
  if not public.copas_ativas(p_liga)
     or exists (select 1 from public.partidas where liga_id = p_liga.id and temporada = p_liga.temporada_atual and divisao in ('CB', 'LIB', 'SUL', 'REC')) then
    return 0;
  end if;
  -- Copa do Brasil: os 64 clubes da liga; pote 1 = os 32 primeiros pela divisao e pela vaga
  with ordem as (
    select c.id, (case c.divisao when 'A' then 0 when 'B' then 1 else 2 end) * 100 + c.vaga as n,
      row_number() over (order by (case c.divisao when 'A' then 0 when 'B' then 1 else 2 end) * 100 + c.vaga) as pos
    from public.clubes c where c.liga_id = p_liga.id and c.divisao in ('A', 'B', 'C')
  )
  select array_agg(id order by public.temporada_chave_sorteio(n, v_seed), n) filter (where pos <= 32),
         array_agg(id order by public.temporada_chave_sorteio(n, v_seed), n) filter (where pos > 32)
  into v_p1, v_p2
  from ordem;
  if coalesce(array_length(v_p1, 1), 0) = 32 and coalesce(array_length(v_p2, 1), 0) = 32 then
    for v_i in 1 .. 32 loop
      v_par := public.copas_mando_cb(v_p1[v_i], v_p2[v_i]);
      perform public.temporada_novo_jogo(p_liga, public.copas_rodada_da_copa('CB', 1, p_liga.formato), 'CB', 'trinta_e_dois_avos', v_i, v_par[1], v_par[2]);
      v_criados := v_criados + 1;
    end loop;
  end if;
  v_class := public.copas_classificados(p_liga);
  select coalesce(array_agg(x::uuid), '{}') into v_ids from jsonb_array_elements_text(v_class -> 'LIB') x;
  v_criados := v_criados + public.copas_grupos_continentais(p_liga, 'LIB', v_ids);
  select coalesce(array_agg(x::uuid), '{}') into v_ids from jsonb_array_elements_text(v_class -> 'SUL') x;
  v_criados := v_criados + public.copas_grupos_continentais(p_liga, 'SUL', v_ids);
  select coalesce(array_agg(x::uuid order by o), '{}') into v_ids from jsonb_array_elements_text(v_class -> 'REC') with ordinality u(x, o);
  if coalesce(array_length(v_ids, 1), 0) = 2 and v_ids[1] <> v_ids[2] then
    perform public.temporada_novo_jogo(p_liga, public.copas_rodada_da_copa('REC', 1, p_liga.formato), 'REC', 'final_unica', 1, v_ids[1], v_ids[2]);
    v_criados := v_criados + 1;
  end if;
  return v_criados;
end;
$$;
revoke all on function public.copas_iniciar_temporada(public.ligas) from public, anon, authenticated;

-- Fases de cada copa (FASES_DA_COPA)
create or replace function public.copas_fases(p_copa text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case p_copa
    when 'CB' then array['trinta_e_dois_avos', 'dezesseis_avos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica']
    when 'REC' then array['final_unica']
    when 'MUN' then array['quartas', 'semifinal_unica', 'final_unica']
    else array['grupos', 'grupos', 'grupos', 'grupos', 'grupos', 'grupos', 'oitavas', 'quartas', 'semifinal_unica', 'final_unica'] end;
$$;

-- Etapa seguinte de uma copa quando a atual acabou (jogosDaProximaEtapa). Devolve quantos jogos criou.
create or replace function public.copas_proxima_etapa(p_liga public.ligas, p_copa text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fases text[] := public.copas_fases(p_copa);
  v_faixa text := case p_copa when 'LIB' then 'CONT' when 'SUL' then 'CONT' else p_copa end;
  v_etapa integer := 0;
  v_seg text;
  v_rodada integer;
  v_lid uuid[];
  v_vic uuid[];
  v_camp uuid[];
  v_venc uuid[];
  v_par uuid[];
  v_i integer;
  v_k integer := 0;
  v_a uuid;
  v_b uuid;
begin
  if not exists (select 1 from public.partidas where liga_id = p_liga.id and temporada = p_liga.temporada_atual and divisao = p_copa)
     or exists (select 1 from public.partidas where liga_id = p_liga.id and temporada = p_liga.temporada_atual and divisao = p_copa and status <> 'encerrada') then
    return 0;
  end if;
  select coalesce(max(case when f.nome = 'grupos' then 6 else f.ordem end), 0) into v_etapa
  from unnest(v_fases) with ordinality f(nome, ordem)
  where exists (select 1 from public.partidas where liga_id = p_liga.id and temporada = p_liga.temporada_atual and divisao = p_copa and fase = f.nome);
  if v_etapa = 0 or v_etapa >= array_length(v_fases, 1) then
    return 0;
  end if;
  v_seg := v_fases[v_etapa + 1];
  v_rodada := public.copas_rodada_da_copa(v_faixa, v_etapa + 1, p_liga.formato);
  if v_fases[v_etapa] = 'grupos' then
    select array_agg(t.clube_id order by g) filter (where t.posicao = 1), array_agg(t.clube_id order by g) filter (where t.posicao = 2)
    into v_lid, v_vic
    from generate_series(1, 8) g
    cross join lateral public.temporada_tabela(p_liga.id, p_liga.temporada_atual, p_copa, 'grupos', g) t;
    if coalesce(array_length(v_lid, 1), 0) < 8 or coalesce(array_length(v_vic, 1), 0) < 8 then
      return 0;
    end if;
    v_i := 1;
    while v_i < 8 loop
      v_k := v_k + 1;
      perform public.temporada_novo_jogo(p_liga, v_rodada, p_copa, v_seg, v_k, v_lid[v_i], v_vic[v_i + 1]);
      v_i := v_i + 2;
    end loop;
    v_i := 1;
    while v_i < 8 loop
      v_k := v_k + 1;
      perform public.temporada_novo_jogo(p_liga, v_rodada, p_copa, v_seg, v_k, v_lid[v_i + 1], v_vic[v_i]);
      v_i := v_i + 2;
    end loop;
    return v_k;
  end if;
  select array_agg(public.copa_vencedor(p) order by p.grupo) into v_venc
  from public.partidas p where p.liga_id = p_liga.id and p.temporada = p_liga.temporada_atual and p.divisao = p_copa and p.fase = v_fases[v_etapa];
  if p_copa in ('LIB', 'SUL') then
    select coalesce(array_agg(t.clube_id order by t.posicao, t.pontos desc, t.saldo desc, t.gols_pro desc, g), '{}') into v_camp
    from generate_series(1, 8) g
    cross join lateral public.temporada_tabela(p_liga.id, p_liga.temporada_atual, p_copa, 'grupos', g) t;
  end if;
  v_i := 1;
  while v_i < coalesce(array_length(v_venc, 1), 0) loop
    v_a := v_venc[v_i];
    v_b := v_venc[v_i + 1];
    v_k := v_k + 1;
    if p_copa = 'CB' then
      v_par := public.copas_mando_cb(v_a, v_b);
    elsif p_copa = 'MUN' or coalesce(array_position(v_camp, v_a), 99) <= coalesce(array_position(v_camp, v_b), 99) then
      v_par := array[v_a, v_b];
    else
      v_par := array[v_b, v_a];
    end if;
    perform public.temporada_novo_jogo(p_liga, v_rodada, p_copa, v_seg, v_k, v_par[1], v_par[2]);
    v_i := v_i + 2;
  end loop;
  return v_k;
end;
$$;
revoke all on function public.copas_proxima_etapa(public.ligas, text) from public, anon, authenticated;

-- Mundial (convidadosDoMundial + jogosDasQuartasDoMundial): quando a final da Libertadores termina,
-- o campeao e o vice, os 3 europeus, 1 do Mexico, 1 da Asia e 1 da Africa pelo ranking por tras.
create or replace function public.copas_criar_mundial(p_liga public.ligas)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_final public.partidas;
  v_campeao uuid;
  v_vice uuid;
  v_eur uuid[] := '{}';
  v_mex uuid;
  v_asi uuid;
  v_afr uuid;
  v_real text;
  v_pares uuid[];
  v_rodada integer;
  v_i integer;
begin
  if exists (select 1 from public.partidas where liga_id = p_liga.id and temporada = p_liga.temporada_atual and divisao = 'MUN') then
    return 0;
  end if;
  select * into v_final from public.partidas
  where liga_id = p_liga.id and temporada = p_liga.temporada_atual and divisao = 'LIB' and fase = 'final_unica' and status = 'encerrada';
  if v_final.id is null then
    return 0;
  end if;
  v_campeao := public.copa_vencedor(v_final);
  v_vice := case when v_campeao = v_final.mandante_id then v_final.visitante_id else v_final.mandante_id end;
  for v_real in
    select m.real_id from public.mundo_clubes m where m.pais in ('ENG', 'ESP', 'ITA', 'GER', 'POR')
    order by public.copas_ranking(m.forca, m.ordem, p_liga.seed, p_liga.temporada_atual) desc, m.ordem limit 3
  loop
    v_eur := v_eur || public.copas_materializar(p_liga, v_real);
  end loop;
  -- (primeiro escolhe, depois traz para a liga: a funcao que cria o clube nao roda dentro do sorteio)
  select m.real_id into v_real from public.mundo_clubes m where m.pais = 'MEX'
  order by public.copas_ranking(m.forca, m.ordem, p_liga.seed, p_liga.temporada_atual) desc, m.ordem limit 1;
  v_mex := public.copas_materializar(p_liga, v_real);
  select m.real_id into v_real from public.mundo_clubes m where m.pais in ('KSA', 'JPN', 'KOR', 'QAT')
  order by public.copas_ranking(m.forca, m.ordem, p_liga.seed, p_liga.temporada_atual) desc, m.ordem limit 1;
  v_asi := public.copas_materializar(p_liga, v_real);
  select m.real_id into v_real from public.mundo_clubes m where m.pais in ('EGY', 'MAR', 'TUN', 'RSA')
  order by public.copas_ranking(m.forca, m.ordem, p_liga.seed, p_liga.temporada_atual) desc, m.ordem limit 1;
  v_afr := public.copas_materializar(p_liga, v_real);
  if coalesce(array_length(array_remove(v_eur, null), 1), 0) < 3 or v_mex is null or v_asi is null or v_afr is null then
    return 0;
  end if;
  v_pares := array[v_campeao, v_afr, v_eur[3], v_vice, v_eur[1], v_asi, v_eur[2], v_mex];
  v_rodada := public.copas_rodada_da_copa('MUN', 1, p_liga.formato);
  for v_i in 1 .. 4 loop
    perform public.temporada_novo_jogo(p_liga, v_rodada, 'MUN', 'quartas', v_i, v_pares[v_i * 2 - 1], v_pares[v_i * 2]);
  end loop;
  return 4;
end;
$$;
revoke all on function public.copas_criar_mundial(public.ligas) from public, anon, authenticated;

-- Dinheiro das copas (DINHEIRO_DAS_COPAS): cota por jogo, campeao, vice e semifinalista
create or replace function public.copas_dinheiro(p_copa text, p_item text)
returns bigint
language sql
immutable
set search_path = public
as $$
  select (case p_copa
    when 'CB' then array[1500000, 20000000, 8000000, 4000000]
    when 'LIB' then array[3000000, 50000000, 20000000, 8000000]
    when 'SUL' then array[1500000, 20000000, 8000000, 4000000]
    when 'REC' then array[2000000, 6000000, 2000000, 0]
    else array[4000000, 40000000, 15000000, 6000000] end)[array_position(array['cota', 'campeao', 'vice', 'semifinal'], p_item)]::bigint;
$$;

-- Premio por chegar a fase (PREMIO_DE_FASE_V2, item 25 do teste dos amigos; so na economia 2)
create or replace function public.copas_premio_fase(p_copa text, p_fase text, p_economia integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  select case when p_economia <> 2 then 0 else coalesce(case p_copa
    when 'CB' then case p_fase when 'dezesseis_avos' then 500000 when 'oitavas' then 1000000 when 'quartas' then 2000000 end
    when 'LIB' then case p_fase when 'oitavas' then 2000000 when 'quartas' then 4000000 end
    when 'SUL' then case p_fase when 'oitavas' then 1000000 when 'quartas' then 2000000 end
  end, 0) end::bigint;
$$;

create or replace function public.copas_nome(p_copa text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_copa when 'CB' then 'da Copa do Brasil' when 'LIB' then 'da Libertadores' when 'SUL' then 'da Sul-Americana'
    when 'REC' then 'da Recopa' else 'do Mundial de Clubes' end;
$$;

-- Depois de cada rodada: etapas novas, o Mundial e, nas finais que terminaram, trofeus e premios
create or replace function public.copas_avancar(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_copa text;
  v_final public.partidas;
  v_campeao uuid;
  v_vice uuid;
  v_item record;
begin
  select * into v_liga from public.ligas where id = p_liga;
  if not public.copas_ativas(v_liga) then
    return;
  end if;
  foreach v_copa in array array['CB', 'LIB', 'SUL', 'REC', 'MUN'] loop
    perform public.copas_proxima_etapa(v_liga, v_copa);
    if v_copa = 'LIB' then
      perform public.copas_criar_mundial(v_liga);
    end if;
    select * into v_final from public.partidas
    where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = v_copa and fase = 'final_unica' and status = 'encerrada';
    continue when v_final.id is null;
    continue when exists (select 1 from public.trofeus where liga_id = p_liga and temporada = v_liga.temporada_atual and divisao = v_copa);
    v_campeao := public.copa_vencedor(v_final);
    v_vice := case when v_campeao = v_final.mandante_id then v_final.visitante_id else v_final.mandante_id end;
    insert into public.trofeus (liga_id, clube_id, temporada, tipo, divisao, descricao)
    values (p_liga, v_campeao, v_liga.temporada_atual, 'campeao', v_copa, 'Campeão ' || public.copas_nome(v_copa)),
           (p_liga, v_vice, v_liga.temporada_atual, 'vice', v_copa, 'Vice-campeão ' || public.copas_nome(v_copa));
    -- Premio so para o clube de tecnico: campeao, vice e os 2 que cairam na semifinal
    for v_item in
      select v_campeao as clube, 'campeao' as item, 'campeão' as rotulo
      union all select v_vice, 'vice', 'vice-campeão'
      union all select case when public.copa_vencedor(p) = p.mandante_id then p.visitante_id else p.mandante_id end, 'semifinal', 'semifinalista'
      from public.partidas p where p.liga_id = p_liga and p.temporada = v_liga.temporada_atual and p.divisao = v_copa and p.fase = 'semifinal_unica'
    loop
      continue when public.copas_dinheiro(v_copa, v_item.item) <= 0;
      continue when not exists (select 1 from public.clubes where id = v_item.clube and dono_id is not null);
      update public.clubes set caixa = caixa + public.copas_dinheiro(v_copa, v_item.item) where id = v_item.clube;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga, v_item.clube, v_liga.temporada_atual, null, 'premiacao',
              'Premiação: ' || v_item.rotulo || ' ' || public.copas_nome(v_copa), public.copas_dinheiro(v_copa, v_item.item));
    end loop;
  end loop;
end;
$$;
revoke all on function public.copas_avancar(uuid) from public, anon, authenticated;

-- Financas da rodada de copa (contasDaRodadaDeCopa em financas.ts): so quem joga; a cota da copa no
-- lugar da cota da Serie, salarios, bilheteria em casa pela propria divisao (campo neutro nao tem) e
-- viagem/rituais. O clube da IA que joga fica com 25% da cota, ate o teto. Sem parcela, juros nem obra.
create or replace function public.copas_financas_rodada(p_liga public.ligas, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clube public.clubes;
  v_partida public.partidas;
  v_caixa bigint;
  v_valor bigint;
  v_custo record;
  v_div text;
  v_eco integer := public.liga_economia(p_liga);
  v_mand public.clubes;
  v_renda bigint;
begin
  update public.clubes c set caixa = least(c.caixa + public.copas_dinheiro(p.divisao, 'cota') / 4,
                                           case c.divisao when 'A' then 120000000 when 'B' then 60000000 else 30000000 end)
  from public.partidas p
  where c.liga_id = p_liga.id and c.dono_id is null and c.divisao in ('A', 'B', 'C')
    and c.caixa < case c.divisao when 'A' then 120000000 when 'B' then 60000000 else 30000000 end
    and p.liga_id = p_liga.id and p.temporada = p_liga.temporada_atual and p.rodada = p_rodada and c.id in (p.mandante_id, p.visitante_id);
  for v_clube in
    select * from public.clubes where liga_id = p_liga.id and dono_id is not null order by divisao, vaga for update
  loop
    select * into v_partida from public.partidas
    where liga_id = p_liga.id and temporada = p_liga.temporada_atual and rodada = p_rodada
      and (mandante_id = v_clube.id or visitante_id = v_clube.id)
    limit 1;
    continue when v_partida.id is null;
    v_caixa := v_clube.caixa;
    v_div := case when v_clube.divisao in ('A', 'B', 'C') then v_clube.divisao else 'A' end;
    v_valor := public.copas_dinheiro(v_partida.divisao, 'cota');
    v_caixa := v_caixa + v_valor;
    insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
    values (p_liga.id, v_clube.id, p_liga.temporada_atual, p_rodada, 'cota_tv', 'Cota ' || public.copas_nome(v_partida.divisao), v_valor);
    -- Economia 2: premio por chegar a fase (premioDeFase)
    v_valor := public.copas_premio_fase(v_partida.divisao, v_partida.fase, v_eco);
    if v_valor > 0 then
      v_caixa := v_caixa + v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga.id, v_clube.id, p_liga.temporada_atual, p_rodada, 'premiacao',
              'Premiação: chegou ' || case v_partida.fase when 'dezesseis_avos' then 'à 2ª fase' when 'oitavas' then 'às oitavas' else 'às quartas' end
              || ' ' || public.copas_nome(v_partida.divisao), v_valor);
    end if;
    if v_partida.fase <> 'final_unica' and v_partida.divisao <> 'MUN' and v_eco = 2 and v_partida.divisao = 'CB' then
      -- Copa do Brasil na economia 2: a renda pelo estadio do mandante, 70% para ele e 30% para o visitante
      select * into v_mand from public.clubes where id = v_partida.mandante_id;
      v_renda := public.financas_bilheteria(case when v_mand.divisao in ('A', 'B', 'C') then v_mand.divisao else 'A' end,
                                            v_mand.estadio_arquibancada, v_mand.obra_setor = 'arquibancada', v_mand.ingresso, v_mand.moral)
                 * case when public.sao_rivais(p_liga.id, v_partida.mandante_id, v_partida.visitante_id) then 2 else 1 end;
      v_valor := case when v_partida.mandante_id = v_clube.id then round(v_renda * 0.7 / 1000.0)::bigint * 1000
                      else v_renda - round(v_renda * 0.7 / 1000.0)::bigint * 1000 end;
      if v_valor > 0 then
        v_caixa := v_caixa + v_valor;
        insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
        values (p_liga.id, v_clube.id, p_liga.temporada_atual, p_rodada, 'bilheteria',
                case when public.sao_rivais(p_liga.id, v_partida.mandante_id, v_partida.visitante_id) then 'Bilheteria (clássico)' else 'Bilheteria' end
                || case when v_partida.mandante_id = v_clube.id then ' (70%)' else ' do mandante (30%)' end, v_valor);
      end if;
    elsif v_partida.mandante_id = v_clube.id and v_partida.fase <> 'final_unica' and v_partida.divisao <> 'MUN' then
      v_valor := public.financas_bilheteria(v_div, v_clube.estadio_arquibancada, v_clube.obra_setor = 'arquibancada', v_clube.ingresso, v_clube.moral);
      if public.sao_rivais(p_liga.id, v_partida.mandante_id, v_partida.visitante_id) then
        v_valor := v_valor * 2;
      end if;
      v_caixa := v_caixa + v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga.id, v_clube.id, p_liga.temporada_atual, p_rodada, 'bilheteria',
              case when public.sao_rivais(p_liga.id, v_partida.mandante_id, v_partida.visitante_id) then 'Bilheteria (clássico)' else 'Bilheteria' end, v_valor);
    end if;
    select coalesce(sum(salario), 0) into v_valor from public.jogadores where clube_id = v_clube.id;
    if v_clube.arquetipo = 'negociador' then
      v_valor := round(v_valor * 0.9);
    end if;
    if v_valor > 0 then
      v_caixa := v_caixa - v_valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga.id, v_clube.id, p_liga.temporada_atual, p_rodada, 'salarios', 'Salários da rodada', -v_valor);
    end if;
    for v_custo in select * from public.pre_jogo_custos(v_partida.id, v_clube.id) loop
      v_caixa := v_caixa - v_custo.valor;
      insert into public.extrato_financeiro (liga_id, clube_id, temporada, rodada, tipo, descricao, valor)
      values (p_liga.id, v_clube.id, p_liga.temporada_atual, p_rodada, v_custo.tipo, v_custo.descricao, -v_custo.valor);
    end loop;
    update public.clubes set caixa = v_caixa where id = v_clube.id;
  end loop;
end;
$$;
revoke all on function public.copas_financas_rodada(public.ligas, integer) from public, anon, authenticated;

-- Mercado mundial: traz para a liga um clube da tabela mundial (os jogadores dele passam a aparecer no
-- Mercado Aberto como clube da IA, com o preco e a negociacao de sempre).
create or replace function public.mundo_trazer_clube(p_liga uuid, p_real_id text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
begin
  if auth.uid() is null or not public.eh_membro_liga(p_liga) then
    raise exception 'Só quem joga nesta liga usa o mercado mundial.';
  end if;
  select * into v_liga from public.ligas where id = p_liga for update;
  if not public.copas_ativas(v_liga) or v_liga.status not in ('temporada', 'entre_temporadas') then
    raise exception 'O mercado mundial abre com a temporada em andamento (ou entre as temporadas).';
  end if;
  if not exists (select 1 from public.mundo_clubes where real_id = p_real_id) then
    raise exception 'Clube não encontrado na tabela mundial.';
  end if;
  return public.copas_materializar(v_liga, p_real_id);
end;
$$;
revoke all on function public.mundo_trazer_clube(uuid, text) from public, anon;
grant execute on function public.mundo_trazer_clube(uuid, text) to authenticated;

create or replace view public.ligas_resumo
with (security_invoker = true)
as
select
  l.*,
  p.apelido as criador_apelido,
  (select count(*) from public.clubes c where c.liga_id = l.id and c.dono_id is not null)::integer as vagas_humanas,
  (select count(*) from public.jogadores j where j.liga_id = l.id)::integer as total_jogadores
from public.ligas l
left join public.perfis p on p.id = l.criador_id;

-- Prancheta e treino do proprio clube (a coluna nao e legivel direto; ver as permissoes da tabela)
create or replace function public.minhas_pranchetas(p_liga uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(c.id, jsonb_build_object('prancheta', c.prancheta, 'treino', c.treino)), '{}'::jsonb)
  from public.clubes c
  where c.liga_id = p_liga and c.dono_id = auth.uid() and auth.uid() is not null;
$$;
revoke all on function public.minhas_pranchetas(uuid) from public, anon;
grant execute on function public.minhas_pranchetas(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 11s. CONTRATOS, PROPOSTAS DA IA, DE OLHO E AVISOS DO SININHO (decisoes do dono em 2026-12-28)
-- ---------------------------------------------------------------------
-- Contratos com prazo (src/lib/contratos.ts): quem chega a um clube de tecnico assina 1 a 4 temporadas
-- (veterano 33+ ate 2), sorteado pela seed da liga; clube da IA e a Copa Relampago ficam sem prazo
-- (null). Renovar estende 2 temporadas; o craque recusa clube pequeno demais (3+ estrelas acima da
-- divisao) e pede luvas em dobro com 2. Na virada quem tem contrato acabando sai de graca, menos quem
-- deixaria o elenco abaixo de 18 ou dos minimos (fica mais 1 temporada).
alter table public.jogadores add column if not exists contrato_ate smallint;

create or replace function public.contrato_duracao(p_seed text, p_jogador uuid, p_idade integer, p_temporada integer)
returns integer
language sql
immutable
set search_path = public
as $$
  select 1 + (abs(hashtext(p_seed || ':contrato:' || p_temporada || ':' || p_jogador::text)::bigint)
    % (case when p_idade >= 33 then 2 else 4 end))::integer;
$$;

-- Contrato novo a cada chegada (compra, leilao, multa, troca, peneira); livre ou IA = sem prazo
create or replace function public.jogadores_definir_contrato()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
begin
  if tg_op = 'UPDATE' and new.clube_id is not distinct from old.clube_id then
    return new;
  end if;
  if new.clube_id is null then
    new.contrato_ate := null;
    return new;
  end if;
  select l.* into v_liga from public.clubes c join public.ligas l on l.id = c.liga_id
  where c.id = new.clube_id and c.dono_id is not null;
  if v_liga.id is null or v_liga.config ->> 'modo' is not distinct from 'copa' then
    new.contrato_ate := null;
    return new;
  end if;
  new.contrato_ate := v_liga.temporada_atual + public.contrato_duracao(v_liga.seed::text, new.id, new.idade, v_liga.temporada_atual) - 1;
  return new;
end;
$$;
drop trigger if exists jogadores_contrato on public.jogadores;
create trigger jogadores_contrato before insert or update of clube_id on public.jogadores
  for each row execute function public.jogadores_definir_contrato();

-- Avisos do sininho gravados pelo servidor (contrato que acabou, multa sofrida, troca respondida,
-- proposta da IA que desistiu). Cada tecnico le so os do proprio clube.
create table if not exists public.avisos_clube (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  temporada integer not null,
  rodada integer,
  tipo text not null,
  texto text not null,
  criado_em timestamptz not null default now(),
  constraint avisos_clube_tipo_valido check (tipo in ('contrato_saiu', 'contrato_ficou', 'multa', 'troca', 'proposta_ia')),
  constraint avisos_clube_texto check (char_length(texto) between 1 and 200)
);
create index if not exists avisos_clube_idx on public.avisos_clube (clube_id, criado_em desc);
alter table public.avisos_clube enable row level security;
drop policy if exists avisos_clube_leitura on public.avisos_clube;
create policy avisos_clube_leitura on public.avisos_clube for select to authenticated
  using (exists (select 1 from public.clubes c where c.id = clube_id and c.dono_id = auth.uid()));

create or replace function public.aviso_do_clube(p_clube uuid, p_tipo text, p_texto text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
begin
  select l.* into v_liga from public.clubes c join public.ligas l on l.id = c.liga_id where c.id = p_clube and c.dono_id is not null;
  if v_liga.id is null then
    return;
  end if;
  insert into public.avisos_clube (liga_id, clube_id, temporada, rodada, tipo, texto)
  values (v_liga.id, p_clube, v_liga.temporada_atual, v_liga.rodada_atual, p_tipo, left(p_texto, 200));
end;
$$;

-- Troca respondida: quem propos recebe o aviso
create or replace function public.propostas_troca_avisar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.status in ('aceita', 'recusada') then
    perform public.aviso_do_clube(new.de_clube_id, 'troca',
      coalesce((select nome from public.clubes where id = new.para_clube_id), 'O outro clube')
      || case when new.status = 'aceita' then ' aceitou' else ' recusou' end || ' a sua proposta de troca.');
  end if;
  return new;
end;
$$;
drop trigger if exists propostas_troca_aviso on public.propostas_troca;
create trigger propostas_troca_aviso after update of status on public.propostas_troca
  for each row execute function public.propostas_troca_avisar();

-- Virada: contratos que acabam (contratosNaVirada em contratos.ts). Sai primeiro o de menor OVR.
create or replace function public.contratos_na_virada(p_liga uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube record;
  v_jog record;
  v_saem uuid[];
begin
  select * into v_liga from public.ligas where id = p_liga;
  if v_liga.config ->> 'modo' is not distinct from 'copa' then
    return;
  end if;
  for v_clube in select c.id from public.clubes c where c.liga_id = p_liga and c.dono_id is not null order by c.id loop
    v_saem := '{}';
    for v_jog in
      select j.id, j.nome from public.jogadores j
      where j.clube_id = v_clube.id and j.contrato_ate is not null and j.contrato_ate <= v_liga.temporada_atual
      order by j.overall, j.id::text
    loop
      if public.mercado_aberto_continua_completo(v_clube.id, v_saem || v_jog.id, '{}') then
        v_saem := v_saem || v_jog.id;
        perform public.aviso_do_clube(v_clube.id, 'contrato_saiu', v_jog.nome || ' saiu de graça: o contrato acabou.');
      else
        update public.jogadores set contrato_ate = v_liga.temporada_atual + 1 where id = v_jog.id;
        perform public.aviso_do_clube(v_clube.id, 'contrato_ficou', v_jog.nome || ' ficou mais 1 temporada: sem ele o elenco ficaria incompleto.');
      end if;
    end loop;
    update public.jogadores set clube_id = null where id = any (v_saem);
  end loop;
end;
$$;

-- Propostas da IA (src/lib/propostasIA.ts): 1 chance em 3 por rodada e por clube de tecnico, de 90% a
-- 130% do Preco Base, valem ate a proxima rodada fechar; aceitar, recusar ou 1 contraproposta.
create table if not exists public.propostas_ia (
  id uuid primary key default gen_random_uuid(),
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  jogador_id uuid not null references public.jogadores (id) on delete cascade,
  jogador_nome text not null,
  posicao text not null,
  overall integer not null,
  clube_id uuid not null references public.clubes (id) on delete cascade,
  comprador_id uuid not null references public.clubes (id) on delete cascade,
  valor bigint not null,
  status text not null default 'aberta',
  contra bigint,
  criada_em timestamptz not null default now(),
  respondida_em timestamptz,
  constraint propostas_ia_status_valido check (status in ('aberta', 'aceita', 'recusada', 'desistiu', 'expirada', 'cancelada')),
  constraint propostas_ia_valor_valido check (valor > 0 and (contra is null or contra > 0))
);
create index if not exists propostas_ia_clube_idx on public.propostas_ia (clube_id, criada_em desc);
create index if not exists propostas_ia_liga_idx on public.propostas_ia (liga_id, status);

-- Jogador que trocou de clube (multa, troca, venda): a proposta aberta por ele perde o sentido
create or replace function public.propostas_ia_jogador_saiu()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.propostas_ia set status = 'cancelada', respondida_em = now()
  where jogador_id = new.id and status = 'aberta' and clube_id is distinct from new.clube_id;
  return null;
end;
$$;
drop trigger if exists jogadores_propostas_ia on public.jogadores;
create trigger jogadores_propostas_ia after update of clube_id on public.jogadores
  for each row when (old.clube_id is distinct from new.clube_id) execute function public.propostas_ia_jogador_saiu();
alter table public.propostas_ia enable row level security;
drop policy if exists propostas_ia_leitura on public.propostas_ia;
create policy propostas_ia_leitura on public.propostas_ia for select to authenticated
  using (exists (select 1 from public.clubes c where c.id = clube_id and c.dono_id = auth.uid()));

create or replace function public.propostas_ia_rodada(p_liga uuid, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube public.clubes;
  v_sorteio bigint;
  v_alvo record;
  v_pct integer;
  v_valor bigint;
  v_comprador uuid;
  v_ordem integer;
begin
  select * into v_liga from public.ligas where id = p_liga;
  -- A proposta da rodada anterior que ninguem respondeu expira
  update public.propostas_ia set status = 'expirada', respondida_em = now()
  where liga_id = p_liga and status = 'aberta' and (temporada < v_liga.temporada_atual or rodada < p_rodada);
  for v_clube in select c.* from public.clubes c where c.liga_id = p_liga and c.dono_id is not null and c.divisao in ('A', 'B', 'C') order by c.id loop
    continue when abs(hashtext(v_liga.seed::text || ':proposta_ia:' || v_liga.temporada_atual || ':' || p_rodada || ':' || v_clube.id::text)::bigint) % 1000 >= 333;
    continue when exists (select 1 from public.propostas_ia where clube_id = v_clube.id and status = 'aberta');
    -- Peso de cada jogador (pesoDaProposta): OVR, reputacao, jogos; craque em clube pequeno em dobro
    v_sorteio := abs(hashtext(v_liga.seed::text || ':proposta_ia_jogador:' || v_liga.temporada_atual || ':' || p_rodada || ':' || v_clube.id::text)::bigint);
    with x as (
      select j.id, round((1 + greatest(0, j.overall - 55) / 5.0 + coalesce(j.reputacao, public.reputacao_pelo_ovr(j.overall))
          + least(j.jogos_temporada, 20) / 5.0)
        * (case when coalesce(j.reputacao, public.reputacao_pelo_ovr(j.overall))
                 - (case v_clube.divisao when 'A' then 3 when 'B' then 2 else 1 end) >= 2 then 2 else 1 end) * 100)::bigint as peso
      from public.jogadores j
      where j.clube_id = v_clube.id and j.lesao_rodadas = 0 and j.trava_revenda = 0
        and public.mercado_aberto_continua_completo(v_clube.id, array[j.id], '{}')
    ), a as (
      select x.id, sum(x.peso) over (order by x.id::text) as acumulado, sum(x.peso) over () as total from x
    )
    select j.* into v_alvo from a join public.jogadores j on j.id = a.id
    where a.total > 0 and a.acumulado > v_sorteio % a.total order by a.acumulado limit 1;
    continue when not found;
    v_pct := 90 + (abs(hashtext(v_liga.seed::text || ':proposta_ia_valor:' || v_liga.temporada_atual || ':' || p_rodada || ':' || v_clube.id::text)::bigint) % 41)::integer;
    v_valor := greatest(50000, (round(v_alvo.preco_base * v_pct / 100.0 / 50000.0) * 50000)::bigint);
    v_ordem := case v_clube.divisao when 'A' then 0 when 'B' then 1 else 2 end;
    select c.id into v_comprador from public.clubes c
    where c.liga_id = p_liga and c.dono_id is null and c.divisao in ('A', 'B', 'C') and c.caixa >= v_valor
      and (case c.divisao when 'A' then 0 when 'B' then 1 else 2 end) <= v_ordem
    order by (case c.divisao when 'A' then 0 when 'B' then 1 else 2 end),
             (select count(*) from public.jogadores j where j.clube_id = c.id and j.posicao = v_alvo.posicao),
             c.id::text
    limit 1;
    continue when v_comprador is null;
    insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
    values (p_liga, v_liga.temporada_atual, p_rodada, v_alvo.id, v_alvo.nome, v_alvo.posicao, v_alvo.overall, v_clube.id, v_comprador, v_valor);
  end loop;
end;
$$;

-- Confere a proposta aberta do meu clube e o jogador (comum a aceitar e contrapropor)
create or replace function public.proposta_ia_conferir(p_proposta uuid)
returns public.propostas_ia
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.propostas_ia;
  v_jog public.jogadores;
begin
  select * into v_prop from public.propostas_ia where id = p_proposta for update;
  if v_prop.id is null then
    raise exception 'Esta proposta não existe mais.';
  end if;
  if not exists (select 1 from public.clubes c where c.id = v_prop.clube_id and c.dono_id = auth.uid() and auth.uid() is not null) then
    raise exception 'Esta proposta não é para o seu clube.';
  end if;
  if v_prop.status <> 'aberta' then
    raise exception 'Esta proposta já foi respondida ou expirou.';
  end if;
  perform public.mercado_aberto_janela(v_prop.liga_id);
  select * into v_jog from public.jogadores where id = v_prop.jogador_id for update;
  if v_jog.id is null or v_jog.clube_id is distinct from v_prop.clube_id then
    raise exception 'Este jogador não está mais no seu elenco.';
  end if;
  return v_prop;
end;
$$;

create or replace function public.proposta_ia_responder(p_proposta uuid, p_aceitar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.propostas_ia;
begin
  v_prop := public.proposta_ia_conferir(p_proposta);
  if not p_aceitar then
    update public.propostas_ia set status = 'recusada', respondida_em = now() where id = p_proposta;
    return;
  end if;
  if not public.mercado_aberto_continua_completo(v_prop.clube_id, array[v_prop.jogador_id], '{}') then
    raise exception 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  if (select caixa from public.clubes where id = v_prop.comprador_id for update) < v_prop.valor then
    raise exception 'O clube da IA não tem mais caixa para essa compra.';
  end if;
  perform public.mercado_transferir(v_prop.jogador_id, v_prop.comprador_id, v_prop.valor, 'compra');
  update public.propostas_ia set status = 'aceita', respondida_em = now() where id = p_proposta;
end;
$$;

-- Contraproposta (responderContraproposta): a IA aceita ate um teto escondido de 105% a 125% da proposta
create or replace function public.proposta_ia_contra(p_proposta uuid, p_valor bigint)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.propostas_ia;
  v_teto bigint;
  v_caixa bigint;
  v_seed text;
begin
  v_prop := public.proposta_ia_conferir(p_proposta);
  if p_valor is null or p_valor <= v_prop.valor then
    raise exception 'A contraproposta precisa ser maior que a proposta.';
  end if;
  if not public.mercado_aberto_continua_completo(v_prop.clube_id, array[v_prop.jogador_id], '{}') then
    raise exception 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  select seed::text into v_seed from public.ligas where id = v_prop.liga_id;
  v_teto := (round(v_prop.valor * (105 + abs(hashtext(v_seed || ':proposta_ia_teto:' || v_prop.id::text)::bigint) % 21) / 100.0 / 50000.0) * 50000)::bigint;
  select caixa into v_caixa from public.clubes where id = v_prop.comprador_id for update;
  if p_valor <= v_teto and p_valor <= v_caixa then
    perform public.mercado_transferir(v_prop.jogador_id, v_prop.comprador_id, p_valor, 'compra');
    update public.propostas_ia set status = 'aceita', contra = p_valor, respondida_em = now() where id = p_proposta;
    return 'aceita';
  end if;
  update public.propostas_ia set status = 'desistiu', contra = p_valor, respondida_em = now() where id = p_proposta;
  return 'desiste';
end;
$$;

-- De olho (decisao do dono: "Sim, dizendo quem"): a estrela num jogador de outro tecnico no Mercado
-- Aberto avisa o dono dele ("Fulano esta de olho em X"), sem mostrar valor.
create table if not exists public.observacoes (
  clube_id uuid not null references public.clubes (id) on delete cascade,
  jogador_id uuid not null references public.jogadores (id) on delete cascade,
  liga_id uuid not null references public.ligas (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (clube_id, jogador_id)
);
alter table public.observacoes enable row level security;

create or replace function public.observar_jogador(p_jogador uuid, p_observar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_clube public.clubes;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  if v_jog.id is null then
    raise exception 'Jogador não encontrado.';
  end if;
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  if not p_observar then
    delete from public.observacoes where clube_id = v_clube.id and jogador_id = p_jogador;
    return;
  end if;
  if v_jog.clube_id is null or v_jog.clube_id = v_clube.id
     or not exists (select 1 from public.clubes c where c.id = v_jog.clube_id and c.dono_id is not null) then
    raise exception 'Só dá para ficar de olho em jogadores de outros técnicos.';
  end if;
  insert into public.observacoes (clube_id, jogador_id, liga_id) values (v_clube.id, p_jogador, v_jog.liga_id)
  on conflict do nothing;
end;
$$;

-- Quem eu observo (estrelas acesas) e quem esta de olho nos meus jogadores
create or replace function public.de_olho(p_liga uuid)
returns table (jogador_id uuid, jogador_nome text, clube_id uuid, clube_nome text, tecnico text, meu boolean)
language sql
stable
security definer
set search_path = public
as $$
  select o.jogador_id, j.nome, oc.id, oc.nome, coalesce(p.apelido, 'Um técnico'), false
  from public.clubes meu
  join public.jogadores j on j.clube_id = meu.id
  join public.observacoes o on o.jogador_id = j.id
  join public.clubes oc on oc.id = o.clube_id
  left join public.perfis p on p.id = oc.dono_id
  where meu.liga_id = p_liga and meu.dono_id = auth.uid() and auth.uid() is not null and oc.id <> meu.id
  union all
  select o.jogador_id, j.nome, j.clube_id, coalesce(c.nome, ''), '', true
  from public.clubes meu
  join public.observacoes o on o.clube_id = meu.id
  join public.jogadores j on j.id = o.jogador_id
  left join public.clubes c on c.id = j.clube_id
  where meu.liga_id = p_liga and meu.dono_id = auth.uid() and auth.uid() is not null;
$$;

-- ---------------------------------------------------------------------
-- 13. ROW LEVEL SECURITY (RLS)
-- ---------------------------------------------------------------------
alter table public.perfis enable row level security;
alter table public.perfis_segredos enable row level security;
alter table public.ligas enable row level security;
alter table public.clubes enable row level security;
alter table public.jogadores enable row level security;
alter table public.mercado_rodadas enable row level security;
alter table public.mercado_interesses enable row level security;
alter table public.mercado_confirmacoes enable row level security;
alter table public.leiloes enable row level security;
alter table public.leilao_lances enable row level security;
alter table public.leilao_lances_automaticos enable row level security;
alter table public.propostas_troca enable row level security;
alter table public.peneiras_base enable row level security;
alter table public.partidas enable row level security;
alter table public.classificacao enable row level security;
alter table public.extrato_financeiro enable row level security;
alter table public.rivalidades enable row level security;
alter table public.gazeta_manchetes enable row level security;
alter table public.trofeus enable row level security;
alter table public.legado_idolos enable row level security;
alter table public.temporadas_historico enable row level security;

-- perfis: todos leem apelidos; cada um edita o seu (criacao via RPC)
drop policy if exists perfis_leitura on public.perfis;
create policy perfis_leitura on public.perfis for select to authenticated using (true);
drop policy if exists perfis_edicao on public.perfis;
create policy perfis_edicao on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- perfis_segredos: nenhuma policy de proposito (somente funcoes security definer)
-- leilao_lances_automaticos: nenhuma policy de proposito (teto secreto; somente funcoes security definer)

-- PRINCIPIO DO MENOR PRIVILEGIO: o navegador NUNCA altera dinheiro, elenco, niveis
-- ou status direto nas tabelas. Toda mudanca de estado do jogo passa por funcoes
-- security definer (RPC) que validam as regras no servidor. Por isso nao existem
-- policies de UPDATE em ligas, clubes e jogadores. (Bug catalogado em 2026-12-14.)

-- Leitura por liga (auditoria de 2026-12-22): cada um ve so as ligas em que esta (criador ou dono de
-- clube) e as que estao no lobby (para escolher a vaga). Ligas, clubes e jogadores de outras ligas em
-- andamento ficam fora do alcance de quem nao joga nelas.
create or replace function public.liga_visivel(p_liga uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.ligas l where l.id = p_liga and l.status = 'lobby')
      or public.eh_membro_liga(p_liga);
$$;
revoke all on function public.liga_visivel(uuid) from public, anon;
grant execute on function public.liga_visivel(uuid) to authenticated;

-- As mesmas ligas de liga_visivel, de uma vez so (teste de carga de 2026-12-28): nas regras de leitura de
-- clubes e jogadores a conta `liga_id in (select ligas_que_vejo())` roda UMA vez por consulta, em vez de
-- uma vez por linha (com 6 tecnicos a lista de 2.028 jogadores levava 20 s e chegava perto do corte de 8 s
-- do banco gratuito). Quem ve o que nao muda: lobby, criador ou dono de clube.
create or replace function public.ligas_que_vejo()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select l.id from public.ligas l where l.status = 'lobby' or (auth.uid() is not null and l.criador_id = auth.uid())
  union
  select c.liga_id from public.clubes c where auth.uid() is not null and c.dono_id = auth.uid();
$$;
revoke all on function public.ligas_que_vejo() from public, anon;
grant execute on function public.ligas_que_vejo() to authenticated;

-- As mesmas ligas de eh_membro_liga, de uma vez so (mesmo motivo de ligas_que_vejo): nas regras de leitura
-- das tabelas so de quem joga (partidas, mercado, extrato...) a conta roda UMA vez por consulta. Com 6
-- tecnicos o calendario (1.036 jogos) levava ate 3,7 s. Quem ve o que nao muda: criador ou dono de clube.
create or replace function public.ligas_em_que_jogo()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select l.id from public.ligas l where auth.uid() is not null and l.criador_id = auth.uid()
  union
  select c.liga_id from public.clubes c where auth.uid() is not null and c.dono_id = auth.uid();
$$;
revoke all on function public.ligas_em_que_jogo() from public, anon;
grant execute on function public.ligas_em_que_jogo() to authenticated;

-- ligas: le quem esta nela ou se ainda esta no lobby; o criador cria (sempre em lobby) e so apaga enquanto em lobby
drop policy if exists ligas_leitura on public.ligas;
-- Colunas da propria linha (status e criador) direto na regra: a linha que acabou de nascer no
-- insert ... returning ainda nao aparece para a consulta de dentro de liga_visivel
create policy ligas_leitura on public.ligas for select to authenticated
  using (status = 'lobby' or criador_id = auth.uid() or public.eh_membro_liga(id));
drop policy if exists ligas_criacao on public.ligas;
create policy ligas_criacao on public.ligas for insert to authenticated
  with check (criador_id = auth.uid() and status = 'lobby' and temporada_atual = 1 and rodada_atual = 0);
drop policy if exists ligas_edicao on public.ligas;
drop policy if exists ligas_exclusao on public.ligas;
create policy ligas_exclusao on public.ligas for delete to authenticated
  using (criador_id = auth.uid() and status = 'lobby');

-- clubes: o criador da liga gera os 64 clubes IA no lobby (sem dono, sem dinheiro). Clube ficticio
-- nasce com estadio nivel 1; clube REAL nasce com os niveis do estadio real (1 a 5, regra de
-- src/lib/estadio/clubesReais.ts, decisao do dono em 2026-12-15). Quem assume a vaga de um clube real
-- volta ao nivel 1 (assumir_vaga). Assumir uma vaga e feito pela RPC assumir_vaga.
drop policy if exists clubes_leitura on public.clubes;
create policy clubes_leitura on public.clubes for select to authenticated using (liga_id in (select public.ligas_que_vejo()));
drop policy if exists clubes_criacao on public.clubes;
create policy clubes_criacao on public.clubes for insert to authenticated
  with check (
    public.liga_em_lobby_do_criador(liga_id)
    and dono_id is null and eh_ia and caixa = 0
    -- Estrangeiro das copas so entra pelo banco (copas_materializar)
    and divisao <> 'X'
    -- Vagas 21 a 32 da divisao 'A' so na Copa Relampago (a constraint nao enxerga a liga)
    and (divisao <> 'A' or vaga <= 20 or public.liga_eh_copa(liga_id))
    and (real_id is not null
      or (estadio_arquibancada = 1 and estadio_gramado = 1 and estadio_ct = 1 and estadio_iluminacao = 1))
  );
drop policy if exists clubes_edicao on public.clubes;

-- jogadores: o criador importa e apaga atletas LIVRES enquanto a liga esta no lobby
drop policy if exists jogadores_leitura on public.jogadores;
create policy jogadores_leitura on public.jogadores for select to authenticated using (liga_id in (select public.ligas_que_vejo()));
drop policy if exists jogadores_criacao on public.jogadores;
create policy jogadores_criacao on public.jogadores for insert to authenticated
  with check (public.liga_em_lobby_do_criador(liga_id) and clube_id is null);
drop policy if exists jogadores_edicao on public.jogadores;
drop policy if exists jogadores_exclusao on public.jogadores;
create policy jogadores_exclusao on public.jogadores for delete to authenticated
  using (public.liga_em_lobby_do_criador(liga_id) and clube_id is null);

-- mercado_interesses: SECRETO (cada clube so ve e mexe nos seus)
drop policy if exists interesses_leitura on public.mercado_interesses;
create policy interesses_leitura on public.mercado_interesses for select to authenticated
  using (exists (select 1 from public.clubes c where c.id = clube_id and c.dono_id = auth.uid()));
-- marcar e desmarcar so pela funcao marcar_interesse (trava anti-falencia e prazo da rodada)
drop policy if exists interesses_criacao on public.mercado_interesses;
drop policy if exists interesses_exclusao on public.mercado_interesses;

-- Demais tabelas da liga: SOMENTE leitura para quem joga nela. A escrita sera feita pelas
-- funcoes RPC de cada marco (mercado, leilao, partidas, temporadas), nunca direto.
do $$
declare
  t text;
begin
  foreach t in array array[
    'mercado_rodadas', 'mercado_confirmacoes', 'leiloes', 'leilao_lances', 'propostas_troca',
    'peneiras_base', 'partidas', 'classificacao', 'extrato_financeiro', 'rivalidades',
    'gazeta_manchetes', 'trofeus', 'legado_idolos', 'temporadas_historico', 'leiloes_divida',
    'rodadas_sala', 'rodada_prontos', 'transferencias_ia'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_leitura', t);
    execute format('create policy %I on public.%I for select to authenticated using (liga_id in (select public.ligas_em_que_jogo()))', t || '_leitura', t);
    execute format('drop policy if exists %I on public.%I', t || '_escrita', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 14. PERMISSOES DAS FUNCOES
-- ---------------------------------------------------------------------
revoke all on function public.entrar_com_apelido(text, text) from public, anon;
grant execute on function public.entrar_com_apelido(text, text) to authenticated;
revoke all on function public.assumir_vaga(uuid, text, text, text, text, double precision, double precision, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.assumir_vaga(uuid, text, text, text, text, double precision, double precision, jsonb, jsonb, jsonb) to authenticated;
revoke all on function public.assumir_vaga_automatica(uuid, text, text, text, text, double precision, double precision, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.assumir_vaga_automatica(uuid, text, text, text, text, double precision, double precision, jsonb, jsonb, jsonb) to authenticated;
revoke all on function public.salvar_identidade_clube(uuid, text, text, text, text, double precision, double precision, integer, text, text, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.salvar_identidade_clube(uuid, text, text, text, text, double precision, double precision, integer, text, text, jsonb, jsonb, jsonb, jsonb) to authenticated;
revoke all on function public.escudo_valido(jsonb) from public, anon;
grant execute on function public.escudo_valido(jsonb) to authenticated;
revoke all on function public.uniforme_valido(jsonb) from public, anon;
grant execute on function public.uniforme_valido(jsonb) to authenticated;
-- Mercado (Marco 3): o navegador chama so estas; as auxiliares ficam fechadas
revoke all on function public.abrir_mercado(uuid) from public, anon;
grant execute on function public.abrir_mercado(uuid) to authenticated;
revoke all on function public.marcar_interesse(uuid, boolean) from public, anon;
grant execute on function public.marcar_interesse(uuid, boolean) to authenticated;
revoke all on function public.confirmar_alvos(uuid) from public, anon;
grant execute on function public.confirmar_alvos(uuid) to authenticated;
revoke all on function public.avancar_mercado(uuid) from public, anon;
grant execute on function public.avancar_mercado(uuid) to authenticated;
revoke all on function public.dar_lance(uuid, bigint) from public, anon;
grant execute on function public.dar_lance(uuid, bigint) to authenticated;
revoke all on function public.encerrar_compras(uuid) from public, anon;
grant execute on function public.encerrar_compras(uuid) to authenticated;
revoke all on function public.completar_e_encerrar_mercado(uuid) from public, anon;
grant execute on function public.completar_e_encerrar_mercado(uuid) to authenticated;
revoke all on function public.estado_mercado(uuid) from public, anon;
grant execute on function public.estado_mercado(uuid) to authenticated;
revoke all on function public.marcar_pronto(uuid, boolean) from public, anon;
grant execute on function public.marcar_pronto(uuid, boolean) to authenticated;
revoke all on function public.comecar_sem_quem_falta(uuid) from public, anon;
grant execute on function public.comecar_sem_quem_falta(uuid) to authenticated;
revoke all on function public.pausar_mercado(uuid) from public, anon;
grant execute on function public.pausar_mercado(uuid) to authenticated;
revoke all on function public.retomar_mercado(uuid) from public, anon;
grant execute on function public.retomar_mercado(uuid) to authenticated;
revoke all on function public.definir_lance_automatico(uuid, bigint) from public, anon;
grant execute on function public.definir_lance_automatico(uuid, bigint) to authenticated;
revoke all on function public.mercado_completo(uuid) from public, anon, authenticated;
revoke all on function public.mercado_reserva_clube(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.mercado_iniciar_sala(uuid) from public, anon, authenticated;
revoke all on function public.mercado_checar_selecao(public.mercado_rodadas) from public, anon, authenticated;
revoke all on function public.mercado_resolver_automaticos(uuid) from public, anon, authenticated;
revoke all on function public.mercado_cabe(uuid, bigint, uuid[]) from public, anon, authenticated;
revoke all on function public.mercado_escolher(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.mercado_escolher_na_posicao(uuid, uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.mercado_transferir(uuid, uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.mercado_fechar(uuid) from public, anon, authenticated;
revoke all on function public.mercado_nova_rodada(uuid) from public, anon, authenticated;
-- Economia (Marco 3b): o navegador chama obra e Banco; o fechamento da rodada e a premiacao sao do motor
revoke all on function public.iniciar_obra(uuid, text) from public, anon;
grant execute on function public.iniciar_obra(uuid, text) to authenticated;
revoke all on function public.pegar_emprestimo(uuid, text, bigint) from public, anon;
grant execute on function public.pegar_emprestimo(uuid, text, bigint) to authenticated;
revoke all on function public.quitar_emprestimo(uuid) from public, anon;
grant execute on function public.quitar_emprestimo(uuid) to authenticated;
revoke all on function public.lance_leilao_divida(uuid, uuid, bigint) from public, anon;
grant execute on function public.lance_leilao_divida(uuid, uuid, bigint) to authenticated;
revoke all on function public.processar_financas_rodada(uuid, integer) from public, anon, authenticated;
revoke all on function public.financas_premiar(uuid, integer) from public, anon, authenticated;
revoke all on function public.financas_cota(text, boolean, integer, integer) from public, anon, authenticated;
revoke all on function public.financas_bilheteria(text, integer, boolean, text, integer) from public, anon, authenticated;
revoke all on function public.financas_custo_obra(text, integer) from public, anon, authenticated;
revoke all on function public.financas_nivel(public.clubes, text) from public, anon, authenticated;
-- Temporada (Marco 5c): o navegador grava o jogo, a prancheta e fecha a rodada; o calendario e interno
revoke all on function public.salvar_prancheta(uuid, jsonb) from public, anon;
grant execute on function public.salvar_prancheta(uuid, jsonb) to authenticated;
revoke all on function public.registrar_partida(uuid, jsonb) from public, anon;
grant execute on function public.registrar_partida(uuid, jsonb) to authenticated;
revoke all on function public.concluir_rodada(uuid, integer, jsonb) from public, anon;
grant execute on function public.concluir_rodada(uuid, integer, jsonb) to authenticated;
revoke all on function public.temporada_gerar_calendario(uuid) from public, anon, authenticated;
revoke all on function public.temporada_chave_sorteio(integer, bigint) from public, anon, authenticated;
revoke all on function public.temporada_moral_depois(integer, integer, integer, text) from public, anon, authenticated;
revoke all on function public.jogadores_contar_chegada() from public, anon, authenticated;
revoke all on function public.treino_depois_da_rodada(jsonb, text, text, text) from public, anon, authenticated;
revoke all on function public.base_ia_subir(uuid, uuid, text, bigint, integer, integer) from public, anon, authenticated;
revoke all on function public.temporada_resultado_valido(jsonb) from public, anon, authenticated;
revoke all on function public.condicao_valida(jsonb) from public, anon, authenticated;
revoke all on function public.condicao_depois_da_rodada(uuid, integer) from public, anon, authenticated;
-- Marco 6: mercado durante e entre temporadas (as acoes do tecnico abertas; os ajudantes internos)
revoke all on function public.mercado_aberto_meu_clube(uuid) from public, anon, authenticated;
revoke all on function public.mercado_aberto_janela(uuid) from public, anon, authenticated;
revoke all on function public.mercado_aberto_continua_completo(uuid, uuid[], uuid[]) from public, anon, authenticated;
revoke all on function public.mercado_aberto_comprar(uuid) from public, anon;
revoke all on function public.mercado_aberto_ofertar(uuid, bigint) from public, anon;
revoke all on function public.mercado_aberto_pechinchar(uuid) from public, anon;
revoke all on function public.mercado_aberto_minhas_negociacoes(uuid) from public, anon;
revoke all on function public.negociacao_aplicar(bigint, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.negociacao_negociador(bigint, text) from public, anon, authenticated;
revoke all on function public.negociacao_desconto_lesao(integer) from public, anon, authenticated;
revoke all on function public.negociacao_desconto_encalhado(integer) from public, anon, authenticated;
revoke all on function public.negociacao_situacao(uuid) from public, anon, authenticated;
revoke all on function public.negociacao_fator_pedido(text, integer) from public, anon, authenticated;
revoke all on function public.negociacao_pedido(uuid, uuid) from public, anon, authenticated;
revoke all on function public.negociacao_minimo(bigint, integer) from public, anon, authenticated;
revoke all on function public.negociacao_estrela(integer, text, text) from public, anon, authenticated;
revoke all on function public.negociacao_conferir(uuid, uuid) from public, anon, authenticated;
revoke all on function public.negociacao_fechar(uuid, uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.jogadores_zerar_livre() from public, anon, authenticated;
revoke all on function public.mercado_aberto_vender(uuid) from public, anon;
revoke all on function public.mercado_aberto_multa(uuid) from public, anon;
revoke all on function public.mercado_aberto_renovar(uuid) from public, anon;
revoke all on function public.troca_propor(uuid, uuid[], uuid[], bigint) from public, anon;
revoke all on function public.troca_responder(uuid, boolean) from public, anon;
revoke all on function public.troca_cancelar(uuid) from public, anon;
revoke all on function public.peneira_abrir(uuid, text) from public, anon;
revoke all on function public.peneira_escolher(uuid, integer) from public, anon;
grant execute on function public.mercado_aberto_comprar(uuid), public.mercado_aberto_ofertar(uuid, bigint), public.mercado_aberto_pechinchar(uuid),
  public.mercado_aberto_minhas_negociacoes(uuid),
  public.mercado_aberto_vender(uuid), public.mercado_aberto_multa(uuid),
  public.mercado_aberto_renovar(uuid), public.troca_propor(uuid, uuid[], uuid[], bigint), public.troca_responder(uuid, boolean),
  public.troca_cancelar(uuid), public.peneira_abrir(uuid, text), public.peneira_escolher(uuid, integer) to authenticated;
-- Marco 5d: fim de temporada (so as 3 acoes do tecnico ficam abertas; o resto e interno)
revoke all on function public.temporada_penaltis(public.partidas, jsonb) from public, anon, authenticated;
revoke all on function public.temporada_tabela(uuid, integer, text, text, integer) from public, anon, authenticated;
revoke all on function public.temporada_vencedor(public.partidas, public.partidas) from public, anon, authenticated;
revoke all on function public.temporada_confrontos(uuid, integer, text, text, boolean) from public, anon, authenticated;
revoke all on function public.temporada_novo_jogo(public.ligas, integer, text, text, integer, uuid, uuid) from public, anon, authenticated;
revoke all on function public.temporada_ida_e_volta(public.ligas, integer, text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.temporada_divisao_concluida(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.temporada_proxima_fase(uuid, text) from public, anon, authenticated;
revoke all on function public.copa_vencedor(public.partidas) from public, anon, authenticated;
revoke all on function public.copa_gerar_calendario(public.ligas) from public, anon, authenticated;
revoke all on function public.copa_proxima_fase(uuid) from public, anon, authenticated;
revoke all on function public.temporada_resultado(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.temporada_avancar_fases(uuid) from public, anon, authenticated;
revoke all on function public.temporada_evolucao(integer, integer, integer, double precision) from public, anon, authenticated;
revoke all on function public.temporada_evolucao_com_jogos(integer, integer, integer, double precision, integer) from public, anon, authenticated;
revoke all on function public.temporada_preco_base(integer) from public, anon, authenticated;
revoke all on function public.preco_fator_idade(integer) from public, anon, authenticated;
revoke all on function public.preco_fator_vitrine(text) from public, anon, authenticated;
revoke all on function public.preco_do_jogador(integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.salario_do_jogador(integer, integer, integer) from public, anon, authenticated;
revoke all on function public.reputacao_pelo_ovr(integer) from public, anon, authenticated;
revoke all on function public.reputacao_na_virada(integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.marcar_aposentadoria(uuid, boolean) from public, anon;
grant execute on function public.marcar_aposentadoria(uuid, boolean) to authenticated;
revoke all on function public.confirmar_virada(uuid) from public, anon;
grant execute on function public.confirmar_virada(uuid) to authenticated;
revoke all on function public.virar_temporada(uuid) from public, anon;
grant execute on function public.virar_temporada(uuid) to authenticated;
-- Sala da Rodada: so as 2 acoes do tecnico ficam abertas
revoke all on function public.rodada_sala_abrir() from public, anon, authenticated;
revoke all on function public.rodada_tecnicos_pendentes(uuid) from public, anon, authenticated;
revoke all on function public.rodada_comecou(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.pre_jogo_custos(uuid, uuid) from public, anon, authenticated;
revoke all on function public.rivalidades_atualizar(uuid) from public, anon, authenticated;
revoke all on function public.leiloes_divida_fechar(uuid, integer) from public, anon, authenticated;
revoke all on function public.mercado_ia_rodada(uuid, integer) from public, anon, authenticated;
-- 11s: contratos, propostas da IA, de olho e avisos
revoke all on function public.contrato_duracao(text, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.jogadores_definir_contrato() from public, anon, authenticated;
revoke all on function public.propostas_ia_jogador_saiu() from public, anon, authenticated;
revoke all on function public.aviso_do_clube(uuid, text, text) from public, anon, authenticated;
revoke all on function public.propostas_troca_avisar() from public, anon, authenticated;
revoke all on function public.contratos_na_virada(uuid) from public, anon, authenticated;
revoke all on function public.propostas_ia_rodada(uuid, integer) from public, anon, authenticated;
revoke all on function public.proposta_ia_conferir(uuid) from public, anon, authenticated;
revoke all on function public.proposta_ia_responder(uuid, boolean) from public, anon;
revoke all on function public.proposta_ia_contra(uuid, bigint) from public, anon;
revoke all on function public.observar_jogador(uuid, boolean) from public, anon;
revoke all on function public.de_olho(uuid) from public, anon;
grant execute on function public.proposta_ia_responder(uuid, boolean), public.proposta_ia_contra(uuid, bigint),
  public.observar_jogador(uuid, boolean), public.de_olho(uuid) to authenticated;
revoke all on function public.sao_rivais(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.preparo_salvar(uuid, text, text, text) from public, anon;
grant execute on function public.preparo_salvar(uuid, text, text, text) to authenticated;
revoke all on function public.preparo_evento(uuid, text, boolean) from public, anon;
grant execute on function public.preparo_evento(uuid, text, boolean) to authenticated;
revoke all on function public.preparos_do_jogo(uuid) from public, anon;
grant execute on function public.preparos_do_jogo(uuid) to authenticated;
revoke all on function public.escolher_legado(uuid, text) from public, anon;
grant execute on function public.escolher_legado(uuid, text) to authenticated;
revoke all on function public.rodada_marcar_inicio(public.ligas) from public, anon, authenticated;
revoke all on function public.sala_da_rodada(uuid) from public, anon;
grant execute on function public.sala_da_rodada(uuid) to authenticated;
revoke all on function public.marcar_pronto_rodada(uuid, boolean) from public, anon;
grant execute on function public.marcar_pronto_rodada(uuid, boolean) to authenticated;
revoke all on function public.comecar_rodada_sem_quem_falta(uuid) from public, anon;
grant execute on function public.comecar_rodada_sem_quem_falta(uuid) to authenticated;
-- Partida ao vivo entre amigos: entrar, sincronizar e assumir quem sumiu
revoke all on function public.ao_vivo_lado(public.partidas) from public, anon, authenticated;
revoke all on function public.ao_vivo_foto(public.partidas_ao_vivo, smallint, integer) from public, anon, authenticated;
revoke all on function public.ao_vivo_entrar(uuid, text) from public, anon;
grant execute on function public.ao_vivo_entrar(uuid, text) to authenticated;
revoke all on function public.ao_vivo_sincronizar(uuid, jsonb, integer, integer) from public, anon;
grant execute on function public.ao_vivo_sincronizar(uuid, jsonb, integer, integer) to authenticated;
revoke all on function public.ao_vivo_assumir_ausente(uuid) from public, anon;
grant execute on function public.ao_vivo_assumir_ausente(uuid) to authenticated;
revoke all on function public.sair_da_liga(uuid) from public, anon;
grant execute on function public.sair_da_liga(uuid) to authenticated;
revoke all on function public.definir_arquetipo(uuid, text) from public, anon;
grant execute on function public.definir_arquetipo(uuid, text) to authenticated;
revoke all on function public.apagar_liga(uuid, text) from public, anon;
grant execute on function public.apagar_liga(uuid, text) to authenticated;
revoke all on function public.distribuir_elencos_reais(uuid) from public, anon;
grant execute on function public.distribuir_elencos_reais(uuid) to authenticated;
revoke all on function public.eh_membro_liga(uuid) from public, anon;
grant execute on function public.eh_membro_liga(uuid) to authenticated;
revoke all on function public.eh_criador_liga(uuid) from public, anon;
grant execute on function public.eh_criador_liga(uuid) to authenticated;
revoke all on function public.liga_eh_copa(uuid) from public, anon;
grant execute on function public.liga_eh_copa(uuid) to authenticated;
revoke all on function public.liga_em_lobby_do_criador(uuid) from public, anon;
grant execute on function public.liga_em_lobby_do_criador(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 14b. PERMISSOES DAS TABELAS (explicitas, menor privilegio)
-- Nao dependem da opcao "Grant API access to new tables automatically" do
-- Supabase: funcionam com ela ligada ou desligada (deixe DESLIGADA, e mais seguro).
-- A RLS (secao 13) continua decidindo QUAIS linhas cada um ve ou altera.
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant all on all tables in schema public to service_role;

-- Leitura para quem esta logado (a RLS filtra o que e secreto)
grant select on
  public.perfis, public.ligas, public.jogadores,
  public.mercado_rodadas, public.mercado_interesses, public.mercado_confirmacoes,
  public.leiloes, public.leilao_lances, public.propostas_troca, public.peneiras_base,
  public.partidas, public.classificacao, public.extrato_financeiro, public.rivalidades,
  public.gazeta_manchetes, public.trofeus, public.legado_idolos, public.temporadas_historico,
  public.leiloes_divida, public.rodadas_sala, public.rodada_prontos, public.ligas_resumo,
  public.transferencias_ia, public.propostas_ia, public.avisos_clube
to authenticated;

-- clubes: todas as colunas, MENOS a Prancheta e o treino (o plano de jogo e segredo ate o apito; o
-- tecnico le o proprio por minhas_pranchetas e o do rival chega em preparos_do_jogo quando a bola
-- rola). A lista sai do proprio banco: coluna nova ja nasce legivel.
do $$
declare
  v_colunas text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_colunas
  from information_schema.columns
  where table_schema = 'public' and table_name = 'clubes' and column_name not in ('prancheta', 'treino');
  execute format('grant select (%s) on public.clubes to authenticated', v_colunas);
end;
$$;

-- Escrita direta somente onde existe policy de INSERT/DELETE (montagem do lobby).
-- Interesses do mercado, lances e todo UPDATE: so por RPC.
grant insert, delete on public.ligas, public.clubes, public.jogadores to authenticated;
-- perfis_segredos: nenhuma permissao de proposito (somente funcoes security definer)
-- leilao_lances_automaticos: nenhuma permissao de proposito (teto secreto; somente funcoes security definer)
-- partidas_ao_vivo e partida_comandos: nenhuma permissao de proposito (escolhas secretas do penalti;
-- somente as funcoes ao_vivo_*)

-- ---------------------------------------------------------------------
-- 15. REALTIME GRATUITO (WebSockets) — tabelas que emitem eventos
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array[
    'ligas', 'clubes', 'jogadores', 'mercado_rodadas', 'mercado_confirmacoes',
    'leiloes', 'leilao_lances', 'partidas', 'propostas_troca', 'leiloes_divida',
    'rodadas_sala', 'rodada_prontos'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- =====================================================================================
-- 11t. CORRECOES DA AUDITORIA FINAL (2026-12-28; Fases 1 e 2 aprovadas pelo dono)
-- =====================================================================================

-- Navegadores concordam (auditoria OT-02): a conta dos IA x IA de cada tecnico, ate um segundo concordar
-- (concluir_rodada). Ninguem le direto: so o banco compara.
create table if not exists public.rodada_conferencias (
  liga_id uuid not null references public.ligas (id) on delete cascade,
  temporada integer not null,
  rodada integer not null,
  perfil_id uuid not null,
  resultados jsonb not null,
  em timestamptz not null default now(),
  primary key (liga_id, temporada, rodada, perfil_id)
);
alter table public.rodada_conferencias enable row level security;
revoke all on public.rodada_conferencias from public, anon, authenticated;

-- Placar plausivel (auditoria OT-01): no maximo 30 gols por time. Um teto de 12 foi testado e caiu: num
-- jogo muito desigual (Copa com um elenco fraco) o motor fez 0 x 13. A protecao de verdade e os dois
-- navegadores concordarem (classico) e a conferencia dos IA x IA por outro tecnico (OT-02).
create or replace function public.temporada_resultado_valido(p jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select jsonb_typeof(p) = 'object'
    and octet_length(p::text) <= 40000
    and jsonb_typeof(p -> 'golsMandante') = 'number' and jsonb_typeof(p -> 'golsVisitante') = 'number'
    and (p ->> 'golsMandante')::numeric between 0 and 30 and (p ->> 'golsVisitante')::numeric = trunc((p ->> 'golsVisitante')::numeric)
    and (p ->> 'golsVisitante')::numeric between 0 and 30 and (p ->> 'golsMandante')::numeric = trunc((p ->> 'golsMandante')::numeric)
    and jsonb_typeof(coalesce(p -> 'gols', '[]'::jsonb)) = 'array'
    and jsonb_array_length(coalesce(p -> 'gols', '[]'::jsonb)) = (p ->> 'golsMandante')::integer + (p ->> 'golsVisitante')::integer
    and jsonb_typeof(coalesce(p -> 'comandos', '[]'::jsonb)) = 'array'
    and jsonb_array_length(coalesce(p -> 'comandos', '[]'::jsonb)) <= 300
    and public.condicao_valida(p -> 'condicao')
    and (p -> 'mvpNota' is null or jsonb_typeof(p -> 'mvpNota') = 'null'
         or (jsonb_typeof(p -> 'mvpNota') = 'number' and (p ->> 'mvpNota')::numeric between 0 and 10))
    and (p -> 'penaltis' is null or jsonb_typeof(p -> 'penaltis') = 'null'
         or (jsonb_typeof(p -> 'penaltis') = 'array' and jsonb_array_length(p -> 'penaltis') = 2
             and jsonb_typeof(p -> 'penaltis' -> 0) = 'number' and jsonb_typeof(p -> 'penaltis' -> 1) = 'number'
             and (p -> 'penaltis' ->> 0)::numeric between 0 and 40 and (p -> 'penaltis' ->> 0)::numeric = trunc((p -> 'penaltis' ->> 0)::numeric)
             and (p -> 'penaltis' ->> 1)::numeric between 0 and 40 and (p -> 'penaltis' ->> 1)::numeric = trunc((p -> 'penaltis' ->> 1)::numeric)
             and (p -> 'penaltis' ->> 0)::numeric <> (p -> 'penaltis' ->> 1)::numeric));
$$;

-- Quem gravou cada placar (auditoria OT-01) e o placar que o 1o navegador mandou no jogo ao vivo
-- entre amigos, esperando o "de acordo" do outro (OT-04). proposto_lado = -1: os placares nao bateram.
alter table public.partidas add column if not exists gravado_por uuid;
alter table public.partidas_ao_vivo add column if not exists proposto jsonb;
alter table public.partidas_ao_vivo add column if not exists proposto_lado smallint;
alter table public.partidas_ao_vivo add column if not exists proposto_em timestamptz;

-- Aviso no sininho quando alguem grava o jogo do tecnico sem ele (OT-03)
alter table public.avisos_clube drop constraint if exists avisos_clube_tipo_valido;
alter table public.avisos_clube add constraint avisos_clube_tipo_valido
  check (tipo in ('contrato_saiu', 'contrato_ficou', 'multa', 'troca', 'proposta_ia', 'jogo_por_voce'));

create or replace function public.clube_pronto_na_rodada(p_liga uuid, p_temporada integer, p_rodada integer, p_clube uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.rodada_prontos r
                 where r.liga_id = p_liga and r.temporada = p_temporada and r.rodada = p_rodada and r.clube_id = p_clube);
$$;
revoke all on function public.clube_pronto_na_rodada(uuid, integer, integer, uuid) from public, anon, authenticated;

-- Prancheta travada no apito do classico (auditoria OT-05): com a rodada comecada, o rival ja le a
-- Prancheta (preparos_do_jogo); mudar depois seria responder ao plano dele antes da bola rolar.
-- Contra a IA continua livre. No jogo, as mudancas vao pela Prancheta ao vivo.
create or replace function public.salvar_prancheta(p_clube uuid, p_prancheta jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de mexer na prancheta.';
  end if;
  if p_prancheta is null or jsonb_typeof(p_prancheta) <> 'object' or octet_length(p_prancheta::text) > 8000 then
    raise exception 'Prancheta inválida.';
  end if;
  if exists (
    select 1 from public.partidas p
    join public.ligas l on l.id = p.liga_id
    join public.clubes m on m.id = p.mandante_id
    join public.clubes v on v.id = p.visitante_id
    where (p.mandante_id = p_clube or p.visitante_id = p_clube) and p.status <> 'encerrada'
      and l.status = 'temporada' and p.temporada = l.temporada_atual and p.rodada = l.rodada_atual
      and m.dono_id is not null and v.dono_id is not null
      and public.rodada_comecou(p.liga_id, p.temporada, p.rodada)
  ) then
    raise exception 'A rodada já começou: a prancheta fica travada até o clássico acabar. No jogo, mude o time pela Prancheta ao vivo.';
  end if;
  update public.clubes set prancheta = p_prancheta where id = p_clube and dono_id = auth.uid();
  if not found then
    raise exception 'Só o técnico do clube mexe na prancheta.';
  end if;
end;
$$;

-- Avisa o tecnico que o jogo dele foi gravado sem ele (pelo criador, pelo rival ou com o Auxiliar)
create or replace function public.avisar_jogo_por_voce(p_p public.partidas, p_clube uuid, p_como text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_m text;
  v_v text;
begin
  select sigla into v_m from public.clubes where id = p_p.mandante_id;
  select sigla into v_v from public.clubes where id = p_p.visitante_id;
  insert into public.avisos_clube (liga_id, clube_id, temporada, rodada, tipo, texto)
  values (p_p.liga_id, p_clube, p_p.temporada, p_p.rodada, 'jogo_por_voce',
          left(format('Seu jogo da rodada %s foi gravado %s: %s %s x %s %s.', p_p.rodada, p_como, v_m, p_p.gols_mandante, p_p.gols_visitante, v_v), 200));
end;
$$;
revoke all on function public.avisar_jogo_por_voce(public.partidas, uuid, text) from public, anon, authenticated;

-- Fim do jogo de um tecnico (revisao da auditoria, OT-01/03/04):
-- * cada tecnico grava o proprio jogo; o criador grava pela Prancheta so o jogo de quem NAO clicou em
--   "Estou pronto" na Sala da Rodada (ou 15 min depois do comeco, se o pronto sumiu), e o dono ve no sininho;
-- * classico pela Prancheta: so com o rival fora da sala (os dois presentes jogam ao vivo), mesma folga;
-- * classico ao vivo: vale quando os DOIS navegadores mandam o mesmo placar (o jogo e igual nos dois).
--   O 1o espera; vale sozinho se o Auxiliar assumiu o outro ou se o outro sumiu (60 s esperando e 45 s
--   sem sinal). Se os placares nao baterem, o criador da liga grava pela Prancheta.
create or replace function public.registrar_partida(p_partida uuid, p_resultado jsonb)
returns public.partidas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_p public.partidas;
  v_liga public.ligas;
  v_dono_m uuid;
  v_dono_v uuid;
  v_ilum integer;
  v_auto boolean;
  v_pen smallint[];
  v_lado smallint;
  v_av public.partidas_ao_vivo;
  v_conflito boolean;
  v_folga boolean;
  v_chave jsonb;
  v_ausente_outro boolean := false;
  v_sinal_outro timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Entre com seu apelido antes de jogar.';
  end if;
  select * into v_p from public.partidas where id = p_partida for update;
  if v_p.id is null then
    raise exception 'Jogo não encontrado.';
  end if;
  select * into v_liga from public.ligas where id = v_p.liga_id;
  select dono_id, estadio_iluminacao into v_dono_m, v_ilum from public.clubes where id = v_p.mandante_id;
  select dono_id into v_dono_v from public.clubes where id = v_p.visitante_id;
  if v_dono_m is null and v_dono_v is null then
    raise exception 'Jogo da IA: o placar sai quando a rodada fecha.';
  end if;
  v_auto := coalesce((p_resultado ->> 'automatico')::boolean, false);
  v_lado := case when auth.uid() = v_dono_m then 0 when auth.uid() = v_dono_v then 1 end;
  if v_lado is null and not (public.eh_criador_liga(v_p.liga_id) and v_auto) then
    raise exception 'Só os técnicos do jogo registram o resultado.';
  end if;
  if v_dono_m is not null and v_dono_v is not null and not v_auto
     and not exists (select 1 from public.partidas_ao_vivo where partida_id = p_partida) then
    raise exception 'Jogo entre amigos é ao vivo (os dois entram em campo) ou pela Prancheta.';
  end if;
  -- "So ver o resultado" nao atropela o classico que esta rolando ao vivo (sinal nos ultimos 45 s)
  if v_dono_m is not null and v_dono_v is not null and v_auto
     and exists (select 1 from public.partidas_ao_vivo a where a.partida_id = p_partida
                 and greatest(coalesce(a.sinal_mandante, '-infinity'), coalesce(a.sinal_visitante, '-infinity')) > clock_timestamp() - interval '45 seconds') then
    raise exception 'O clássico está rolando ao vivo agora: espere os técnicos terminarem.';
  end if;
  if v_p.status = 'encerrada' then
    raise exception 'Este jogo já terminou.';
  end if;
  if v_liga.status <> 'temporada' or v_p.temporada <> v_liga.temporada_atual or v_p.rodada <> v_liga.rodada_atual then
    raise exception 'Este jogo não é da rodada atual.';
  end if;
  if not public.rodada_comecou(v_p.liga_id, v_p.temporada, v_p.rodada) then
    raise exception 'A rodada ainda não começou: todos clicam em "Estou pronto" na Sala da Rodada.';
  end if;
  if not public.temporada_resultado_valido(p_resultado) then
    raise exception 'Resultado inválido.';
  end if;
  select * into v_av from public.partidas_ao_vivo where partida_id = p_partida for update;
  v_conflito := v_av.partida_id is not null and v_av.proposto_lado = -1;
  -- Folga: 15 min depois do comeco da rodada quem esta pronto e nao jogou conta como ausente
  v_folga := exists (select 1 from public.rodadas_sala s where s.liga_id = v_p.liga_id and s.temporada = v_p.temporada and s.rodada = v_p.rodada
                     and s.comeca_em is not null and s.comeca_em < clock_timestamp() - interval '15 minutes');
  if v_lado is null and not v_conflito and not v_folga
     and ((v_dono_m is not null and public.clube_pronto_na_rodada(v_p.liga_id, v_p.temporada, v_p.rodada, v_p.mandante_id))
          or (v_dono_v is not null and public.clube_pronto_na_rodada(v_p.liga_id, v_p.temporada, v_p.rodada, v_p.visitante_id))) then
    raise exception 'O técnico deste jogo está na Sala da Rodada: só ele joga o próprio jogo.';
  end if;
  if v_lado is not null and v_auto and v_dono_m is not null and v_dono_v is not null and not v_conflito and not v_folga
     and public.clube_pronto_na_rodada(v_p.liga_id, v_p.temporada, v_p.rodada, case when v_lado = 0 then v_p.visitante_id else v_p.mandante_id end) then
    raise exception 'Seu rival está na Sala da Rodada: joguem o clássico ao vivo.';
  end if;
  -- Classico ao vivo: os dois navegadores precisam concordar no placar
  if v_dono_m is not null and v_dono_v is not null and not v_auto then
    if v_conflito then
      raise exception 'Os placares dos dois navegadores não bateram: o criador da liga grava este jogo pela Prancheta.';
    end if;
    v_chave := jsonb_build_object('m', (p_resultado ->> 'golsMandante')::integer, 'v', (p_resultado ->> 'golsVisitante')::integer,
                                  'pen', coalesce(p_resultado -> 'penaltis', 'null'::jsonb));
    v_ausente_outro := case when v_lado = 0 then v_av.ausente_visitante else v_av.ausente_mandante end;
    v_sinal_outro := case when v_lado = 0 then v_av.sinal_visitante else v_av.sinal_mandante end;
    if v_ausente_outro then
      null;
    elsif v_av.proposto is not null and v_av.proposto_lado <> v_lado then
      if v_av.proposto <> v_chave then
        update public.partidas_ao_vivo set proposto_lado = -1 where partida_id = p_partida;
        return v_p;
      end if;
    elsif not (v_av.proposto is not null and v_av.proposto_lado = v_lado
               and v_av.proposto_em < clock_timestamp() - interval '60 seconds'
               and coalesce(v_sinal_outro, '-infinity') < clock_timestamp() - interval '45 seconds') then
      update public.partidas_ao_vivo set
        proposto = v_chave,
        proposto_em = case when proposto_lado = v_lado then proposto_em else clock_timestamp() end,
        proposto_lado = v_lado
      where partida_id = p_partida;
      return v_p;
    end if;
  end if;
  v_pen := public.temporada_penaltis(v_p, p_resultado);
  update public.partidas set
    status = 'encerrada',
    gols_mandante = (p_resultado ->> 'golsMandante')::smallint,
    gols_visitante = (p_resultado ->> 'golsVisitante')::smallint,
    penaltis_mandante = v_pen[1],
    penaltis_visitante = v_pen[2],
    eventos = coalesce(p_resultado -> 'gols', '[]'::jsonb),
    comandos = coalesce(p_resultado -> 'comandos', '[]'::jsonb),
    condicao = case when jsonb_typeof(p_resultado -> 'condicao') = 'array' then p_resultado -> 'condicao' end,
    automatico = v_auto,
    noturno = coalesce((p_resultado ->> 'noturno')::boolean, false) and v_ilum >= 2,
    mvp_nome = left(p_resultado ->> 'mvpNome', 60),
    mvp_nota = (p_resultado ->> 'mvpNota')::numeric(3, 1),
    gravado_por = auth.uid(),
    jogada_em = now()
  where id = p_partida
  returning * into v_p;
  -- Quem nao estava ve no sininho
  if v_lado is null then
    if v_dono_m is not null then perform public.avisar_jogo_por_voce(v_p, v_p.mandante_id, 'pelo criador da liga, pela Prancheta'); end if;
    if v_dono_v is not null then perform public.avisar_jogo_por_voce(v_p, v_p.visitante_id, 'pelo criador da liga, pela Prancheta'); end if;
  elsif v_dono_m is not null and v_dono_v is not null and (v_auto or v_ausente_outro) then
    perform public.avisar_jogo_por_voce(v_p, case when v_lado = 0 then v_p.visitante_id else v_p.mandante_id end,
                                        case when v_auto then 'pelo seu rival, pela Prancheta' else 'ao vivo, com o Auxiliar no seu lugar' end);
  end if;
  return v_p;
end;
$$;

-- Comprar barato da IA e revender (auditoria E1): a pechincha boa baixa o pedido so ate o piso escondido
-- (o minimo do pedido sem a pechincha) e a IA nunca aceita menos que ele (pisoDaIA em negociacao.ts).
create or replace function public.negociacao_piso(p_jogador uuid, p_comprador uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_arquetipo text;
  v_pechincha integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  select * into v_liga from public.ligas where id = v_jog.liga_id;
  select arquetipo into v_arquetipo from public.clubes where id = p_comprador;
  select n.pechincha into v_pechincha from public.negociacoes n
  where n.clube_id = p_comprador and n.jogador_id = p_jogador and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual;
  return public.negociacao_minimo(public.negociacao_negociador(public.negociacao_aplicar(v_jog.preco_base,
    public.negociacao_fator_pedido(public.negociacao_situacao(p_jogador), v_jog.momento),
    100 - public.negociacao_desconto_lesao(v_jog.lesao_rodadas), greatest(coalesce(v_pechincha, 100), 100)), v_arquetipo), v_jog.momento);
end;
$$;
revoke all on function public.negociacao_piso(uuid, uuid) from public, anon, authenticated;

create or replace function public.negociacao_pedido(p_jogador uuid, p_comprador uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_arquetipo text;
  v_pechincha integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador;
  select * into v_liga from public.ligas where id = v_jog.liga_id;
  select arquetipo into v_arquetipo from public.clubes where id = p_comprador;
  if v_jog.clube_id is null then
    return public.negociacao_negociador(public.negociacao_aplicar(v_jog.preco_base, 100 - public.negociacao_desconto_lesao(v_jog.lesao_rodadas),
      100 - public.negociacao_desconto_encalhado(v_jog.rodadas_livre), 100), v_arquetipo);
  end if;
  select n.pechincha into v_pechincha from public.negociacoes n
  where n.clube_id = p_comprador and n.jogador_id = p_jogador and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual;
  return greatest(public.negociacao_negociador(public.negociacao_aplicar(v_jog.preco_base,
    public.negociacao_fator_pedido(public.negociacao_situacao(p_jogador), v_jog.momento),
    100 - public.negociacao_desconto_lesao(v_jog.lesao_rodadas), coalesce(v_pechincha, 100)), v_arquetipo),
    public.negociacao_piso(p_jogador, p_comprador));
end;
$$;

create or replace function public.mercado_aberto_ofertar(p_jogador uuid, p_oferta bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_clube public.clubes;
  v_exige text;
  v_pedido bigint;
  v_minimo bigint;
  v_tentativas integer;
begin
  select * into v_jog from public.jogadores where id = p_jogador for update;
  if v_jog.id is null then
    raise exception 'Este jogador não está à venda aqui.';
  end if;
  v_liga := public.mercado_aberto_janela(v_jog.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_jog.liga_id);
  if v_jog.clube_id is null then
    raise exception 'Proposta e pechincha valem para jogadores de clubes da IA.';
  end if;
  if p_oferta is null or p_oferta < 50000 or p_oferta > 5000000000 then
    raise exception 'Proposta inválida.';
  end if;
  v_exige := public.negociacao_conferir(p_jogador, v_clube.id);
  select coalesce(max(n.tentativas), 0) into v_tentativas from public.negociacoes n
  where n.clube_id = v_clube.id and n.jogador_id = p_jogador and n.temporada = v_liga.temporada_atual and n.rodada = v_liga.rodada_atual;
  if v_tentativas >= 3 then
    return jsonb_build_object('resultado', 'fechada', 'tentativas', v_tentativas);
  end if;
  v_pedido := public.negociacao_pedido(p_jogador, v_clube.id);
  v_minimo := greatest(public.negociacao_minimo(v_pedido, v_jog.momento), public.negociacao_piso(p_jogador, v_clube.id));
  if p_oferta >= v_minimo then
    perform public.negociacao_fechar(p_jogador, v_clube.id, p_oferta, v_exige);
    return jsonb_build_object('resultado', 'aceita', 'valor', p_oferta, 'tentativas', v_tentativas);
  end if;
  insert into public.negociacoes (clube_id, jogador_id, liga_id, temporada, rodada, tentativas)
  values (v_clube.id, p_jogador, v_liga.id, v_liga.temporada_atual, v_liga.rodada_atual, 1)
  on conflict (clube_id, jogador_id, temporada, rodada) do update set tentativas = public.negociacoes.tentativas + 1;
  if p_oferta * 100 >= v_pedido * 80 and v_clube.caixa >= v_minimo then
    return jsonb_build_object('resultado', 'contraproposta', 'tentativas', v_tentativas + 1,
      'valor', greatest(v_minimo, (round((p_oferta + v_pedido) / 2 / 50000.0) * 50000)::bigint));
  end if;
  return jsonb_build_object('resultado', 'recusa', 'tentativas', v_tentativas + 1);
end;
$$;

-- Propostas da IA (auditoria E1 e E3): de 90% a 110% do Preco Base (antes ate 130%), contraproposta nunca acima
-- de 110% do Preco Base, e o veterano de 33+ no elenco minimo tambem recebe proposta: se o tecnico vender, sobe um
-- garoto da base na mesma posicao (propostasIA.ts e venderPelaProposta em mercadoAbertoLocal.ts).
create or replace function public.propostas_ia_rodada(p_liga uuid, p_rodada integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_liga public.ligas;
  v_clube public.clubes;
  v_sorteio bigint;
  v_alvo record;
  v_pct integer;
  v_valor bigint;
  v_comprador uuid;
  v_ordem integer;
begin
  select * into v_liga from public.ligas where id = p_liga;
  update public.propostas_ia set status = 'expirada', respondida_em = now()
  where liga_id = p_liga and status = 'aberta' and (temporada < v_liga.temporada_atual or rodada < p_rodada);
  for v_clube in select c.* from public.clubes c where c.liga_id = p_liga and c.dono_id is not null and c.divisao in ('A', 'B', 'C') order by c.id loop
    continue when abs(hashtext(v_liga.seed::text || ':proposta_ia:' || v_liga.temporada_atual || ':' || p_rodada || ':' || v_clube.id::text)::bigint) % 1000 >= 333;
    continue when exists (select 1 from public.propostas_ia where clube_id = v_clube.id and status = 'aberta');
    v_sorteio := abs(hashtext(v_liga.seed::text || ':proposta_ia_jogador:' || v_liga.temporada_atual || ':' || p_rodada || ':' || v_clube.id::text)::bigint);
    with x as (
      select j.id, round((1 + greatest(0, j.overall - 55) / 5.0 + coalesce(j.reputacao, public.reputacao_pelo_ovr(j.overall))
          + least(j.jogos_temporada, 20) / 5.0)
        * (case when coalesce(j.reputacao, public.reputacao_pelo_ovr(j.overall))
                 - (case v_clube.divisao when 'A' then 3 when 'B' then 2 else 1 end) >= 2 then 2 else 1 end) * 100)::bigint as peso
      from public.jogadores j
      where j.clube_id = v_clube.id and j.lesao_rodadas = 0 and j.trava_revenda = 0
        and (j.idade >= 33 or public.mercado_aberto_continua_completo(v_clube.id, array[j.id], '{}'))
    ), a as (
      select x.id, sum(x.peso) over (order by x.id::text) as acumulado, sum(x.peso) over () as total from x
    )
    select j.* into v_alvo from a join public.jogadores j on j.id = a.id
    where a.total > 0 and a.acumulado > v_sorteio % a.total order by a.acumulado limit 1;
    continue when not found;
    v_pct := 90 + (abs(hashtext(v_liga.seed::text || ':proposta_ia_valor:' || v_liga.temporada_atual || ':' || p_rodada || ':' || v_clube.id::text)::bigint) % 21)::integer;
    v_valor := greatest(50000, (round(v_alvo.preco_base * v_pct / 100.0 / 50000.0) * 50000)::bigint);
    v_ordem := case v_clube.divisao when 'A' then 0 when 'B' then 1 else 2 end;
    select c.id into v_comprador from public.clubes c
    where c.liga_id = p_liga and c.dono_id is null and c.divisao in ('A', 'B', 'C') and c.caixa >= v_valor
      and (case c.divisao when 'A' then 0 when 'B' then 1 else 2 end) <= v_ordem
    order by (case c.divisao when 'A' then 0 when 'B' then 1 else 2 end),
             (select count(*) from public.jogadores j where j.clube_id = c.id and j.posicao = v_alvo.posicao),
             c.id::text
    limit 1;
    continue when v_comprador is null;
    insert into public.propostas_ia (liga_id, temporada, rodada, jogador_id, jogador_nome, posicao, overall, clube_id, comprador_id, valor)
    values (p_liga, v_liga.temporada_atual, p_rodada, v_alvo.id, v_alvo.nome, v_alvo.posicao, v_alvo.overall, v_clube.id, v_comprador, v_valor);
  end loop;
end;
$$;

-- Vende pela proposta; o veterano que sai do elenco minimo da a vaga a um garoto da base da mesma posicao
create or replace function public.proposta_ia_vender(p_prop public.propostas_ia, p_valor bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jog public.jogadores;
  v_liga public.ligas;
  v_div text;
  v_repor boolean;
  v_novo uuid;
begin
  select * into v_jog from public.jogadores where id = p_prop.jogador_id;
  v_repor := not public.mercado_aberto_continua_completo(p_prop.clube_id, array[p_prop.jogador_id], '{}');
  if v_repor and v_jog.idade < 33 then
    raise exception 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  perform public.mercado_transferir(p_prop.jogador_id, p_prop.comprador_id, p_valor, 'compra');
  if v_repor then
    select * into v_liga from public.ligas where id = p_prop.liga_id;
    select case when divisao in ('A', 'B') then divisao else 'C' end into v_div from public.clubes where id = p_prop.clube_id;
    v_novo := public.base_ia_subir(p_prop.liga_id, p_prop.clube_id, v_div, v_liga.seed, v_liga.temporada_atual * 1000 + v_liga.rodada_atual,
                                   abs(hashtext(p_prop.jogador_id::text))::integer % 1000);
    update public.jogadores set posicao = v_jog.posicao where id = v_novo;
  end if;
end;
$$;
revoke all on function public.proposta_ia_vender(public.propostas_ia, bigint) from public, anon, authenticated;

create or replace function public.proposta_ia_responder(p_proposta uuid, p_aceitar boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.propostas_ia;
begin
  v_prop := public.proposta_ia_conferir(p_proposta);
  if not p_aceitar then
    update public.propostas_ia set status = 'recusada', respondida_em = now() where id = p_proposta;
    return;
  end if;
  if (select caixa from public.clubes where id = v_prop.comprador_id for update) < v_prop.valor then
    raise exception 'O clube da IA não tem mais caixa para essa compra.';
  end if;
  perform public.proposta_ia_vender(v_prop, v_prop.valor);
  update public.propostas_ia set status = 'aceita', respondida_em = now() where id = p_proposta;
end;
$$;

create or replace function public.proposta_ia_contra(p_proposta uuid, p_valor bigint)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prop public.propostas_ia;
  v_teto bigint;
  v_caixa bigint;
  v_seed text;
  v_jog public.jogadores;
begin
  v_prop := public.proposta_ia_conferir(p_proposta);
  if p_valor is null or p_valor <= v_prop.valor then
    raise exception 'A contraproposta precisa ser maior que a proposta.';
  end if;
  select * into v_jog from public.jogadores where id = v_prop.jogador_id;
  if v_jog.idade < 33 and not public.mercado_aberto_continua_completo(v_prop.clube_id, array[v_prop.jogador_id], '{}') then
    raise exception 'Seu elenco ficaria abaixo de 18 ou sem o mínimo da posição.';
  end if;
  select seed::text into v_seed from public.ligas where id = v_prop.liga_id;
  v_teto := least((round(v_prop.valor * (105 + abs(hashtext(v_seed || ':proposta_ia_teto:' || v_prop.id::text)::bigint) % 21) / 100.0 / 50000.0) * 50000)::bigint,
                  (round(v_jog.preco_base * 110 / 100.0 / 50000.0) * 50000)::bigint);
  select caixa into v_caixa from public.clubes where id = v_prop.comprador_id for update;
  if p_valor <= v_teto and p_valor <= v_caixa then
    perform public.proposta_ia_vender(v_prop, p_valor);
    update public.propostas_ia set status = 'aceita', contra = p_valor, respondida_em = now() where id = p_proposta;
    return 'aceita';
  end if;
  update public.propostas_ia set status = 'desistiu', contra = p_valor, respondida_em = now() where id = p_proposta;
  return 'desiste';
end;
$$;

-- Salario dos veteranos mais suave (auditoria E2): 31+ 115% (antes 31-32 120% e 33+ 135%; REGRAS_PRECO.salarioIdade)
create or replace function public.salario_do_jogador(p_ovr integer, p_idade integer, p_reputacao integer)
returns bigint
language sql
immutable
set search_path = public
as $$
  select greatest(10000, (round(public.temporada_preco_base(p_ovr)::numeric * 15
    * (case when p_idade <= 23 then 70 when p_idade <= 28 then 100 when p_idade <= 30 then 110 else 115 end)
    * (array[100, 105, 125, 160, 200])[least(5, greatest(1, coalesce(p_reputacao, public.reputacao_pelo_ovr(p_ovr))))]
    / 10000000000) * 1000)::bigint);
$$;
revoke all on function public.salario_do_jogador(integer, integer, integer) from public, anon, authenticated;

-- Trocas entre amigos (auditoria E5): o dinheiro vai ate 2,5x o Preco Base dos jogadores envolvidos
create or replace function public.troca_propor(p_para uuid, p_oferecidos uuid[], p_pedidos uuid[], p_dinheiro bigint)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_para public.clubes;
  v_clube public.clubes;
  v_id uuid;
begin
  select * into v_para from public.clubes where id = p_para;
  if v_para.id is null or v_para.dono_id is null then
    raise exception 'Trocas diretas são entre técnicos.';
  end if;
  perform public.mercado_aberto_janela(v_para.liga_id);
  v_clube := public.mercado_aberto_meu_clube(v_para.liga_id);
  p_oferecidos := coalesce(p_oferecidos, '{}');
  p_pedidos := coalesce(p_pedidos, '{}');
  if v_clube.id = v_para.id or p_dinheiro is null or abs(p_dinheiro) > 200000000
     or cardinality(p_oferecidos) > 5 or cardinality(p_pedidos) > 5 or cardinality(p_oferecidos) + cardinality(p_pedidos) = 0
     or (select count(distinct x) from unnest(p_oferecidos || p_pedidos) x) <> cardinality(p_oferecidos) + cardinality(p_pedidos)
     or (select count(*) from public.jogadores where id = any (p_oferecidos) and clube_id = v_clube.id) <> cardinality(p_oferecidos)
     or (select count(*) from public.jogadores where id = any (p_pedidos) and clube_id = v_para.id) <> cardinality(p_pedidos) then
    raise exception 'Troca inválida: confira os jogadores e o dinheiro.';
  end if;
  -- Auditoria E5: o dinheiro vai ate 2,5x o Preco Base dos jogadores envolvidos (dinheiroMaximoNaTroca)
  if abs(p_dinheiro) > floor((select coalesce(sum(preco_base), 0) from public.jogadores where id = any (p_oferecidos || p_pedidos)) * 2.5) then
    raise exception 'O dinheiro da troca vai até 2,5x o valor dos jogadores envolvidos.';
  end if;
  if (select count(*) from public.propostas_troca where de_clube_id = v_clube.id and status = 'pendente') >= 3 then
    raise exception 'Você já tem 3 propostas esperando resposta.';
  end if;
  insert into public.propostas_troca (liga_id, de_clube_id, para_clube_id, jogadores_oferecidos, jogadores_pedidos, dinheiro)
  values (v_clube.liga_id, v_clube.id, v_para.id, p_oferecidos, p_pedidos, p_dinheiro)
  returning id into v_id;
  return v_id;
end;
$$;

-- O Supabase (PostgREST) guarda a lista de tabelas e funcoes em memoria: avisa para ler de novo,
-- senao a funcao nova fica "nao encontrada" pelo site ate a proxima recarga (bug de 2026-12-23)
notify pgrst, 'reload schema';

-- Fim do schema. Se aparecer "Success. No rows returned", deu tudo certo!
