# Переводчик животных

Прототип, который трактует сигналы кошки, собаки и курицы по правилам из научных статей. LLM внутри нет: каждый ответ
выводится из правил в базе, у каждого правила есть источник с дословной цитатой. Если данных не хватает, приложение
так и отвечает.

- **Приложение:** https://animalsignalstranslator.netlify.app
- **API:** https://animal-translator-api.onrender.com/api, **Swagger:** https://animal-translator-api.onrender.com/api/docs
- **Скриншоты** всех состояний на 1440 и 375 px: [docs/screenshots](docs/screenshots)
- **Чек-лист по заданию:** [docs/CHECKLIST.md](docs/CHECKLIST.md)

Сервер на бесплатном хостинге засыпает, первый ответ может занять около минуты: интерфейс об этом предупредит.

| Результат | Адаптация |
|---|---|
| ![Трактовка, уверенность и сравнение](docs/screenshots/02-result-1440.png) | ![Множители, сброс и журнал](docs/screenshots/08-adaptation-1440.png) |

## Запуск

Нужен Node.js 22.22.3+ или 24.15+ (на более ранних 22.x тоже работает, но npm предупреждает). Ключи, регистрация и платные
подписки не нужны. Порты: 3000 (API), 5173 (интерфейс), 5433 или 5432 (база).

**1. Зависимости и настройки**

```bash
git clone https://github.com/thecruwe/AnimalTranslator.git
cd AnimalTranslator
npm run setup
cp backend/.env.example backend/.env
```

**2. База — один из двух способов**

- **Без Docker (PGlite, Postgres внутри Node.js).** В отдельном терминале, оставить работать:

  ```bash
  npm run db:local
  ```

- **С Docker.** В `backend/.env` заменить `DATABASE_URL` на
  `postgresql://animals:animals@localhost:5432/animals`, затем:

  ```bash
  docker compose up -d --wait
  ```

  Официальные образы берутся с зеркала `public.ecr.aws`: Docker Hub ограничивает анонимное скачивание, и CI на нём падал.

**3. Таблицы и начальные данные**

```bash
npm --prefix backend run db:migrate
npm --prefix backend run build
npm --prefix backend run db:seed
```

**4. Приложение — в двух терминалах**

```bash
npm run dev:backend     # http://localhost:3000/api, Swagger: http://localhost:3000/api/docs
npm run dev:frontend    # http://localhost:5173
```

Тесты и линтер: `npm test`, `npm run lint`. База для тестов не нужна: они поднимают свою в памяти.

## Как проверить

1. **Трактовка.** Кошка → «Мурлычет» и «На приёме у ветеринара» → «Трактовать». Основная трактовка — стресс, 0.60,
   альтернатива — «ей хорошо», 0.28. «Расчёт и источники» раскрывает множители и цитаты.
2. **Нехватка данных.** Кошка → только «Хвост поднят вертикально»: приложение назовёт недостающий признак.
   Лошадь: по виду нет правил, чужие не подставляются.
3. **Адаптация.** В подробностях трактовки «Подошла» → «Отправить отзыв» → «Трактовать заново»: 0.60 станет 0.63,
   рядом будет ссылка на событие в журнале.
4. **Новый источник.** «Куратор» → вид → правило → заполнить форму. Проверенный источник прибавит к силе правила 0.05.
   Там же его можно откатить.
5. **Сброс.** «Адаптация» → выбрать вид → «Сбросить вид» (или «Сбросить всё»). Повторная трактовка снова даст 0.60.

## Как устроено

Монорепозиторий: `backend/` — NestJS 12, Prisma 7, PostgreSQL, Zod; `frontend/` — Vue 3, Vite, PrimeVue 4, Pinia.

Бэкенд — один процесс, разделённый на три контекста:

| Контекст | За что отвечает |
|---|---|
| `knowledge` | виды, признаки, источники, правила |
| `interpretation` | движок, сохранённые трактовки, приём отзыва |
| `adaptation` | отзывы, множители, журнал, сброс, действия куратора |

Зависимости идут в одну сторону: `interpretation → adaptation → knowledge`. Контекст доступен снаружи только через
`index.ts` (проверяет линтер) и не обращается к чужим таблицам (проверяет тест). Движок
(`backend/src/interpretation/engine`) — чистые функции без Nest и базы.

Фронтенд разложен по тем же контекстам, у куратора отдельный. Страницы в `src/router/views` только собирают экран.

