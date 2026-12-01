import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ExternalLink, Heart, ListPlus, Pause, Play} from 'lucide-react';
import {Link, useParams} from 'react-router-dom';
import {catalogApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import {ErrorState} from '@/src/shared/ui/StateViews';
import {usePlayerStore} from '@/src/stores/playerStore';
import {audioController} from '@/src/features/player/audioController';
import {useFavoriteMutation} from '@/src/features/favorites/useFavoriteMutation';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {formatDuration, isSafeMediaUrl} from '@/src/shared/utils/format';

export default function TrackPage() {
  const {id = ''} = useParams();
  const trackId = Number(id);
  const isValidId = Number.isInteger(trackId) && trackId > 0;

  const {openAddToPlaylist} = usePlaylistModal();
  const favoriteMutation = useFavoriteMutation();

  const currentTrackId = usePlayerStore((s) => s.currentTrack?.id);
  const status = usePlayerStore((s) => s.status);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = usePlayerStore((s) => s.addToQueue);

  const trackQuery = useQuery({
    queryKey: queryKeys.tracks.detail(trackId),
    queryFn: ({signal}) => catalogApi.getTrackById(trackId, signal),
    enabled: isValidId,
  });

  const albumId = trackQuery.data?.album?.id;
  const albumTracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({album_id: albumId, page: 1, limit: 50}),
    queryFn: ({signal}) => catalogApi.getTracks({album_id: albumId, page: 1, limit: 50}, signal),
    enabled: typeof albumId === 'number',
  });

  if (trackQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-6">
          <SkeletonBlock className="w-48 h-48 rounded-xl shrink-0" />
          <div className="flex-1 space-y-3 py-2">
            <SkeletonBlock className="h-8 w-64" />
            <SkeletonBlock className="h-4 w-48" />
            <SkeletonBlock className="h-10 w-44 mt-4" />
          </div>
        </div>
      </div>
    );
  }

  if (!isValidId || trackQuery.isError || !trackQuery.data) {
    return (
      <ErrorState
        title="Композиция не найдена"
        message={trackQuery.error instanceof Error ? trackQuery.error.message : undefined}
        onRetry={() => void trackQuery.refetch()}
      />
    );
  }

  const track = trackQuery.data;
  const isCurrent = currentTrackId === track.id;
  const isPlaying = isCurrent && (status === 'playing' || status === 'buffering' || status === 'loading');
  const safeLicenseUrl = isSafeMediaUrl(track.license_url);
  const safeSourceUrl = isSafeMediaUrl(track.source_url ?? null);

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-8 pb-8"
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6">
        <ArtworkCover
          src={track.cover_url ?? track.album?.cover_url}
          alt={track.title}
          seed={String(track.album?.id ?? track.id)}
          className="w-44 h-44 sm:w-52 sm:h-52"
          rounded="lg"
        />

        <div className="flex-1 min-w-0 space-y-3">
          <p className="text-xs font-medium text-[var(--sf-text-secondary)]">
            Композиция{track.genres.length > 0 ? ` · ${track.genres.map((g) => g.name).join(', ')}` : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--sf-text)]">
            {track.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--sf-text-secondary)]">
            <Link to={`/artists/${track.artist.id}`} className="font-medium text-[var(--sf-text)] hover:underline">
              {track.artist.name}
            </Link>
            {track.album && (
              <>
                <span aria-hidden="true">·</span>
                <Link to={`/albums/${track.album.id}`} className="hover:underline">
                  {track.album.title}
                </Link>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{formatDuration(track.duration_seconds)}</span>
            <span aria-hidden="true">·</span>
            {safeSourceUrl ? (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium hover:underline"
              >
                Jamendo
              </a>
            ) : <span>{track.provider}</span>}
            {safeLicenseUrl && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={safeLicenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[var(--sf-text)] hover:underline"
                >
                  Лицензия
                  <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={!track.is_available}
              onClick={() => {
                if (isCurrent) {
                  void audioController.togglePlayPause();
                } else {
                  playTrack(track, albumTracksQuery.data?.items);
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors cursor-pointer disabled:opacity-40"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              {isPlaying ? 'Пауза' : 'Воспроизвести'}
            </button>

            <button
              type="button"
              onClick={() => favoriteMutation.mutate({track, nextLiked: !track.is_liked})}
              aria-pressed={track.is_liked}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                track.is_liked
                  ? 'border-[var(--sf-accent)] text-[var(--sf-accent)] bg-[var(--sf-accent-soft)]'
                  : 'border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
              }`}
            >
              <Heart className={`w-4 h-4 ${track.is_liked ? 'fill-current' : ''}`} />
              {track.is_liked ? 'В избранном' : 'В избранное'}
            </button>

            <button
              type="button"
              onClick={() => openAddToPlaylist(track)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
            >
              <ListPlus className="w-4 h-4" />
              В плейлист
            </button>

            <button
              type="button"
              onClick={() => addToQueue(track)}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
            >
              В очередь
            </button>
          </div>
        </div>
      </div>

      {track.album && albumTracksQuery.data && albumTracksQuery.data.items.length > 1 && (
        <section>
          <h2 className="text-lg font-semibold text-[var(--sf-text)] mb-3">
            Из альбома «{track.album.title}»
          </h2>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {albumTracksQuery.data.items.map((t, idx) => (
              <TrackRow
                key={t.id}
                track={t}
                index={idx}
                queueContext={albumTracksQuery.data.items}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>
        </section>
      )}
    </motion.div>
  );
}
