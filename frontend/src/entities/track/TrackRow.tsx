import {memo, type ReactNode} from 'react';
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

interface TrackRowProps {
  track: Track;
  index?: number;
  queueContext?: Track[];
  onAddToPlaylist: (track: Track) => void;
  extraActions?: ReactNode;
  subtitleExtra?: string;
}

export const TrackRow = memo(function TrackRow({
  track,
  index,
  queueContext,
  onAddToPlaylist,
  extraActions,
  subtitleExtra,
}: TrackRowProps) {
  const isCurrent = usePlayerStore((s) => s.currentTrack?.id === track.id);
  const status = usePlayerStore((s) => (s.currentTrack?.id === track.id ? s.status : 'idle'));
  const playTrack = usePlayerStore((s) => s.playTrack);
  const favoriteMutation = useFavoriteMutation();

  const isPlaying = isCurrent && (status === 'playing' || status === 'buffering' || status === 'loading');
  const primaryGenre = track.genres[0]?.name ?? '';

  const handlePlayToggle = () => {
    if (isCurrent) {
      void audioController.togglePlayPause();
    } else {
      playTrack(track, queueContext);
    }
  };

  return (
    <div
      className={`group flex items-center gap-3 px-3 py-2 rounded-xl border transition-colors ${
        isCurrent
          ? 'border-[var(--sf-accent)]/60 bg-[var(--sf-accent-soft)]/40'
          : 'border-transparent hover:bg-[var(--sf-surface)] hover:border-[var(--sf-border)]'
      }`}
    >
      {typeof index === 'number' && (
        <div className="w-7 flex items-center justify-center shrink-0">
          <span
            className={`text-xs font-mono-tabular group-hover:hidden ${
              isCurrent ? 'text-[var(--sf-accent)] font-semibold' : 'text-[var(--sf-text-secondary)]'
            }`}
          >
            {index + 1}
          </span>
          <button
            type="button"
            disabled={!track.is_available}
            onClick={handlePlayToggle}
            aria-label={isPlaying ? `Пауза ${track.title}` : `Воспроизвести ${track.title}`}
            className="hidden group-hover:flex w-7 h-7 items-center justify-center rounded-full text-[var(--sf-text)] hover:text-[var(--sf-accent)] cursor-pointer disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </button>
        </div>
      )}

      <button
        type="button"
        disabled={!track.is_available}
        onClick={handlePlayToggle}
        aria-label={isPlaying ? `Пауза ${track.title}` : `Воспроизвести ${track.title}`}
        className="relative shrink-0 cursor-pointer disabled:opacity-40"
      >
        <ArtworkCover
          src={track.cover_url ?? track.album?.cover_url}
          alt={track.title}
          seed={String(track.album?.id ?? track.id)}
          className="w-10 h-10"
          rounded="sm"
        />
        {typeof index !== 'number' && (
          <span
            className={`absolute inset-0 flex items-center justify-center rounded bg-black/45 text-white transition-opacity ${
              isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </span>
        )}
      </button>

      <div className="flex-1 min-w-0">
        <Link
          to={`/tracks/${track.id}`}
          className={`block text-sm font-medium truncate hover:underline ${
            isCurrent ? 'text-[var(--sf-accent)]' : 'text-[var(--sf-text)]'
          }`}
        >
          {track.title}
        </Link>
        <div className="flex items-center gap-1.5 text-xs text-[var(--sf-text-secondary)] truncate">
          <Link to={`/artists/${track.artist.id}`} className="hover:text-[var(--sf-text)] truncate">
            {track.artist.name}
          </Link>
          {track.album && (
            <>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <Link to={`/albums/${track.album.id}`} className="hidden sm:inline hover:text-[var(--sf-text)] truncate">
                {track.album.title}
              </Link>
            </>
          )}
          {subtitleExtra && (
            <>
              <span aria-hidden="true" className="hidden md:inline">·</span>
              <span className="hidden md:inline truncate">{subtitleExtra}</span>
            </>
          )}
        </div>
      </div>

      {primaryGenre && (
        <span className="hidden md:inline text-xs text-[var(--sf-text-secondary)] shrink-0">
          {primaryGenre}
        </span>
      )}

      <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)] w-12 text-right shrink-0">
        {formatDuration(track.duration_seconds)}
      </span>

      <div className="flex items-center gap-0.5 shrink-0">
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
        {extraActions}
        <TrackContextMenu track={track} onAddToPlaylist={onAddToPlaylist} />
      </div>
    </div>
  );
});
