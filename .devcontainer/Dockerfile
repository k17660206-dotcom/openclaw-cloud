FROM node:24.22.3-bookworm-slim
RUN apt-get -o Acquire::Retries=3 update && apt-get -o Acquire::Retries=3 install -y --no-install-recommends \
    git ca-certificates util-linux procps curl chromium fonts-liberation fonts-noto-color-emoji
ENV CHROME_BIN=/usr/bin/chromium
USER node
