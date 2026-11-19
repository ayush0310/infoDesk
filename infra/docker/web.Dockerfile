# Static web app image (patient or admin), served by nginx.
#   docker build -f infra/docker/web.Dockerfile --build-arg APP=patient .
#   docker build -f infra/docker/web.Dockerfile --build-arg APP=admin --build-arg PUBLIC_PATH=admin .
FROM node:24-alpine AS build
ARG APP
WORKDIR /app
COPY . .
RUN npm ci && npm run build -w @infodesk/${APP}

FROM nginx:stable-alpine
ARG APP
ARG PUBLIC_PATH=""
COPY infra/nginx/${APP}.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/${APP}/dist /usr/share/nginx/html/${PUBLIC_PATH}
