FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS build
WORKDIR /build
RUN npm install -g pnpm@10.28.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY src ./src
COPY public ./public
COPY index.html vite.config.ts tsconfig*.json ./
RUN pnpm build

FROM node:24-trixie-slim
WORKDIR /opt/minireel
ENV NODE_ENV=production PORT=8787 MINIREEL_BIND=0.0.0.0 MINIREEL_DB=/data/minireel.sqlite MINIREEL_CORE_URL=http://127.0.0.1:8780 PYTHONDONTWRITEBYTECODE=1 HOME=/data
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-cryptography ca-certificates curl && rm -rf /var/lib/apt/lists/* && mkdir /data && chown node:node /data
COPY deploy/*.py deploy/release.pub /opt/update/
COPY package.json ./
ARG TARGETARCH
RUN python3 /opt/update/build.py seed "$TARGETARCH" && mv "seed/$TARGETARCH" /opt/lvguo && rm -rf .minireel seed
COPY --from=build /build/dist ./dist
COPY server/*.mjs ./server/
EXPOSE 8787
VOLUME ["/data"]
USER node
HEALTHCHECK --interval=20s --timeout=5s --start-period=15s --retries=3 CMD curl -fsS http://127.0.0.1:8787/admin >/dev/null && curl -fsS http://127.0.0.1:8780/api/capabilities >/dev/null || exit 1
CMD ["python3","-u","/opt/update/supervisor.py"]
