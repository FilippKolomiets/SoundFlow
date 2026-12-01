import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import {libraryApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {formatDate, formatDuration} from '@/src/shared/utils/format';

export default function HistoryPage() {
  const [page, setPage] = useState(1);
  const {openAddToPlaylist} = usePlaylistModal();

  const historyQuery = useQuery({
    queryKey: queryKeys.users.history(page, 20),
    queryFn: ({signal}) => libraryApi.getHistory(page, 20, signal),
  });

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-6 pb-8"
    >
      <div>
        <h1 className="text-2xl font-bold text-[var(--sf-text)]">История прослушивания</h1>
        <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
          Композиции, которые вы слушали в последнее время.
        </p>
      </div>

      {historyQuery.isLoading ? (
        <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
          {Array.from({length: 6}).map((_, i) => (
            <TrackRowSkeleton key={i} />
          ))}
        </div>
      ) : historyQuery.isError ? (
        <ErrorState
          title="Не удалось загрузить историю"
          onRetry={() => void historyQuery.refetch()}
        />
      ) : historyQuery.data && historyQuery.data.items.length > 0 ? (
        <>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {historyQuery.data.items.map((item, idx) => (
              <TrackRow
                key={item.id}
                track={item.track}
                index={(historyQuery.data.page - 1) * historyQuery.data.limit + idx}
                subtitleExtra={`${formatDate(item.started_at)} · прослушано ${formatDuration(item.listened_seconds)}`}
                queueContext={historyQuery.data.items.map((h) => h.track)}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>

          {historyQuery.data.total_pages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                Страница {historyQuery.data.page} из {historyQuery.data.total_pages}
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
                  disabled={page >= historyQuery.data.total_pages}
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
          title="История прослушивания пуста"
          description="Как только вы начнёте слушать музыку, история появится здесь."
        />
      )}
    </motion.div>
  );
}
