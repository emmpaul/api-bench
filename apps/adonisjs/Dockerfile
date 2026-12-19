FROM node:26.15.1-slim AS manifests
WORKDIR /repo
RUN npm install --global pnpm@12.30.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/adonisjs/package.json apps/adonisjs/

FROM manifests AS build
RUN pnpm install --frozen-lockfile --filter adonisjs
COPY apps/adonisjs apps/adonisjs
RUN pnpm --filter adonisjs build

FROM manifests AS production-dependencies
RUN pnpm install --frozen-lockfile --prod --filter adonisjs

FROM node:26.15.1-slim
ENV NODE_ENV=production
WORKDIR /repo/apps/adonisjs/build
COPY --from=production-dependencies /repo/node_modules /repo/node_modules
COPY --from=production-dependencies /repo/apps/adonisjs/node_modules /repo/apps/adonisjs/node_modules
COPY --from=build /repo/apps/adonisjs/build ./
USER node
EXPOSE 5004
ENTRYPOINT ["node", "bin/cluster.js"]
