# Build stage — dev dependencies are needed to compile TypeScript.
FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Runtime stage.
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
# Production dependencies only. Migrations and the optional seed run from the
# compiled JavaScript in dist/ (npm run migration:run:prod, seed:prod), so
# neither ts-node nor the TypeScript sources are needed at runtime.
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
# Run as the image's non-root user rather than root.
USER node

EXPOSE 3001

# /health is public and does not touch the database, so this reports whether the
# process is serving requests. busybox wget ships with the alpine base image.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/health" || exit 1

CMD ["node", "dist/main"]
