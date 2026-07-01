# Crescer — Frontend

SPA do pediatra para o sistema de gestão clínica Crescer. Consome a API REST do backend
(`crescer_backend`) por HTTPS.

## Stack

- Vue 3 + Vite + TypeScript (modo estrito)
- Pinia (estado) e Vue Router (rotas, com guarda de autenticação)
- Tailwind CSS com o design system tokenizado (paleta pastel, escala tipográfica)
- Axios com interceptors de autenticação (anexa o token; renova no 401)
- Chart.js (vue-chartjs) para as curvas de crescimento

## Funcionalidades

- Login individual com MFA (TOTP), incluindo o passo de configuração inicial.
- Pacientes: cadastro e listagem.
- Prontuário: consultas, evoluções (rascunho, assinatura e adendos — registro assinado é imutável).
- Crescimento: curvas de peso e estatura; registro de novas medidas.
- Vacinas: painel de situação e registro de doses aplicadas.
- Segurança medicamentosa: alergias sempre visíveis e calculadora de dose por peso com teto.
- Desenvolvimento: painel de marcos com sinalização de atenção por idade.
- Responsáveis: cadastro e vínculo com a criança, registrando o consentimento (LGPD).
- Agenda, mensagens do prontuário e conteúdo educativo por idade.

## Desenvolvimento

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run build    # type-check + build de produção
npm run preview  # pré-visualiza o build
```

A URL da API é configurada por variável de ambiente (`.env`); use `.env.example` como referência.
O `.env` real nunca é versionado.
