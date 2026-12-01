import type {
  Album,
  Artist,
  Genre,
  Playlist,
  SyncJob,
  Track,
  User,
} from '@/src/shared/types/api';

export const GENERATED_ASSETS = {
  heroListening: '/src/assets/images/hero_curated_vinyl_1796146042677.jpg',
  nordicEchoes: '/src/assets/images/cover_nordic_echoes_1796146044263.jpg',
  velvetHorizon: '/src/assets/images/cover_velvet_horizon_1796146045471.jpg',
  midnightKiln: '/src/assets/images/cover_midnight_kiln_1796146044673.jpg',
  glassBotany: '/src/assets/images/cover_glass_botany_1796146045174.jpg',
  artistKaito: '/src/assets/images/artist_portrait_kaito_1796146045335.jpg',
} as const;

export interface MockUserRecord extends User {
  password: string;
}

export interface MockTrackRecord extends Track {
  plays_count: number;
  created_at: string;
}

export interface MockPlaylistEntry {
  track_id: number;
  position: number;
  added_at: string;
}

export interface MockPlaylistRecord extends Omit<Playlist, 'tracks_count'> {
  entries: MockPlaylistEntry[];
}

export interface MockHistoryEntry {
  id: string;
  track_id: number;
  started_at: string;
  ended_at: string | null;
  listened_seconds: number;
}

export const INITIAL_USERS: MockUserRecord[] = [
  {
    id: 1,
    username: 'Алина Соколова',
    email: 'listener@soundflow.app',
    password: 'SoundFlow123!',
    role: 'user',
    created_at: '2025-09-14T10:20:00Z',
    playlists_count: 2,
    likes_count: 4,
  },
  {
    id: 2,
    username: 'Максим Воронов',
    email: 'admin@soundflow.app',
    password: 'AdminFlow123!',
    role: 'admin',
    created_at: '2025-06-02T08:00:00Z',
    playlists_count: 1,
    likes_count: 2,
  },
  {
    id: 3,
    username: 'Дарья Мельник',
    email: 'daria@soundflow.app',
    password: 'UserFlow123!',
    role: 'user',
    created_at: '2026-01-19T14:45:00Z',
    playlists_count: 1,
    likes_count: 0,
  },
];

export const INITIAL_GENRES: Genre[] = [
  {id: 1, name: 'Эмбиент'},
  {id: 2, name: 'Даунтемпо'},
  {id: 3, name: 'Инди-фолк'},
  {id: 4, name: 'Джаз'},
  {id: 5, name: 'Неоклассика'},
  {id: 6, name: 'Электроника'},
  {id: 7, name: 'Акустика'},
];

export const INITIAL_ARTISTS: Artist[] = [
  {id: 1, name: 'Кайто Мори', image_url: GENERATED_ASSETS.artistKaito},
  {id: 2, name: 'Северный Свет', image_url: GENERATED_ASSETS.velvetHorizon},
  {id: 3, name: 'Трио Глиняный Двор', image_url: GENERATED_ASSETS.midnightKiln},
  {id: 4, name: 'Ботаника Стекла', image_url: GENERATED_ASSETS.glassBotany},
  {id: 5, name: 'Элиас Линд', image_url: null},
];

export const INITIAL_ALBUMS: Album[] = [
  {
    id: 1,
    title: 'Бетонные Арки',
    artist: INITIAL_ARTISTS[0]!,
    cover_url: GENERATED_ASSETS.nordicEchoes,
    release_date: '2026-03-18',
  },
  {
    id: 2,
    title: 'Береговая Линия',
    artist: INITIAL_ARTISTS[1]!,
    cover_url: GENERATED_ASSETS.velvetHorizon,
    release_date: '2025-11-04',
  },
  {
    id: 3,
    title: 'Ночной Обжиг',
    artist: INITIAL_ARTISTS[2]!,
    cover_url: GENERATED_ASSETS.midnightKiln,
    release_date: '2026-01-22',
  },
  {
    id: 4,
    title: 'Преломление Утра',
    artist: INITIAL_ARTISTS[3]!,
    cover_url: GENERATED_ASSETS.glassBotany,
    release_date: '2026-05-09',
  },
  {
    id: 5,
    title: 'Тихие Интервалы',
    artist: INITIAL_ARTISTS[4]!,
    cover_url: null,
    release_date: '2025-08-12',
  },
  {
    id: 6,
    title: 'Травертин и Свет',
    artist: INITIAL_ARTISTS[0]!,
    cover_url: GENERATED_ASSETS.heroListening,
    release_date: '2026-09-01',
  },
];

