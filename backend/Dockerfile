# Образ для Render. При старте контейнера: миграции → seed → API (npm run start:prod).
# Node 24, потому что в нём npm 11: npm 10 из Node 22 не справляется с lock-файлом бэкенда (README, «Известные ограничения»).
FROM public.ecr.aws/docker/library/node:24-alpine AS build
WORKDIR /app
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM public.ecr.aws/docker/library/node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/package.json ./package.json
EXPOSE 3000
CMD ["npm", "run", "start:prod"]
