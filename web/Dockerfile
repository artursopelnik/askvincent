# Website bauen
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Seitendienst: Seiten laden (jsdom, Readability) und MCP unter /mcp
FROM node:22-alpine AS dienst
WORKDIR /srv
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/seite.mjs server/server.mjs server/mcp.mjs ./
COPY server/kern ./kern

# Auslieferung: nginx vorne, der Seitendienst nur auf 127.0.0.1
FROM nginx:1.27-alpine
RUN apk add --no-cache nodejs
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.inc /etc/nginx/conf.d/security-headers.inc
COPY --from=build /app/dist /usr/share/nginx/html
COPY --from=dienst /srv /srv
COPY start.sh /start.sh
ENV SEITEN_AM_TAG=5
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
CMD ["sh", "/start.sh"]
