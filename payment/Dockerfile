FROM node:26-alpine
WORKDIR /app
COPY server.mjs ./
USER node
ENV NODE_ENV=production PORT=5100
EXPOSE 5100
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=10 \
  CMD wget -q -O /dev/null http://127.0.0.1:5100/health || exit 1
CMD ["node", "server.mjs"]
