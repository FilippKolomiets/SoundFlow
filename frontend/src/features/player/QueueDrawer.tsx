import {AnimatePresence, motion} from 'motion/react';
import {Trash2, X} from 'lucide-react';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {usePlayerStore} from '@/src/stores/playerStore';
import {useUiStore} from '@/src/stores/uiStore';
import {formatDuration} from '@/src/shared/utils/format';

export function QueueDrawer() {
  const isQueueOpen = useUiStore((s) => s.isQueueOpen);
  const setQueueOpen = useUiStore((s) => s.setQueueOpen);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const jumpToIndex = usePlayerStore((s) => s.jumpToIndex);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);

  return (
    <AnimatePresence>
      {isQueueOpen && (
        <motion.aside
          aria-label="Очередь воспроизведения"
          initial={{opacity: 0, x: 24}}
          animate={{opacity: 1, x: 0}}
          exit={{opacity: 0, x: 24}}
          transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
          className="fixed top-0 right-0 bottom-[72px] z-20 w-80 max-w-full border-l border-[var(--sf-border)] bg-[var(--sf-surface)] flex flex-col shadow-lg"
        >
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--sf-border)]">
            <h2 className="text-sm font-semibold text-[var(--sf-text)]">
              Очередь воспроизведения
            </h2>
            <div className="flex items-center gap-1">
              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  className="px-2.5 py-1 text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] rounded-md hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  Очистить
                </button>
              )}
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Закрыть очередь"
                className="p-1.5 rounded-lg text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {queue.length === 0 ? (
              <p className="text-sm text-[var(--sf-text-secondary)] text-center py-12 px-4">
                Очередь пуста. Выберите трек или добавьте композиции из каталога.
              </p>
            ) : (
              queue.map((track, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[var(--sf-accent-soft)]'
                        : 'hover:bg-[var(--sf-surface-muted)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => jumpToIndex(idx)}
                      className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <ArtworkCover
                        src={track.cover_url ?? track.album?.cover_url}
                        alt={track.title}
                        seed={String(track.album?.id ?? track.id)}
                        className="w-9 h-9"
                        rounded="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-semibold truncate ${
                            isActive ? 'text-[var(--sf-accent)]' : 'text-[var(--sf-text)]'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-[11px] text-[var(--sf-text-secondary)] truncate">
                          {track.artist.name}
                        </div>
                      </div>
                    </button>

                    <span className="text-[11px] font-mono-tabular text-[var(--sf-text-secondary)] shrink-0">
                      {formatDuration(track.duration_seconds)}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      aria-label={`Удалить ${track.title} из очереди`}
                      className="p-1.5 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-accent)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