Решения с обоснованиями — в [docs/adr](docs/adr/README.md). Главные:
[без LLM](docs/adr/0001-no-llm.md), [что такое уверенность](docs/adr/0004-confidence-as-data-support.md),
[три контекста](docs/adr/0005-modular-monolith.md), [сброс одной транзакцией](docs/adr/0007-cross-context-transactions.md),
[куратор добавляет только источники](docs/adr/0008-curator-adds-sources-only.md),
[структура фронтенда](docs/adr/0010-frontend-structure.md).

**Внешние сервисы** нужны только для размещения: Render (API), Neon (база), Netlify (фронт), GitHub Actions (CI).
Настройка — в [docs/DEPLOY.md](docs/DEPLOY.md). К сторонним API приложение не обращается.

## Как считается уверенность

Это **степень опоры на данные от 0 до 1, а не вероятность**: размеченных наблюдений, по которым можно было бы посчитать
вероятность, нет.

```
уверенность = min(сила источников × доля признаков × соответствие контексту × множитель отзывов, потолок)
```

- **Сила источников** — исходная сила правила плюс прибавка за источники куратора. Исходная — экспертная оценка того,
  насколько прямо цитаты подтверждают трактовку: 0.9 — связь измерена, 0.7 — основное значение сигнала,
  0.6 — одно из нескольких, 0.5 — косвенное подтверждение или только часть признаков шкалы.
- **Доля признаков** — совпавший вес / весь вес правила. Обязательный признак весит 2, дополнительный 1.
  Без обязательного правило не срабатывает.
- **Соответствие контексту** — 1 − 0.3 × доля введённого контекста, которого правило не знает.
- **Потолок** — по лучшему проверенному источнику правила: A 0.9, B 0.7, C 0.5.

Пример: кошка мурлычет на приёме у ветеринара.

| | Стресс | Ей хорошо |
|---|---|---|
| Сила источников | 0.60 | 0.60 |
| Доля признаков | 1.00: совпали оба | 0.667: есть «мурлычет» (2 из 3), нет общения с человеком |
| Контекст | 1.00: правило знает про ветеринара | 0.70: не знает |
| Множитель отзывов | 1.00 | 1.00 |
| Потолок | 0.70 (B) | 0.70 (B) |
| **Итог** | **0.60** | **0.28** |

Ниже 0.25 ответ — «недостаточно данных». От 0.6 опора «хорошая», от 0.4 «средняя», ниже «слабая». В заголовках и таблице
третий знак отбрасывается, а не округляется (0.636 → 0.63), чтобы 0.249 не выглядело прошедшим порог. Точное число — в расчёте.

## Адаптация

| Сигнал | Что меняет | Границы |
|---|---|---|
| Отзыв «Подошла» / «Не подошла» | множитель правила | от 0.7 до 1.3 |
| Новый проверенный источник от куратора | силу правила: +0.05 за каждый; уровень источника может поднять потолок | прибавка не больше +0.15 |

- **Начальные параметры:** множитель 1, прибавка 0. Все числа лежат в [params.ts](backend/src/shared/params.ts), видны на экране
  «Адаптация» и в `GET /api/params`. Это экспертная настройка, а не данные исследований.
- **Правило изменения:** отзыв проходит 20% расстояния, оставшегося до границы. «Подошла»: `m + 0.2 × (1.3 − m)`,
  «Не подошла»: `m − 0.2 × (m − 0.7)`. Первый отзыв даёт 1.06, каждый следующий — меньше. Поэтому порядок немного влияет:
  «подошла», затем «не подошла» даёт 0.988, а не 1.
- **Отзыв не делает предположение фактом:** он не меняет уровень источника и потолок. На каждое правило в одной трактовке
  принимается один отзыв. Источник без отметки «проверен» виден, но на число не влияет.
- **Где хранится:** в PostgreSQL, отдельно от исходных данных. Множители — `RuleAdjustment`, отзывы — `Feedback`,
  журнал — `AdaptationEvent`, источники куратора — `Source` и `RuleSource` с `origin=curator`. Каждая трактовка
  сохраняется снимком (`InterpretationLog`) и после сброса не меняется.
- **Сброс:** кнопки на экране «Адаптация» или `POST /api/adaptation/reset` с `{"scope":"species","speciesId":"cat"}`
  либо `{"scope":"all"}`. Множители возвращаются к 1, источники куратора получают статус `revoked`, журнал остаётся.
  Всё в одной транзакции.

