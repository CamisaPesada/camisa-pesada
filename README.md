# Camisa Pesada

Gestão de futebol multiplayer entre amigos com alma de RPG de mesa e visual 16-bit.
100% gratuito: GitHub + Supabase (Free Tier) + Vercel (Hobby).

> Regras do projeto: `CLAUDE.md` · Lições e bugs já resolvidos: `APRENDIZADOS_E_BUGS.md`

## Status dos Marcos

- [x] **Marco 1** — Fundação Pixel Art, banco Supabase, Tela 1 (Entrada, Lobby, Importador) e base da Sede
- [ ] Marco 2 — Forja do Clube e Estádio Evolutivo
- [ ] Marco 3 — Mercado por Rodadas e Leilão ao Vivo
- [ ] Marco 4 — Prancheta Tática, Mapa do Brasil e Pré-Jogo
- [ ] Marco 5 — Partida 2.5D ao Vivo, Vestiário e Pós-Jogo
- [ ] Marco 6 — Gazeta, Mata-Mata, Temporadas Infinitas e Deploy

## Como o jogo chega aos amigos (tudo gratuito)

```
GitHub (código) ──► Verificação automática (testes)  ──► X vermelho se algo quebrou
      │
      ├─ ramo "main" ───────► Vercel Produção  ──► Supabase "camisa-pesada"        (jogo dos amigos)
      └─ outros ramos ──────► Vercel Prévia    ──► Supabase "camisa-pesada-teste"  (link para testar antes)
```

* **Produção**: o endereço fixo que os amigos usam. Só recebe o que já foi testado e aprovado.
* **Prévia**: cada marco novo vai para um ramo separado (ex.: `marco-2`). A Vercel cria um link próprio
  para ele, ligado ao banco de TESTE. Você testa no computador e no celular; só depois de aprovar o
  ramo entra na `main` (Pull Request > Merge) e vai para a Produção.
* **Verificação automática** (`.github/workflows/verificacao.yml`): a cada envio o GitHub roda o lint,
  os tipos, o build, os testes de unidade, os testes de tela (computador e celular) e os testes de
  segurança do banco. Bolinha verde = pode seguir; X vermelho = não aprovar até corrigir.

## 1. Criar os DOIS bancos gratuitos no Supabase (uma vez só)

Repita os passos abaixo duas vezes: um projeto chamado **camisa-pesada** (Produção) e outro chamado
**camisa-pesada-teste** (Prévia). O plano Free permite 2 projetos ativos, sem cartão.

1. Entre em https://supabase.com, faça login com o GitHub e clique em **New project** (plano Free).
2. Escolha o nome, crie uma senha do banco (guarde-a) e a região **South America (São Paulo)**.
3. Quando o projeto terminar de criar: menu **SQL Editor** → **New query** → cole TODO o arquivo `supabase_schema.sql` → **Run**. Deve aparecer "Success. No rows returned".
4. Menu **Authentication** → **Sign In / Providers** → ligue **Allow anonymous sign-ins** → **Save**. (É o que permite o login só com apelido + PIN.)
5. Menu **Project Settings** → **API**: copie a **Project URL** e a chave **anon / publishable**. Nunca use a chave `service_role`.

Mudanças futuras no `supabase_schema.sql` são rodadas PRIMEIRO no banco de teste e só depois da aprovação no de produção (o arquivo pode ser rodado de novo sem erro).

## 2. Publicar na Vercel com Produção e Prévia

1. Em https://vercel.com (login com o GitHub, plano Hobby) → **Add New** → **Project** → importe o repositório `camisa-pesada`. As configurações de build já vêm do `vercel.json`.
2. Em **Settings** → **Environment Variables** cadastre as duas variáveis DUAS vezes:
   * marcando só **Production**: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do projeto **camisa-pesada**;
   * marcando só **Preview**: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do projeto **camisa-pesada-teste**.
3. **Deployments** → nos três pontinhos do último deploy → **Redeploy** (variável nova só vale depois de um deploy novo).
4. Se a faixa amarela "MODO LOCAL DE TESTE" aparecer no site publicado, as variáveis não foram encontradas: confira o passo 2 e faça o Redeploy.

## 3. Rodar no computador (opcional)

Precisa do Node.js 22 ou mais novo (https://nodejs.org, versão LTS).

```bash
npm install
```

```bash
npm run dev
```

Abra http://localhost:5173 no navegador. Sem o arquivo `.env` (cópia do `.env.example` com a URL e a chave do banco de TESTE), o jogo abre em **Modo Local de Teste** (dados só no navegador; cada aba é um amigo).

## 4. Testes automáticos

| Comando | O que confere |
| --- | --- |
| `npm run verificar` | lint sem avisos + tipos + build + testes de unidade (rápido, rode antes de todo envio) |
| `npm run test:telas` | joga de verdade no navegador (computador e celular) em Modo Local: login, liga, importação, vagas, sede, F5 |
| `npm run test:banco` | aplica o `supabase_schema.sql` duas vezes num PostgreSQL 16 e tenta burlar as regras de segurança |

Os testes de tela precisam do navegador do Playwright (`npx playwright install chromium`) e os de banco de um PostgreSQL 16 com as variáveis `PGHOST`, `PGPORT`, `PGUSER` e `PGPASSWORD`. No GitHub tudo isso já vem pronto.

## 5. Salvar no GitHub (fluxo com prévia)

```bash
git switch -c marco-2
```

```bash
git add -A
```

```bash
git commit -m "Descreva aqui o que mudou"
```

```bash
git push -u origin marco-2
```

Depois: abra o Pull Request no GitHub, espere a bolinha verde, teste o link de Prévia da Vercel e, se estiver tudo certo, clique em **Merge**.

## Estrutura

```
supabase_schema.sql      Banco completo e idempotente (pode rodar de novo sem erro)
src/lib/                 Regras puras: PRNG com seed, economia por OVR, escudos 32x32, uniformes, geografia
src/dados/               Acesso a dados: Supabase (oficial) e Local (teste)
src/componentes/         Peças pixel art: escudo, camisa, tutor Velho Cartola, manual, modais
src/telas/               Entrada, Lobby, Admin de Jogadores e Sede (4 abas)
src/**/*.test.ts         Testes de unidade (Vitest)
testes/e2e/              Testes de tela no navegador (Playwright)
testes/banco/            Testes de segurança do banco (PostgreSQL 16)
.github/workflows/       Verificação automática do GitHub
vercel.json              Build e cabeçalhos de segurança da Vercel
```
