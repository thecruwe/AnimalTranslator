# Переводчик животных

Прототип, который трактует сигналы животных по правилам и проверяемым источникам. Без LLM.
Полное описание (запуск, проверка, данные, логика, адаптация) появится к концу работы, план — в [docs/PLAN.md](docs/PLAN.md),
решения — в [docs/adr](docs/adr/README.md), деплой (Render, Neon, Netlify) — в [docs/DEPLOY.md](docs/DEPLOY.md).

## Быстрый запуск

Нужен Node.js 22.22.3+ или 24.15+. На более ранних 22.x всё работает, но npm предупреждает (EBADENGINE)
о генераторах кода Nest CLI — см. «Известные ограничения».

```bash
npm run setup                               # зависимости бэкенда и фронта (npm ci)
cp backend/.env.example backend/.env
npm run db:local                            # Postgres без Docker (PGlite), отдельный терминал
npm --prefix backend run db:migrate
npm run dev:backend                         # API: http://localhost:3000/api, Swagger: /api/docs
npm run dev:frontend                        # интерфейс: http://localhost:5173
```

С Docker вместо `db:local`: `docker compose up -d` и `DATABASE_URL` из комментария в `backend/.env.example`.

## Известные ограничения

- **Уязвимости в зависимостях инструментов** (`npm audit` в `backend/`), оставлены как есть:
  - `effect` (high, ReDoS, GHSA-7589-6fvf-x4pw) — приходит через CLI Prisma (`prisma → @prisma/config`).
    Клиент Prisma и адаптер `pg`, которые работают в запущенном API, его не используют. `npm audit fix`
    предлагает откат на Prisma 6 — это ломающее изменение.
  - `minimatch` (low, GHSA-3924-r96c-gp9w) — приходит через `@nestjs/cli`, только для разработки.
- **Пересборка lock-файла бэкенда требует npm 11** (`npx npm@11 install`). npm 10.9.2, который идёт с Node 22,
  падает на разборе peer-зависимостей vitest (`Cannot read properties of null (reading 'edgesOut')`).
  Это ошибка самого npm: npm 11 строит то же дерево без ошибок. Установка по готовому lock (`npm ci`)
  работает на обеих версиях.
- **Docker-режим** базы не проверялся на машине разработки (Docker не установлен), проверен режим PGlite.
- Телеметрия `@scarf/scarf` (зависимость `swagger-ui-dist`) отключена через `scarfSettings` в `backend/package.json`,
  а её postinstall-скрипт явно запрещён в `allowScripts` (npm 11 иначе предупреждает при установке).
- **Предупреждения EBADENGINE на Node 22 младше 22.22.3**: `@nestjs/schematics` и `@angular-devkit/*`
  (генераторы кода Nest CLI, только для разработки) требуют Node `^22.22.3 || ^24.15.0 || >=26`.
  Установка, сборка и тесты на Node 22.14 проходят, это только предупреждение.
