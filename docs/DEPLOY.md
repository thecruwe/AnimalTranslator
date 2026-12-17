# Деплой

Бэкенд — Render (Docker), база — Neon (Free), фронт — Netlify, CI и keep-alive — GitHub Actions.
Основная ветка — `master`: её выбираем для деплоя на Render и Netlify.
Строки подключения и ключи в репозиторий не попадают: они заводятся только в интерфейсах сервисов.

Что уже лежит в репозитории:

| Файл | Что делает |
|---|---|
| `backend/Dockerfile` | Образ API на Node 24 (npm 11). При старте: `prisma migrate deploy` → seed → API |
| `netlify.toml` | Сборка фронта из `frontend/`, Node 24, адрес API (`VITE_API_URL`) |
| `.github/workflows/ci.yml` | На PR и push в `master`: бэкенд (линт, типы, тесты, миграции, сборка, seed), фронт (линт, сборка), запуск базы через `docker-compose.yml`, сборка и запуск Docker-образа |
| `.github/workflows/keep-alive.yml` | Каждые 10 минут пингует `/api/ping`, чтобы Render не засыпал |

Два эндпоинта проверки:
- `GET /api/ping` — API запущено, база не трогается. Для keep-alive и health check Render.
- `GET /api/health` — API и база (`SELECT 1`). Для ручной проверки и фронта.

Если пинговать `/api/health`, база Neon не будет засыпать и потратит бесплатные часы.

## Порядок

Заранее придумай имя сайта на Netlify (`<сайт>`): адрес `https://<сайт>.netlify.app` нужен Render для CORS,
а адрес Render — Netlify.

### 1. Neon (база)
1. Create project: Postgres 17, регион AWS Europe (Frankfurt), рядом с Render.
2. Connect → строка подключения **без пулера** (переключатель Connection pooling выключен, в хосте нет `-pooler`):
   миграциям Prisma нужно прямое подключение. В строке должен быть `sslmode=require`.
3. Строку никуда не сохраняй, кроме Render (шаг 2).

### 2. Render (API)
1. New → Web Service → подключить GitHub-репозиторий.
2. Настройки:
   - Branch: `master`;
   - Language: Docker;
   - Root Directory: `backend`;
   - Dockerfile Path: `./Dockerfile`;
   - Docker Build Context Directory: `.`.

   Оба пути считаются от Root Directory. После сохранения открой Settings → Build & Deploy и проверь, что
   Root Directory действительно `backend`: при создании сервиса Render может его не подхватить и искать
   Dockerfile в корне репозитория.

   Остальное:
   - Region: Frankfurt; Instance Type: Free;
   - Advanced → Health Check Path: `/api/ping` (не `/api/health`, см. выше);
   - Auto-Deploy: «After CI Checks Pass», чтобы не выкатывать то, что не прошло CI;
   - по желанию Build Filters → Included Paths: `backend/**`, чтобы правки фронта не пересобирали API.
3. Environment Variables:

   | Переменная | Значение |
   |---|---|
   | `DATABASE_URL` | строка подключения из Neon |
   | `CORS_ORIGIN` | `https://<сайт>.netlify.app` (без `/` в конце; несколько адресов — через запятую) |

   `NODE_ENV=production` задан в образе, `PORT` выставляет Render. Без `CORS_ORIGIN` API в проде не стартует,
   а не открывается для всех.
4. Create. В логах деплоя должны быть миграции, строка seed и старт Nest. Если миграции или seed упали,
   API не стартует, и Render оставляет предыдущую версию.
5. Проверка: `https://<сервис>.onrender.com/api/ping` → `{"status":"ok"}`, `/api/health` → `"db":"ok"`,
   Swagger — `/api/docs`.

### 3. Netlify (фронт)
1. В `netlify.toml` в `VITE_API_URL` — адрес сервиса Render без `/api` (сейчас `https://animal-translator-api.onrender.com`).
   Это не секрет: адрес API всё равно виден в браузере. Если адрес сменится, поправить и закоммитить.
2. Add new project → Import an existing project → GitHub → репозиторий. Project name: `<сайт>`,
   Branch to deploy: `master`.
   Base directory, команду сборки и папку публикации Netlify возьмёт из `netlify.toml`, в интерфейсе их не трогать.
3. Deploy. Если `VITE_API_URL` не задан, сборка на Netlify падает с понятной ошибкой (проверка в `vite.config.ts`).
4. Проверка: на `https://<сайт>.netlify.app` видны карточки животных, а прямая ссылка на `/adaptation` открывает
   экран адаптации (редирект на `index.html` задан в `netlify.toml`).

Deploy Previews живут на других адресах и в `CORS_ORIGIN` не входят, поэтому до API не достучатся. Для прототипа
это нормально.

### 4. GitHub (keep-alive)
1. Расписание GitHub запускает только на ветке по умолчанию: проверь, что в Settings → General → Default branch
   стоит `master` (при первом пуше в пустой репозиторий так и будет).
2. Settings → Secrets and variables → Actions → Variables → New repository variable:
   `API_PING_URL` = `https://<сервис>.onrender.com/api/ping`.
3. Actions → Keep alive → Run workflow: запуск должен пройти зелёным. Пока переменной нет, задача пропускается.

## Как это работает

- **Сон Render.** Бесплатный сервис засыпает после 15 минут без запросов и просыпается около 50 секунд.
  Keep-alive должен не давать ему уснуть (750 бесплатных часов в месяц хватает на один сервис круглосуточно).
  Если он всё же спит (GitHub запускает расписание намного реже заданных 10 минут — проверено 2026-12-17, а после 60 дней без коммитов отключает), фронт через 3 секунды
  ожидания показывает «Сервер просыпается…», а через 90 секунд без ответа — ошибку с кнопкой повтора.
- **Сон Neon.** База засыпает после нескольких минут без запросов и просыпается за доли секунды.
  Её будят только настоящие запросы к API, пинги — нет.
- **Миграция `feedback_unique`** упадёт, если в базе есть два отзыва на одно правило одной трактовки (до 2026-12-16 их
  принимали). Перед первым деплоем с ней выполнить в Neon, ответ должен быть пустым:
  `SELECT "interpretationId", "ruleId", count(*) FROM "Feedback" GROUP BY 1, 2 HAVING count(*) > 1;`
- **Seed** запускается при каждом старте контейнера после миграций, поэтому должен быть идемпотентным
  (см. PLAN, раздел «Принятые решения»). Данные — в `backend/prisma/seed-data`, точка входа — `backend/src/seed/seed.ts`.
