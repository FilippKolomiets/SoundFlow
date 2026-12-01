import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {motion} from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Lock,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Unlock,
} from 'lucide-react';
import {useNavigate, useParams} from 'react-router-dom';
import {catalogApi, playlistsApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {PlaylistFormModal} from '@/src/features/playlists/PlaylistFormModal';
import {usePlaylistModal} from '@/src/features/playlists/PlaylistModalContext';
import {TrackRow} from '@/src/entities/track/TrackRow';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {SkeletonBlock} from '@/src/shared/ui/Skeleton';
import {EmptyState, ErrorState} from '@/src/shared/ui/StateViews';
import {usePlayerStore} from '@/src/stores/playerStore';
import {useToastStore} from '@/src/stores/toastStore';
import {formatTotalDuration, pluralizeTracks} from '@/src/shared/utils/format';
import type {PlaylistDetail, UpdatePlaylistPayload, User} from '@/src/shared/types/api';

export default function PlaylistDetailPage() {
  const {id = ''} = useParams();
  const playlistId = Number(id);
  const isValidId = Number.isInteger(playlistId) && playlistId > 0;

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {data: user} = useCurrentUser();
  const {openAddToPlaylist} = usePlaylistModal();
  const playQueue = usePlayerStore((s) => s.playQueue);
  const pushToast = useToastStore((s) => s.push);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAddTrackPanel, setShowAddTrackPanel] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const playlistQuery = useQuery({
    queryKey: queryKeys.playlists.detail(playlistId),
    queryFn: ({signal}) => playlistsApi.getById(playlistId, signal),
    enabled: isValidId,
  });

  const catalogTracksQuery = useQuery({
    queryKey: queryKeys.tracks.list({sort: 'popular', page: 1, limit: 20}),
    queryFn: ({signal}) => catalogApi.getTracks({sort: 'popular', page: 1, limit: 20}, signal),
    enabled: showAddTrackPanel,
  });

  const updateMutation = useMutation({
    mutationFn: (values: UpdatePlaylistPayload) => playlistsApi.update(playlistId, values),
    onSuccess: (updated) => {
      queryClient.setQueryData<PlaylistDetail>(
        queryKeys.playlists.detail(playlistId),
        (prev) => (prev ? {...prev, ...updated} : undefined),
      );
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.publicPrefix});
      setIsEditOpen(false);
      pushToast('success', 'Плейлист обновлён');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось обновить плейлист');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => playlistsApi.remove(playlistId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.publicPrefix});
      const prevUser = queryClient.getQueryData<User | null>(queryKeys.users.me);
      if (prevUser) {
        queryClient.setQueryData<User>(queryKeys.users.me, {
          ...prevUser,
          playlists_count: Math.max(0, prevUser.playlists_count - 1),
        });
      }
      void queryClient.invalidateQueries({queryKey: queryKeys.users.me});
      pushToast('info', 'Плейлист удалён');
      navigate('/playlists');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось удалить плейлист');
    },
  });

  const addTrackMutation = useMutation({
    mutationFn: (trackId: number) => playlistsApi.addTrack(playlistId, trackId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.detail(playlistId)});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.publicPrefix});
      pushToast('success', 'Трек добавлен в плейлист');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось добавить трек');
    },
  });

  const removeTrackMutation = useMutation({
    mutationFn: (trackId: number) => playlistsApi.removeTrack(playlistId, trackId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.detail(playlistId)});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.publicPrefix});
      pushToast('info', 'Трек удалён из плейлиста');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось удалить трек');
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (trackIds: number[]) => playlistsApi.reorderTracks(playlistId, trackIds),
    onMutate: async (trackIds) => {
      await queryClient.cancelQueries({queryKey: queryKeys.playlists.detail(playlistId)});
      const prev = queryClient.getQueryData<PlaylistDetail>(queryKeys.playlists.detail(playlistId));
      if (prev) {
        const entryMap = new Map(prev.tracks.map((pt) => [pt.track.id, pt]));
        const nextTracks = trackIds
          .map((tid, idx) => {
            const entry = entryMap.get(tid);
            return entry ? {...entry, position: idx} : null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);
        queryClient.setQueryData<PlaylistDetail>(queryKeys.playlists.detail(playlistId), {
          ...prev,
          tracks: nextTracks,
        });
      }
      return {prev};
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(queryKeys.playlists.detail(playlistId), ctx.prev);
      }
      pushToast('error', 'Не удалось изменить порядок треков');
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.playlists.detail(playlistId), updated);
    },
  });

  if (!isValidId) {
    return <ErrorState title="Плейлист не найден" />;
  }

  if (playlistQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-52 w-full rounded-xl" />
        <SkeletonBlock className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (playlistQuery.isError || !playlistQuery.data) {
    return (
      <ErrorState
        title="Плейлист не найден"
        message={playlistQuery.error instanceof Error ? playlistQuery.error.message : undefined}
        onRetry={() => void playlistQuery.refetch()}
      />
    );
  }

  const playlist = playlistQuery.data;
  const playlistTracks = playlist.tracks.map((pt) => pt.track);
  const totalDurationSeconds = playlistTracks.reduce((sum, t) => sum + t.duration_seconds, 0);
  const isOwner = Boolean(user && user.id === playlist.user_id);

  const moveTrack = (fromIndex: number, toIndex: number) => {
    if (
      toIndex < 0 ||
      toIndex >= playlistTracks.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const nextOrder = [...playlistTracks];
    const [moved] = nextOrder.splice(fromIndex, 1);
    if (!moved) return;
    nextOrder.splice(toIndex, 0, moved);
    reorderMutation.mutate(nextOrder.map((t) => t.id));
  };

  const existingIds = new Set(playlistTracks.map((t) => t.id));

  return (
    <motion.div
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
      className="space-y-8 pb-8"
    >
      {/* Header */}
      <section className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-6">
        <ArtworkCover
          src={playlistTracks[0]?.cover_url ?? null}
          alt={playlist.name}
          seed={String(playlist.id)}
          className="w-40 h-40 sm:w-48 sm:h-48"
          rounded="lg"
        />

        <div className="flex-1 min-w-0 space-y-3">
          <p className="text-xs font-medium text-[var(--sf-text-secondary)]">
            Плейлист · {playlist.is_public ? 'Публичный' : 'Приватный'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--sf-text)]">
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="text-sm text-[var(--sf-text-secondary)] max-w-2xl">
              {playlist.description}
            </p>
          )}
          <p className="text-xs text-[var(--sf-text-secondary)]">
            {pluralizeTracks(playlist.tracks_count)} · {formatTotalDuration(totalDurationSeconds)}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {playlistTracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => playQueue(playlistTracks, 0, false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Слушать
                </button>
                <button
                  type="button"
                  onClick={() => playQueue(playlistTracks, 0, true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  Перемешать
                </button>
              </>
            )}

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Изменить
                </button>

                <button
                  type="button"
                  onClick={() => updateMutation.mutate({is_public: !playlist.is_public})}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  {playlist.is_public ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      Сделать приватным
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      Сделать публичным
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddTrackPanel((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Добавить треки
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text-secondary)] hover:text-[var(--sf-accent)] hover:border-[var(--sf-accent)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Удалить
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--sf-accent)] bg-[var(--sf-accent-soft)]">
                    <span className="text-xs font-medium text-[var(--sf-text)]">Удалить?</span>
                    <button
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate()}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-[var(--sf-accent)] text-white cursor-pointer"
                    >
                      Да
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 text-xs font-medium rounded border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] cursor-pointer"
                    >
                      Нет
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Quick Add Tracks Panel */}
      {isOwner && showAddTrackPanel && (
        <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--sf-text)]">
              Добавить композиции из каталога
            </h2>
            <button
              type="button"
              onClick={() => setShowAddTrackPanel(false)}
              className="text-xs text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] cursor-pointer"
            >
              Скрыть
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto">
            {catalogTracksQuery.data?.items.map((t) => {
              const alreadyAdded = existingIds.has(t.id);
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--sf-text)] truncate">{t.title}</div>
                    <div className="text-[11px] text-[var(--sf-text-secondary)] truncate">{t.artist.name}</div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyAdded || addTrackMutation.isPending}
                    onClick={() => addTrackMutation.mutate(t.id)}
                    className="px-3 py-1 text-xs font-medium rounded-md border border-[var(--sf-border)] bg-[var(--sf-surface)] text-[var(--sf-text)] hover:border-[var(--sf-accent)] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {alreadyAdded ? 'Добавлен' : 'Добавить'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Track List with Drag & Drop + Accessible Up/Down Reorder */}
      <section>
        {playlistTracks.length > 0 ? (
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-2 space-y-0.5">
            {playlistTracks.map((track, idx) => (
              <div
                key={track.id}
                draggable={isOwner}
                onDragStart={() => setDraggedIndex(idx)}
                onDragOver={(e) => {
                  if (isOwner) e.preventDefault();
                }}
                onDrop={() => {
                  if (isOwner && draggedIndex !== null && draggedIndex !== idx) {
                    moveTrack(draggedIndex, idx);
                  }
                  setDraggedIndex(null);
                }}
                onDragEnd={() => setDraggedIndex(null)}
                className={`flex items-center gap-1 rounded-xl transition-opacity ${
                  draggedIndex === idx ? 'opacity-50' : ''
                }`}
              >
                {isOwner && (
                  <div
                    className="hidden sm:flex items-center pl-2 text-[var(--sf-text-secondary)] cursor-grab active:cursor-grabbing"
                    aria-hidden="true"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <TrackRow
                    track={track}
                    index={idx}
                    queueContext={playlistTracks}
                    onAddToPlaylist={openAddToPlaylist}
                    extraActions={
                      isOwner ? (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveTrack(idx, idx - 1)}
                            aria-label={`Переместить ${track.title} выше`}
                            className="p-1.5 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === playlistTracks.length - 1}
                            onClick={() => moveTrack(idx, idx + 1)}
                            aria-label={`Переместить ${track.title} ниже`}
                            className="p-1.5 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTrackMutation.mutate(track.id)}
                            aria-label={`Удалить ${track.title} из плейлиста`}
                            className="p-1.5 rounded text-[var(--sf-text-secondary)] hover:text-[var(--sf-accent)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : undefined
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="В этом плейлисте пока нет треков"
            description={
              isOwner
                ? 'Добавьте любимые композиции из каталога или кнопкой «Добавить треки» выше.'
                : 'Автор ещё не добавил треки в этот плейлист.'
            }
          />
        )}
      </section>

      <PlaylistFormModal
        isOpen={isEditOpen}
        mode="edit"
        initialName={playlist.name}
        initialDescription={playlist.description ?? ''}
        initialPublic={playlist.is_public}
        isSubmitting={updateMutation.isPending}
        onClose={() => setIsEditOpen(false)}
        onSubmit={(values) => updateMutation.mutate(values)}
      />
    </motion.div>
  );
}
