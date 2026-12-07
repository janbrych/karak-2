# Herní server pro Fly.io (krok 7.2). Klient běží zvlášť na GitHub Pages.
# 1) sestavení: TypeScript serveru + pravidla ze shared/ → jeden soubor server/dist/index.js
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --workspace server --include-workspace-root --ignore-scripts
COPY tsconfig.base.json ./
COPY shared shared
COPY server server
RUN npm run build -w server

# 2) běh: jen Node + Colyseus, bez vývojových nástrojů
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production GAME_PORT=2567
COPY --from=build /app/server/dist/index.js ./index.js
RUN printf '{"type":"module","dependencies":{"colyseus":"^0.18.12","@colyseus/schema":"^5.0.52"}}' > package.json && \
    npm install --omit=dev --no-audit --no-fund
EXPOSE 2567
CMD ["node", "index.js"]
