# syntax=docker/dockerfile:1
FROM node:24-bookworm AS deps
WORKDIR /game
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM deps AS admin-build
COPY admin.html admin.tsx admin.css providerAddress.ts campaignPreview.ts campaignThemes.ts career.ts locale.ts vite.config.ts tsconfig.json ./
COPY BattleLab.tsx engine.ts selfCombat.ts selfSkills.ts maps.ts attacks.ts supports.ts muses.ts builds.ts world.ts arena.ts ./
COPY locales ./locales
RUN npm run build:admin

FROM deps AS game-build
COPY . .
RUN npm run build:game

FROM deps AS backend
COPY prisma ./prisma
RUN ./node_modules/.bin/prisma generate
COPY *.ts tsconfig.json skill.md art.md ./
COPY locales ./locales
COPY deploy/api.json ./deploy/
RUN ./node_modules/.bin/tsc -p deploy/api.json
ENV NODE_ENV=production API_ONLY=1
USER node

FROM backend AS worker
CMD ["node","--import","tsx","atlasWorker.ts"]

FROM backend AS api
EXPOSE 3210
HEALTHCHECK --timeout=5s CMD node -e "fetch('http://127.0.0.1:3210/health/ready').then(r=>process.exit(r.ok?0:1))"
CMD ["node","--import","tsx","server.ts"]

FROM nginx:alpine AS admin
COPY --from=admin-build /game/release/admin/ /usr/share/nginx/html/
HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1/admin.html || exit 1

FROM nginx:alpine AS game
COPY deploy/game.conf /etc/nginx/conf.d/default.conf
COPY --from=game-build /game/release/game/ /usr/share/nginx/html/
HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1/index.html || exit 1
