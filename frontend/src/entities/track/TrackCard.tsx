import {memo} from 'react';
import {motion} from 'motion/react';
import {Heart, Pause, Play} from 'lucide-react';
import {Link} from 'react-router-dom';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {TrackContextMenu} from '@/src/entities/track/TrackContextMenu';
import {usePlayerStore} from '@/src/stores/playerStore';
import {audioController} from '@/src/features/player/audioController';
import {useFavoriteMutation} from '@/src/features/favorites/useFavoriteMutation';
import {formatDuration} from '@/src/shared/utils/format';
import type {Track} from '@/src/shared/types/api';

interface TrackCardProps {
  track: Track;
  queueContext?: Track[];
  onAddToPlaylist: (track: Track) => void;
}

export const TrackCard = memo(function TrackCard({
  track,
  queueContext,
  onAddToPlaylist,
}: TrackCardProps) {
  const isCurrent = usePlayerStore((s) => s.currentTrack?.id === track.id);
  const status = usePlayerStore((s) => (s.currentTrack?.id === track.id ? s.status : 'idle'));
  const playTrack = usePlayerStore((s) => s.playTrack);
  const favoriteMutation = useFavoriteMutation();

  const isPlaying = isCurrent && (status === 'playing' || status === 'buffering' || status === 'loading');

  const handlePlayToggle = () => {
    if (isCurrent) {
      void audioController.togglePlayPause();
    } else {
      playTrack(track, queueContext);
    }
  };

  return (
    <motion.article
      whileHover={{y: -2}}
      transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
      className={`group rounded-xl border bg-[var(--sf-surface)] p-3.5 transition-colors ${
        isCurrent
          ? 'border-[var(--sf-accent)]'
          : 'border-[var(--sf-border)] hover:border-[var(--sf-text-secondary)]/40'
      }`}
    >
      <div className="relative mb-3">
        <Link to={`/tracks/${track.id}`} className="block">
          <ArtworkCover
            src={track.cover_url ?? track.album?.cover_url}
            alt={track.title}
            seed={String(track.album?.id ?? track.id)}
            className="w-full aspect-square"
            rounded="md"
          />
        </Link>

        <button
          type="button"
          onClick={handlePlayToggle}
          disabled={!track.is_available}
          aria-label={isPlaying ? `Пауза ${track.title}` : `Воспроизвести ${track.title}`}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-all duration-150 cursor-pointer disabled:opacity-40 ${
            isPlaying
              ? 'bg-[var(--sf-accent)] text-white opacity-100 scale-100'
              : 'bg-[var(--sf-surface)] text-[var(--sf-text)] opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 hover:bg-[var(--sf-accent)] hover:text-white'
          }`}
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>
      </div>

      <div className="min-w-0 mb-2">
        <Link
          to={`/tracks/${track.id}`}
          className={`block text-sm font-semibold truncate hover:underline ${
            isCurrent ? 'text-[var(--sf-accent)]' : 'text-[var(--sf-text)]'
          }`}
        >
          {track.title}
        </Link>
        <div className="flex items-center gap-1.5 text-xs text-[var(--sf-text-secondary)] mt-0.5 min-w-0">
          <Link to={`/artists/${track.artist.id}`} className="truncate hover:text-[var(--sf-text)]">
            {track.artist.name}
          </Link>
          {track.album && (
            <>
              <span aria-hidden="true">·</span>
              <Link to={`/albums/${track.album.id}`} className="truncate hover:text-[var(--sf-text)]">
                {track.album.title}
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-[var(--sf-border)]/70">
        <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
          {formatDuration(track.duration_seconds)}
        </span>
        <div className="flex items-center gap-0.5">
          <motion.button
            type="button"
            whileTap={{scale: 0.85}}
            onClick={() => favoriteMutation.mutate({track, nextLiked: !track.is_liked})}
            aria-label={track.is_liked ? `Удалить ${track.title} из избранного` : `Добавить ${track.title} в избранное`}
            aria-pressed={track.is_liked}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              track.is_liked
                ? 'text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
            }`}
          >
            <Heart className={`w-4 h-4 ${track.is_liked ? 'fill-current' : ''}`} />
          </motion.button>
          <TrackContextMenu track={track} onAddToPlaylist={onAddToPlaylist} />
        </div>
      </div>
    </motion.article>
  );
});
