FROM node:26.15.1-slim AS manifests
WORKDIR /repo
RUN npm install --global pnpm@12.30.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/nestjs/package.json apps/nestjs/

FROM manifests AS build
RUN pnpm install --frozen-lockfile --filter nestjs
COPY apps/nestjs apps/nestjs
RUN pnpm --filter nestjs build

FROM manifests AS production-dependencies
RUN pnpm install --frozen-lockfile --prod --filter nestjs

FROM node:26.15.1-slim
ENV NODE_ENV=production
WORKDIR /repo/apps/nestjs
COPY --from=production-dependencies /repo/node_modules /repo/node_modules
COPY --from=production-dependencies /repo/apps/nestjs ./
COPY --from=build /repo/apps/nestjs/dist ./dist
USER node
EXPOSE 5003
ENTRYPOINT ["node", "dist/cluster.js"]
