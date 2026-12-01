# SoundFlow — Frontend

Клиентская часть музыкального стриминг-сервиса **SoundFlow** на базе React, TypeScript, Vite, React Router, TanStack Query, Zustand, Tailwind CSS и Motion. Работает с FastAPI и PostgreSQL по [общему контракту](../contracts/openapi.yaml). Для автономной разработки доступен mock-режим.

## Быстрый старт

### 1. Установка зависимостей

```bash
npm ci
```

### 2. Настройка окружения

По умолчанию Vite направляет `/api/v1` в FastAPI на порту 8000. Чтобы запустить клиент автономно, задайте в `.env.local`

```env
VITE_API_URL=/api/v1
VITE_USE_MOCK_API=true
```

- `VITE_USE_MOCK_API=true` — работа в автономном mock-режиме (встроенный HTTP-роутер, MSW-обработчики и локальный WAV-синтезатор для HTML5 Audio API).
- `VITE_USE_MOCK_API=false` — переключение на реальный FastAPI backend по адресу `VITE_API_URL`.

### 3. Запуск в режиме разработки

```bash
npm run dev
```

Приложение будет доступно на `http://localhost:3000`.

### 4. Проверка типов, сборка и тесты

```bash
npm run typecheck # Проверка TypeScript и типов OpenAPI
npm run lint      # ESLint
npm run build     # Сборка production-бандла
npm test          # Запуск модульных и компонентных тестов (Vitest)
npm run test:e2e  # Запуск E2E-тестов (Playwright)
```

## Демо-аккаунты (Mock-режим)

- **Слушатель**: `listener@soundflow.app` / `SoundFlow123!`
- **Администратор**: `admin@soundflow.app` / `AdminFlow123!`

На странице `/login` есть кнопка быстрого входа слушателя в mock-режиме.

## Архитектура проекта

```text
src/
├── app/
│   ├── router/        # AppRouter и ProtectedRoute (RBAC + редирект)
│   ├── providers/     # TanStack QueryClient, обработка 401 и MotionConfig
│   └── layouts/       # Постоянный AppShell (сайдбар, топ-бар, плеер, очередь)
├── pages/             # Lazy-loaded страницы маршрутов
├── features/          # auth, player (единый HTMLAudioElement + MediaSession), playlists, favorites
├── entities/          # TrackCard, TrackRow, TrackContextMenu, AlbumCard, ArtistCard
├── shared/
│   ├── api/           # Единый API-клиент, парсер ошибок, queryKeys, типизированные endpoints
│   ├── hooks/         # useDebouncedValue и вспомогательные хуки
│   ├── types/         # Контракты TypeScript (Shared API Contract v1.0)
│   ├── ui/            # ArtworkCover, Skeleton, ErrorState, EmptyState, ToastContainer
│   └── utils/         # Форматирование длительности, дат, URL-проверки
├── stores/            # Zustand: playerStore, uiStore, toastStore
├── mocks/             # Данные каталога, WAV-синтезатор, mockRouter, MSW handlers
└── styles/            # Tailwind v4 токены светлой (#F7F6F2) и тёмной графитовой тем
```

## Контракт REST API (`/api/v1`, Shared API Contract v1.0)

- Все запросы отправляются с `credentials: 'include'` (HttpOnly cookies).
- Для мутаций (`POST`, `PUT`, `PATCH`, `DELETE`) клиент получает `csrf_token` через `GET /api/v1/auth/csrf`, хранит его только в памяти и передаёт в заголовке `X-CSRF-Token`.
- При истечении доступа клиент выполняет `POST /api/v1/auth/refresh` и повторяет исходный запрос один раз. Вкладки браузера координируют обновление сессии через Web Locks.
- Формат ошибок: `{ "error": { "code": string, "message": string, "details": [{ "field", "message" }] | null }, "request_id": string }`.

### Авторизация и профиль
- `GET /api/v1/auth/csrf` — получение CSRF-токена
- `POST /api/v1/auth/register` — регистрация (`{ username, email, password }`)
- `POST /api/v1/auth/login` — вход (`{ email, password }`)
- `POST /api/v1/auth/refresh` — обновление сессии (`204`)
- `POST /api/v1/auth/logout` — выход и очистка cookies (`204`)
- `GET /api/v1/users/me` — текущий профиль пользователя
- `PATCH /api/v1/users/me` — обновление `username`
- `PUT /api/v1/users/me/password` — смена пароля (`204`, отзыв сессий и выход)

### Каталог, исполнители, альбомы и стриминг
- `GET /api/v1/tracks` — список треков (`q`, `genre_id`, `artist_id`, `album_id`, `sort`, `page`, `limit`)
- `GET /api/v1/tracks/{id}` — детальная карточка трека
- `GET /api/v1/tracks/{id}/stream` — получение URL аудиопотока (`StreamResponse`)
- `GET /api/v1/genres` — список жанров
- `GET /api/v1/artists` — список исполнителей (`q`, `page`, `limit`)
- `GET /api/v1/artists/{id}` — карточка исполнителя
- `GET /api/v1/albums` — список альбомов (`q`, `artist_id`, `page`, `limit`)
- `GET /api/v1/albums/{id}` — карточка альбома

### Избранное и история прослушивания
- `GET /api/v1/users/me/likes` — избранные треки пользователя (`PaginatedResponse<Track>`)
- `PUT /api/v1/tracks/{id}/like` — добавить трек в избранное
- `DELETE /api/v1/tracks/{id}/like` — убрать трек из избранного
- `GET /api/v1/users/me/history` — история прослушивания (`PaginatedResponse<ListeningHistory>`)
- `PUT /api/v1/users/me/history/{session_id}` — создание/обновление сессии прослушивания

### Плейлисты
- `GET /api/v1/playlists?scope=mine|public&page=1&limit=20` — списки плейлистов
- `GET /api/v1/playlists/{id}` — детальная информация и треки (`PlaylistDetail`)
- `POST /api/v1/playlists` — создание плейлиста (`{ name, description, is_public }`)
- `PATCH /api/v1/playlists/{id}` — обновление плейлиста
- `DELETE /api/v1/playlists/{id}` — удаление плейлиста (`204`)
- `PUT /api/v1/playlists/{id}/tracks/{track_id}` — добавление трека (`204`)
- `DELETE /api/v1/playlists/{id}/tracks/{track_id}` — удаление трека (`204`)
- `PATCH /api/v1/playlists/{id}/tracks/reorder` — изменение порядка треков (`{ track_ids }`)

### Администрирование (`role === 'admin'`)
- `GET /api/v1/admin/users` — список пользователей (`PaginatedResponse<User>`)
- `GET /api/v1/admin/tracks` — все треки (`PaginatedResponse<Track>`)
- `PATCH /api/v1/admin/tracks/{id}` — изменение доступности (`{ is_available }`)
- `POST /api/v1/admin/catalog/sync` — запуск синхронизации каталога (`202 SyncJob`)
- `GET /api/v1/admin/jobs` — список фоновых задач (`PaginatedResponse<SyncJob>`)
- `GET /api/v1/admin/jobs/{id}` — статус фоновой задачи (`SyncJob`)
