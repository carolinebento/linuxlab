FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS base
FROM base AS build
WORKDIR /app
COPY package*.json build.mjs *.jsx api.js ./
COPY public/ public/
RUN npm ci --include=dev --no-audit --no-fund \
    && npm run build \
    && npm prune --omit=dev --ignore-scripts --no-audit --no-fund \
    && chmod -R a+rX public node_modules \
    && mkdir /data

# Retain the runtime libraries, CA bundle and Alpine package inventory.
FROM base AS runtime
RUN apk add --no-network ca-certificates-bundle \
    && apk del --no-network --no-scripts alpine-baselayout apk-tools busybox musl-utils

FROM scratch
COPY --from=runtime /lib /lib
COPY --from=runtime /usr/lib /usr/lib
COPY --from=runtime /etc /etc
COPY --from=build --chown=1000:1000 /data /data
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/public ./public
COPY --chmod=0444 server.mjs security.mjs accounts.mjs contributions.mjs admin.html questions.json essentials.json objectives.json ./
COPY --from=runtime /usr/local/bin/node /usr/local/bin/node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
USER 1000:1000
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/node"]
CMD ["server.mjs"]
