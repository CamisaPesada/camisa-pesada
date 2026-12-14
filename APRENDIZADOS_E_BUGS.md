# APRENDIZADOS E BUGS — CAMISA PESADA

> Leia este arquivo INTEIRO antes de escrever qualquer codigo novo (Secao 8 do CLAUDE.md).
> Todo erro novo de compilacao, estado React, sincronizacao Supabase ou visual Pixel Art/Three.js
> deve ser registrado aqui no formato abaixo. Nunca repita um erro ja catalogado.
>
> ```
> ### [AAAA-MM-DD] - Titulo do Erro
> * Sintoma: ...
> * Causa Raiz: ...
> * Regra Preventiva: ...
> ```

---

## PARTE 1 — REGRAS OBRIGATORIAS DE FUNDACAO (valem desde o Marco 1)

### R1. Pixel Art sem borrao (nearest-neighbor SEMPRE)

1. O CSS global (`src/index.css`) aplica `image-rendering: pixelated` em `*`, `img` e `canvas`. Nunca remova nem sobrescreva com `auto`/`smooth`.
2. Todo `<canvas>` desenha na RESOLUCAO NATIVA do pixel art (ex.: escudo = 32x32, camisa = 32x32) e e ampliado SOMENTE via CSS (`width`/`height` em multiplos inteiros: 2x, 3x, 4x...). Escala fracionada (ex.: 1,5x) gera pixels de tamanhos desiguais. Unica excecao: ilustracoes largas (estadio 320x180) usam `CanvasPixel fluido`, que so encolhe proporcionalmente quando a tela do celular e mais estreita que a escala inteira.
3. Em qualquer `CanvasRenderingContext2D`, setar `ctx.imageSmoothingEnabled = false` antes de `drawImage`.
4. Three.js: toda textura criada (CanvasTexture, DataTexture, TextureLoader) DEVE passar por `criarTexturaPixel()` (`src/lib/three/texturaPixel.ts`), que aplica `magFilter = THREE.NearestFilter`, `minFilter = THREE.NearestFilter`, `generateMipmaps = false` e `colorSpace = SRGBColorSpace`. Proibido usar LinearFilter ou mipmaps em sprites.
5. Sprites/billboards: posicoes em pixels inteiros da textura; nunca rotacionar o sprite em angulos que nao sejam multiplos de 90 graus (rotacao livre borra).
6. Fontes: Press Start 2P (titulos/placares) e Silkscreen (tabelas/listas/dialogos), carregadas do Google Fonts gratuito. Usar tamanhos multiplos de 8px para Press Start 2P (8, 16, 24) — tamanhos quebrados deixam o bitmap "tremido". `-webkit-font-smoothing: none` no CSS global.
7. Escudos sao salvos como JSON leve: `{ "versao": 2, "pixels": "<1024 caracteres>" }` (32x32), onde `.` = transparente e `a`..`x` = indice 0..23 da PALETA_RETRO fixa (`src/lib/paleta.ts`). Nunca salvar imagem/PNG/base64 nem usar Supabase Storage. A `versao 1` (24x24, 576 caracteres) continua sendo lida por `decodificarEscudo()`, que amplia por vizinho mais proximo: nunca remova esse suporte.
8. Resolucoes nativas do padrao "16-bit caprichado" (aprovado em 2026-12-14): escudo 32x32, camisa 32x32, retrato do Velho Cartola 48x48, estadio 320x180. Sombreado sempre por cores da paleta (`sombraDe`/`luzDe`) ou `ajustarCor`, com luz vindo do canto superior esquerdo e contorno escuro de 1px. Novos sprites devem seguir a mesma escala e a mesma direcao de luz.
9. Logo "Camisa Pesada" (124x130) e gerado por codigo em `src/lib/logo.ts`, nunca por imagem pronta. As letras sao mascaras de pixels ja rasterizadas da fonte gratuita Jersey 10: o logo nao depende de carregar fonte. O arco do titulo desloca colunas inteiras de pixels (nunca gira o desenho). O icone da aba (`public/favicon.svg`) e a camisa do logo exportada por `desenharIconeCamisa()`: ao mudar a camisa do logo, gere o favicon de novo.

### R2. Simulacao deterministica por Seed PRNG

