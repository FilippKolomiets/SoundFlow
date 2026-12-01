export type UserRole = 'user' | 'admin';

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  created_at: string;
  playlists_count: number;
  likes_count: number;
}

export interface Artist {
  id: number;
  name: string;
  image_url: string | null;
}

export interface Album {
  id: number;
  title: string;
  artist: Artist;
  cover_url: string | null;
  release_date: string | null;
}

export interface Genre {
  id: number;
  name: string;
}

export interface Track {
  id: number;
  title: string;
  artist: Artist;
  album: Album | null;
  cover_url: string | null;
  duration_seconds: number;
  genres: Genre[];
  provider: string;
  license_url: string | null;
  is_available: boolean;
  is_liked: boolean;
  source_url?: string | null;
}

export interface Playlist {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  is_public: boolean;
  tracks_count: number;
  created_at: string;
  updated_at: string;
}

export interface PlaylistTrack {
  track: Track;
  position: number;
  added_at: string;
}

export interface PlaylistDetail extends Playlist {
  tracks: PlaylistTrack[];
}

export interface ListeningHistory {
  id: string;
  track: Track;
  started_at: string;
  ended_at: string | null;
  listened_seconds: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface StreamResponse {
  track_id: number;
  stream_url: string;
  expires_at: string | null;
}

export type SyncJobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface SyncJob {
  id: string;
  status: SyncJobStatus;
  processed_count: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  error_message: string | null;
}

export interface CsrfResponse {
  csrf_token: string;
}

export interface LikeToggleResponse {
  track_id: number;
  is_liked: boolean;
}

export type TrackSortOption = 'popular' | 'newest' | 'title_asc' | 'title_desc';
export type SearchEntityFilter = 'all' | 'tracks' | 'artists' | 'albums';
export type PlaylistScope = 'mine' | 'public';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  username: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface CreatePlaylistPayload {
  name: string;
  description: string | null;
  is_public: boolean;
}

export interface UpdatePlaylistPayload {
  name?: string;
  description?: string | null;
  is_public?: boolean;
}

export interface UpdateHistoryPayload {
  track_id: number;
  started_at: string;
  ended_at: string | null;
  listened_seconds: number;
}

export interface ApiErrorDetailItem {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: ApiErrorDetailItem[] | null;
  };
  request_id: string;
}
