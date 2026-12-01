import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {Play} from 'lucide-react';
import {useParams} from 'react-router-dom';
import {catalogApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {AlbumCard} from '@/src/entities/album/AlbumCard';
import {SkeletonBlock, TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {usePlayerStore} from '@/src/stores/playerStore';

export default function ArtistPage() {
  const {id = ''} = useParams();
  const artistId = Number(id);
  const isValidId = Number.isInteger(artistId) && artistId > 0;

  const {openAddToPlaylist} = usePlaylistModal();
  const playQueue = usePlayerStore((s) => s.playQueue);

  const artistQuery = useQuery({
    queryKey: queryKeys.artists.detail(artistId),
    queryFn: ({signal}) => catalogApi.getArtistById(artistId, signal),
    enabled: isValidId,
  });

  const tracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({artist_id: artistId, sort: 'popular', page: 1, limit: 20}),
    queryFn: ({signal}) =>
      catalogApi.getTracks({artist_id: artistId, sort: 'popular', page: 1, limit: 20}, signal),
    enabled: isValidId,
  });

  const albumsQuery = useQuery({
    queryKey: queryKeys.albums.list({artist_id: artistId, page: 1, limit: 20}),
    queryFn: ({signal}) => catalogApi.getAlbums({artist_id: artistId, page: 1, limit: 20}, signal),
    enabled: isValidId,
  });

  if (artistQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-44 w-full rounded-xl" />
        <SkeletonBlock className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!isValidId || artistQuery.isError || !artistQuery.data) {
    return (
      <ErrorState
        title="Исполнитель не найден"
        message={artistQuery.error instanceof Error ? artistQuery.error.message : undefined}
        onRetry={() => void artistQuery.refetch()}
      />
    );
  }

  const artist = artistQuery.data;
  const popularTracks = tracksQuery.data?.items ?? [];
  const albums = albumsQuery.data?.items ?? [];

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-8 pb-8"
    >
      <section className="flex flex-col sm:flex-row items-start sm:items-center gap-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6">
        {artist.image_url && (
          <ArtworkCover
            src={artist.image_url}
            alt={artist.name}
            seed={String(artist.id)}
            className="w-32 h-32 sm:w-40 sm:h-40"
            rounded="full"
          />
        )}

        <div className="space-y-3">
          <p className="text-xs font-medium text-[var(--sf-text-secondary)]">Исполнитель</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--sf-text)]">
            {artist.name}
          </h1>
          {popularTracks.length > 0 && (
            <button
              type="button"
              onClick={() => playQueue(popularTracks, 0, false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Воспроизвести
            </button>
          )}
        </div>
      </section>

      <section aria-labelledby="artist-tracks-heading">
        <h2 id="artist-tracks-heading" className="text-lg font-semibold text-[var(--sf-text)] mb-3">
          Популярные треки
        </h2>
        {tracksQuery.isLoading ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
            {Array.from({length: 4}).map((_, i) => (
              <TrackRowSkeleton key={i} />
            ))}
          </div>
        ) : tracksQuery.isError ? (
          <ErrorState onRetry={() => void tracksQuery.refetch()} />
        ) : popularTracks.length > 0 ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {popularTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={popularTracks}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Треки отсутствуют"
            description="У этого исполнителя пока нет опубликованных композиций."
          />
        )}
      </section>

      <section aria-labelledby="artist-albums-heading">
        <h2 id="artist-albums-heading" className="text-lg font-semibold text-[var(--sf-text)] mb-3">
          Альбомы
        </h2>
        {albumsQuery.isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <SkeletonBlock className="h-52 rounded-xl" />
            <SkeletonBlock className="h-52 rounded-xl" />
          </div>
        ) : albumsQuery.isError ? (
          <ErrorState onRetry={() => void albumsQuery.refetch()} />
        ) : albums.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Альбомы отсутствуют"
            description="Альбомы исполнителя появятся здесь после публикации."
          />
        )}
      </section>
    </motion.div>
  );
}
