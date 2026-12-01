import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ChevronLeft, ChevronRight, Plus} from 'lucide-react';
import {Link, useNavigate} from 'react-router-dom';
import {playlistsApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {PlaylistFormModal} from '@/src/features/playlists/PlaylistFormModal';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {useToastStore} from '@/src/stores/toastStore';
import {formatDate, pluralizeTracks} from '@/src/shared/utils/format';
import type {CreatePlaylistPayload, User} from '@/src/shared/types/api';

export default function PlaylistsPage() {
  const {data: user} = useCurrentUser();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [minePage, setMinePage] = useState(1);
  const [publicPage, setPublicPage] = useState(1);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const mineQuery = useQuery({
    queryKey: queryKeys.playlists.list('mine', minePage, 12),
    queryFn: ({signal}) => playlistsApi.getPlaylists('mine', minePage, 12, signal),
    enabled: Boolean(user),
  });

  const publicQuery = useQuery({
    queryKey: queryKeys.playlists.list('public', publicPage, 12),
    queryFn: ({signal}) => playlistsApi.getPlaylists('public', publicPage, 12, signal),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreatePlaylistPayload) => playlistsApi.create(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.publicPrefix});
      const prevUser = queryClient.getQueryData<User | null>(queryKeys.users.me);
      if (prevUser) {
        queryClient.setQueryData<User>(queryKeys.users.me, {
          ...prevUser,
          playlists_count: prevUser.playlists_count + 1,
        });
      }
      void queryClient.invalidateQueries({queryKey: queryKeys.users.me});
      setIsCreateOpen(false);
      pushToast('success', `Плейлист «${created.name}» создан`);
      navigate(`/playlists/${created.id}`);
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось создать плейлист');
    },
  });

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-10 pb-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--sf-text)]">Плейлисты</h1>
          <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
            Ваши собственные подборки и открытые плейлисты слушателей.
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Создать плейлист
          </button>
        )}
      </div>

      {user && (
        <section aria-labelledby="my-playlists-heading">
          <h2 id="my-playlists-heading" className="text-lg font-semibold text-[var(--sf-text)] mb-4">
            Мои плейлисты
          </h2>

          {mineQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <SkeletonBlock className="h-28 rounded-xl" />
              <SkeletonBlock className="h-28 rounded-xl" />
            </div>
          ) : mineQuery.isError ? (
            <ErrorState onRetry={() => void mineQuery.refetch()} />
          ) : mineQuery.data && mineQuery.data.items.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {mineQuery.data.items.map((pl) => (
                  <Link
                    key={pl.id}
                    to={`/playlists/${pl.id}`}
                    className="group flex items-center gap-4 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 hover:border-[var(--sf-text-secondary)]/40 transition-colors"
                  >
                    <ArtworkCover src={null} alt={pl.name} seed={String(pl.id)} className="w-20 h-20" rounded="md" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[var(--sf-text)] truncate group-hover:underline">
                        {pl.name}
                      </h3>
                      {pl.description && (
                        <p className="text-xs text-[var(--sf-text-secondary)] line-clamp-1 mt-0.5">
                          {pl.description}
                        </p>
                      )}
                      <p className="text-xs text-[var(--sf-text-secondary)] mt-2">
                        {pluralizeTracks(pl.tracks_count)} · {pl.is_public ? 'Публичный' : 'Приватный'}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>

              {mineQuery.data.total_pages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                    Страница {mineQuery.data.page} из {mineQuery.data.total_pages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={minePage <= 1}
                      onClick={() => setMinePage((p) => p - 1)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Назад
                    </button>
                    <button
                      type="button"
                      disabled={minePage >= mineQuery.data.total_pages}
                      onClick={() => setMinePage((p) => p + 1)}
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
              title="Нет собственных плейлистов"
              description="Создайте подборку под настроение и добавляйте туда любимые композиции."
              action={
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] cursor-pointer"
                >
                  Создать плейлист
                </button>
              }
            />
          )}
        </section>
      )}

      <section aria-labelledby="public-playlists-list-heading">
        <h2 id="public-playlists-list-heading" className="text-lg font-semibold text-[var(--sf-text)] mb-4">
          Публичные плейлисты
        </h2>

        {publicQuery.isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonBlock className="h-28 rounded-xl" />
            <SkeletonBlock className="h-28 rounded-xl" />
            <SkeletonBlock className="h-28 rounded-xl" />
          </div>
        ) : publicQuery.isError ? (
          <ErrorState onRetry={() => void publicQuery.refetch()} />
        ) : publicQuery.data && publicQuery.data.items.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publicQuery.data.items.map((pl) => (
                <Link
                  key={pl.id}
                  to={`/playlists/${pl.id}`}
                  className="group flex items-center gap-4 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 hover:border-[var(--sf-text-secondary)]/40 transition-colors"
                >
                  <ArtworkCover src={null} alt={pl.name} seed={String(pl.id)} className="w-20 h-20" rounded="md" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[var(--sf-text)] truncate group-hover:underline">
                      {pl.name}
                    </h3>
                    {pl.description && (
                      <p className="text-xs text-[var(--sf-text-secondary)] line-clamp-1 mt-0.5">
                        {pl.description}
                      </p>
                    )}
                    <p className="text-xs text-[var(--sf-text-secondary)] mt-2">
                      {pluralizeTracks(pl.tracks_count)} · {formatDate(pl.updated_at)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            {publicQuery.data.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                  Страница {publicQuery.data.page} из {publicQuery.data.total_pages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={publicPage <= 1}
                    onClick={() => setPublicPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Назад
                  </button>
                  <button
                    type="button"
                    disabled={publicPage >= publicQuery.data.total_pages}
                    onClick={() => setPublicPage((p) => p + 1)}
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
            title="Публичных плейлистов пока нет"
            description="Станьте первым, кто откроет свой плейлист для всех."
          />
        )}
      </section>

      <PlaylistFormModal
        isOpen={isCreateOpen}
        mode="create"
        isSubmitting={createMutation.isPending}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={(values) => createMutation.mutate(values)}
      />
    </motion.div>
  );
}
