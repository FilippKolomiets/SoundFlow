import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, List} from 'lucide-react';
import {useSearchParams} from 'react-router-dom';
import {catalogApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {useUiStore} from '@/src/stores/uiStore';
import {TrackCard} from '@/src/entities/track/TrackCard';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {SkeletonBlock, TrackCardSkeleton, TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import type {TrackSortOption} from '@/src/shared/types/api';

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {openAddToPlaylist} = usePlaylistModal();
  const viewMode = useUiStore((s) => s.catalogViewMode);
  const setViewMode = useUiStore((s) => s.setCatalogViewMode);

  const genreParam = searchParams.get('genre_id');
  const genreId = genreParam ? Number(genreParam) : undefined;
  const sort = (searchParams.get('sort') as TrackSortOption | null) ?? 'popular';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1'));

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== 'page') {
      next.set('page', '1');
    }
    setSearchParams(next, {replace: true});
  };

  const genresQuery = useQuery({
    queryKey: queryKeys.genres.all,
    queryFn: ({signal}) => catalogApi.getGenres(signal),
  });

  const showNewestHighlight = genreId === undefined && sort !== 'newest' && page === 1;

  const newTracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({sort: 'newest', page: 1, limit: 4}),
    queryFn: ({signal}) => catalogApi.getTracks({sort: 'newest', page: 1, limit: 4}, signal),
    enabled: showNewestHighlight,
  });

  const tracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({genre_id: genreId, sort, page, limit: 12}),
    queryFn: ({signal}) => catalogApi.getTracks({genre_id: genreId, sort, page, limit: 12}, signal),
  });

  const activeGenreName = genresQuery.data?.find((g) => g.id === genreId)?.name;

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-6 pb-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--sf-text)]">Каталог</h1>
          <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
            Подборки по жанрам, новые композиции и вся музыкальная библиотека.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Сортировка каталога"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] cursor-pointer"
          >
            <option value="popular">По популярности</option>
            <option value="newest">Сначала новые</option>
            <option value="title_asc">По названию (А–Я)</option>
            <option value="title_desc">По названию (Я–А)</option>
          </select>

          <div className="flex items-center p-1 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Отобразить сеткой"
              aria-pressed={viewMode === 'grid'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                  : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Отобразить списком"
              aria-pressed={viewMode === 'list'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                  : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Подборки по жанрам */}
      <section aria-labelledby="catalog-genres-heading" className="space-y-2.5">
        <h2 id="catalog-genres-heading" className="text-sm font-semibold text-[var(--sf-text)]">
          Подборки по жанрам
        </h2>
        {genresQuery.isLoading ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {Array.from({length: 6}).map((_, i) => (
              <SkeletonBlock key={i} className="h-9 w-28 rounded-lg shrink-0" />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => updateParam('genre_id', 'all')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                genreId === undefined
                  ? 'bg-[var(--sf-accent)] text-white'
                  : 'border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
              }`}
            >
              Все жанры
            </button>
            {genresQuery.data?.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => updateParam('genre_id', String(g.id))}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  genreId === g.id
                    ? 'bg-[var(--sf-accent)] text-white'
                    : 'border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Новые композиции */}
      {showNewestHighlight && (
        <section aria-labelledby="catalog-new-tracks-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 id="catalog-new-tracks-heading" className="text-base font-semibold text-[var(--sf-text)]">
              Новые композиции
            </h2>
            <button
              type="button"
              onClick={() => updateParam('sort', 'newest')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Все новинки
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {newTracksQuery.isLoading ? (
            <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
              {Array.from({length: 4}).map((_, i) => (
                <TrackRowSkeleton key={i} />
              ))}
            </div>
          ) : newTracksQuery.data && newTracksQuery.data.items.length > 0 ? (
            <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
              {newTracksQuery.data.items.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  queueContext={newTracksQuery.data.items}
                  onAddToPlaylist={openAddToPlaylist}
                />
              ))}
            </div>
          ) : null}
        </section>
      )}

      {/* Основной список каталога */}
      <section aria-labelledby="catalog-tracks-heading" className="space-y-3">
        <h2 id="catalog-tracks-heading" className="text-base font-semibold text-[var(--sf-text)]">
          {activeGenreName
            ? `Жанр: ${activeGenreName}`
            : sort === 'newest'
              ? 'Новые композиции'
              : 'Все композиции'}
        </h2>

        {tracksQuery.isLoading ? (
          viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {Array.from({length: 8}).map((_, i) => (
                <TrackCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-1">
              {Array.from({length: 8}).map((_, i) => (
                <TrackRowSkeleton key={i} />
              ))}
            </div>
          )
        ) : tracksQuery.isError ? (
          <ErrorState
            title="Не удалось загрузить каталог"
            onRetry={() => void tracksQuery.refetch()}
          />
        ) : tracksQuery.data && tracksQuery.data.items.length > 0 ? (
          <>
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {tracksQuery.data.items.map((track) => (
                  <TrackCard
                    key={track.id}
                    track={track}
                    queueContext={tracksQuery.data.items}
                    onAddToPlaylist={openAddToPlaylist}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
                {tracksQuery.data.items.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={(tracksQuery.data.page - 1) * tracksQuery.data.limit + idx}
                    queueContext={tracksQuery.data.items}
                    onAddToPlaylist={openAddToPlaylist}
                  />
                ))}
              </div>
            )}

            {tracksQuery.data.total_pages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                  Страница {tracksQuery.data.page} из {tracksQuery.data.total_pages} · всего{' '}
                  {tracksQuery.data.total}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={tracksQuery.data.page <= 1}
                    onClick={() => updateParam('page', String(tracksQuery.data.page - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Назад
                  </button>
                  <button
                    type="button"
                    disabled={tracksQuery.data.page >= tracksQuery.data.total_pages}
                    onClick={() => updateParam('page', String(tracksQuery.data.page + 1))}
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
            title="В этом жанре пока нет композиций"
            description="Выберите другой жанр или сбросьте фильтр."
            action={
              <button
                type="button"
                onClick={() => updateParam('genre_id', 'all')}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] cursor-pointer"
              >
                Показать все жанры
              </button>
            }
          />
        )}
      </section>
    </motion.div>
  );
}
