# Crescer — Web

Monorepo dos aplicativos web do Crescer (npm workspaces).

## Estrutura

```
.
├─ packages/
│  └─ api-client/     @crescer/api — tipos da API + cliente HTTP (Axios com refresh de token)
│                     Pacote local e privado (não é publicado no npmjs).
└─ apps/
   ├─ medico/         Painel do médico (Vue 3 + Vite + TypeScript)
   └─ familia/        App da família (PWA) — a ser criado
```

O `@crescer/api` é compartilhado pelos apps: os tipos e a lógica de chamada à API vivem num
lugar só, sem duplicação. É um pacote **local** (referenciado por workspace), não vai para
nenhum registro público.

## Pré-requisitos

- Node.js 22+ e npm 10+

## Rodar em outra máquina

```bash
git clone <repo> crescer_frontend
cd crescer_frontend
npm install     # recria node_modules e os links dos workspaces
npm run dev     # builda o @crescer/api e sobe o app do médico
```

`node_modules/` e os `dist/` não são versionados — o `npm install` e os scripts os regeneram.
Use sempre os scripts **da raiz** (eles buildam o `@crescer/api` antes).

## Scripts (raiz)

| Script | O que faz |
|---|---|
| `npm run dev` | Builda `@crescer/api` e sobe o app do médico (Vite) |
| `npm run build` | Build de produção de `@crescer/api` + médico (com type-check) |
| `npm test` | Testes unitários (Vitest) do médico |
| `npm run test:e2e` | E2E (Playwright) do médico |
| `npm run lint` / `npm run format:check` | Lint (ESLint) e formatação (Prettier) |

Para rodar um workspace direto: `npm run <script> -w @crescer/medico`.

## Docker

A imagem do app do médico é construída pelo `docker-compose.yml` do backend
(`context: ../frontend`, `dockerfile: apps/medico/Dockerfile`), junto do restante da stack.
