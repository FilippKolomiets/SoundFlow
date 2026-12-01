import {useMutation, useQueryClient} from '@tanstack/react-query';
import {libraryApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {usePlayerStore} from '@/src/stores/playerStore';
import {useToastStore} from '@/src/stores/toastStore';
import type {
  ListeningHistory,
  PaginatedResponse,
  PlaylistDetail,
  Track,
  User,
} from '@/src/shared/types/api';

function patchTrackInCacheData(data: unknown, trackId: number, nextLiked: boolean): unknown {
  if (!data || typeof data !== 'object') return data;

  if (Array.isArray(data)) {
    return data.map((item) => patchTrackInCacheData(item, trackId, nextLiked));
  }

  const obj = data as Record<string, unknown>;

  if ('id' in obj && 'title' in obj && 'is_liked' in obj && 'is_available' in obj) {
    if (obj.id === trackId) {
      return {...obj, is_liked: nextLiked};
    }
    return data;
  }

  if ('items' in obj && Array.isArray(obj.items)) {
    return {
      ...obj,
      items: obj.items.map((item) => patchTrackInCacheData(item, trackId, nextLiked)),
    };
  }

  if ('track' in obj && obj.track && typeof obj.track === 'object') {
    return {
      ...obj,
      track: patchTrackInCacheData(obj.track, trackId, nextLiked),
    };
  }

  if ('tracks' in obj && Array.isArray(obj.tracks)) {
    return {
      ...obj,
      tracks: obj.tracks.map((item) => patchTrackInCacheData(item, trackId, nextLiked)),
    };
  }

  return data;
}

const SYNC_PREFIXES = [
  queryKeys.tracks.all,
  queryKeys.playlists.all,
  queryKeys.users.historyPrefix,
] as const;

export function useFavoriteMutation() {
  const queryClient = useQueryClient();
  const syncTrackLike = usePlayerStore((s) => s.syncTrackLike);
  const pushToast = useToastStore((s) => s.push);

  return useMutation({
    mutationFn: async ({track, nextLiked}: {track: Track; nextLiked: boolean}) => {
      if (nextLiked) {
        return libraryApi.likeTrack(track.id);
      }
      return libraryApi.unlikeTrack(track.id);
    },
    onMutate: async ({track, nextLiked}) => {
      const previousEntries: Array<[readonly unknown[], unknown]> = [];

      for (const prefix of SYNC_PREFIXES) {
        await queryClient.cancelQueries({queryKey: prefix});
        const matched = queryClient.getQueriesData({queryKey: prefix});
        for (const [key, value] of matched) {
          previousEntries.push([key, value]);
          queryClient.setQueryData(key, (old: unknown) =>
            patchTrackInCacheData(old, track.id, nextLiked) as
              | Track
              | PlaylistDetail
              | PaginatedResponse<Track>
              | PaginatedResponse<ListeningHistory>
              | undefined,
          );
        }
      }

      // Optimistically update likes cache
      await queryClient.cancelQueries({queryKey: queryKeys.users.likesPrefix});
      const likesQueries = queryClient.getQueriesData<PaginatedResponse<Track>>({
        queryKey: queryKeys.users.likesPrefix,
      });
      for (const [key, value] of likesQueries) {
        previousEntries.push([key, value]);
        if (!value) continue;
        if (nextLiked) {
          const alreadyThere = value.items.some((t) => t.id === track.id);
          if (!alreadyThere) {
            queryClient.setQueryData<PaginatedResponse<Track>>(key, {
              ...value,
              items: [{...track, is_liked: true}, ...value.items],
              total: value.total + 1,
            });
          }
        } else {
          queryClient.setQueryData<PaginatedResponse<Track>>(key, {
            ...value,
            items: value.items.filter((t) => t.id !== track.id),
            total: Math.max(0, value.total - 1),
          });
        }
      }

      // Optimistically update user likes_count (§11)
      const prevUser = queryClient.getQueryData<User | null>(queryKeys.users.me);
      if (prevUser) {
        previousEntries.push([queryKeys.users.me, prevUser]);
        queryClient.setQueryData<User>(queryKeys.users.me, {
          ...prevUser,
          likes_count: Math.max(0, prevUser.likes_count + (nextLiked ? 1 : -1)),
        });
      }

      syncTrackLike(track.id, nextLiked);

      return {previousEntries, prevLiked: !nextLiked, trackId: track.id};
    },
    onError: (err, _vars, context) => {
      if (context) {
        for (const [key, value] of context.previousEntries) {
          queryClient.setQueryData(key, value);
        }
        syncTrackLike(context.trackId, context.prevLiked);
      }
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Не удалось обновить избранное',
      );
    },
    onSuccess: (_res, {nextLiked, track}) => {
      pushToast(
        'success',
        nextLiked
          ? `«${track.title}» добавлен в избранное`
          : `«${track.title}» удалён из избранного`,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.users.likesPrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.users.me});
    },
  });
}
