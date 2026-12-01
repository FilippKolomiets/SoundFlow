import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ArrowRight} from 'lucide-react';
import {Link} from 'react-router-dom';
import {catalogApi, libraryApi, playlistsApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {TrackCard} from '@/src/entities/track/TrackCard';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {SkeletonBlock, TrackCardSkeleton, TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {pluralizeTracks} from '@/src/shared/utils/format';

export default function HomePage() {
  const {data: user} = useCurrentUser();
  const {openAddToPlaylist} = usePlaylistModal();

  const publicPlaylistsQuery = useQuery({
    queryKey: queryKeys.playlists.list('public', 1, 6),
    queryFn: ({signal}) => playlistsApi.getPlaylists('public', 1, 6, signal),
  });

  const popularQuery = useQuery({
    queryKey: queryKeys.tracks.list({sort: 'popular', page: 1, limit: 6}),
    queryFn: ({signal}) => catalogApi.getTracks({sort: 'popular', page: 1, limit: 6}, signal),
  });

  const recentHistoryQuery = useQuery({
    queryKey: queryKeys.users.history(1, 4),
    queryFn: ({signal}) => libraryApi.getHistory(1, 4, signal),
    enabled: Boolean(user),
  });

  const popularTracks = popularQuery.data?.items ?? [];

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-7 pb-6"
    >
      {/* Popular Public Playlists — top section */}
      <section aria-labelledby="public-playlists-heading">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h1 id="public-playlists-heading" className="text-lg font-semibold text-[var(--sf-text)]">
            Популярные плейлисты
          </h1>
          <Link
            to="/playlists"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] whitespace-nowrap shrink-0"
          >
            Все плейлисты
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {publicPlaylistsQuery.isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {Array.from({length: 3}).map((_, i) => (
              <SkeletonBlock key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : publicPlaylistsQuery.isError ? (
          <ErrorState
            title="Ошибка загрузки плейлистов"
            onRetry={() => void publicPlaylistsQuery.refetch()}
          />
        ) : publicPlaylistsQuery.data && publicPlaylistsQuery.data.items.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {publicPlaylistsQuery.data.items.map((pl) => (
              <Link
                key={pl.id}
                to={`/playlists/${pl.id}`}
                className="group flex items-center gap-3.5 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3.5 hover:border-[var(--sf-text-secondary)]/40 transition-all duration-150 hover:-translate-y-0.5"
              >
                <ArtworkCover
                  src={null}
                  alt={pl.name}
                  seed={String(pl.id)}
                  className="w-16 h-16 shrink-0"
                  rounded="md"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-[var(--sf-text)] truncate group-hover:underline">
                    {pl.name}
                  </h2>
                  {pl.description && (
                    <p className="text-xs text-[var(--sf-text-secondary)] line-clamp-1 mt-0.5">
                      {pl.description}
                    </p>
                  )}
                  <p className="text-xs text-[var(--sf-text-secondary)] mt-1.5">
                    {pluralizeTracks(pl.tracks_count)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Публичных плейлистов пока нет"
            description="Создайте свой первый публичный плейлист в разделе «Плейлисты»."
          />
        )}
      </section>

      {/* Popular Tracks */}
      <section aria-labelledby="popular-heading">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 id="popular-heading" className="text-lg font-semibold text-[var(--sf-text)]">
            Популярные композиции
          </h2>
          <Link
            to="/catalog?sort=popular"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] whitespace-nowrap shrink-0"
          >
            Весь каталог
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {popularQuery.isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {Array.from({length: 6}).map((_, i) => (
              <TrackCardSkeleton key={i} />
            ))}
          </div>
        ) : popularQuery.isError ? (
          <ErrorState
            title="Ошибка загрузки популярных треков"
            onRetry={() => void popularQuery.refetch()}
          />
        ) : popularTracks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {popularTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                queueContext={popularTracks}
                onAddToPlaylist={openAddToPlaylist}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Пока нет популярных треков"
            description="Композиции появятся здесь после первых прослушиваний."
          />
        )}
      </section>

      {/* Recently Played (authenticated users only, compact) */}
      {user && (
        <section aria-labelledby="recent-heading">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 id="recent-heading" className="text-lg font-semibold text-[var(--sf-text)]">
              Недавно прослушанные
            </h2>
            <Link
              to="/library/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] whitespace-nowrap shrink-0"
            >
              История
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentHistoryQuery.isLoading ? (
            <div className="space-y-1 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2">
              {Array.from({length: 3}).map((_, i) => (
                <TrackRowSkeleton key={i} />
              ))}
            </div>
          ) : recentHistoryQuery.isError ? (
            <ErrorState
              title="Ошибка загрузки истории"
              onRetry={() => void recentHistoryQuery.refetch()}
            />
          ) : recentHistoryQuery.data && recentHistoryQuery.data.items.length > 0 ? (
            <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
              {recentHistoryQuery.data.items.slice(0, 4).map((entry) => (
                <TrackRow
                  key={entry.id}
                  track={entry.track}
                  queueContext={recentHistoryQuery.data.items.map((i) => i.track)}
                  onAddToPlaylist={openAddToPlaylist}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="История пока пуста"
              description="Включите любой трек, и он отобразится здесь."
            />
          )}
        </section>
      )}
    </motion.div>
  );
}
