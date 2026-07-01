# syntax=docker/dockerfile:1

# O contexto de build é a raiz do monorepo web (frontend/), para acessar o pacote compartilhado
# @crescer/api. Referenciado no docker-compose com dockerfile: apps/medico/Dockerfile.

# ---------- Stage 1: build ----------
FROM node:22-alpine AS build
WORKDIR /app

ARG VITE_API_BASE_URL=/api/v1

# Manifestos primeiro (melhor cache de camada): raiz + todos os workspaces (npm ci precisa de
# cada package.json, mesmo os não usados nesta imagem, por conta do lockfile compartilhado).
COPY package.json package-lock.json ./
COPY packages/api-client/package.json packages/api-client/package.json
COPY apps/medico/package.json apps/medico/package.json
COPY apps/familia/package.json apps/familia/package.json
RUN npm ci

# Código e build: só a lib compartilhada e o app do médico (build escopado ao workspace, para
# não exigir o código dos outros apps neste contexto).
COPY packages/api-client packages/api-client
COPY apps/medico apps/medico
RUN npm run build:api \
    && VITE_API_BASE_URL=$VITE_API_BASE_URL npm run build -w @crescer/medico

# ---------- Stage 2: serve (Nginx) ----------
FROM nginx:1.27-alpine AS runtime

COPY --from=build /app/apps/medico/dist /usr/share/nginx/html
COPY apps/medico/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
