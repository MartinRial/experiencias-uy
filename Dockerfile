FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY api ./api
COPY src ./src

ENV NODE_ENV=production
ENV PORT=3100

EXPOSE 3100

CMD ["npm", "start"]
