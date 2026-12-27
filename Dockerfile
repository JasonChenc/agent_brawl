FROM node:24-bookworm
WORKDIR /game
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3210
CMD ["sh","-c","./node_modules/.bin/prisma db push --skip-generate && exec node --import tsx server.ts"]