1. Proibido `Math.random()` em QUALQUER logica de jogo (geracao de clubes IA, atletas, tracos, clima, eventos de estrada, partidas, gacha, leilao). Usar sempre `criarRng(seed)` de `src/lib/prng.ts` (Mulberry32) com seed derivada por `hashSeed(...partes)` (string -> uint32).
2. Toda liga nasce com `seed` (inteiro 32 bits) gravada no banco. Toda partida tem sua propria `seed` gravada ANTES do apito inicial. Mesma seed + mesmas escalacoes/decisoes = mesmo resultado em qualquer navegador (essencial para todos os amigos verem o mesmo jogo).
3. Derivar sub-seeds por contexto, nunca reaproveitar o mesmo gerador entre sistemas: `hashSeed(liga.seed, 'jogador', indice, nome)`, `hashSeed(partida.seed, 'clima')` etc. Assim adicionar um sorteio novo nao altera os resultados antigos.
4. A ordem das chamadas ao RNG faz parte do contrato: nunca iterar sobre `Object.keys` de objetos sem ordenar, nem sobre `Set`/`Map` montados de forma assincrona, antes de consumir o RNG.
5. Codigos de convite e IDs tecnicos (nao sao logica de jogo) podem usar `crypto.getRandomValues`.
6. Valores monetarios sao INTEIROS (reais/"$" inteiros, `bigint` no Postgres). Nunca acumular dinheiro em ponto flutuante; arredondar com `arredondarDinheiro()` (multiplos de $ 50.000).

### R3. Estado persistente no Supabase (Free Tier)

1. Fonte da verdade = PostgreSQL do Supabase. Estado do React e apenas cache: toda tela deve conseguir se reconstruir do zero apos F5 lendo o banco (rota fica na URL via hash `#/liga/<id>`).
2. `supabase_schema.sql` e IDEMPOTENTE: `create table if not exists`, `add column if not exists`, `create index if not exists`, `drop policy if exists` + `create policy`, `create or replace function/view`. Pode ser colado e rodado de novo sem erro sempre que houver atualizacao.
3. RLS ligado em TODAS as tabelas. Dados secretos (PIN, interesses ocultos do mercado) ficam em tabelas sem policy de leitura publica e so sao acessados por funcoes `security definer` com `set search_path` fixo.
4. Operacoes que precisam ser atomicas entre amigos (assumir vaga, apuracao do mercado, lances do leilao) sao funcoes RPC no Postgres (gratuitas), com `select ... for update` para evitar corrida. Nunca usar Edge Functions (podem gerar custo) nem Storage.
5. Realtime: so tabelas adicionadas a publicacao `supabase_realtime` emitem eventos. Sempre fazer `removeChannel` no cleanup do `useEffect` e aplicar debounce (importacoes em massa disparam centenas de eventos).
6. Chave usada no frontend = somente a `anon`/`publishable` key. NUNCA colocar a `service_role` key no `.env` do Vite (tudo que comeca com `VITE_` vai para o navegador).
7. Login por apelido usa "Anonymous Sign-Ins" do Supabase Auth (precisa estar LIGADO em Authentication > Sign In / Providers). O PIN de 4 digitos permite recuperar o mesmo clube em outro aparelho.
8. Plano gratuito pausa o projeto apos ~7 dias sem uso: se o jogo parar de conectar, entrar no painel do Supabase e clicar em "Restore project".
9. Limites do free tier: 500 MB de banco, inserts em lote de no maximo 500 linhas por chamada, JSON leve (escudo ~600 bytes, uniforme ~150 bytes).
10. Sem chaves no `.env`, o jogo roda em MODO LOCAL (localStorage + BroadcastChannel entre abas) apenas para teste; o modo oficial para jogar com amigos e o Supabase.

### R4. Deploy continuo GitHub -> Vercel (100% gratuito)

1. `.env` e `.env.local` estao no `.gitignore` e NUNCA sobem para o GitHub. Apenas `.env.example` (sem valores reais) e versionado.
2. Na Vercel (plano Hobby), as variaveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` sao cadastradas em Project Settings > Environment Variables; depois de mudar uma variavel e preciso fazer Redeploy.
3. Antes de todo `git push`, rodar `npm run build` localmente: a Vercel executa o mesmo `tsc -b && vite build` e um erro de tipo derruba o deploy.
4. Navegacao por hash (`#/...`) dispensa rewrites, mas o `vercel.json` de SPA sera adicionado no Marco 6 por seguranca.
5. Nao usar recursos pagos da Vercel (Edge Config, KV, Blob, Analytics pagos). Build padrao: `npm run build`, pasta de saida `dist`.

### R5. TypeScript / React deste projeto

1. `verbatimModuleSyntax` esta ligado: tipos sao importados com `import type { ... }`.
2. `erasableSyntaxOnly` esta ligado: proibido `enum` e `namespace`; usar uniao de strings (`type Posicao = 'GOL' | 'ZAG' ...`) e objetos `as const`.
3. Banco usa `snake_case`, TypeScript usa `camelCase`: a conversao fica SOMENTE em `src/dados/repoSupabase.ts` (funcoes `clubeDoBanco`, `ligaDoBanco`...).
4. Nunca deixar `// TODO`, placeholders ou telas vazias: funcionalidades de marcos futuros aparecem como estado bloqueado explicado ao jogador (tutorial progressivo), nunca como texto de desenvolvedor.

