FROM node:24-alpine
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/worker/package.json apps/worker/
# --workspace keeps the web app's dependencies (Next.js, React) out of this image.
RUN npm ci --ignore-scripts --omit=dev --no-audit --no-fund \
      --workspace=@pulse/worker --workspace=@pulse/core && npm cache clean --force

COPY packages/core packages/core
COPY apps/worker apps/worker

ENV NODE_ENV=production
USER node
WORKDIR /app/apps/worker
CMD ["node", "--import", "tsx", "src/index.ts"]