const g = (id: number) => INITIAL_GENRES.find((item) => item.id === id)!;

export const INITIAL_TRACKS: MockTrackRecord[] = [
  {
    id: 1,
    title: 'Арка на рассвете',
    artist: INITIAL_ARTISTS[0]!,
    album: INITIAL_ALBUMS[0]!,
    cover_url: INITIAL_ALBUMS[0]!.cover_url,
    duration_seconds: 28,
    genres: [g(1)],
    provider: 'SoundFlow Archive',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 14820,
    created_at: '2026-03-18T09:00:00Z',
  },
  {
    id: 2,
    title: 'Тёплая пыль',
    artist: INITIAL_ARTISTS[0]!,
    album: INITIAL_ALBUMS[0]!,
    cover_url: INITIAL_ALBUMS[0]!.cover_url,
    duration_seconds: 28,
    genres: [g(1)],
    provider: 'SoundFlow Archive',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 11240,
    created_at: '2026-03-18T09:05:00Z',
  },
  {
    id: 3,
    title: 'Резонанс свода',
    artist: INITIAL_ARTISTS[0]!,
    album: INITIAL_ALBUMS[0]!,
    cover_url: INITIAL_ALBUMS[0]!.cover_url,
    duration_seconds: 28,
    genres: [g(6)],
    provider: 'SoundFlow Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 9340,
    created_at: '2026-03-18T09:10:00Z',
  },
  {
    id: 4,
    title: 'Холодный прилив',
    artist: INITIAL_ARTISTS[1]!,
    album: INITIAL_ALBUMS[1]!,
    cover_url: INITIAL_ALBUMS[1]!.cover_url,
    duration_seconds: 24,
    genres: [g(3)],
    provider: 'Jamendo Open',
    license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 18450,
    created_at: '2025-11-04T12:00:00Z',
  },
  {
    id: 5,
    title: 'Песок и туман',
    artist: INITIAL_ARTISTS[1]!,
    album: INITIAL_ALBUMS[1]!,
    cover_url: INITIAL_ALBUMS[1]!.cover_url,
    duration_seconds: 24,
    genres: [g(3)],
    provider: 'Jamendo Open',
    license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 13200,
    created_at: '2025-11-04T12:05:00Z',
  },
  {
    id: 6,
    title: 'Далёкий маяк',
    artist: INITIAL_ARTISTS[1]!,
    album: INITIAL_ALBUMS[1]!,
    cover_url: INITIAL_ALBUMS[1]!.cover_url,
    duration_seconds: 24,
    genres: [g(7)],
    provider: 'Jamendo Open',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 7850,
    created_at: '2025-11-04T12:10:00Z',
  },
  {
    id: 7,
    title: 'Гончарный круг',
    artist: INITIAL_ARTISTS[2]!,
    album: INITIAL_ALBUMS[2]!,
    cover_url: INITIAL_ALBUMS[2]!.cover_url,
    duration_seconds: 24,
    genres: [g(4)],
    provider: 'SoundFlow Archive',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 16120,
    created_at: '2026-01-22T15:00:00Z',
  },
  {
    id: 8,
    title: 'Охра и сланец',
    artist: INITIAL_ARTISTS[2]!,
    album: INITIAL_ALBUMS[2]!,
    cover_url: INITIAL_ALBUMS[2]!.cover_url,
    duration_seconds: 24,
    genres: [g(4)],
    provider: 'SoundFlow Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 10980,
    created_at: '2026-01-22T15:04:00Z',
  },
  {
    id: 9,
    title: 'Поздний этюд',
    artist: INITIAL_ARTISTS[2]!,
    album: INITIAL_ALBUMS[2]!,
    cover_url: INITIAL_ALBUMS[2]!.cover_url,
    duration_seconds: 24,
    genres: [g(5)],
    provider: 'SoundFlow Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 8910,
    created_at: '2026-01-22T15:08:00Z',
  },
  {
    id: 10,
    title: 'Рифлёное стекло',
    artist: INITIAL_ARTISTS[3]!,
    album: INITIAL_ALBUMS[3]!,
    cover_url: INITIAL_ALBUMS[3]!.cover_url,
    duration_seconds: 24,
    genres: [g(2)],
    provider: 'SoundFlow Archive',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 19400,
    created_at: '2026-05-09T10:30:00Z',
  },
  {
    id: 11,
    title: 'Тень папоротника',
    artist: INITIAL_ARTISTS[3]!,
    album: INITIAL_ALBUMS[3]!,
    cover_url: INITIAL_ALBUMS[3]!.cover_url,
    duration_seconds: 24,
    genres: [g(2)],
    provider: 'SoundFlow Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 14200,
    created_at: '2026-05-09T10:34:00Z',
  },
  {
    id: 12,
    title: 'Влажный воздух',
    artist: INITIAL_ARTISTS[3]!,
    album: INITIAL_ALBUMS[3]!,
    cover_url: INITIAL_ALBUMS[3]!.cover_url,
    duration_seconds: 24,
    genres: [g(6)],
    provider: 'SoundFlow Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 12110,
    created_at: '2026-05-09T10:38:00Z',
  },
  {
    id: 13,
    title: 'Пауза между нот',
    artist: INITIAL_ARTISTS[4]!,
    album: INITIAL_ALBUMS[4]!,
    cover_url: null,
    duration_seconds: 24,
    genres: [g(5)],
    provider: 'Free Music Archive',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 9700,
    created_at: '2025-08-12T18:00:00Z',
  },
  {
    id: 14,
    title: 'Камертон',
    artist: INITIAL_ARTISTS[4]!,
    album: INITIAL_ALBUMS[4]!,
    cover_url: null,
    duration_seconds: 24,
    genres: [g(5)],
    provider: 'Free Music Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 7240,
    created_at: '2025-08-12T18:04:00Z',
  },
  {
    id: 15,
    title: 'Дневной винил',
    artist: INITIAL_ARTISTS[0]!,
    album: INITIAL_ALBUMS[5]!,
    cover_url: INITIAL_ALBUMS[5]!.cover_url,
    duration_seconds: 28,
    genres: [g(6), g(1)],
    provider: 'SoundFlow Archive',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    is_available: true,
    is_liked: false,
    plays_count: 21500,
    created_at: '2026-09-01T11:00:00Z',
  },
  {
    id: 16,
    title: 'Солнечный скос',
    artist: INITIAL_ARTISTS[0]!,
    album: INITIAL_ALBUMS[5]!,
    cover_url: INITIAL_ALBUMS[5]!.cover_url,
    duration_seconds: 28,
    genres: [g(1)],
    provider: 'SoundFlow Archive',
    license_url: null,
    is_available: true,
    is_liked: false,
    plays_count: 15800,
    created_at: '2026-09-01T11:05:00Z',
  },
];

