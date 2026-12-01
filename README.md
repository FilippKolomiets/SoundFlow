# SoundFlow

SoundFlow — портфолио-проект музыкального сервиса. Пользователь может зарегистрироваться, найти и воспроизвести трек, собрать плейлист и вернуться к истории прослушивания. Приложение запускается с 16 демонстрационными WAV-треками.

**Стек:** Python · FastAPI · PostgreSQL 17 · SQLAlchemy Async · Alembic · React · TypeScript · Docker Compose.

![Каталог SoundFlow с демонстрационными треками](../SoundFlow-GitHub/docs/catalog.png)

| Что посмотреть | Где найти |
| --- | --- |
| Авторизация, CSRF, ротация refresh-токенов | [Сервис аккаунтов](../SoundFlow-GitHub/backend/app/accounts.py) и [проверки безопасности](../SoundFlow-GitHub/backend/app/security.py) |
| Транзакции плейлистов, избранное и история | [Сервис библиотеки](../SoundFlow-GitHub/backend/app/collections.py) и [схема базы](../SoundFlow-GitHub/docs/database.md) |
| Миграции и HTTP-контракт | [Миграции Alembic](../SoundFlow-GitHub/backend/alembic/versions) и [OpenAPI](../SoundFlow-GitHub/contracts/openapi.yaml) |
| Поднятие всего стека | [Docker Compose](../SoundFlow-GitHub/docker-compose.yml) |
| Проверка реализации | [Результаты локальной проверки](../SoundFlow-GitHub/docs/verification.md) и вкладка **Actions** этого репозитория |

GitHub Actions при отправке коммита запускает тесты FastAPI на отдельной PostgreSQL. Отдельная задача собирает контейнеры и запускает Chromium против реального API. Браузер проверяет путь от регистрации и воспроизведения до сохранения плейлиста и повторного входа. Успешный запуск и его логи видны во вкладке **Actions**.

Проект разработан по двум техническим заданиям с использованием Codex. [Архитектура](../SoundFlow-GitHub/docs/architecture.md) описывает, как браузер, API и база работают вместе.

## Запуск в WebStorm на Windows

Откройте корень SoundFlow через **File → Open**. Для нативного запуска нужны Python 3.12+, Node.js 22.14+ или Node.js 24+ и PostgreSQL 17+. В терминале WebStorm из корня выполните

```powershell
npm run dev
```

