import {useEffect, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ChevronLeft, ChevronRight, Search, X} from 'lucide-react';
import {useSearchParams} from 'react-router-dom';
import {catalogApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {useDebouncedValue} from '@/src/shared/hooks/useDebouncedValue';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {AlbumCard, ArtistCard} from '@/src/entities/album/AlbumCard';
import {SkeletonBlock, TrackRowSkeleton} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import type {SearchEntityFilter, TrackSortOption} from '@/src/shared/types/api';

const TYPE_FILTERS: Array<{value: SearchEntityFilter; label: string}> = [
  {value: 'all', label: 'Все'},
  {value: 'tracks', label: 'Треки'},
  {value: 'artists', label: 'Исполнители'},
  {value: 'albums', label: 'Альбомы'},
];

const SORT_OPTIONS: Array<{value: TrackSortOption; label: string}> = [
  {value: 'popular', label: 'По популярности'},
  {value: 'newest', label: 'Сначала новые'},
  {value: 'title_asc', label: 'По названию (А–Я)'},
  {value: 'title_desc', label: 'По названию (Я–А)'},
];

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {openAddToPlaylist} = usePlaylistModal();

  const urlQuery = searchParams.get('q') ?? '';
  const urlType = (searchParams.get('type') as SearchEntityFilter | null) ?? 'all';
  const urlGenreParam = searchParams.get('genre_id');
  const urlGenreId = urlGenreParam ? Number(urlGenreParam) : undefined;
  const urlSort = (searchParams.get('sort') as TrackSortOption | null) ?? 'popular';
  const urlPage = Math.max(1, Number(searchParams.get('page') ?? '1'));

  const [inputValue, setInputValue] = useState(urlQuery);
  const debouncedInput = useDebouncedValue(inputValue, 300);

  useEffect(() => {
    setInputValue(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    if (debouncedInput !== urlQuery) {
      const next = new URLSearchParams(searchParams);
      if (debouncedInput.trim()) {
        next.set('q', debouncedInput.trim());
      } else {
        next.delete('q');
      }
      next.set('page', '1');
      setSearchParams(next, {replace: true});
    }
  }, [debouncedInput]);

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

  const tracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({
      q: urlQuery,
      genre_id: urlGenreId,
      sort: urlSort,
      page: urlPage,
      limit: 10,
    }),
    queryFn: ({signal}) =>
      catalogApi.getTracks(
        {
          q: urlQuery,
          genre_id: urlGenreId,
          sort: urlSort,
          page: urlPage,
          limit: 10,
        },
        signal,
      ),
    enabled: urlType === 'all' || urlType === 'tracks',
  });

  const artistsQuery = useQuery({
    queryKey: queryKeys.artists.list({q: urlQuery, page: 1, limit: 6}),
    queryFn: ({signal}) => catalogApi.getArtists({q: urlQuery, page: 1, limit: 6}, signal),
    enabled: urlType === 'all' || urlType === 'artists',
  });

  const albumsQuery = useQuery({
    queryKey: queryKeys.albums.list({q: urlQuery, page: 1, limit: 6}),
    queryFn: ({signal}) => catalogApi.getAlbums({q: urlQuery, page: 1, limit: 6}, signal),
    enabled: urlType === 'all' || urlType === 'albums',
  });

  const isLoading =
    (tracksQuery.isEnabled && tracksQuery.isLoading) ||
    (artistsQuery.isEnabled && artistsQuery.isLoading) ||
    (albumsQuery.isEnabled && albumsQuery.isLoading);

  const isError =
    (tracksQuery.isEnabled && tracksQuery.isError) ||
    (artistsQuery.isEnabled && artistsQuery.isError) ||
    (albumsQuery.isEnabled && albumsQuery.isError);

  const tracksList = tracksQuery.data?.items ?? [];
  const artistsList = artistsQuery.data?.items ?? [];
  const albumsList = albumsQuery.data?.items ?? [];
  const hasAnyResult = tracksList.length > 0 || artistsList.length > 0 || albumsList.length > 0;

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-6 pb-8"
    >
      <div>
        <h1 className="text-2xl font-bold text-[var(--sf-text)]">Поиск</h1>
        <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
          Ищите по названию трека, исполнителю, альбому или жанру.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--sf-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Введите название трека, имя исполнителя, альбом или жанр..."
            aria-label="Поисковый запрос"
            className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)] placeholder:text-[var(--sf-text-secondary)]"
          />
          {inputValue && (
            <button
              type="button"
              onClick={() => {
                setInputValue('');
                updateParam('q', '');
              }}
              aria-label="Очистить поиск"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--sf-surface-muted)]">
            {TYPE_FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => updateParam('type', item.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  urlType === item.value
                    ? 'bg-[var(--sf-surface)] text-[var(--sf-text)] shadow-xs'
                    : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Фильтр по жанру"
              value={urlGenreParam ?? 'all'}
              onChange={(e) => updateParam('genre_id', e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)] cursor-pointer"
            >
              <option value="all">Все жанры</option>
              {genresQuery.data?.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Сортировка результатов"
              value={urlSort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)] cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SkeletonBlock className="h-20 rounded-xl" />
            <SkeletonBlock className="h-20 rounded-xl" />
            <SkeletonBlock className="h-20 rounded-xl" />
          </div>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-3 space-y-2">
            {Array.from({length: 5}).map((_, i) => (
              <TrackRowSkeleton key={i} />
            ))}
          </div>
        </div>
      ) : isError ? (
        <ErrorState
          title="Не удалось выполнить поиск"
          onRetry={() => {
            void tracksQuery.refetch();
            void artistsQuery.refetch();
            void albumsQuery.refetch();
          }}
        />
      ) : !hasAnyResult ? (
        <EmptyState
          title="Ничего не найдено"
          description={
            urlQuery
              ? `По запросу «${urlQuery}» совпадений не найдено. Попробуйте изменить фильтры.`
              : 'По выбранным фильтрам композиций не найдено.'
          }
          action={
            <button
              type="button"
              onClick={() => {
                setInputValue('');
                setSearchParams({}, {replace: true});
              }}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
            >
              Сбросить фильтры
            </button>
          }
        />
      ) : (
        <div className="space-y-8">
          {(urlType === 'all' || urlType === 'artists') && artistsList.length > 0 && (
            <section>
              <h2 className="text-base font-semibold text-[var(--sf-text)] mb-3">Исполнители</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {artistsList.map((artist) => (
                  <ArtistCard key={artist.id} artist={artist} />
                ))}
              </div>
            </section>
          )}

          {(urlType === 'all' || urlType === 'albums') && albumsList.length > 0 && (
            <section>
              <h2 className="text-base font-semibold text-[var(--sf-text)] mb-3">Альбомы</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {albumsList.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            </section>
          )}

          {(urlType === 'all' || urlType === 'tracks') && tracksList.length > 0 && tracksQuery.data && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-[var(--sf-text)]">
                  Композиции · {tracksQuery.data.total}
                </h2>
              </div>
              <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
                {tracksList.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={(tracksQuery.data.page - 1) * tracksQuery.data.limit + idx}
                    queueContext={tracksList}
                    onAddToPlaylist={openAddToPlaylist}
                  />
                ))}
              </div>

              {tracksQuery.data.total_pages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                    Страница {tracksQuery.data.page} из {tracksQuery.data.total_pages}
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
            </section>
          )}
        </div>
      )}
    </motion.div>
  );
}