export const INITIAL_PLAYLISTS: MockPlaylistRecord[] = [
  {
    id: 1,
    user_id: 1,
    name: 'Утренняя акустика и свет',
    description: 'Спокойная подборка для сосредоточенной работы и неспешного утра.',
    is_public: true,
    created_at: '2026-02-10T09:00:00Z',
    updated_at: '2026-10-15T12:30:00Z',
    entries: [
      {track_id: 15, position: 0, added_at: '2026-02-10T09:05:00Z'},
      {track_id: 1, position: 1, added_at: '2026-02-10T09:06:00Z'},
      {track_id: 10, position: 2, added_at: '2026-02-10T09:07:00Z'},
      {track_id: 4, position: 3, added_at: '2026-02-10T09:08:00Z'},
      {track_id: 7, position: 4, added_at: '2026-02-10T09:09:00Z'},
    ],
  },
  {
    id: 2,
    user_id: 2,
    name: 'Архитектура тишины',
    description: 'Эмбиент и мягкая неоклассика без резких переходов.',
    is_public: true,
    created_at: '2026-04-03T16:15:00Z',
    updated_at: '2026-09-20T18:00:00Z',
    entries: [
      {track_id: 1, position: 0, added_at: '2026-04-03T16:20:00Z'},
      {track_id: 2, position: 1, added_at: '2026-04-03T16:21:00Z'},
      {track_id: 13, position: 2, added_at: '2026-04-03T16:22:00Z'},
      {track_id: 14, position: 3, added_at: '2026-04-03T16:23:00Z'},
      {track_id: 16, position: 4, added_at: '2026-04-03T16:24:00Z'},
    ],
  },
  {
    id: 3,
    user_id: 3,
    name: 'Вечерний керамический джаз',
    description: 'Тёплый камерный джаз и даунтемпо для позднего вечера.',
    is_public: true,
    created_at: '2026-05-19T20:00:00Z',
    updated_at: '2026-11-01T21:10:00Z',
    entries: [
      {track_id: 7, position: 0, added_at: '2026-05-19T20:05:00Z'},
      {track_id: 8, position: 1, added_at: '2026-05-19T20:06:00Z'},
      {track_id: 9, position: 2, added_at: '2026-05-19T20:07:00Z'},
      {track_id: 11, position: 3, added_at: '2026-05-19T20:08:00Z'},
    ],
  },
  {
    id: 4,
    user_id: 1,
    name: 'Личные черновики',
    description: 'Приватная подборка для вечерних прогулок.',
    is_public: false,
    created_at: '2026-07-12T17:40:00Z',
    updated_at: '2026-11-18T19:00:00Z',
    entries: [
      {track_id: 10, position: 0, added_at: '2026-07-12T17:41:00Z'},
      {track_id: 12, position: 1, added_at: '2026-07-12T17:42:00Z'},
      {track_id: 5, position: 2, added_at: '2026-07-12T17:43:00Z'},
    ],
  },
];

