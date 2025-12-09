FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies only once
COPY package*.json ./
COPY nest-cli.json ./
COPY tsconfig*.json ./

# Copy the whole monorepo structure (apps + libs)
COPY ./libs ./libs
COPY ./apps ./apps

# Add retry logic for npm ci (handle transient network issues)
RUN npm ci --fetch-timeout=60000 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000 || npm ci --fetch-timeout=60000 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

# Build ALL apps and ALL libs (Nest builds both automatically)
RUN npm run build

# -------------------------

FROM node:20-alpine AS production

# Accept SERVICE argument for this stage
ARG SERVICE=api-gateway
# Convert ARG to ENV so it's available at runtime
ENV SERVICE=${SERVICE}

WORKDIR /app

COPY package*.json ./
# Add retry logic for npm ci (handle transient network issues)
RUN npm ci --omit=dev --fetch-timeout=60000 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000 || npm ci --omit=dev --fetch-timeout=60000 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

# Copy dist folder from the builder (includes apps + libs)
COPY --from=builder /app/dist ./dist

# Enable tracing preload (point to compiled tracer file)
ENV NODE_OPTIONS="--require ./dist/libs/common/src/telemetry/tracer.js"

# Use shell form to properly substitute the SERVICE ENV variable
ENTRYPOINT ["sh", "-c", "node dist/apps/${SERVICE}/src/main.js"]
