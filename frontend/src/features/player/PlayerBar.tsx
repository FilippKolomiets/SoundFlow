import {useEffect} from 'react';
import {motion} from 'motion/react';
import {
  AlertTriangle,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';
import {ArtworkCover} from '@/src/shared/ui/ArtworkCover';
import {PlayerProgressBar} from '@/src/features/player/PlayerProgressBar';
import {audioController} from '@/src/features/player/audioController';
import {usePlayerStore} from '@/src/stores/playerStore';
import {useUiStore} from '@/src/stores/uiStore';
import {useFavoriteMutation} from '@/src/features/favorites/useFavoriteMutation';
import {useCurrentUser} from '@/src/features/auth/useAuth';
import {libraryApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';

export function PlayerBar() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playNonce = usePlayerStore((s) => s.playNonce);
  const status = usePlayerStore((s) => s.status);
  const errorMessage = usePlayerStore((s) => s.errorMessage);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const isShuffle = usePlayerStore((s) => s.isShuffle);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  const isQueueOpen = useUiStore((s) => s.isQueueOpen);
  const toggleQueue = useUiStore((s) => s.toggleQueue);
  const favoriteMutation = useFavoriteMutation();
  const {data: user} = useCurrentUser();
  const queryClient = useQueryClient();

  // Connect Contract v1.0 PUT /users/me/history/{session_id} reporting only while authenticated
  useEffect(() => {
    if (!user) {
      audioController.configureHistory(false, null);
      return;
    }
    audioController.configureHistory(true, (sessionId, payload) => {
      void libraryApi
        .upsertHistorySession(sessionId, payload)
        .then(() => {
          void queryClient.invalidateQueries({queryKey: queryKeys.users.historyPrefix});
        })
        .catch(() => {
          // Silently ignore background history sync errors
        });
    });
    return () => {
      audioController.configureHistory(false, null);
    };
  }, [user, queryClient]);

  useEffect(() => {
    if (!currentTrack || playNonce === 0) return;
    void audioController.loadAndPlay(currentTrack);
  }, [currentTrack?.id, playNonce]);

  useEffect(() => {
    audioController.syncVolume(volume, isMuted);
  }, [volume, isMuted]);

  const isPlaying = status === 'playing';
  const isLoading = status === 'loading' || status === 'buffering';

  return (
    <footer
      aria-label="Музыкальный плеер"
      className="sticky bottom-0 z-30 border-t border-[var(--sf-border)] bg-[var(--sf-surface)] px-3 sm:px-6 py-2.5"
    >
      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="mb-2 flex items-center justify-between gap-3 rounded-lg bg-[var(--sf-accent-soft)] px-3 py-1.5 text-xs text-[var(--sf-text)]"
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--sf-accent)] shrink-0" />
            <span className="truncate">{errorMessage}</span>
          </span>
          {currentTrack && (
            <button
              type="button"
              onClick={() => void audioController.loadAndPlay(currentTrack)}
              className="inline-flex items-center gap-1 font-medium text-[var(--sf-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Повторить
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 md:gap-6">
        <div className="flex items-center gap-3 min-w-0 w-auto md:w-64 lg:w-72 shrink">
          {currentTrack ? (
            <>
              <Link to={`/tracks/${currentTrack.id}`} className="shrink-0">
                <ArtworkCover
                  src={currentTrack.cover_url ?? currentTrack.album?.cover_url}
                  alt={currentTrack.title}
                  seed={String(currentTrack.album?.id ?? currentTrack.id)}
                  className="w-11 h-11"
                  rounded="md"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/tracks/${currentTrack.id}`}
                  className="block text-sm font-semibold text-[var(--sf-text)] truncate hover:underline"
                >
                  {currentTrack.title}
                </Link>
                <Link
                  to={`/artists/${currentTrack.artist.id}`}
                  className="block text-xs text-[var(--sf-text-secondary)] truncate hover:text-[var(--sf-text)]"
                >
                  {currentTrack.artist.name}
                </Link>
              </div>
              <motion.button
                type="button"
                whileTap={{scale: 0.85}}
                onClick={() =>
                  favoriteMutation.mutate({
                    track: currentTrack,
                    nextLiked: !currentTrack.is_liked,
                  })
                }
                aria-label={
                  currentTrack.is_liked
                    ? 'Удалить текущий трек из избранного'
                    : 'Добавить текущий трек в избранное'
                }
                aria-pressed={currentTrack.is_liked}
                className={`p-2 rounded-lg transition-colors shrink-0 cursor-pointer ${
                  currentTrack.is_liked
                    ? 'text-[var(--sf-accent)]'
                    : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
                }`}
              >
                <Heart className={`w-4 h-4 ${currentTrack.is_liked ? 'fill-current' : ''}`} />
              </motion.button>
            </>
          ) : (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-md bg-[var(--sf-surface-muted)] border border-[var(--sf-border)] shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-[var(--sf-text-secondary)] truncate">
                  Ничего не играет
                </div>
                <div className="text-xs text-[var(--sf-text-secondary)] truncate">
                  Выберите композицию
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-1 flex-1 min-w-0 max-w-xl">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Случайный порядок"
              aria-pressed={isShuffle}
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
                isShuffle
                  ? 'text-[var(--sf-accent)] bg-[var(--sf-accent-soft)]'
                  : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              disabled={!currentTrack}
              aria-label="Предыдущий трек"
              className="p-2 rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors disabled:opacity-40 cursor-pointer"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <motion.button
              type="button"
              whileTap={{scale: 0.92}}
              disabled={!currentTrack}
              onClick={() => void audioController.togglePlayPause()}
              aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
              className="w-9 h-9 rounded-full bg-[var(--sf-accent)] text-white flex items-center justify-center hover:bg-[var(--sf-accent-hover)] transition-colors disabled:opacity-40 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => nextTrack(false)}
              disabled={!currentTrack}
              aria-label="Следующий трек"
              className="p-2 rounded-lg text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] transition-colors disabled:opacity-40 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Режим повтора: ${repeatMode}`}
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-[var(--sf-accent)] bg-[var(--sf-accent-soft)]'
                  : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)]'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="hidden md:flex w-full justify-center">
            <PlayerProgressBar />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 w-auto md:w-52 lg:w-64 shrink-0">
          <div className="hidden lg:flex items-center gap-2 w-32">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Включить звук' : 'Выключить звук'}
              className="p-1.5 rounded-lg text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Громкость"
              style={{
                background: `linear-gradient(to right, var(--sf-accent) ${(isMuted ? 0 : volume) * 100}%, var(--sf-border) ${(isMuted ? 0 : volume) * 100}%)`,
              }}
              className="sf-range w-full h-1 rounded-full"
            />
          </div>

          <button
            type="button"
            onClick={toggleQueue}
            aria-label="Очередь воспроизведения"
            aria-pressed={isQueueOpen}
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isQueueOpen
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-secondary)] hover:text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
            <span className="hidden sm:inline">Очередь</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
