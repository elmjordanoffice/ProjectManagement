# Almodeer in one image: the API, the web app it serves from the same address, the background
# worker, and the Chromium that prints plan exports to PDF. docs/deploy.md says how to run it.
# Run alone it prepares the database and starts the server; the words after the image's name ask for
# one thing only: prepare, serve, worker or copy-files (apps/server/src/start.ts).

# Build: everything installed, the server bundled, the web app exported.
FROM node:22-bookworm-slim AS build
ENV CI=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
# The packages first, from the lockfile alone, so a change to the code does not download them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
# The web app calls the API at its own address, so EXPO_PUBLIC_API_URL stays unset.
# Expo's tool would tell its makers that it was run; a build here tells nobody.
RUN pnpm --filter @almodeer/server build && EXPO_NO_TELEMETRY=1 pnpm build:web
# The hand-written AI answers of the demo copy (render.yaml, AI_PROVIDER=fixture) go into an image only
# when it is built with ALMODEER_DEMO_ANSWERS=1. A real image does not hold them, and production refuses them.
ARG ALMODEER_DEMO_ANSWERS=0
RUN if [ "$ALMODEER_DEMO_ANSWERS" = 1 ]; then \
      pnpm --filter @almodeer/server exec esbuild ../e2e/fixtures/index.ts --bundle --platform=node --target=node22 --format=esm --outfile=dist/demo-fixtures.js; \
    fi

# The server's own npm dependencies, for production only: the bundle carries the workspace packages.
FROM build AS server-deps
RUN rm -rf node_modules apps/*/node_modules packages/*/node_modules \
 && pnpm install --offline --frozen-lockfile --prod --filter @almodeer/server \
 && cp -rL apps/server/node_modules/playwright-core /playwright-core

# Run: Ubuntu 24.04, the system Playwright builds and tests its Chromium for, with the build's Node.
FROM ubuntu:24.04
COPY --from=build /usr/local/bin/node /usr/local/bin/node
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# The headless Chromium of the locked playwright-core and the system libraries it needs, and tini as
# process 1, to pass signals on and collect the processes Chromium leaves behind.
COPY --from=server-deps /playwright-core /tmp/playwright-core
RUN apt-get update \
 && apt-get install -y --no-install-recommends tini \
 && node /tmp/playwright-core/cli.js install --with-deps --only-shell chromium \
 && rm -rf /var/lib/apt/lists/* /tmp/playwright-core \
 && useradd --system --uid 10001 --user-group --create-home --home-dir /home/almodeer almodeer \
 && install --directory --owner=almodeer --group=almodeer /var/data /var/data/files
WORKDIR /app
COPY --from=server-deps /app/node_modules ./node_modules
COPY --from=server-deps /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=build /app/apps/server/package.json ./apps/server/
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/apps/app/dist ./apps/app/dist
ENV WEB_DIST=/app/apps/app/dist \
    FILE_STORAGE_DIR=/var/data/files \
    ALMODEER_SERVICE_USER=almodeer
WORKDIR /app/apps/server
EXPOSE 8787
# The container starts as root only to hand the folder of uploaded files, which a host may mount as root's,
# to the almodeer user (10001:10001), and goes on as that user (start.ts). Started as that user, as
# deploy/compose.yaml does, it never is root. It writes to that folder and to /tmp, and nowhere else.
ENTRYPOINT ["/usr/bin/tini", "--", "node", "dist/start.js"]
