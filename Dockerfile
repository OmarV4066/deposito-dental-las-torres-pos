# ============================================================
# Dockerfile - Sistema Ventas Depósito Dental
# Stack: Next.js Standalone + Prisma + SQLite + Docker
# Base: Node 22 Bookworm Slim
# ============================================================


# ------------------------------------------------------------
# 1. Dependencias
# ------------------------------------------------------------
FROM node:22-bookworm-slim AS deps

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

# Dependencias necesarias para:
# - Compilar paquetes nativos como better-sqlite3
# - Prisma
# - OpenSSL
# - Certificados HTTPS para descargas/instalación
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    openssl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma/schema.prisma ./prisma/schema.prisma

# Instalación limpia basada en package-lock.json
RUN npm ci


# ------------------------------------------------------------
# 2. Build de Next.js + Prisma
# ------------------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

# DATABASE_URL temporal solo para que Prisma/Next puedan compilar
ENV DATABASE_URL="file:./dev.db"
ENV SESSION_COOKIE_SECURE="false"

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Genera Prisma Client
RUN npm run db:generate

# Compila Next.js
RUN npm run build


# ------------------------------------------------------------
# 3. Runner productivo
# ------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Base SQLite real en volumen persistente
ENV DATABASE_URL="file:/app/data/dev.db"
ENV UPLOADS_DIR="/app/public/uploads/users"

# En local HTTP debe ser false.
# En producción con HTTPS debería ser true desde docker-compose.
ENV SESSION_COOKIE_SECURE="false"

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Carpetas persistentes
RUN mkdir -p /app/data /app/public/uploads/users \
  && chown -R node:node /app

# Next.js standalone incluye su servidor y las dependencias trazadas de runtime,
# entre ellas Prisma Client generado, SQLite, dotenv y el adaptador local.
COPY --from=builder --chown=node:node /app/.next/standalone ./

# Los scripts externos de inicializacion cargan better-sqlite3 directamente.
# El trazador de Next conserva su binario, pero no todos sus archivos JS; por
# eso se copian completos este paquete y sus dependencias de carga nativa.
COPY --from=builder --chown=node:node /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3
COPY --from=builder --chown=node:node /app/node_modules/bindings ./node_modules/bindings
COPY --from=builder --chown=node:node /app/node_modules/file-uri-to-path ./node_modules/file-uri-to-path

COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# Assets públicos
COPY --from=builder --chown=node:node /app/public ./public

# Prisma schema, migraciones y scripts
COPY --from=builder --chown=node:node /app/prisma ./prisma

# Entrypoint del contenedor
COPY --from=builder --chown=node:node /app/docker-entrypoint.mjs ./docker-entrypoint.mjs

# Package metadata, útil para scripts/runtime
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/package-lock.json ./package-lock.json

USER node

EXPOSE 3000

VOLUME ["/app/data", "/app/public/uploads/users"]

CMD ["node", "docker-entrypoint.mjs"]
