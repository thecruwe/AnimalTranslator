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
npm --prefix backend run build && npm --prefix backend run db:seed   # начальные данные
npm run dev:backend                         # API: http://localhost:3000/api, Swagger: /api/docs
npm run dev:frontend                        # интерфейс: http://localhost:5173
```

С Docker вместо `db:local`: `docker compose up -d` и `DATABASE_URL` из комментария в `backend/.env.example`.

## Модель данных

Сплошная линия — связь с внешним ключом внутри контекста. Пунктир — ссылка на другой контекст:
просто id без внешнего ключа ([ADR 0005](docs/adr/0005-modular-monolith.md)). Показаны основные поля и связи
(`speciesId` есть и в таблицах `adaptation`),
полная схема — в [schema.prisma](backend/prisma/schema.prisma).

```mermaid
erDiagram
    Species ||--o{ Feature : "словарь вида"
    Species ||--o{ Rule : "правила вида"
    Rule ||--|{ RuleCondition : "условия"
    Feature ||--o{ RuleCondition : "признак"
    Rule ||--|{ RuleSource : "на чём основано"
    Source ||--o{ RuleSource : "цитата"
    Species ||..o{ InterpretationLog : "speciesId"
    InterpretationLog ||..o{ Feedback : "interpretationId"
    Rule ||..o{ Feedback : "ruleId"
    Rule ||..o| RuleAdjustment : "ruleId"
    Rule |o..o{ AdaptationEvent : "ruleId"
    Feedback |o--o{ AdaptationEvent : "событие отзыва"

    Species {
        string id PK "cat, dog, chicken, horse"
        string name
        string latinName
    }
    Feature {
        string id PK
        string speciesId FK, UK "уникально вместе с code"
        string code UK
        enum kind "signal, context"
        string label
        string[] synonyms
        enum status "active, revoked"
    }
    Source {
        string id PK
        string code UK
        string citation
        string doi "нужна хотя бы одна из трёх ссылок"
        string isbn
        string url
        enum evidenceLevel "A, B, C"
        enum verification "verified, unverified"
        enum origin "seed, curator"
        enum status "active, revoked"
        string batchId "одно действие куратора"
    }
    Rule {
        string id PK
        string speciesId FK, UK "уникально вместе с code"
        string code UK
        string interpretation
        float baseWeight "от 0 до 1"
        enum origin "seed, curator"
        enum status "active, revoked"
        string batchId
    }
    RuleCondition {
        string ruleId PK, FK
        string featureId PK, FK
        enum role "required, supporting"
    }
    RuleSource {
        string id PK
        string ruleId FK, UK "уникально вместе с sourceId"
        string sourceId FK, UK
        string quote "дословная цитата"
        string locator "место в тексте"
        string paraphraseRu
        enum origin "seed, curator"
        enum status "active, revoked"
        string batchId
    }
    InterpretationLog {
        string id PK
        string speciesId
        json input
        json parsed
        enum outcome
        json result "снимок ответа"
    }
    Feedback {
        string id PK
        string interpretationId
        string ruleId
        string speciesId
        enum verdict "fits, doesnt_fit"
        float appliedDelta "сдвиг множителя"
    }
    RuleAdjustment {
        string ruleId PK
        string speciesId
        float multiplier "по умолчанию 1"
        int feedbackCount
    }
    AdaptationEvent {
        string id PK
        int seq UK "порядок событий"
        enum type
        string speciesId
        string ruleId
        string feedbackId FK
        string batchId
        json before
        json after
        string reason
    }
```

| Контекст | Таблицы |
|---|---|
| `knowledge` | `Species`, `Feature`, `Source`, `Rule`, `RuleCondition`, `RuleSource` |
| `interpretation` | `InterpretationLog` |
| `adaptation` | `Feedback`, `RuleAdjustment`, `AdaptationEvent` |

## Начальные данные (seed)

Лежат в `backend/prisma/seed-data`: `sources.json` — источники, `species/<вид>.json` — вид, его признаки и правила.
Заполнены кошка, собака и курица. У лошади правил нет намеренно: на ней видно состояние «нет данных». Вымышленные данные для тестов хранятся
отдельно, в `backend/test/fixtures/seed-data`, и в базу приложения не попадают.

Seed можно запускать сколько угодно раз. Признак, источник или правило, убранные из файлов, остаются в базе
со статусом `revoked`. Если в файлах ошибка, seed перечисляет найденные проблемы и ничего не записывает.

### Источники

Все статьи в открытом доступе, цитаты сверены с полным текстом. Цитаты и места в тексте — в seed-файлах.
Уровни: A — исследование с контролем или проверенная шкала, B — наблюдение или обзор, C — упоминание
или косвенное подтверждение.

| Вид | Источник | Название | DOI | Уровень |
|---|---|---|---|---|
| Кошка | [Tavernier и др., 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7000907/) | Feline vocal communication | [10.4142/jvs.2020.21.e18](https://doi.org/10.4142/jvs.2020.21.e18) | B |
| Кошка | [Vliegenthart, Szatmári, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11758303/) | A New, Easy-to-Learn, Fear-Free Method to Stop Purring During Cardiac Auscultation in Cats | [10.3390/ani15020236](https://doi.org/10.3390/ani15020236) | C |
| Кошка | [Deputte и др., 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8469685/) | Heads and Tails: An Analysis of Visual Signals in Cats, Felis catus | [10.3390/ani11092752](https://doi.org/10.3390/ani11092752) | B |
| Кошка | [Evangelista и др., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6911058/) | Facial expressions of pain in cats: the development and validation of a Feline Grimace Scale | [10.1038/s41598-019-55693-8](https://doi.org/10.1038/s41598-019-55693-8) | A |
| Собака | [Siniscalchi и др., 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6116041/) | Communication in Dogs | [10.3390/ani8080131](https://doi.org/10.3390/ani8080131) | B |
| Собака | [Riemer и др., 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7826566/) | A Review on Mitigating Fear and Aggression in Dogs and Cats in a Veterinary Setting | [10.3390/ani11010158](https://doi.org/10.3390/ani11010158) | B |
| Собака | [Byosiere и др., 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5199004/) | Investigating the Function of Play Bows in Dog and Wolf Puppies (Canis lupus familiaris, Canis lupus occidentalis) | [10.1371/journal.pone.0168570](https://doi.org/10.1371/journal.pone.0168570) | B |
| Собака | [Pedretti и др., 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10066101/) | Appeasement function of displacement behaviours? Dogs’ behavioural displays exhibited towards threatening and neutral humans | [10.1007/s10071-023-01742-9](https://doi.org/10.1007/s10071-023-01742-9) | A |
| Курица | [Marino, 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5306232/) | Thinking chickens: a review of cognition, emotion, and behavior in the domestic chicken | [10.1007/s10071-016-1064-4](https://doi.org/10.1007/s10071-016-1064-4) | B |
| Курица | [Hillemacher и др., 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10599514/) | Roosters do not warn the bird in the mirror: The cognitive ecology of mirror self-recognition | [10.1371/journal.pone.0291416](https://doi.org/10.1371/journal.pone.0291416) | A |
| Курица | [Edgar и др., 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4730119/) | Influences of Maternal Care on Chicken Welfare | [10.3390/ani6010002](https://doi.org/10.3390/ani6010002) | B |
| Курица | [Herborn и др., 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7328393/) | Spectral entropy of early-life distress calls as an iceberg indicator of chicken welfare | [10.1098/rsif.2020.0086](https://doi.org/10.1098/rsif.2020.0086) | B |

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
