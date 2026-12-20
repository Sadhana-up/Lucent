FROM node:20-alpine AS base

# ---- deps ----
FROM base AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Install deps + generate Prisma client for Prisma 6
RUN npm ci
RUN npx prisma generate

# ---- builder ----
FROM base AS builder
WORKDIR /app

# Only public configuration is a build argument. Runtime secrets are never
# passed through `docker build` and never become image layers.
ARG NEXT_PUBLIC_APP_URL=https://lucentnepal.com
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_APPLE_ENABLED=
ARG NEXT_PUBLIC_CHAT_API_BASE=/api/chat
ARG MOBILE_APK_URL=
ENV NEXT_PUBLIC_APPLE_ENABLED=$NEXT_PUBLIC_APPLE_ENABLED
ENV NEXT_PUBLIC_CHAT_API_BASE=$NEXT_PUBLIC_CHAT_API_BASE
ENV MOBILE_APK_URL=$MOBILE_APK_URL

# Explicit build phase flag lets module-level auth initialisation use a
# non-secret placeholder. The runner stage does not inherit it; real secrets
# are supplied only at runtime by the orchestrator.
ENV LUCENT_BUILD=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Prisma generate again (schema may have changed)
RUN npx prisma generate

# Build Next.js
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- runner ----
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_APP_URL=https://lucentnepal.com
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_APPLE_ENABLED=
ARG NEXT_PUBLIC_CHAT_API_BASE=/api/chat
ARG MOBILE_APK_URL=
ENV NEXT_PUBLIC_APPLE_ENABLED=$NEXT_PUBLIC_APPLE_ENABLED
ENV NEXT_PUBLIC_CHAT_API_BASE=$NEXT_PUBLIC_CHAT_API_BASE
ENV MOBILE_APK_URL=$MOBILE_APK_URL

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy public assets
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Copy standalone output (Next.js 16)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy full node_modules for Prisma CLI (needed for runtime migrations)
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

# Copy Prisma schema + config for runtime migrations
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./

# Copy entrypoint
COPY --chown=nextjs:nodejs docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

# Create uploads directory with proper permissions
RUN mkdir -p /app/uploads && chown nextjs:nodejs /app/uploads

USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV UPLOAD_DIR=/app/uploads

ENTRYPOINT ["/app/docker-entrypoint.sh"]