Откройте адрес из терминала. По умолчанию это [http://localhost:3000](http://localhost:3000). Если порт занят, скрипт выбирает следующий свободный. Скрипт создаёт отдельную базу в `.local/pgdata`, устанавливает зависимости при первом запуске, применяет миграции и запускает API и Vite. Первый запуск скачивает пакеты из PyPI и npm. `Ctrl+C` останавливает запуск. Повторный запуск использует ту же базу и тот же ключ сессий.

Запускайте команду в папке, где рядом находятся корневой `package.json`, `frontend`, `backend` и `scripts`. Если PowerShell блокирует обёртку npm, та же команда доступна как `npm.cmd run dev`.

Параметры `-WebPort`, `-ApiPort` и `-DatabasePort` задают порты. Для PostgreSQL вне стандартной папки передайте `-PostgresBin` с путём к его папке `bin`.

## Запуск через Docker Compose

Для варианта с контейнерами нужны Docker Engine и Docker Compose. Из корня проекта выполните

```sh
docker compose up --build
```

Откройте [http://localhost:8080](http://localhost:8080). Сборка использует npm lockfile и закреплённые версии Python-пакетов. Compose запускает PostgreSQL, применяет Alembic отдельным контейнером и затем поднимает API и Nginx. Данные хранятся в именованном томе `pgdata`. Для обычной остановки выполните `docker compose down`.

## Запуск компонентов по отдельности

Для собственного PostgreSQL 17+ создайте пустую базу и укажите `SF_DATABASE_URL` в формате `postgresql+asyncpg://user:password@127.0.0.1:5432/dbname`. Можно задать переменную окружения или записать её в корневой `.env`. Пароль с зарезервированными символами в URL кодируется процентами.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -c requirements.lock -e ".[dev]"
.\.venv\Scripts\python -m alembic upgrade head
.\.venv\Scripts\python -m uvicorn app.main:app --no-access-log
```

В отдельном терминале, из корня проекта

```powershell
cd frontend
npm ci
npm run dev
```

Swagger и схема доступны на порту API по путям `/docs` и `/openapi.json` в режиме разработки. Vite направляет запросы `/api` на `http://127.0.0.1:8000`. Для другого адреса задайте `SF_VITE_BACKEND` перед запуском. Для независимой разработки интерфейса установите `VITE_USE_MOCK_API=true` в `frontend/.env.local`.

## Администратор

Зарегистрируйте пользовательский аккаунт, затем назначьте роль из терминала. Для Compose команда выглядит так

```sh
docker compose exec backend python -m app.manage promote admin@example.com
```

При ручном запуске выполните `python -m app.manage promote admin@example.com` из `backend` с тем же `SF_DATABASE_URL`. Для базы, созданной Windows-скриптом, используйте отдельное окно терминала из корня проекта, пока приложение запущено

```powershell
$dbPassword = (Get-Content .local/postgres-password -Raw).Trim()
$env:SF_DATABASE_URL = "postgresql+asyncpg://soundflow:${dbPassword}@127.0.0.1:55432/soundflow"
Push-Location backend
try { ..\.local\venv\Scripts\python -m app.manage promote admin@example.com }
finally { Pop-Location; Remove-Item Env:SF_DATABASE_URL }
```

## Конфигурация и Jamendo

Корневой `.env.example` содержит параметры Compose. Для Jamendo задайте собственный `SF_JAMENDO_CLIENT_ID` и согласованные для вашего использования пути лицензий в `SF_JAMENDO_LICENSE_PATHS`, например JSON-массив `["/licenses/by/4.0"]`. Затем запустите синхронизацию из админ-панели. `SF_JAMENDO_LIMIT` ограничивает объём выборки от 1 до 1000 записей. `SF_DEMO_CATALOG` управляет заполнением локального каталога при старте.

SoundFlow хранит выбранные метаданные, а ссылку на внешнее аудио запрашивает при воспроизведении. Карточка композиции содержит автора, источник и лицензию. Перед публикацией проверьте условия API, права на выбранные композиции и необходимость отдельного коммерческого соглашения. [Документация Jamendo Tracks](https://developer.jamendo.com/v3.0/tracks) · [Условия Jamendo API](https://devportal.jamendo.com/api_terms_of_use)

Для production установите `SF_ENVIRONMENT=production`, случайный стабильный `SF_SECRET` длиной от 43 символов и точный список HTTPS origins в `SF_ORIGINS`. Для Compose задайте сильный `POSTGRES_PASSWORD` при первом создании тома. Перед фронтендом настройте завершение TLS и HSTS на внешнем прокси. PostgreSQL и API доступны контейнерам по внутренней сети, браузер работает с одной точкой входа. Ограничитель частоты и обработчик фоновых задач рассчитаны на один процесс API. При размещении за несколькими прокси настройте передачу адреса клиента только от доверенного прокси.

## API и тесты

Основные группы API под `/api/v1` — `/auth`, `/users/me`, `/tracks`, `/artists`, `/albums`, `/genres`, `/playlists`, `/admin`. Системные проверки доступны по `/health` и `/ready`. Описание и формы ответов находятся в `contracts/openapi.yaml`.

Для тестов API создайте **отдельную** PostgreSQL-базу с именем, оканчивающимся на `_test`. Укажите её в `TEST_DATABASE_URL`. Тесты применяют миграции, пишут тестовые данные и используют контролируемые ответы Jamendo.

```powershell
# В backend, используя виртуальное окружение из ручной установки
.\.venv\Scripts\python -m ruff check .
.\.venv\Scripts\python -m ruff format --check .
.\.venv\Scripts\python -m pytest -q
```

```powershell
# В frontend
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
$env:SF_E2E_REAL = 'true'
npm run test:e2e
```

Для E2E с реальным API подготовьте отдельную базу, запустите миграции и API на порту 8000, затем остановите ранее запущенный Vite на порту 3000. Можно указать `SF_E2E_BASE_URL` для уже запущенного приложения и `SF_BROWSER_PATH` для установленного Chromium или Chrome. E2E с реальным API создаёт свои тестовые аккаунты. Контракт проверяется вместе с TypeScript. Чтобы обновить его после изменения API, выполните `python -m app.manage openapi` из `backend` и `npm run contract` из `frontend`.

Подробнее о [движении запросов](../SoundFlow-GitHub/docs/architecture.md) и [схеме базы](../SoundFlow-GitHub/docs/database.md).
