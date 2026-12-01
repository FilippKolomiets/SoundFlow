import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {Play, Shuffle} from 'lucide-react';
import {Link, useParams} from 'react-router-dom';
import {catalogApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {SkeletonBlock, TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {usePlayerStore} from '@/src/stores/playerStore';
import {formatDate, pluralizeTracks} from '@/src/shared/utils/format';

export default function AlbumPage() {
  const {id = ''} = useParams();
  const albumId = Number(id);
  const isValidId = Number.isInteger(albumId) && albumId > 0;

  const {openAddToPlaylist} = usePlaylistModal();
  const playQueue = usePlayerStore((s) => s.playQueue);

  const albumQuery = useQuery({
    queryKey: queryKeys.albums.detail(albumId),
    queryFn: ({signal}) => catalogApi.getAlbumById(albumId, signal),
    enabled: isValidId,
  });

  const tracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({album_id: albumId, page: 1, limit: 100}),
    queryFn: ({signal}) => catalogApi.getTracks({album_id: albumId, page: 1, limit: 100}, signal),
    enabled: isValidId,
  });

  if (albumQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-52 w-full rounded-xl" />
        <SkeletonBlock className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!isValidId || albumQuery.isError || !albumQuery.data) {
    return (
      <ErrorState
        title="Альбом не найден"
        message={albumQuery.error instanceof Error ? albumQuery.error.message : undefined}
        onRetry={() => void albumQuery.refetch()}
      />
    );
  }

  const album = albumQuery.data;
  const tracks = tracksQuery.data?.items ?? [];

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-8 pb-8"
    >
      <section className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6">
        <ArtworkCover
          src={album.cover_url}
          alt={album.title}
          seed={String(album.id)}
          className="w-44 h-44 sm:w-52 sm:h-52"
          rounded="lg"
        />

        <div className="space-y-3 min-w-0 flex-1">
          <p className="text-xs font-medium text-[var(--sf-text-secondary)]">Альбом</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--sf-text)]">
            {album.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--sf-text-secondary)]">
            <Link to={`/artists/${album.artist.id}`} className="font-medium text-[var(--sf-text)] hover:underline">
              {album.artist.name}
            </Link>
            {album.release_date && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatDate(album.release_date)}</span>
              </>
            )}
            {tracksQuery.data && (
              <>
                <span aria-hidden="true">·</span>
                <span>{pluralizeTracks(tracksQuery.data.total)}</span>
              </>
            )}
          </div>

          {tracks.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => playQueue(tracks, 0, false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Воспроизвести альбом
              </button>
              <button
                type="button"
                onClick={() => playQueue(tracks, 0, true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
              >
                <Shuffle className="w-4 h-4" />
                Случайно
              </button>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="album-tracks-heading">
        <h2 id="album-tracks-heading" className="text-lg font-semibold text-[var(--sf-text)] mb-3">
          Список композиций
        </h2>
        {tracksQuery.isLoading ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
            {Array.from({length: 4}).map((_, i) => (
              <TrackRowSkeleton key={i} />
            ))}
          </div>
        ) : tracksQuery.isError ? (
          <ErrorState onRetry={() => void tracksQuery.refetch()} />
        ) : tracks.length > 0 ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={tracks}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="В альбоме нет треков"
            description="Список композиций пока пуст."
          />
        )}
      </section>
    </motion.div>
  );
}
