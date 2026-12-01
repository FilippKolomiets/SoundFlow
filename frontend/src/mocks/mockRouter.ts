import {
  INITIAL_ALBUMS,
  INITIAL_ARTISTS,
  INITIAL_GENRES,
  INITIAL_HISTORY_BY_USER,
  INITIAL_LIKES_BY_USER,
  INITIAL_PLAYLISTS,
  INITIAL_SYNC_JOBS,
  INITIAL_TRACKS,
  INITIAL_USERS,
  type MockHistoryEntry,
  type MockPlaylistRecord,
  type MockTrackRecord,
  type MockUserRecord,
} from '@/src/mocks/data';
import {getOrCreateMockAudioUrl} from '@/src/mocks/audioSynth';
import type {
  ApiErrorBody,
  ApiErrorDetailItem,
  ListeningHistory,
  PaginatedResponse,
  Playlist,
  PlaylistDetail,
  PlaylistTrack,
  StreamResponse,
  SyncJob,
  Track,
  TrackSortOption,
  User,
} from '@/src/shared/types/api';

const SESSION_COOKIE_NAME = 'sf_mock_session';

interface MockResponse {
  status: number;
  body: unknown;
}

function makeError(
  status: number,
  code: string,
  message: string,
  details: ApiErrorDetailItem[] | null = null,
): MockResponse {
  const payload: ApiErrorBody = {
    error: {code, message, details},
    request_id: `req-${Math.random().toString(36).slice(2, 10)}`,
  };
  return {status, body: payload};
}

class MockDatabase {
  users: MockUserRecord[] = [];
  artists = [...INITIAL_ARTISTS];
  albums = [...INITIAL_ALBUMS];
  tracks: MockTrackRecord[] = [];
  genres = [...INITIAL_GENRES];
  playlists: MockPlaylistRecord[] = [];
  likesByUser: Record<number, number[]> = {};
  historyByUser: Record<number, MockHistoryEntry[]> = {};
  syncJobs: SyncJob[] = [];
  currentUserId: number | null = null;
  csrfToken = 'signed-csrf-token-initial';

  constructor() {
    this.reset();
  }

  reset() {
    this.users = INITIAL_USERS.map((u) => ({...u}));
    this.artists = INITIAL_ARTISTS.map((a) => ({...a}));
    this.albums = INITIAL_ALBUMS.map((a) => ({...a}));
    this.tracks = INITIAL_TRACKS.map((t) => ({...t, genres: [...t.genres]}));
    this.genres = INITIAL_GENRES.map((g) => ({...g}));
    this.playlists = INITIAL_PLAYLISTS.map((p) => ({
      ...p,
      entries: p.entries.map((e) => ({...e})),
    }));
    this.likesByUser = Object.fromEntries(
      Object.entries(INITIAL_LIKES_BY_USER).map(([k, v]) => [Number(k), [...v]]),
    );
    this.historyByUser = Object.fromEntries(
      Object.entries(INITIAL_HISTORY_BY_USER).map(([k, v]) => [
        Number(k),
        v.map((item) => ({...item})),
      ]),
    );
    this.syncJobs = INITIAL_SYNC_JOBS.map((j) => ({...j}));
    this.currentUserId = this.readSessionCookie();
    this.rotateCsrf();
  }

