# Crescer — Frontend

SPA do pediatra para o sistema de gestão clínica Crescer. Consome a API REST do backend
(`crescer_backend`) por HTTPS.

## Stack

- Vue 3 + Vite + TypeScript
- Pinia (estado) e Vue Router (rotas) — a integrar
- Tailwind CSS com o design system tokenizado — a integrar
- Axios com interceptors de autenticação — a integrar

## Desenvolvimento

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run build    # type-check + build de produção
npm run preview  # pré-visualiza o build
```

A URL da API é configurada por variável de ambiente (`.env`); use `.env.example` como referência.
