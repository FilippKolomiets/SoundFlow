import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {ChevronLeft, ChevronRight, Eye, EyeOff, RefreshCw} from 'lucide-react';
import {adminApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import {ErrorState} from '@/src/shared/ui/StateViews';
import {useToastStore} from '@/src/stores/toastStore';
import {formatDate, formatDuration} from '@/src/shared/utils/format';

export default function AdminPage() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [jobsPage, setJobsPage] = useState(1);
  const [tracksPage, setTracksPage] = useState(1);
  const [usersPage, setUsersPage] = useState(1);

  const usersQuery = useQuery({
    queryKey: queryKeys.admin.users(usersPage, 20),
    queryFn: ({signal}) => adminApi.getUsers(usersPage, 20, signal),
  });

  const tracksQuery = useQuery({
    queryKey: queryKeys.admin.tracks(tracksPage, 20),
    queryFn: ({signal}) => adminApi.getTracks(tracksPage, 20, signal),
  });

  const jobsQuery = useQuery({
    queryKey: queryKeys.admin.jobs(jobsPage, 10),
    queryFn: ({signal}) => adminApi.getJobs(jobsPage, 10, signal),
    refetchInterval: (query) => {
      const jobs = query.state.data?.items;
      const hasRunning = jobs?.some((j) => j.status === 'running' || j.status === 'pending');
      return hasRunning ? 900 : false;
    },
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: ({trackId, isAvailable}: {trackId: number; isAvailable: boolean}) =>
      adminApi.setTrackAvailability(trackId, isAvailable),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({queryKey: queryKeys.admin.tracks(tracksPage, 20)});
      void queryClient.invalidateQueries({queryKey: queryKeys.tracks.all});
      pushToast(
        'info',
        updated.is_available
          ? `Композиция «${updated.title}» восстановлена в каталоге`
          : `Композиция «${updated.title}» скрыта из каталога`,
      );
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Ошибка изменения доступности');
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => adminApi.triggerCatalogSync(),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.admin.jobs(jobsPage, 10)});
      pushToast('info', 'Синхронизация каталога запущена');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось запустить синхронизацию');
    },
  });

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-8 pb-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--sf-text)]">Панель администратора</h1>
          <p className="text-sm text-[var(--sf-text-secondary)] mt-1">
            Модерация музыкального каталога, управление композициями и фоновая синхронизация.
          </p>
        </div>

        <button
          type="button"
          disabled={syncMutation.isPending}
          onClick={() => syncMutation.mutate()}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
          Синхронизировать каталог
        </button>
      </div>

      {/* Background Jobs */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--sf-text)] mb-3">Фоновые задачи</h2>
        {jobsQuery.isLoading ? (
          <SkeletonBlock className="h-24 rounded-lg" />
        ) : jobsQuery.isError ? (
          <ErrorState onRetry={() => void jobsQuery.refetch()} />
        ) : jobsQuery.data && jobsQuery.data.items.length > 0 ? (
          <>
            <div className="space-y-2">
              {jobsQuery.data.items.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--sf-text)]">
                      Синхронизация каталога · <span className="font-mono-tabular">{job.id}</span>
                    </div>
                    <div className="text-[var(--sf-text-secondary)] mt-0.5 font-mono-tabular">
                      Создана: {formatDate(job.created_at)}
                      {job.started_at ? ` · Старт: ${formatDate(job.started_at)}` : ''}
                      {` · Обработано: ${job.processed_count}`}
                    </div>
                    {job.error_message && (
                      <div className="text-[var(--sf-accent)] mt-1">{job.error_message}</div>
                    )}
                  </div>
                  <span className="font-medium text-[var(--sf-text)] shrink-0">
                    {job.status === 'running'
                      ? 'Выполняется'
                      : job.status === 'pending'
                        ? 'В очереди'
                        : job.status === 'completed'
                          ? 'Завершено'
                          : 'Ошибка'}
                  </span>
                </div>
              ))}
            </div>

            {jobsQuery.data.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                  Страница {jobsQuery.data.page} из {jobsQuery.data.total_pages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={jobsPage <= 1}
                    onClick={() => setJobsPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Назад
                  </button>
                  <button
                    type="button"
                    disabled={jobsPage >= jobsQuery.data.total_pages}
                    onClick={() => setJobsPage((p) => p + 1)}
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
          <p className="text-sm text-[var(--sf-text-secondary)]">Задач пока не запускалось.</p>
        )}
      </section>

      {/* Tracks Moderation */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--sf-text)] mb-3">
          Композиции каталога
        </h2>
        {tracksQuery.isLoading ? (
          <SkeletonBlock className="h-48 rounded-lg" />
        ) : tracksQuery.isError ? (
          <ErrorState onRetry={() => void tracksQuery.refetch()} />
        ) : tracksQuery.data ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--sf-border)] text-xs text-[var(--sf-text-secondary)]">
                    <th className="py-2.5 pr-4 font-medium">Название</th>
                    <th className="py-2.5 pr-4 font-medium">Исполнитель</th>
                    <th className="py-2.5 pr-4 font-medium">Длительность</th>
                    <th className="py-2.5 pr-4 font-medium">Состояние</th>
                    <th className="py-2.5 text-right font-medium">Действие</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sf-border)]">
                  {tracksQuery.data.items.map((track) => (
                    <tr key={track.id} className="hover:bg-[var(--sf-bg)]/60">
                      <td className="py-2.5 pr-4 font-medium text-[var(--sf-text)]">{track.title}</td>
                      <td className="py-2.5 pr-4 text-[var(--sf-text-secondary)]">{track.artist.name}</td>
                      <td className="py-2.5 pr-4 font-mono-tabular text-[var(--sf-text-secondary)]">
                        {formatDuration(track.duration_seconds)}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[var(--sf-text-secondary)]">
                        {track.is_available ? 'Доступен' : 'Скрыт'}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={toggleAvailabilityMutation.isPending}
                          onClick={() =>
                            toggleAvailabilityMutation.mutate({
                              trackId: track.id,
                              isAvailable: !track.is_available,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] hover:border-[var(--sf-accent)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {track.is_available ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              Скрыть
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              Восстановить
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {tracksQuery.data.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                  Страница {tracksQuery.data.page} из {tracksQuery.data.total_pages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={tracksPage <= 1}
                    onClick={() => setTracksPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Назад
                  </button>
                  <button
                    type="button"
                    disabled={tracksPage >= tracksQuery.data.total_pages}
                    onClick={() => setTracksPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    Вперёд
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* Users List */}
      <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--sf-text)] mb-3">Пользователи</h2>
        {usersQuery.isLoading ? (
          <SkeletonBlock className="h-32 rounded-lg" />
        ) : usersQuery.isError ? (
          <ErrorState onRetry={() => void usersQuery.refetch()} />
        ) : usersQuery.data ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--sf-border)] text-xs text-[var(--sf-text-secondary)]">
                    <th className="py-2.5 pr-4 font-medium">Имя</th>
                    <th className="py-2.5 pr-4 font-medium">Email</th>
                    <th className="py-2.5 pr-4 font-medium">Роль</th>
                    <th className="py-2.5 font-medium">Регистрация</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sf-border)]">
                  {usersQuery.data.items.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-medium text-[var(--sf-text)]">{u.username}</td>
                      <td className="py-2.5 pr-4 text-[var(--sf-text-secondary)]">{u.email}</td>
                      <td className="py-2.5 pr-4 text-xs text-[var(--sf-text-secondary)]">
                        {u.role === 'admin' ? 'Администратор' : 'Пользователь'}
                      </td>
                      <td className="py-2.5 font-mono-tabular text-xs text-[var(--sf-text-secondary)]">
                        {formatDate(u.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {usersQuery.data.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <span className="text-xs font-mono-tabular text-[var(--sf-text-secondary)]">
                  Страница {usersQuery.data.page} из {usersQuery.data.total_pages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={usersPage <= 1}
                    onClick={() => setUsersPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Назад
                  </button>
                  <button
                    type="button"
                    disabled={usersPage >= usersQuery.data.total_pages}
                    onClick={() => setUsersPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] disabled:opacity-40 cursor-pointer"
                  >
                    Вперёд
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : null}
      </section>
    </motion.div>
  );
}
