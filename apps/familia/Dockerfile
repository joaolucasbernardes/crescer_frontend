# syntax=docker/dockerfile:1

# O contexto de build é a raiz do monorepo web (frontend/), para acessar o pacote compartilhado
# @crescer/api. Referenciado no docker-compose com dockerfile: apps/familia/Dockerfile.

# ---------- Stage 1: build ----------
FROM node:22-alpine AS build
WORKDIR /app

ARG VITE_API_BASE_URL=/api/v1

# Manifestos primeiro (melhor cache de camada): raiz + todos os workspaces (npm ci precisa de
# cada package.json por conta do lockfile compartilhado).
COPY package.json package-lock.json ./
COPY packages/api-client/package.json packages/api-client/package.json
COPY apps/medico/package.json apps/medico/package.json
COPY apps/familia/package.json apps/familia/package.json
RUN npm ci

# Código e build: só a lib compartilhada e o app da família (build escopado ao workspace).
COPY packages/api-client packages/api-client
COPY apps/familia apps/familia
RUN npm run build:api \
    && VITE_API_BASE_URL=$VITE_API_BASE_URL npm run build -w @crescer/familia

# ---------- Stage 2: serve (Nginx) ----------
FROM nginx:1.27-alpine AS runtime

COPY --from=build /app/apps/familia/dist /usr/share/nginx/html
COPY apps/familia/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
