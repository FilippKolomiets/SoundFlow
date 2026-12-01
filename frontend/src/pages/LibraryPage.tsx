import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ArrowRight, Clock, Heart, ListMusic} from 'lucide-react';
import {Link} from 'react-router-dom';
import {libraryApi, playlistsApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {SkeletonBlock, TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {formatDate, formatDuration, pluralizeTracks} from '@/src/shared/utils/format';

export default function LibraryPage() {
  const {openAddToPlaylist} = usePlaylistModal();

  const likesQuery = useQuery({
    queryKey: queryKeys.users.likes(1, 5),
    queryFn: ({signal}) => libraryApi.getLikes(1, 5, signal),
  });

  const playlistsQuery = useQuery({
    queryKey: queryKeys.playlists.list('mine', 1, 6),
    queryFn: ({signal}) => playlistsApi.getPlaylists('mine', 1, 6, signal),
  });

  const historyQuery = useQuery({
    queryKey: queryKeys.users.history(1, 5),
    queryFn: ({signal}) => libraryApi.getHistory(1, 5, signal),
  });

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-10 pb-8"
    >
      <div>
        <h1 className="text-2xl font-bold text-[var(--sf-text)]">Моя библиотека</h1>
        <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
          Избранные композиции, ваши плейлисты и история прослушивания.
        </p>
      </div>

      {/* Quick Sections Nav */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/library/likes"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 hover:border-[var(--sf-accent)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--sf-accent-soft)] text-[var(--sf-accent)] flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--sf-text)]">Избранное</div>
              <div className="text-xs text-[var(--sf-text-secondary)] font-mono-tabular">
                {likesQuery.data ? pluralizeTracks(likesQuery.data.total) : '—'}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--sf-text-secondary)]" />
        </Link>

        <Link
          to="/playlists"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 hover:border-[var(--sf-accent)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--sf-surface-muted)] text-[var(--sf-text)] flex items-center justify-center">
              <ListMusic className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--sf-text)]">Мои плейлисты</div>
              <div className="text-xs text-[var(--sf-text-secondary)] font-mono-tabular">
                {playlistsQuery.data ? `${playlistsQuery.data.total} шт.` : '—'}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--sf-text-secondary)]" />
        </Link>

        <Link
          to="/library/history"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 hover:border-[var(--sf-accent)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--sf-surface-muted)] text-[var(--sf-text)] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--sf-text)]">История</div>
              <div className="text-xs text-[var(--sf-text-secondary)] font-mono-tabular">
                {historyQuery.data ? pluralizeTracks(historyQuery.data.total) : '—'}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--sf-text-secondary)]" />
        </Link>
      </div>

      {/* Liked Tracks */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-[var(--sf-text)]">Избранные композиции</h2>
          <Link to="/library/likes" className="text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]">
            Все избранные
          </Link>
        </div>

        {likesQuery.isLoading ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
            {Array.from({length: 4}).map((_, i) => (
              <TrackRowSkeleton key={i} />
            ))}
          </div>
        ) : likesQuery.isError ? (
          <ErrorState onRetry={() => void likesQuery.refetch()} />
        ) : likesQuery.data && likesQuery.data.items.length > 0 ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {likesQuery.data.items.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={likesQuery.data.items}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="В избранном пока пусто"
            description="Нажмите на сердце рядом с любым треком, чтобы сохранить его здесь."
          />
        )}
      </section>

      {/* My Playlists */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-[var(--sf-text)]">Собственные плейлисты</h2>
          <Link to="/playlists" className="text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]">
            Управлять
          </Link>
        </div>

        {playlistsQuery.isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonBlock className="h-24 rounded-xl" />
            <SkeletonBlock className="h-24 rounded-xl" />
          </div>
        ) : playlistsQuery.isError ? (
          <ErrorState onRetry={() => void playlistsQuery.refetch()} />
        ) : playlistsQuery.data && playlistsQuery.data.items.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {playlistsQuery.data.items.map((pl) => (
              <Link
                key={pl.id}
                to={`/playlists/${pl.id}`}
                className="flex items-center gap-3.5 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 hover:border-[var(--sf-text-secondary)]/40 transition-colors"
              >
                <ArtworkCover src={null} alt={pl.name} seed={String(pl.id)} className="w-16 h-16" rounded="md" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--sf-text)] truncate">{pl.name}</div>
                  <div className="text-xs text-[var(--sf-text-secondary)] mt-0.5">
                    {pluralizeTracks(pl.tracks_count)} · {pl.is_public ? 'Публичный' : 'Приватный'}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title="У вас ещё нет плейлистов"
            description="Создайте свой первый плейлист в разделе «Плейлисты»."
          />
        )}
      </section>

      {/* History */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-[var(--sf-text)]">Недавняя история</h2>
          <Link to="/library/history" className="text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]">
            Вся история
          </Link>
        </div>

        {historyQuery.isLoading ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
            {Array.from({length: 4}).map((_, i) => (
              <TrackRowSkeleton key={i} />
            ))}
          </div>
        ) : historyQuery.isError ? (
          <ErrorState onRetry={() => void historyQuery.refetch()} />
        ) : historyQuery.data && historyQuery.data.items.length > 0 ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {historyQuery.data.items.map((item) => (
              <TrackRow
                key={item.id}
                track={item.track}
                subtitleExtra={`${formatDate(item.started_at)} · прослушано ${formatDuration(item.listened_seconds)}`}
                queueContext={historyQuery.data.items.map((h) => h.track)}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="История прослушиваний пуста"
            description="Воспроизведите любую композицию, и она появится в этом списке."
          />
        )}
      </section>
    </motion.div>
  );
}
