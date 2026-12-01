import type * as Client from './api';
import type {components, paths} from './openapi.generated';

type Api = components['schemas'];
type Same<Left, Right> = [Left] extends [Right]
  ? ([Right] extends [Left] ? true : false)
  : false;
type Assert<T extends true> = T;
type Accepts<Actual, Expected> = [Actual] extends [Expected] ? true : false;
type TrackQuery = NonNullable<paths['/api/v1/tracks']['get']['parameters']['query']>;

export type ContractCheck = [
  Assert<Same<Client.User, Api['User']>>,
  Assert<Same<Client.Artist, Api['Artist']>>,
  Assert<Same<Client.Album, Api['Album']>>,
  Assert<Same<Client.Genre, Api['Genre']>>,
  Assert<Same<Client.Track, Api['Track']>>,
  Assert<Same<Client.Playlist, Api['Playlist']>>,
  Assert<Same<Client.PlaylistTrack, Api['PlaylistTrack']>>,
  Assert<Same<Client.PlaylistDetail, Api['PlaylistDetail']>>,
  Assert<Same<Client.ListeningHistory, Api['ListeningHistory']>>,
  Assert<Same<Client.StreamResponse, Api['StreamResponse']>>,
  Assert<Same<Client.SyncJob, Api['SyncJob']>>,
  Assert<Same<Client.CsrfResponse, Api['CsrfResponse']>>,
  Assert<Same<Client.LikeToggleResponse, Api['LikeToggle']>>,
  Assert<Same<Client.ApiErrorBody, Api['ErrorResponse']>>,
  Assert<Same<Client.PaginatedResponse<Client.Track>, Api['Paginated_Track_']>>,
  Assert<Accepts<Client.LoginPayload, Api['Login']>>,
  Assert<Accepts<Client.RegisterPayload, Api['Register']>>,
  Assert<Accepts<Client.UpdateProfilePayload, Api['ProfileUpdate']>>,
  Assert<Accepts<Client.ChangePasswordPayload, Api['PasswordChange']>>,
  Assert<Accepts<Client.CreatePlaylistPayload, Api['PlaylistCreate']>>,
  Assert<Accepts<Client.UpdatePlaylistPayload, Api['PlaylistUpdate']>>,
  Assert<Accepts<Client.UpdateHistoryPayload, Api['HistoryUpdate']>>,
  Assert<Same<Client.TrackSortOption, NonNullable<TrackQuery['sort']>>>,
];
