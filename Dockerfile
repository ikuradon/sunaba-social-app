#
# Stage 1: build the web bundle with pnpm.
#
# Uses the official pnpm image. Node is auto-downloaded by pnpm using the
# `devEngines.runtime` field in package.json (onFail: "download").
#
FROM ghcr.io/pnpm/pnpm:11 AS web-build

WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive

#
# pnpm config
#
ENV CI=1
# use the pnpm version specified in package.json
ENV pnpm_config_pm_on_fail=download

# Metro's web export needs far more heap than Node's default (~1GB in the
# container), which crashes the bundle step with a V8 OOM.
ENV NODE_OPTIONS="--max-old-space-size=8192"

# The latest git hash of the preview branch on render.com
# https://render.com/docs/docker-secrets#environment-variables-in-docker-builds
ARG RENDER_GIT_COMMIT

#
# Expo
#
ARG EXPO_PUBLIC_ENV
ENV EXPO_PUBLIC_ENV=${EXPO_PUBLIC_ENV:-development}
ARG EXPO_PUBLIC_RELEASE_VERSION
ENV EXPO_PUBLIC_RELEASE_VERSION=$EXPO_PUBLIC_RELEASE_VERSION
ARG EXPO_PUBLIC_BUNDLE_IDENTIFIER
# If not set by GitHub workflows, we're probably in Render
ENV EXPO_PUBLIC_BUNDLE_IDENTIFIER=${EXPO_PUBLIC_BUNDLE_IDENTIFIER:-$RENDER_GIT_COMMIT}

#
# sunaba addresses and DIDs. Every value is fixed into the web bundle at build
# time, so each environment (local, staging, production) is its own image. An
# empty value means the production default, see `src/env/sunaba.ts` and
# `docs/sunaba-build.md` for what each one is and the local values.
#
ARG EXPO_PUBLIC_SERVICE_URL
ARG EXPO_PUBLIC_APPVIEW_URL
ARG EXPO_PUBLIC_BLUESKY_PROXY_DID
ARG EXPO_PUBLIC_PLC_URL
ARG EXPO_PUBLIC_APP_URL
ARG EXPO_PUBLIC_EMBED_URL
ARG EXPO_PUBLIC_CDN_URL
ARG EXPO_PUBLIC_MOD_PROXY_DID
ARG EXPO_PUBLIC_CHAT_PROXY_DID
ARG EXPO_PUBLIC_CHAT_URL
ARG EXPO_PUBLIC_OGCARD_URL
ARG EXPO_PUBLIC_DEFAULT_FEEDS_DID
ARG EXPO_PUBLIC_DEFAULT_ON_GATES
ENV EXPO_PUBLIC_SERVICE_URL=$EXPO_PUBLIC_SERVICE_URL \
    EXPO_PUBLIC_APPVIEW_URL=$EXPO_PUBLIC_APPVIEW_URL \
    EXPO_PUBLIC_BLUESKY_PROXY_DID=$EXPO_PUBLIC_BLUESKY_PROXY_DID \
    EXPO_PUBLIC_PLC_URL=$EXPO_PUBLIC_PLC_URL \
    EXPO_PUBLIC_APP_URL=$EXPO_PUBLIC_APP_URL \
    EXPO_PUBLIC_EMBED_URL=$EXPO_PUBLIC_EMBED_URL \
    EXPO_PUBLIC_CDN_URL=$EXPO_PUBLIC_CDN_URL \
    EXPO_PUBLIC_MOD_PROXY_DID=$EXPO_PUBLIC_MOD_PROXY_DID \
    EXPO_PUBLIC_CHAT_PROXY_DID=$EXPO_PUBLIC_CHAT_PROXY_DID \
    EXPO_PUBLIC_CHAT_URL=$EXPO_PUBLIC_CHAT_URL \
    EXPO_PUBLIC_OGCARD_URL=$EXPO_PUBLIC_OGCARD_URL \
    EXPO_PUBLIC_DEFAULT_FEEDS_DID=$EXPO_PUBLIC_DEFAULT_FEEDS_DID \
    EXPO_PUBLIC_DEFAULT_ON_GATES=$EXPO_PUBLIC_DEFAULT_ON_GATES

COPY . .

RUN echo "Using bundle identifier: $EXPO_PUBLIC_BUNDLE_IDENTIFIER" && \
  echo "EXPO_PUBLIC_ENV=$EXPO_PUBLIC_ENV" >> .env && \
  echo "EXPO_PUBLIC_RELEASE_VERSION=$EXPO_PUBLIC_RELEASE_VERSION" >> .env && \
  echo "EXPO_PUBLIC_BUNDLE_IDENTIFIER=$EXPO_PUBLIC_BUNDLE_IDENTIFIER" >> .env && \
  echo "EXPO_PUBLIC_BUNDLE_DATE=$(date -u +"%y%m%d%H")" >> .env

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

RUN pnpm intl:build 2>&1 | tee i18n.log && \
  if grep -q "invalid syntax" "i18n.log"; then echo "\n\nFound compilation errors!\n\n" && exit 1; else echo "\n\nNo compile errors!\n\n"; fi

RUN pnpm build-web

#
# Stage 2: build the bskyweb Go binary, embedding the assets from stage 1.
#
# post-web-build.js (run by `pnpm build-web`) writes the bundled JS/CSS/media
# into bskyweb/static/* and regenerates bskyweb/templates/scripts.html, so
# copying the bskyweb/ tree from stage 1 is enough for go:embed to find
# everything.
#
FROM golang:1.26.10-bookworm AS go-build

WORKDIR /usr/src/social-app

ENV GODEBUG="netdns=go"
ENV GOOS="linux"
ENV GOARCH="amd64"
ENV CGO_ENABLED=1
ENV GOEXPERIMENT="loopvar"

COPY --from=web-build /app/bskyweb ./bskyweb

# DEBUG
RUN find ./bskyweb/static

RUN cd bskyweb/ && \
  go mod download && \
  go mod verify

RUN cd bskyweb/ && \
  go build \
    -v  \
    -trimpath \
    -tags timetzdata \
    -o /bskyweb \
    ./cmd/bskyweb

#
# Stage 3: runtime image.
#
FROM debian:bookworm-slim

ENV GODEBUG=netdns=go
ENV TZ=Etc/UTC
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install --yes \
  dumb-init \
  ca-certificates

ENTRYPOINT ["dumb-init", "--"]

WORKDIR /bskyweb
COPY --from=go-build /bskyweb /usr/bin/bskyweb

#
# bskyweb reads its public origins at run time. Pass the same values as the
# EXPO_PUBLIC_APP_URL / EXPO_PUBLIC_EMBED_URL build args (APP_ORIGIN and
# EMBED_ORIGIN), and the AppView with ATP_APPVIEW_HOST.
#
CMD ["/usr/bin/bskyweb", "serve"]

LABEL org.opencontainers.image.source=https://github.com/bluesky-social/social-app
LABEL org.opencontainers.image.description="sunaba.network Web App"
LABEL org.opencontainers.image.licenses=MIT

# NOOP
