import {apiRequest, fetchCsrfToken, setCsrfToken} from '@/src/shared/api/client';
import type {
  Album,
  Artist,
  ChangePasswordPayload,
  CreatePlaylistPayload,
  CsrfResponse,
  Genre,
  LikeToggleResponse,
  ListeningHistory,
  LoginPayload,
  PaginatedResponse,
  Playlist,
  PlaylistDetail,
  PlaylistScope,
  RegisterPayload,
  StreamResponse,
  SyncJob,
  Track,
  TrackSortOption,
  UpdateHistoryPayload,
  UpdatePlaylistPayload,
  UpdateProfilePayload,
  User,
} from '@/src/shared/types/api';

export const authApi = {
  getCsrf: () => apiRequest<CsrfResponse>('/auth/csrf', {skipAuthRefresh: true}),
  register: async (payload: RegisterPayload) => {
    const user = await apiRequest<User>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    });
    await fetchCsrfToken(true);
    return user;
  },
  login: async (payload: LoginPayload) => {
    const user = await apiRequest<User>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    });
    await fetchCsrfToken(true);
    return user;
  },
  refresh: async () => {
    await apiRequest<void>('/auth/refresh', {method: 'POST', skipAuthRefresh: true});
    await fetchCsrfToken(true);
  },
  logout: async () => {
    await apiRequest<void>('/auth/logout', {method: 'POST', skipAuthRefresh: true});
    setCsrfToken(null);
  },
  me: (signal?: AbortSignal) =>
    apiRequest<User>('/users/me', {signal}),
  updateProfile: (payload: UpdateProfilePayload) =>
    apiRequest<User>('/users/me', {method: 'PATCH', body: payload}),
  changePassword: async (payload: ChangePasswordPayload) => {
    await apiRequest<void>('/users/me/password', {method: 'PUT', body: payload});
    setCsrfToken(null);
  },
};

export const catalogApi = {
  getTracks: (
    params: {
      q?: string;
      genre_id?: number;
      artist_id?: number;
      album_id?: number;
      page?: number;
      limit?: number;
      sort?: TrackSortOption;
    } = {},
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (typeof params.genre_id === 'number') qs.set('genre_id', String(params.genre_id));
    if (typeof params.artist_id === 'number') qs.set('artist_id', String(params.artist_id));
    if (typeof params.album_id === 'number') qs.set('album_id', String(params.album_id));
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.sort) qs.set('sort', params.sort);
    const query = qs.toString();
    return apiRequest<PaginatedResponse<Track>>(`/tracks${query ? `?${query}` : ''}`, {signal});
  },
  getTrackById: (id: number, signal?: AbortSignal) =>
    apiRequest<Track>(`/tracks/${id}`, {signal}),
  getTrackStream: (id: number, signal?: AbortSignal) =>
    apiRequest<StreamResponse>(`/tracks/${id}/stream`, {signal}),
  getGenres: (signal?: AbortSignal) =>
    apiRequest<Genre[]>('/genres', {signal}),
  getArtists: (
    params: {q?: string; page?: number; limit?: number} = {},
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiRequest<PaginatedResponse<Artist>>(`/artists${query ? `?${query}` : ''}`, {signal});
  },
  getArtistById: (id: number, signal?: AbortSignal) =>
    apiRequest<Artist>(`/artists/${id}`, {signal}),
  getAlbums: (
    params: {q?: string; artist_id?: number; page?: number; limit?: number} = {},
    signal?: AbortSignal,
  ) => {
    const qs = new URLSearchParams();
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (typeof params.artist_id === 'number') qs.set('artist_id', String(params.artist_id));
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiRequest<PaginatedResponse<Album>>(`/albums${query ? `?${query}` : ''}`, {signal});
  },
  getAlbumById: (id: number, signal?: AbortSignal) =>
    apiRequest<Album>(`/albums/${id}`, {signal}),
};

export const libraryApi = {
  getLikes: (page = 1, limit = 20, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<Track>>(`/users/me/likes?page=${page}&limit=${limit}`, {signal}),
  likeTrack: (trackId: number) =>
    apiRequest<LikeToggleResponse>(`/tracks/${trackId}/like`, {method: 'PUT'}),
  unlikeTrack: (trackId: number) =>
    apiRequest<LikeToggleResponse>(`/tracks/${trackId}/like`, {method: 'DELETE'}),
  getHistory: (page = 1, limit = 20, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<ListeningHistory>>(
      `/users/me/history?page=${page}&limit=${limit}`,
      {signal},
    ),
  upsertHistorySession: (sessionId: string, payload: UpdateHistoryPayload) =>
    apiRequest<ListeningHistory>(`/users/me/history/${encodeURIComponent(sessionId)}`, {
      method: 'PUT',
      body: payload,
    }),
};

export const playlistsApi = {
  getPlaylists: (scope: PlaylistScope, page = 1, limit = 20, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<Playlist>>(
      `/playlists?scope=${scope}&page=${page}&limit=${limit}`,
      {signal},
    ),
  getById: (id: number, signal?: AbortSignal) =>
    apiRequest<PlaylistDetail>(`/playlists/${id}`, {signal}),
  create: (payload: CreatePlaylistPayload) =>
    apiRequest<Playlist>('/playlists', {method: 'POST', body: payload}),
  update: (id: number, payload: UpdatePlaylistPayload) =>
    apiRequest<Playlist>(`/playlists/${id}`, {method: 'PATCH', body: payload}),
  remove: (id: number) =>
    apiRequest<void>(`/playlists/${id}`, {method: 'DELETE'}),
  addTrack: (playlistId: number, trackId: number) =>
    apiRequest<void>(`/playlists/${playlistId}/tracks/${trackId}`, {method: 'PUT'}),
  removeTrack: (playlistId: number, trackId: number) =>
    apiRequest<void>(`/playlists/${playlistId}/tracks/${trackId}`, {method: 'DELETE'}),
  reorderTracks: (playlistId: number, trackIds: number[]) =>
    apiRequest<PlaylistDetail>(`/playlists/${playlistId}/tracks/reorder`, {
      method: 'PATCH',
      body: {track_ids: trackIds},
    }),
};

export const adminApi = {
  getUsers: (page = 1, limit = 20, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<User>>(`/admin/users?page=${page}&limit=${limit}`, {signal}),
  getTracks: (page = 1, limit = 20, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<Track>>(`/admin/tracks?page=${page}&limit=${limit}`, {signal}),
  setTrackAvailability: (trackId: number, isAvailable: boolean) =>
    apiRequest<Track>(`/admin/tracks/${trackId}`, {
      method: 'PATCH',
      body: {is_available: isAvailable},
    }),
  triggerCatalogSync: () =>
    apiRequest<SyncJob>('/admin/catalog/sync', {method: 'POST'}),
  getJobs: (page = 1, limit = 20, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<SyncJob>>(`/admin/jobs?page=${page}&limit=${limit}`, {signal}),
  getJobById: (jobId: string, signal?: AbortSignal) =>
    apiRequest<SyncJob>(`/admin/jobs/${encodeURIComponent(jobId)}`, {signal}),
};
