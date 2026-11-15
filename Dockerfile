# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

# nginx без прав root, слушает порт 8080.
FROM nginxinc/nginx-unprivileged:1.29-alpine
# Адрес сервиса Pier, на который пересылаются запросы /api.
ENV PIER_API_URL=http://pier-api:8000 \
    OIDC_AUTHORITY=http://localhost:8080/realms/demo \
    OIDC_CLIENT_ID=pier-ui \
    OIDC_SCOPE=openid
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 deploy/40-pier-config.sh /docker-entrypoint.d/40-pier-config.sh
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html
EXPOSE 8080
