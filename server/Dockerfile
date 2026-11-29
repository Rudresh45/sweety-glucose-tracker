FROM node:22-bookworm-slim AS manifests
WORKDIR /app
COPY --from=workspace /package.json /package-lock.json ./
COPY --from=workspace /client/package.json ./client/package.json
COPY package.json ./server/package.json

FROM manifests AS test
RUN npm ci
COPY --from=workspace --chown=node:node /client ./client
COPY --from=workspace --chown=node:node /server ./server
USER node
CMD ["npm", "test"]

FROM manifests AS dependencies
RUN npm ci --omit=dev --workspace @sweety/server --include-workspace-root=false

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --chown=node:node . ./server
WORKDIR /app/server
USER node
CMD ["node", "src/server.js"]
