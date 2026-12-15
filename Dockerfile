FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY *.mjs *.jsx api.js admin.html questions.json essentials.json objectives.json ./
COPY public/ public/
RUN node build.mjs && chmod a+r *.mjs *.json admin.html && chmod -R a+rX public && mkdir /data && chown node:node /data
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