## Источники

Брали только статьи в открытом доступе. Цитаты дословно сверены с полным текстом, место в статье указано рядом с цитатой.
Если источника для сигнала не нашлось, правила нет: поэтому нет, например, мяуканья и лая.

Уровни: **A** — исследование с контролем или проверенная шкала, **B** — наблюдение или обзор, **C** — упоминание или
косвенное подтверждение.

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

Данные лежат в `backend/prisma/seed-data`. Seed можно запускать повторно: строки, убранные из файлов, получают статус
`revoked`, а при ошибке в файлах не записывается ничего.

<details>
<summary>Модель данных</summary>

Сплошная линия — внешний ключ внутри контекста, пунктир — id из другого контекста без внешнего ключа. Показаны основные поля,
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

</details>

## Ограничения и что не сделано

**Данные и логика**
- У лошади данных нет намеренно: на ней видно состояние «нет данных».
- Уровень A/B/C стоит у источника, а не у его связи с правилом. Сильная статья поднимает потолок правила, даже если
  подтверждает его косвенно; это учтено только в исходной силе правила.
- Исходная сила, потолки и шаги — экспертная настройка. Обоснование силы каждого отдельного правила в базе не хранится.
- Текст разбирается по словарю синонимов: незнакомые слова показаны, но не учтены. Отрицание понимается, только если «не»
  стоит прямо перед признаком. Звук не анализируется.
- Несовместимые признаки («уши прямо» и «уши в стороны») не проверяются.
- У 8 из 17 правил сила уже равна потолку. При полном совпадении признаков положительные отзывы такое число не поднимут.

**Доступ и нагрузка**
- Входа нет, в том числе у куратора: источник может добавить или сбросить адаптацию кто угодно. Отметку «проверен» тоже ставит
  сам куратор. Адаптация общая для всех посетителей.
- Один отзыв принимается на трактовку, а не на человека: повторная трактовка позволяет ответить ещё раз. Ограничения частоты
  запросов нет.
- Команды адаптации одного вида выполняются по очереди под блокировкой. Автотест проверяет только то, что её берёт каждая
  команда: PGlite выполняет транзакции по одной, и гонку на нём не воспроизвести. Саму гонку (сброс и отзыв, сброс и
  источник, двойное добавление) один раз прогнали скриптом на PostgreSQL 19, в CI такого теста нет.

**Проверка и запуск**
- Автотесты фронта точечные: уход с экрана во время запроса, повторный отзыв, сбой повторной загрузки, адрес журнала.
  Остальное проходили сценарием в браузере.
- Docker-запуск базы на машине разработки не проверен, Docker там не установлен. Его проверяет отдельная задача в CI.
- Render засыпает без запросов. GitHub запускает keep-alive намного реже заданных 10 минут, поэтому рассчитывать на него нельзя.
- `npm audit` в бэкенде находит уязвимости в инструментах: `effect` (через CLI Prisma) и `minimatch` (через Nest CLI).
  Запущенный API их не использует.
- Lock-файл бэкенда пересобирается только через npm 11 (`npx npm@11 install`): npm 10 падает на зависимостях vitest.
  Обычная установка работает на обеих версиях.

## Как я работал с AI

Код писал Claude Code (Opus 5.5) в рабочих сессиях по этапам из [docs/PLAN.md](docs/PLAN.md). Я ставил задачу и критерии
готовности, выбирал решения из предложенных и принимал результат. Диалоги по порядку — в
[docs/ai-history](docs/ai-history/README.md).

- **Проверял сам:** общий функционал приложения в браузере, выборочно ссылки на источники, латинские названия видов.
- **Делал сам:** настраивал деплой на Render, Neon и Netlify.
- **Нашёл и поправил по ходу:**
  - на проде работала версия с первого этапа;
  - новый дизайн мешал сравнивать трактовки: теперь все они в одной таблице;
  - структура фронтенда была беспорядочной: сначала выбрал Feature-Sliced Design, потом отказался от него в пользу
    контекстов, как на бэкенде ([ADR 0010](docs/adr/0010-frontend-structure.md));
  - в ER-диаграмме связь отзыва с журналом была показана как межконтекстная, хотя обе таблицы в `adaptation`.
- **Проверял AI:** дословное совпадение цитат с полными текстами, сценарий в браузере на двух ширинах скриптом,
  запуск с чистого клона. Расчёты закрыты unit-тестами.
