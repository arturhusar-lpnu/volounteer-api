FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build api-gateway-rmq

FROM node:20-alpine AS production

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /app/dist ./dist

ENV NODE_OPTIONS="--require ./dist/common/tracing.js"

CMD ["node", "dist/apps/api-gateway-rmq/main"]