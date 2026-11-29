FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY --from=workspace /package.json /package-lock.json ./
COPY --from=workspace /server/package.json ./server/package.json
COPY package.json ./client/package.json
RUN npm ci --workspace @sweety/client --include-workspace-root=false
COPY . ./client
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /app/client/dist /usr/share/nginx/html
COPY --from=build /app/client/nginx.conf.template /etc/nginx/templates/default.conf.template
EXPOSE 8080
