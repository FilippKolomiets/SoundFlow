import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ChevronLeft, ChevronRight, Play} from 'lucide-react';
import {Link} from 'react-router-dom';
import {libraryApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {usePlayerStore} from '@/src/stores/playerStore';
import {pluralizeTracks} from '@/src/shared/utils/format';

export default function LikesPage() {
  const [page, setPage] = useState(1);
  const {openAddToPlaylist} = usePlaylistModal();
  const playQueue = usePlayerStore((s) => s.playQueue);

  const likesQuery = useQuery({
    queryKey: queryKeys.users.likes(page, 20),
    queryFn: ({signal}) => libraryApi.getLikes(page, 20, signal),
  });

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-6 pb-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--sf-text)]">Избранное</h1>
          <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
            {likesQuery.data ? pluralizeTracks(likesQuery.data.total) : 'Ваши понравившиеся композиции'}
          </p>
        </div>

        {likesQuery.data && likesQuery.data.items.length > 0 && (
          <button
            type="button"
            onClick={() => playQueue(likesQuery.data.items, 0, false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Воспроизвести все
          </button>
        )}
      </div>

      {likesQuery.isLoading ? (
        <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
          {Array.from({length: 6}).map((_, i) => (
            <TrackRowSkeleton key={i} />
          ))}
        </div>
      ) : likesQuery.isError ? (
        <ErrorState
          title="Не удалось загрузить избранное"
          onRetry={() => void likesQuery.refetch()}
        />
      ) : likesQuery.data && likesQuery.data.items.length > 0 ? (
        <>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {likesQuery.data.items.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={(likesQuery.data.page - 1) * likesQuery.data.limit + idx}
                queueContext={likesQuery.data.items}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>

          {likesQuery.data.total_pages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                Страница {likesQuery.data.page} из {likesQuery.data.total_pages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Назад
                </button>
                <button
                  type="button"
                  disabled={page >= likesQuery.data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                >
                  Вперёд
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title="Нет избранных композиций"
          description="Отмечайте понравившиеся треки в каталоге или плеере."
          action={
            <Link
              to="/catalog"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors"
            >
              Перейти в каталог
            </Link>
          }
        />
      )}
    </motion.div>
  );
}
