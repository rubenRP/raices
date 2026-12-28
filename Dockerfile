# The app on a server of your own. compose.yaml adds the database: see docs/docker.md.

FROM node:26-alpine AS build
WORKDIR /app
ENV NUXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# Without scripts: the one of this project needs its sources, copied below, and the build repeats it.
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:26-alpine
LABEL org.opencontainers.image.source="https://github.com/rubenRP/raices" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
WORKDIR /app
ENV NODE_ENV=production \
    NUXT_UPLOADS_DIR=/data/files
COPY --from=build /app/.output ./.output
# The migrations, which the app runs when it starts (server/db/postgres.ts).
COPY drizzle ./drizzle
# Made here so that a new volume mounted on it belongs to the user below.
RUN mkdir -p /data/files && chown -R node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/favicon.svg
CMD ["node", ".output/server/index.mjs"]
