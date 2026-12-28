# ── Stage 1: build the Vite frontend ─────────────────────────────────────────
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN HUSKY=0 npm ci

COPY vite.config.mts tsconfig.json tsconfig.node.json index.html ./
COPY tsconfig.server.json ./
COPY server ./server
COPY src ./src
COPY public ./public

RUN npm run build

# ── Stage 2: production image ─────────────────────────────────────────────────
FROM node:24-alpine

# tzdata is needed for TZ env var to work in Node.js on Alpine
RUN apk add --no-cache tzdata

WORKDIR /app

COPY package.json package-lock.json ./
RUN HUSKY=0 npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY --from=build /app/build ./build

RUN mkdir -p /app/data && chown node:node /app/data && chmod 700 /app/data
USER node
ENV HOST=0.0.0.0

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "build/server.js"]
