import type {PlaylistScope, TrackSortOption} from '@/src/shared/types/api';

export const queryKeys = {
  users: {
    me: ['users', 'me'] as const,
    likes: (page?: number, limit?: number) =>
      ['users', 'me', 'likes', {page: page ?? 1, limit: limit ?? 20}] as const,
    likesPrefix: ['users', 'me', 'likes'] as const,
    history: (page?: number, limit?: number) =>
      ['users', 'me', 'history', {page: page ?? 1, limit: limit ?? 20}] as const,
    historyPrefix: ['users', 'me', 'history'] as const,
  },
  tracks: {
    all: ['tracks'] as const,
    list: (params: {
      q?: string;
      genre_id?: number;
      artist_id?: number;
      album_id?: number;
      sort?: TrackSortOption;
      page?: number;
      limit?: number;
    }) => ['tracks', 'list', params] as const,
    detail: (id: number) => ['tracks', 'detail', id] as const,
    stream: (id: number) => ['tracks', 'stream', id] as const,
  },
  genres: {
    all: ['genres'] as const,
  },
  artists: {
    all: ['artists'] as const,
    list: (params: {q?: string; page?: number; limit?: number}) =>
      ['artists', 'list', params] as const,
    detail: (id: number) => ['artists', 'detail', id] as const,
  },
  albums: {
    all: ['albums'] as const,
    list: (params: {q?: string; artist_id?: number; page?: number; limit?: number}) =>
      ['albums', 'list', params] as const,
    detail: (id: number) => ['albums', 'detail', id] as const,
  },
  playlists: {
    all: ['playlists'] as const,
    list: (scope: PlaylistScope, page = 1, limit = 20) =>
      ['playlists', 'list', scope, {page, limit}] as const,
    minePrefix: ['playlists', 'list', 'mine'] as const,
    publicPrefix: ['playlists', 'list', 'public'] as const,
    detail: (id: number) => ['playlists', 'detail', id] as const,
  },
  admin: {
    all: ['admin'] as const,
    users: (page = 1, limit = 20) => ['admin', 'users', {page, limit}] as const,
    tracks: (page = 1, limit = 20) => ['admin', 'tracks', {page, limit}] as const,
    jobs: (page = 1, limit = 20) => ['admin', 'jobs', {page, limit}] as const,
    jobDetail: (id: string) => ['admin', 'jobs', id] as const,
  },
} as const;