export const INITIAL_LIKES_BY_USER: Record<number, number[]> = {
  1: [1, 4, 10, 15],
  2: [7, 13],
  3: [],
};

export const INITIAL_HISTORY_BY_USER: Record<number, MockHistoryEntry[]> = {
  1: [
    {
      id: '7d1f68a0-8f01-4d3a-9d61-2f1000000001',
      track_id: 15,
      started_at: '2026-11-30T19:40:00Z',
      ended_at: '2026-11-30T19:40:28Z',
      listened_seconds: 28,
    },
    {
      id: '7d1f68a0-8f01-4d3a-9d61-2f1000000002',
      track_id: 10,
      started_at: '2026-11-30T19:12:00Z',
      ended_at: '2026-11-30T19:12:24Z',
      listened_seconds: 24,
    },
    {
      id: '7d1f68a0-8f01-4d3a-9d61-2f1000000003',
      track_id: 7,
      started_at: '2026-11-29T21:05:00Z',
      ended_at: '2026-11-29T21:05:24Z',
      listened_seconds: 24,
    },
    {
      id: '7d1f68a0-8f01-4d3a-9d61-2f1000000004',
      track_id: 1,
      started_at: '2026-11-29T10:15:00Z',
      ended_at: '2026-11-29T10:15:28Z',
      listened_seconds: 28,
    },
  ],
  2: [
    {
      id: '7d1f68a0-8f01-4d3a-9d61-2f1000000005',
      track_id: 7,
      started_at: '2026-11-30T15:00:00Z',
      ended_at: '2026-11-30T15:00:24Z',
      listened_seconds: 24,
    },
  ],
};

export const INITIAL_SYNC_JOBS: SyncJob[] = [
  {
    id: 'a91f4d00-2c18-4f88-9022-000000000101',
    status: 'completed',
    processed_count: 16,
    created_at: '2026-11-29T03:59:50Z',
    started_at: '2026-11-29T04:00:00Z',
    finished_at: '2026-11-29T04:01:18Z',
    error_message: null,
  },
];
