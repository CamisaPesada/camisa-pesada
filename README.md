# Brasfoot RPG Pixel Art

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

## 1. Criar o banco gratuito no Supabase (uma vez só)

1. Entre em https://supabase.com, faça login com o GitHub e clique em **New project** (plano Free, sem cartão).
2. Escolha um nome, crie uma senha do banco (guarde-a) e a região **South America (São Paulo)**.
3. Quando o projeto terminar de criar: menu **SQL Editor** → **New query** → cole TODO o arquivo `supabase_schema.sql` → **Run**. Deve aparecer "Success. No rows returned".
4. Menu **Authentication** → **Sign In / Providers** → ligue **Allow anonymous sign-ins** → **Save**. (É o que permite o login só com apelido + PIN.)
5. Menu **Project Settings** → **API**: copie a **Project URL** e a chave **anon / publishable**.

## 2. Configurar o arquivo `.env`

Copie `.env.example` para um arquivo novo chamado `.env` e cole a URL e a chave:

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

O `.env` nunca vai para o GitHub (está no `.gitignore`). Sem ele, o jogo abre em **Modo Local de Teste** (dados só no navegador).

## 3. Rodar no computador

Precisa do Node.js 20+ (https://nodejs.org, versão LTS).

```bash
npm install
```

```bash
npm run dev
```

Abra http://localhost:5173 no navegador.

## 4. Salvar no GitHub

```bash
git add -A
```

```bash
git commit -m "Descreva aqui o que mudou"
```

```bash
git push
```

## Estrutura

```
supabase_schema.sql      Banco completo e idempotente (pode rodar de novo sem erro)
src/lib/                 Regras puras: PRNG com seed, economia por OVR, escudos 24x24, uniformes, geografia
src/dados/               Acesso a dados: Supabase (oficial) e Local (teste)
src/componentes/         Peças pixel art: escudo, camisa, tutor Velho Cartola, manual, modais
src/telas/               Entrada, Lobby, Admin de Jogadores e Sede (4 abas)
```
