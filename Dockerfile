FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8770
WORKDIR /app
COPY package.json ./package.json
COPY scripts/rank-server.mjs ./scripts/rank-server.mjs
COPY src/v21/titles.js ./src/v21/titles.js
COPY dist/KRATEUS-FIT-v21.html ./dist/KRATEUS-FIT-v21.html
RUN mkdir -p /app/data /data && chown -R node:node /app /data
USER node
EXPOSE 8770
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8770)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","scripts/rank-server.mjs"]
