FROM node:24.22.3-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates util-linux procps curl \
 && npx --yes playwright@1.66.0 install-deps chromium && npm cache clean --force
USER node