  private readSessionCookie(): number | null {
    if (typeof document === 'undefined') return null;
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${SESSION_COOKIE_NAME}=`));
    if (!match) return null;
    const num = Number(decodeURIComponent(match.split('=')[1] ?? ''));
    return Number.isInteger(num) && this.users.some((u) => u.id === num) ? num : null;
  }

  private writeSessionCookie(userId: number | null) {
    this.currentUserId = userId;
    if (typeof document === 'undefined') return;
    if (userId !== null) {
      document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(String(userId))}; path=/; SameSite=Lax`;
    } else {
      document.cookie = `${SESSION_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    }
  }

  rotateCsrf(): string {
    this.csrfToken = `csrf-${Math.random().toString(36).slice(2, 12)}`;
    return this.csrfToken;
  }

  getActiveUser(): MockUserRecord | null {
    const uid = this.currentUserId ?? this.readSessionCookie();
    if (uid === null) return null;
    return this.users.find((u) => u.id === uid) ?? null;
  }

  toPublicUser(user: MockUserRecord): User {
    const likesCount = (this.likesByUser[user.id] ?? []).length;
    const playlistsCount = this.playlists.filter((p) => p.user_id === user.id).length;
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
      playlists_count: playlistsCount,
      likes_count: likesCount,
    };
  }

  getLikedSet(userId: number | null): Set<number> {
    if (userId === null) return new Set();
    return new Set(this.likesByUser[userId] ?? []);
  }

  toPublicTrack(track: MockTrackRecord, userId: number | null): Track {
    const liked = this.getLikedSet(userId);
    return {
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      cover_url: track.cover_url,
      duration_seconds: track.duration_seconds,
      genres: track.genres,
      provider: track.provider,
      license_url: track.license_url,
      is_available: track.is_available,
      is_liked: liked.has(track.id),
    };
  }

  toPublicPlaylist(pl: MockPlaylistRecord): Playlist {
    const availableCount = pl.entries.filter((entry) =>
      this.tracks.some((t) => t.id === entry.track_id && t.is_available),
    ).length;
    return {
      id: pl.id,
      user_id: pl.user_id,
      name: pl.name,
      description: pl.description,
      is_public: pl.is_public,
      tracks_count: availableCount,
      created_at: pl.created_at,
      updated_at: pl.updated_at,
    };
  }

  toPublicPlaylistDetail(pl: MockPlaylistRecord, userId: number | null): PlaylistDetail {
    const summary = this.toPublicPlaylist(pl);
    const tracks: PlaylistTrack[] = pl.entries
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((entry) => {
        const track = this.tracks.find((t) => t.id === entry.track_id && t.is_available);
        if (!track) return null;
        return {
          track: this.toPublicTrack(track, userId),
          position: entry.position,
          added_at: entry.added_at,
        };
      })
      .filter((item): item is PlaylistTrack => item !== null);

    return {
      ...summary,
      tracks,
    };
  }

  setSessionUser(userId: number | null) {
    this.writeSessionCookie(userId);
    this.rotateCsrf();
  }
}

export const mockDb = new MockDatabase();

function paginate<T>(items: T[], page: number, limit: number): PaginatedResponse<T> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const start = (safePage - 1) * safeLimit;
  return {
    items: items.slice(start, start + safeLimit),
    total,
    page: safePage,
    limit: safeLimit,
    total_pages: totalPages,
  };
}

function sortTracks(tracks: MockTrackRecord[], sort: TrackSortOption): MockTrackRecord[] {
  const copy = [...tracks];
  switch (sort) {
    case 'newest':
      return copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    case 'title_asc':
      return copy.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    case 'title_desc':
      return copy.sort((a, b) => b.title.localeCompare(a.title, 'ru'));
    case 'popular':
    default:
      return copy.sort((a, b) => b.plays_count - a.plays_count || a.id - b.id);
  }
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, {once: true});
  });
}

export async function handleMockRequest(
  method: string,
  pathWithQuery: string,
  body?: unknown,
  headers?: Record<string, string>,
  signal?: AbortSignal,
): Promise<MockResponse> {
  await delay(90, signal);

  const upperMethod = method.toUpperCase();
  const [rawPath = '/', queryString = ''] = pathWithQuery.split('?');
  const path = rawPath.replace(/^\/api\/v1/, '') || '/';
  const params = new URLSearchParams(queryString);
  const activeUser = mockDb.getActiveUser();
  const userId = activeUser?.id ?? null;

  // GET /auth/csrf
  if (path === '/auth/csrf' && upperMethod === 'GET') {
    return {status: 200, body: {csrf_token: mockDb.csrfToken}};
  }

  // Enforce CSRF header check for state-mutating requests
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod)) {
    const csrfHeader = headers?.['X-CSRF-Token'] ?? headers?.['x-csrf-token'];
    if (!csrfHeader) {
      return makeError(403, 'CSRF_ERROR', 'Отсутствует или неверен X-CSRF-Token.');
    }
  }

  // AUTH
  if (path === '/auth/register' && upperMethod === 'POST') {
    const payload = (body ?? {}) as {username?: string; email?: string; password?: string};
    const username = (payload.username ?? '').trim();
    const email = (payload.email ?? '').trim().toLowerCase();
    const password = payload.password ?? '';

    const details: ApiErrorDetailItem[] = [];
    if (username.length < 2) {
      details.push({field: 'username', message: 'Имя должно содержать от 2 до 50 символов'});
    }
    if (!email.includes('@')) {
      details.push({field: 'email', message: 'Некорректный email'});
    }
    if ([...password].length < 12 || [...password].length > 128) {
      details.push({field: 'password', message: 'Пароль должен содержать от 12 до 128 символов'});
    }
    if (details.length > 0) {
      return makeError(422, 'VALIDATION_ERROR', 'Проверьте введённые данные', details);
    }
    if (mockDb.users.some((u) => u.email.toLowerCase() === email)) {
      return makeError(409, 'EMAIL_TAKEN', 'Пользователь с таким email уже существует', [
        {field: 'email', message: 'Email уже занят'},
      ]);
    }

    const nextId = Math.max(0, ...mockDb.users.map((u) => u.id)) + 1;
    const newUser: MockUserRecord = {
      id: nextId,
      username,
      email,
      password,
      role: 'user',
      created_at: new Date().toISOString(),
      playlists_count: 0,
      likes_count: 0,
    };
    mockDb.users.push(newUser);
    mockDb.likesByUser[newUser.id] = [];
    mockDb.historyByUser[newUser.id] = [];
    mockDb.setSessionUser(newUser.id);
    return {status: 201, body: mockDb.toPublicUser(newUser)};
  }

  if (path === '/auth/login' && upperMethod === 'POST') {
    const payload = (body ?? {}) as {email?: string; password?: string};
    const email = (payload.email ?? '').trim().toLowerCase();
    const user = mockDb.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.password !== payload.password) {
      return makeError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль');
    }
    mockDb.setSessionUser(user.id);
    return {status: 200, body: mockDb.toPublicUser(user)};
  }

  if (path === '/auth/refresh' && upperMethod === 'POST') {
    if (!activeUser) {
      return makeError(401, 'UNAUTHORIZED', 'Сессия истекла');
    }
    mockDb.rotateCsrf();
    return {status: 204, body: null};
  }

  if (path === '/auth/logout' && upperMethod === 'POST') {
    mockDb.setSessionUser(null);
    return {status: 204, body: null};
  }

  // USERS/ME
  if (path === '/users/me' && upperMethod === 'GET') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    return {status: 200, body: mockDb.toPublicUser(activeUser)};
  }

  if (path === '/users/me' && upperMethod === 'PATCH') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const payload = (body ?? {}) as {username?: string};
    const nextName = (payload.username ?? '').trim();
    if (nextName.length < 2) {
      return makeError(422, 'VALIDATION_ERROR', 'Проверьте введённые данные', [
        {field: 'username', message: 'Имя должно содержать от 2 до 50 символов'},
      ]);
    }
    activeUser.username = nextName;
    return {status: 200, body: mockDb.toPublicUser(activeUser)};
  }

  if (path === '/users/me/password' && upperMethod === 'PUT') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const payload = (body ?? {}) as {current_password?: string; new_password?: string};
    if (payload.current_password !== activeUser.password) {
      return makeError(400, 'INVALID_PASSWORD', 'Текущий пароль указан неверно');
    }
    const newPassword = payload.new_password ?? '';
    const newPasswordLength = [...newPassword].length;
    if (newPasswordLength < 12 || newPasswordLength > 128) {
      return makeError(422, 'VALIDATION_ERROR', 'Проверьте введённые данные', [
        {field: 'new_password', message: 'Новый пароль должен содержать от 12 до 128 символов'},
      ]);
    }
    activeUser.password = newPassword;
    // Per contract: revokes refresh sessions, clears cookies, requires re-login
    mockDb.setSessionUser(null);
    return {status: 204, body: null};
  }

  // CATALOG
  const availableTracks = mockDb.tracks.filter((t) => t.is_available);

  if (path === '/tracks' && upperMethod === 'GET') {
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const genreIdParam = params.get('genre_id');
    const artistIdParam = params.get('artist_id');
    const albumIdParam = params.get('album_id');
    const sort = (params.get('sort') as TrackSortOption | null) ?? 'popular';
    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');

    let filtered = availableTracks;
    if (q) {
      filtered = filtered.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.name.toLowerCase().includes(q) ||
          (t.album?.title.toLowerCase().includes(q) ?? false) ||
          t.genres.some((gen) => gen.name.toLowerCase().includes(q)),
      );
    }
    if (genreIdParam) {
      const gid = Number(genreIdParam);
      filtered = filtered.filter((t) => t.genres.some((gen) => gen.id === gid));
    }
    if (artistIdParam) {
      const aid = Number(artistIdParam);
      filtered = filtered.filter((t) => t.artist.id === aid);
    }
    if (albumIdParam) {
      const alid = Number(albumIdParam);
      filtered = filtered.filter((t) => t.album?.id === alid);
    }

    const sorted = sortTracks(filtered, sort).map((t) => mockDb.toPublicTrack(t, userId));
    return {status: 200, body: paginate(sorted, page, limit)};
  }

  const trackStreamMatch = path.match(/^\/tracks\/(\d+)\/stream$/);
  if (trackStreamMatch && upperMethod === 'GET') {
    const trackId = Number(trackStreamMatch[1]);
    const track = mockDb.tracks.find((t) => t.id === trackId);
    if (!track || !track.is_available) {
      return makeError(404, 'TRACK_UNAVAILABLE', 'Аудиоисточник недоступен или трек не найден');
    }
    const streamResponse: StreamResponse = {
      track_id: track.id,
      stream_url: getOrCreateMockAudioUrl(track.id, track.genres[0]?.name ?? 'Эмбиент'),
      expires_at: null,
    };
    return {status: 200, body: streamResponse};
  }

  const trackLikeMatch = path.match(/^\/tracks\/(\d+)\/like$/);
  if (trackLikeMatch) {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Войдите, чтобы добавлять треки в избранное');
    const trackId = Number(trackLikeMatch[1]);
    const track = availableTracks.find((t) => t.id === trackId);
    if (!track) return makeError(404, 'NOT_FOUND', 'Композиция не найдена');
    const currentLikes = mockDb.likesByUser[activeUser.id] ?? [];
    if (upperMethod === 'PUT') {
      if (!currentLikes.includes(trackId)) {
        mockDb.likesByUser[activeUser.id] = [trackId, ...currentLikes];
      }
      return {status: 200, body: {track_id: trackId, is_liked: true}};
    }
    if (upperMethod === 'DELETE') {
      mockDb.likesByUser[activeUser.id] = currentLikes.filter((id) => id !== trackId);
      return {status: 200, body: {track_id: trackId, is_liked: false}};
    }
  }

  const trackDetailMatch = path.match(/^\/tracks\/(\d+)$/);
  if (trackDetailMatch && upperMethod === 'GET') {
    const trackId = Number(trackDetailMatch[1]);
    const track = availableTracks.find((t) => t.id === trackId);
    if (!track) return makeError(404, 'NOT_FOUND', 'Композиция не найдена');
    return {status: 200, body: mockDb.toPublicTrack(track, userId)};
  }

  if (path === '/genres' && upperMethod === 'GET') {
    return {status: 200, body: [...mockDb.genres]};
  }

  if (path === '/artists' && upperMethod === 'GET') {
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');
    const filtered = q
      ? mockDb.artists.filter((a) => a.name.toLowerCase().includes(q))
      : mockDb.artists;
    return {status: 200, body: paginate(filtered, page, limit)};
  }

  const artistMatch = path.match(/^\/artists\/(\d+)$/);
  if (artistMatch && upperMethod === 'GET') {
    const artistId = Number(artistMatch[1]);
    const artist = mockDb.artists.find((a) => a.id === artistId);
    if (!artist) return makeError(404, 'NOT_FOUND', 'Исполнитель не найден');
    return {status: 200, body: artist};
  }

  if (path === '/albums' && upperMethod === 'GET') {
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const artistIdParam = params.get('artist_id');
    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');
    let filtered = mockDb.albums;
    if (q) {
      filtered = filtered.filter(
        (al) =>
          al.title.toLowerCase().includes(q) ||
          al.artist.name.toLowerCase().includes(q),
      );
    }
    if (artistIdParam) {
      const aid = Number(artistIdParam);
      filtered = filtered.filter((al) => al.artist.id === aid);
    }
    return {status: 200, body: paginate(filtered, page, limit)};
  }

  const albumMatch = path.match(/^\/albums\/(\d+)$/);
  if (albumMatch && upperMethod === 'GET') {
    const albumId = Number(albumMatch[1]);
    const album = mockDb.albums.find((a) => a.id === albumId);
    if (!album) return makeError(404, 'NOT_FOUND', 'Альбом не найден');
    return {status: 200, body: album};
  }

  // LIKES & HISTORY
  if (path === '/users/me/likes' && upperMethod === 'GET') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');
    const likedIds = mockDb.likesByUser[activeUser.id] ?? [];
    const likedTracks = likedIds
      .map((id) => availableTracks.find((t) => t.id === id))
      .filter((t): t is MockTrackRecord => Boolean(t))
      .map((t) => mockDb.toPublicTrack(t, activeUser.id));
    return {status: 200, body: paginate(likedTracks, page, limit)};
  }

  if (path === '/users/me/history' && upperMethod === 'GET') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');
    const rawEntries = mockDb.historyByUser[activeUser.id] ?? [];
    const hydrated: ListeningHistory[] = [];
    for (const entry of rawEntries) {
      const track = availableTracks.find((t) => t.id === entry.track_id);
      if (!track) continue;
      hydrated.push({
        id: entry.id,
        track: mockDb.toPublicTrack(track, activeUser.id),
        started_at: entry.started_at,
        ended_at: entry.ended_at,
        listened_seconds: entry.listened_seconds,
      });
    }
    return {status: 200, body: paginate(hydrated, page, limit)};
  }

  const historySessionMatch = path.match(/^\/users\/me\/history\/([^/]+)$/);
  if (historySessionMatch && upperMethod === 'PUT') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const sessionId = decodeURIComponent(historySessionMatch[1]!);
    const payload = (body ?? {}) as {
      track_id?: number;
      started_at?: string;
      ended_at?: string | null;
      listened_seconds?: number;
    };
    const track = availableTracks.find((t) => t.id === payload.track_id);
    if (!track) return makeError(404, 'NOT_FOUND', 'Композиция не найдена');

    const userHistory = mockDb.historyByUser[activeUser.id] ?? [];
    const existing = userHistory.find((h) => h.id === sessionId);
    const nextEntry: MockHistoryEntry = {
      id: sessionId,
      track_id: track.id,
      started_at: payload.started_at ?? existing?.started_at ?? new Date().toISOString(),
      ended_at: payload.ended_at ?? null,
      listened_seconds: Math.max(0, Math.floor(payload.listened_seconds ?? 0)),
    };

    if (!existing) {
      track.plays_count += 1;
      mockDb.historyByUser[activeUser.id] = [nextEntry, ...userHistory].slice(0, 100);
    } else {
      mockDb.historyByUser[activeUser.id] = userHistory.map((h) =>
        h.id === sessionId ? nextEntry : h,
      );
    }

    const result: ListeningHistory = {
      id: nextEntry.id,
      track: mockDb.toPublicTrack(track, activeUser.id),
      started_at: nextEntry.started_at,
      ended_at: nextEntry.ended_at,
      listened_seconds: nextEntry.listened_seconds,
    };
    return {status: 200, body: result};
  }

  // PLAYLISTS
  if (path === '/playlists' && upperMethod === 'GET') {
    const scope = params.get('scope') ?? 'public';
    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');

    if (scope === 'mine') {
      if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
      const mine = mockDb.playlists
        .filter((p) => p.user_id === activeUser.id)
        .map((p) => mockDb.toPublicPlaylist(p));
      return {status: 200, body: paginate(mine, page, limit)};
    }

    const pub = mockDb.playlists
      .filter((p) => p.is_public)
      .map((p) => mockDb.toPublicPlaylist(p));
    return {status: 200, body: paginate(pub, page, limit)};
  }

  if (path === '/playlists' && upperMethod === 'POST') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const payload = (body ?? {}) as {name?: string; description?: string | null; is_public?: boolean};
    const name = (payload.name ?? '').trim();
    if (!name) {
      return makeError(422, 'VALIDATION_ERROR', 'Проверьте введённые данные', [
        {field: 'name', message: 'Введите название плейлиста'},
      ]);
    }
    const nextId = Math.max(0, ...mockDb.playlists.map((p) => p.id)) + 1;
    const now = new Date().toISOString();
    const created: MockPlaylistRecord = {
      id: nextId,
      user_id: activeUser.id,
      name,
      description: payload.description?.trim() || null,
      is_public: payload.is_public ?? false,
      created_at: now,
      updated_at: now,
      entries: [],
    };
    mockDb.playlists.unshift(created);
    return {status: 201, body: mockDb.toPublicPlaylist(created)};
  }

  const playlistMatch = path.match(/^\/playlists\/(\d+)$/);
  if (playlistMatch) {
    const plId = Number(playlistMatch[1]);
    const pl = mockDb.playlists.find((p) => p.id === plId);
    if (!pl) return makeError(404, 'NOT_FOUND', 'Плейлист не найден');

    if (upperMethod === 'GET') {
      if (!pl.is_public && pl.user_id !== activeUser?.id) {
        return makeError(404, 'NOT_FOUND', 'Плейлист не найден');
      }
      return {status: 200, body: mockDb.toPublicPlaylistDetail(pl, userId)};
    }

    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    if (pl.user_id !== activeUser.id) return makeError(403, 'FORBIDDEN', 'Нет прав на изменение плейлиста');

    if (upperMethod === 'PATCH') {
      const payload = (body ?? {}) as {name?: string; description?: string | null; is_public?: boolean};
      if (payload.name !== undefined) {
        const trimmed = payload.name.trim();
        if (!trimmed) {
          return makeError(422, 'VALIDATION_ERROR', 'Название не может быть пустым', [
            {field: 'name', message: 'Введите название'},
          ]);
        }
        pl.name = trimmed;
      }
      if (payload.description !== undefined) {
        pl.description = payload.description?.trim() || null;
      }
      if (payload.is_public !== undefined) {
        pl.is_public = payload.is_public;
      }
      pl.updated_at = new Date().toISOString();
      return {status: 200, body: mockDb.toPublicPlaylist(pl)};
    }

    if (upperMethod === 'DELETE') {
      mockDb.playlists = mockDb.playlists.filter((p) => p.id !== pl.id);
      return {status: 204, body: null};
    }
  }

  const playlistReorderMatch = path.match(/^\/playlists\/(\d+)\/tracks\/reorder$/);
  if (playlistReorderMatch && upperMethod === 'PATCH') {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const pl = mockDb.playlists.find((p) => p.id === Number(playlistReorderMatch[1]));
    if (!pl) return makeError(404, 'NOT_FOUND', 'Плейлист не найден');
    if (pl.user_id !== activeUser.id) return makeError(403, 'FORBIDDEN', 'Нет прав');
    const payload = (body ?? {}) as {track_ids?: number[]};
    if (!Array.isArray(payload.track_ids)) {
      return makeError(422, 'VALIDATION_ERROR', 'Некорректный список идентификаторов');
    }

    const entryMap = new Map(pl.entries.map((e) => [e.track_id, e]));
    const nextEntries = payload.track_ids
      .map((tid, idx) => {
        const existing = entryMap.get(tid);
        if (!existing) return null;
        return {...existing, position: idx};
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);

    // Keep any unmatched entries at the end to preserve consistency
    for (const existing of pl.entries) {
      if (!nextEntries.some((e) => e.track_id === existing.track_id)) {
        nextEntries.push({...existing, position: nextEntries.length});
      }
    }

    pl.entries = nextEntries;
    pl.updated_at = new Date().toISOString();
    return {status: 200, body: mockDb.toPublicPlaylistDetail(pl, activeUser.id)};
  }

  const playlistTrackMatch = path.match(/^\/playlists\/(\d+)\/tracks\/(\d+)$/);
  if (playlistTrackMatch) {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    const pl = mockDb.playlists.find((p) => p.id === Number(playlistTrackMatch[1]));
    const trackId = Number(playlistTrackMatch[2]);
    if (!pl) return makeError(404, 'NOT_FOUND', 'Плейлист не найден');
    if (pl.user_id !== activeUser.id) return makeError(403, 'FORBIDDEN', 'Нет прав');

    if (upperMethod === 'PUT') {
      if (!availableTracks.some((t) => t.id === trackId)) {
        return makeError(404, 'NOT_FOUND', 'Трек не найден');
      }
      if (!pl.entries.some((e) => e.track_id === trackId)) {
        pl.entries.push({
          track_id: trackId,
          position: pl.entries.length,
          added_at: new Date().toISOString(),
        });
        pl.updated_at = new Date().toISOString();
      }
      return {status: 204, body: null};
    }

    if (upperMethod === 'DELETE') {
      pl.entries = pl.entries
        .filter((e) => e.track_id !== trackId)
        .map((e, idx) => ({...e, position: idx}));
      pl.updated_at = new Date().toISOString();
      return {status: 204, body: null};
    }
  }

  // ADMIN
  if (path.startsWith('/admin')) {
    if (!activeUser) return makeError(401, 'UNAUTHORIZED', 'Требуется авторизация');
    if (activeUser.role !== 'admin') return makeError(403, 'FORBIDDEN', 'Доступ разрешён только администраторам');

    const page = Number(params.get('page') ?? '1');
    const limit = Number(params.get('limit') ?? '20');

    if (path === '/admin/users' && upperMethod === 'GET') {
      const publicUsers = mockDb.users.map((u) => mockDb.toPublicUser(u));
      return {status: 200, body: paginate(publicUsers, page, limit)};
    }

    if (path === '/admin/tracks' && upperMethod === 'GET') {
      const allTracks = mockDb.tracks.map((t) => mockDb.toPublicTrack(t, activeUser.id));
      return {status: 200, body: paginate(allTracks, page, limit)};
    }

    const adminTrackMatch = path.match(/^\/admin\/tracks\/(\d+)$/);
    if (adminTrackMatch && upperMethod === 'PATCH') {
      const track = mockDb.tracks.find((t) => t.id === Number(adminTrackMatch[1]));
      if (!track) return makeError(404, 'NOT_FOUND', 'Композиция не найдена');
      const payload = (body ?? {}) as {is_available?: boolean};
      if (typeof payload.is_available === 'boolean') {
        track.is_available = payload.is_available;
      }
      return {status: 200, body: mockDb.toPublicTrack(track, activeUser.id)};
    }

    if (path === '/admin/catalog/sync' && upperMethod === 'POST') {
      const jobId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `job-${Date.now()}`;
      const now = new Date().toISOString();
      const job: SyncJob = {
        id: jobId,
        status: 'running',
        processed_count: 0,
        created_at: now,
        started_at: now,
        finished_at: null,
        error_message: null,
      };
      mockDb.syncJobs.unshift(job);

      setTimeout(() => {
        const target = mockDb.syncJobs.find((j) => j.id === jobId);
        if (target) {
          target.status = 'completed';
          target.processed_count = mockDb.tracks.length;
          target.finished_at = new Date().toISOString();
        }
      }, 1500);

      return {status: 202, body: job};
    }

    if (path === '/admin/jobs' && upperMethod === 'GET') {
      return {status: 200, body: paginate([...mockDb.syncJobs], page, limit)};
    }

    const jobDetailMatch = path.match(/^\/admin\/jobs\/([^/]+)$/);
    if (jobDetailMatch && upperMethod === 'GET') {
      const job = mockDb.syncJobs.find((j) => j.id === decodeURIComponent(jobDetailMatch[1]!));
      if (!job) return makeError(404, 'NOT_FOUND', 'Задача не найдена');
      return {status: 200, body: job};
    }
  }

  return makeError(404, 'NOT_FOUND', `Маршрут ${upperMethod} ${path} не найден`);
}