---

## PARTE 2 — REGISTRO DE ERROS E CORRECOES

(Novos erros entram aqui, do mais recente para o mais antigo.)

### [2026-12-14] - CanvasTexture generica nao aceita uniao de tipos de canvas
* Sintoma: `npm run build` falhou com TS2322 em `src/lib/three/texturaPixel.ts`: "CanvasTexture<HTMLCanvasElement | OffscreenCanvas> nao e atribuivel a CanvasTexture<HTMLCanvasElement>".
* Causa Raiz: no three 0.187 a `CanvasTexture` e generica (`CanvasTexture<TImage>`) e o tipo de retorno padrao e `CanvasTexture<HTMLCanvasElement>`; passar uma uniao de canvas gera um tipo incompativel com o retorno declarado.
* Regra Preventiva: funcoes que embrulham texturas do Three.js devem ser genericas no tipo da imagem (`<C extends HTMLCanvasElement | OffscreenCanvas>(canvas: C): CanvasTexture<C>`), nunca declarar `CanvasTexture` sem o parametro de tipo.

### [2026-12-14] - Import de tipo sem uso derruba o build
* Sintoma: TS6196 "'Liga' is declared but never used" em `repoSupabase.ts`.
* Causa Raiz: `noUnusedLocals` esta ligado no tsconfig; a Vercel roda o mesmo `tsc -b`, entao um import esquecido bloqueia o deploy.
* Regra Preventiva: ao refatorar, remover imports orfaos e SEMPRE rodar `npm run build` antes do `git push`.

### [2026-12-14] - Formatador de dinheiro mostrava $ 100M como "$ 1M"
* Sintoma: no lobby o orcamento de 100 milhoes aparecia como "$ 1M" (e 50M como "$ 5M").
* Causa Raiz: `formatarDinheiro` aplicava `.replace(/,?0+$/, '')` no texto inteiro; sem casas decimais o regex apagava os zeros do proprio numero inteiro.
* Regra Preventiva: so remover zeros a direita quando o texto TEM separador decimal; testar formatadores com valores redondos (1M, 10M, 100M) e quebrados (1,5M) antes de usar na UI.

### [2026-12-14] - Press Start 2P quebra MAIUSCULAS acentuadas
* Sintoma: rotulos e botoes mostravam "NúMEROS", "FICT¡CIO", "SéRIE" (letra acentuada menor ou glifo estranho no meio da palavra).
* Causa Raiz: a fonte bitmap Press Start 2P desenha as maiusculas acentuadas (É, Í, Ú, Ê, Ç...) fora do grid 8x8; o `text-transform: uppercase` do CSS transformava textos corretos em maiusculas acentuadas.
* Regra Preventiva: com Press Start 2P (`titulo-pixel`, `botao-pixel`, `rotulo-pixel`, `selo-pixel`, `aba-pixel`) NUNCA usar `uppercase` nem escrever maiusculas acentuadas: usar caixa mista ("Série A", "Pré-temporada"). Silkscreen (`font-pixel`) pode usar `uppercase` normalmente.

### [2026-12-14] - Balao do tutor cobria o botao de login no celular
* Sintoma: no iPhone (390px) o balao fixo do Velho Cartola ficava por cima do botao "Entrar em Campo" e o toque nao chegava ao botao.
* Causa Raiz: elemento `position: fixed` no rodape sem reservar espaco no fluxo da pagina; em telas baixas o conteudo final fica embaixo dele e nao tem como rolar.
* Regra Preventiva: todo elemento fixo no rodape (tutor, botao guia, gavetas) deve vir acompanhado de um espacador no fluxo (ou `padding-bottom` da tela) com a altura dele, e cada tela nova deve ser testada em viewport de celular (Playwright `devices['iPhone 13']`).

### [2026-12-14] - Pagina mais larga que a tela no celular (lobby com 563px num aparelho de 390px)
* Sintoma: no celular o lobby ficava "dando zoom out", com rolagem lateral, e o botao [Assumir] ficava fora da area tocavel.
* Causa Raiz: itens de CSS Grid/Flex tem `min-width: auto` por padrao; um texto com `truncate` (white-space: nowrap) dentro deles impede a coluna de encolher e estica a pagina.
* Regra Preventiva: o CSS global define `min-width: 0` para filhos de `.grid` e `.flex`. Em todo teste mobile, conferir `document.documentElement.scrollWidth === window.innerWidth`.
