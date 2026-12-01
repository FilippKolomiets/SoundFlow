import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {AnimatePresence, motion} from 'motion/react';
import {Check, Lock, Plus, X} from 'lucide-react';
import {Link} from 'react-router-dom';
import {playlistsApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {useToastStore} from '@/src/stores/toastStore';
import {pluralizeTracks} from '@/src/shared/utils/format';
import type {Track, User} from '@/src/shared/types/api';

interface AddToPlaylistModalProps {
  track: Track | null;
  onClose: () => void;
}

export function AddToPlaylistModal({track, onClose}: AddToPlaylistModalProps) {
  const {data: user} = useCurrentUser();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const [newName, setNewName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const {data: playlistsPage, isLoading} = useQuery({
    queryKey: queryKeys.playlists.list('mine', 1, 50),
    queryFn: ({signal}) => playlistsApi.getPlaylists('mine', 1, 50, signal),
    enabled: Boolean(track && user),
  });

  const addMutation = useMutation({
    mutationFn: ({playlistId, trackId}: {playlistId: number; trackId: number}) =>
      playlistsApi.addTrack(playlistId, trackId),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.detail(vars.playlistId)});
      const plName = playlistsPage?.items.find((p) => p.id === vars.playlistId)?.name;
      pushToast('success', plName ? `Трек добавлен в «${plName}»` : 'Трек добавлен в плейлист');
      onClose();
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось добавить трек');
    },
  });

  const createAndAddMutation = useMutation({
    mutationFn: async ({name, trackId}: {name: string; trackId: number}) => {
      const created = await playlistsApi.create({name, description: null, is_public: false});
      await playlistsApi.addTrack(created.id, trackId);
      return created;
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      const prevUser = queryClient.getQueryData<User | null>(queryKeys.users.me);
      if (prevUser) {
        queryClient.setQueryData<User>(queryKeys.users.me, {
          ...prevUser,
          playlists_count: prevUser.playlists_count + 1,
        });
      }
      void queryClient.invalidateQueries({queryKey: queryKeys.users.me});
      pushToast('success', `Создан плейлист «${created.name}» с треком`);
      setNewName('');
      setIsCreating(false);
      onClose();
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось создать плейлист');
    },
  });

  const playlists = playlistsPage?.items ?? [];

  return (
    <AnimatePresence>
      {track && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.15}}
            className="fixed inset-0 bg-black/40"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-to-playlist-title"
            initial={{opacity: 0, scale: 0.97, y: 6}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.97, y: 6}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="relative z-10 w-full max-w-md rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface)] p-5 shadow-lg"
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="min-w-0">
                <h2 id="add-to-playlist-title" className="text-base font-semibold text-[var(--sf-text)]">
                  Добавить в плейлист
                </h2>
                <p className="text-xs text-[var(--sf-text-secondary)] truncate mt-0.5">
                  {track.title} · {track.artist.name}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть"
                className="p-1.5 rounded-lg text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="py-6 text-center">
                <Lock className="w-7 h-7 mx-auto text-[var(--sf-accent)] mb-2" />
                <p className="text-sm text-[var(--sf-text-secondary)] mb-4">
                  Войдите в аккаунт, чтобы сохранять треки в свои плейлисты.
                </p>
                <Link
                  to="/login"
                  onClick={onClose}
                  className="inline-flex px-4 py-2 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors"
                >
                  Войти
                </Link>
              </div>
            ) : (
              <>
                <div className="max-h-60 overflow-y-auto space-y-1.5 mb-4">
                  {isLoading ? (
                    <p className="text-sm text-[var(--sf-text-secondary)] py-4 text-center">
                      Загрузка плейлистов...
                    </p>
                  ) : playlists.length > 0 ? (
                    playlists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        disabled={addMutation.isPending}
                        onClick={() => addMutation.mutate({playlistId: pl.id, trackId: track.id})}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)] text-left transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--sf-text)] truncate">
                            {pl.name}
                          </div>
                          <div className="text-xs text-[var(--sf-text-secondary)]">
                            {pluralizeTracks(pl.tracks_count)} · {pl.is_public ? 'Публичный' : 'Приватный'}
                          </div>
                        </div>
                        <Check className="w-4 h-4 text-[var(--sf-text-secondary)] opacity-0 group-hover:opacity-100 shrink-0" />
                      </button>
                    ))
                  ) : (
                    <p className="text-sm text-[var(--sf-text-secondary)] py-3 text-center">
                      У вас пока нет плейлистов.
                    </p>
                  )}
                </div>

                {!isCreating ? (
                  <button
                    type="button"
                    onClick={() => setIsCreating(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--sf-border)] text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Новый плейлист
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newName.trim() || createAndAddMutation.isPending) return;
                      createAndAddMutation.mutate({name: newName.trim(), trackId: track.id});
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Название плейлиста"
                      autoFocus
                      className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] text-[var(--sf-text)]"
                    />
                    <button
                      type="submit"
                      disabled={!newName.trim() || createAndAddMutation.isPending}
                      className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Создать
                    </button>
                  </form>
                )}
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
